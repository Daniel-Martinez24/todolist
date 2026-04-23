export interface Todo {
  id: string;
  text: string;
  completed: boolean;
  priority: 'Low' | 'Medium' | 'High';
  category: string;
  createdAt: number;
}

export interface SmartTaskResponse {
  text: string;
  priority: 'Low' | 'Medium' | 'High';
  category: string;
}
