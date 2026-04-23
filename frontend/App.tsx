import React, { useState, useEffect, useCallback } from 'react';
import { TodoForm } from './components/TodoForm';
import { TodoItem } from './components/TodoItem';
import { Todo } from './types';
import { CheckCircle2, ListTodo } from 'lucide-react';

const STORAGE_KEY = 'serverless_smart_todos';

export default function App() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from local storage on mount (simulating fetching from a serverless DB)
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setTodos(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to parse stored todos", e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Save to local storage whenever todos change
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    }
  }, [todos, isLoaded]);

  const handleAddTodo = useCallback((text: string, priority: 'Low' | 'Medium' | 'High', category: string) => {
    const newTodo: Todo = {
      id: crypto.randomUUID(),
      text,
      completed: false,
      priority,
      category,
      createdAt: Date.now(),
    };
    setTodos(prev => [newTodo, ...prev]);
  }, []);

  const handleToggleTodo = useCallback((id: string) => {
    setTodos(prev => prev.map(todo => 
      todo.id === id ? { ...todo, completed: !todo.completed } : todo
    ));
  }, []);

  const handleDeleteTodo = useCallback((id: string) => {
    setTodos(prev => prev.filter(todo => todo.id !== id));
  }, []);

  const activeTodos = todos.filter(t => !t.completed);
  const completedTodos = todos.filter(t => t.completed);

  if (!isLoaded) return null;

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-2xl mx-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <ListTodo className="text-indigo-600" size={32} />
              Smart Tasks
            </h1>
            <p className="text-slate-500 mt-1">Serverless-ready, AI-powered organization.</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-indigo-600">{activeTodos.length}</div>
            <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Remaining</div>
          </div>
        </div>

        {/* Input Form */}
        <TodoForm onAdd={handleAddTodo} />

        {/* Task Lists */}
        <div className="space-y-8">
          {/* Active Tasks */}
          <div>
            {activeTodos.length > 0 ? (
              <div className="space-y-1">
                {activeTodos.map(todo => (
                  <TodoItem 
                    key={todo.id} 
                    todo={todo} 
                    onToggle={handleToggleTodo} 
                    onDelete={handleDeleteTodo} 
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-300">
                <CheckCircle2 className="mx-auto text-slate-300 mb-3" size={48} />
                <p className="text-slate-500 font-medium">All caught up!</p>
                <p className="text-sm text-slate-400 mt-1">Add a new task above.</p>
              </div>
            )}
          </div>

          {/* Completed Tasks */}
          {completedTodos.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4 px-2">
                Completed ({completedTodos.length})
              </h2>
              <div className="space-y-1">
                {completedTodos.map(todo => (
                  <TodoItem 
                    key={todo.id} 
                    todo={todo} 
                    onToggle={handleToggleTodo} 
                    onDelete={handleDeleteTodo} 
                  />
                ))}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
