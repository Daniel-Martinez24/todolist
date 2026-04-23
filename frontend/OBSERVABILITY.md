# Observability Strategy for Serverless Todo App

As a DevOps engineer, ensuring visibility into a serverless application is critical. Since this application relies heavily on the client-side (React) and external APIs (Gemini), our observability strategy must cover the frontend user experience and API interactions.

## 1. Frontend Monitoring (Real User Monitoring - RUM)

To understand how users interact with the SPA and catch client-side errors:

### Recommended Tool: Datadog RUM or Sentry

**Implementation Steps (Conceptual):**

1.  **Account Setup:** Create an account with Datadog or Sentry.
2.  **Install SDK:** Add the respective SDK to the `importmap` in `index.html`.
3.  **Initialize in `index.tsx`:**
    ```javascript
    // Example Sentry Initialization
    import * as Sentry from "@sentry/react";

    Sentry.init({
      dsn: "YOUR_SENTRY_DSN",
      integrations: [
        new Sentry.BrowserTracing(),
        new Sentry.Replay(),
      ],
      tracesSampleRate: 1.0,
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1.0,
    });
    ```
4.  **What to Monitor:**
    *   **JavaScript Errors:** Unhandled exceptions in React components.
    *   **Performance Metrics:** Core Web Vitals (LCP, FID, CLS).
    *   **User Journeys:** Track clicks on the "Smart Add" button to see adoption rates.

## 2. API & Third-Party Observability (Gemini API)

Since the "Smart Add" feature relies on the Gemini API, we need to monitor its performance and failure rates.

**Implementation Steps:**

1.  **Custom Instrumentation in `geminiService.ts`:**
    Wrap the API call to measure latency and catch specific errors.
    ```typescript
    // Conceptual addition to geminiService.ts
    const startTime = performance.now();
    try {
      const response = await ai.models.generateContent({...});
      const duration = performance.now() - startTime;
      // Send metric to monitoring tool: trackMetric('gemini_api_latency', duration);
      return JSON.parse(response.text);
    } catch (error) {
      // Send error to monitoring tool: captureException(error, { tags: { service: 'gemini' } });
      throw error;
    }
    ```
2.  **Alerting:** Set up alerts if the Gemini API error rate exceeds a threshold (e.g., > 5% over 5 minutes) or if latency spikes.

## 3. Infrastructure Observability (AWS CloudFront & S3)

If deployed using the provided Terraform code, monitor the AWS infrastructure.

**Implementation Steps:**

1.  **CloudFront Standard Logs:** Enable standard logging in the CloudFront distribution settings via Terraform to send logs to an S3 bucket.
2.  **CloudWatch Metrics:** Monitor default CloudFront metrics in AWS CloudWatch:
    *   `Requests`: Total number of viewer requests.
    *   `4xxErrorRate` / `5xxErrorRate`: To detect issues with missing assets or origin failures.
    *   `BytesDownloaded`: To monitor bandwidth costs.
3.  **Alarms:** Create CloudWatch Alarms for high `5xxErrorRate` on CloudFront.

## 4. Business Logic Observability

Track metrics that matter to the business value of the app.

*   **Metric:** Number of tasks created manually vs. via "Smart Add".
*   **Metric:** Average number of active tasks per user session.
*   **Implementation:** Use a lightweight analytics tool (like Mixpanel or Google Analytics) or custom events in Datadog/Sentry to track these specific actions within the React components.
