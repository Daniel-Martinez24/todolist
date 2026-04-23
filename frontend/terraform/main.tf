# ==============================================================================
# Terraform — hosting estático SPA en GCP (Cloud Storage + Cloud CDN + HTTPS)
# ==============================================================================
# Bucket privado, backend bucket con CDN, balanceador global externo,
# certificado SSL administrado por Google y redirección HTTP → HTTPS.
# Tras el primer apply, crea un registro DNS tipo A hacia load_balancer_ip
# para cada nombre en cdn_domain_names hasta que el certificado quede ACTIVE.
#
# Nota SPA: el backend bucket usa la API de objetos; las rutas del tipo /foo
# pueden devolver 404 salvo que uses HashRouter o copies index.html como objeto
# por ruta. La sección website del bucket aplica sobre todo al acceso directo
# al bucket (p. ej. si allow_public_bucket_read = true).

terraform {
  required_version = ">= 1.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# ------------------------------------------------------------------------------
# Variables
# ------------------------------------------------------------------------------

variable "project_id" {
  type        = string
  description = "ID del proyecto de GCP donde se crea la infraestructura."
}

variable "region" {
  type        = string
  default     = "us-central1"
  description = "Región del proveedor (recursos de Compute asociados al proveedor)."
}

variable "project_name" {
  type        = string
  default     = "smart-todo-serverless"
  description = "Prefijo para nombres de recursos (debe ser DNS-friendly donde aplique)."
}

variable "bucket_name" {
  type        = string
  default     = null
  description = "Nombre global del bucket (único en GCS). Si es null, se deriva de project_name."
}

variable "bucket_location" {
  type        = string
  default     = "US"
  description = "Ubicación del bucket (p. ej. US, EU, o región como us-central1)."
}

variable "bucket_force_destroy" {
  type        = bool
  default     = false
  description = "Si es true, permite borrar el bucket aunque tenga objetos."
}

variable "cdn_domain_names" {
  type        = list(string)
  description = "Dominios del certificado administrado por Google (p. ej. [\"app.ejemplo.com\"]). Requiere DNS A → load_balancer_ip."
}

variable "allow_public_bucket_read" {
  type        = bool
  default     = false
  description = "Si es true, permite lectura anónima vía storage.googleapis.com (además del balanceador)."
}

# ------------------------------------------------------------------------------
# Locals y datos del proyecto
# ------------------------------------------------------------------------------

locals {
  bucket_name = coalesce(
    var.bucket_name,
    "${var.project_name}-frontend-assets"
  )
  # Nombres de recursos globales de Compute (máx. 63, [a-z0-9-])
  name_prefix = substr(lower(replace(var.project_name, "_", "-")), 0, 32)
  lb_sa       = "serviceAccount:service-${data.google_project.current.number}@compute-system.iam.gserviceaccount.com"
}

data "google_project" "current" {
  project_id = var.project_id
}

# ------------------------------------------------------------------------------
# APIs
# ------------------------------------------------------------------------------

resource "google_project_service" "compute" {
  project            = var.project_id
  service            = "compute.googleapis.com"
  disable_on_destroy = false
}

# ------------------------------------------------------------------------------
# Cloud Storage (sitio web / SPA; el balanceador usa la API de objetos)
# ------------------------------------------------------------------------------

resource "google_storage_bucket" "frontend" {
  name                        = local.bucket_name
  location                    = var.bucket_location
  force_destroy               = var.bucket_force_destroy
  uniform_bucket_level_access = true

  website {
    main_page_suffix = "index.html"
    not_found_page   = "index.html"
  }
}

# El balanceador externo lee objetos con la cuenta de servicio de Compute / LB.
resource "google_storage_bucket_iam_member" "lb_object_viewer" {
  bucket = google_storage_bucket.frontend.name
  role   = "roles/storage.objectViewer"
  member = local.lb_sa

  depends_on = [google_project_service.compute]
}

resource "google_storage_bucket_iam_member" "public_read" {
  count  = var.allow_public_bucket_read ? 1 : 0
  bucket = google_storage_bucket.frontend.name
  role   = "roles/storage.objectViewer"
  member = "allUsers"
}

# ------------------------------------------------------------------------------
# Cloud CDN + backend bucket
# ------------------------------------------------------------------------------

resource "google_compute_backend_bucket" "frontend" {
  name        = "${local.name_prefix}-fe-cdn"
  description = "Backend bucket CDN para ${var.project_name}"
  bucket_name = google_storage_bucket.frontend.name
  enable_cdn  = true

  cdn_policy {
    cache_mode        = "CACHE_ALL_STATIC"
    client_ttl        = 3600
    default_ttl       = 3600
    max_ttl           = 86400
    negative_caching  = true
    serve_while_stale = 86400
  }

  depends_on = [google_project_service.compute]
}

resource "google_compute_url_map" "frontend" {
  name            = "${local.name_prefix}-fe-urlmap"
  default_service = google_compute_backend_bucket.frontend.id

  depends_on = [google_project_service.compute]
}

resource "google_compute_managed_ssl_certificate" "frontend" {
  name = "${local.name_prefix}-fe-ssl"

  managed {
    domains = var.cdn_domain_names
  }

  lifecycle {
    create_before_destroy = true
  }

  depends_on = [google_project_service.compute]
}

resource "google_compute_target_https_proxy" "frontend" {
  name             = "${local.name_prefix}-fe-https-proxy"
  url_map          = google_compute_url_map.frontend.id
  ssl_certificates = [google_compute_managed_ssl_certificate.frontend.id]

  depends_on = [google_project_service.compute]
}

resource "google_compute_global_address" "frontend" {
  name = "${local.name_prefix}-fe-ip"

  depends_on = [google_project_service.compute]
}

resource "google_compute_global_forwarding_rule" "https" {
  name                  = "${local.name_prefix}-fe-https-fr"
  load_balancing_scheme = "EXTERNAL"
  ip_protocol           = "TCP"
  port_range            = "443"
  target                = google_compute_target_https_proxy.frontend.id
  ip_address            = google_compute_global_address.frontend.address
}

# ------------------------------------------------------------------------------
# Redirección HTTP → HTTPS (mismo IP global)
# ------------------------------------------------------------------------------

resource "google_compute_url_map" "http_redirect" {
  name = "${local.name_prefix}-fe-http-redirect"

  default_url_redirect {
    https_redirect         = true
    redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"
    strip_query              = false
  }

  depends_on = [google_project_service.compute]
}

resource "google_compute_target_http_proxy" "http_redirect" {
  name    = "${local.name_prefix}-fe-http-proxy"
  url_map = google_compute_url_map.http_redirect.id

  depends_on = [google_project_service.compute]
}

resource "google_compute_global_forwarding_rule" "http" {
  name                  = "${local.name_prefix}-fe-http-fr"
  load_balancing_scheme = "EXTERNAL"
  ip_protocol           = "TCP"
  port_range            = "80"
  target                = google_compute_target_http_proxy.http_redirect.id
  ip_address            = google_compute_global_address.frontend.address
}

# ------------------------------------------------------------------------------
# Salidas
# ------------------------------------------------------------------------------

output "bucket_name" {
  value       = google_storage_bucket.frontend.name
  description = "Nombre del bucket de Cloud Storage."
}

output "load_balancer_ip" {
  value       = google_compute_global_address.frontend.address
  description = "IP global del balanceador: registro DNS A para los dominios del certificado."
}

output "primary_https_url" {
  value       = length(var.cdn_domain_names) > 0 ? "https://${var.cdn_domain_names[0]}/" : null
  description = "URL HTTPS principal (primer dominio de cdn_domain_names)."
}

output "ssl_certificate_name" {
  value       = google_compute_managed_ssl_certificate.frontend.name
  description = "Nombre del certificado administrado; en consola verás PROVISIONING hasta que el DNS apunte al IP."
}

output "direct_storage_url" {
  value       = var.allow_public_bucket_read ? "https://storage.googleapis.com/${google_storage_bucket.frontend.name}/" : null
  description = "Solo si allow_public_bucket_read es true: prefijo público del bucket."
}
