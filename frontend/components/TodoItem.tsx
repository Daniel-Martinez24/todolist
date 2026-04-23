import React from 'react';
import { Check, Trash2, Clock } from 'lucide-react';
import { Todo } from '../types';

interface TodoItemProps {
  todo: Todo;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

const priorityColors = {
  Low: 'bg-blue-100 text-blue-800 border-blue-200',
  Medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  High: 'bg-red-100 text-red-800 border-red-200',
};

export const TodoItem: React.FC<TodoItemProps> = ({ todo, onToggle, onDelete }) => {
  return (
    <div className={`group flex items-center justify-between p-4 mb-3 bg-white rounded-xl border shadow-sm transition-all duration-200 hover:shadow-md ${todo.completed ? 'opacity-60 bg-slate-50' : 'border-slate-200'}`}>
      <div className="flex items-center flex-1 gap-4">
        <button
          onClick={() => onToggle(todo.id)}
          className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
            todo.completed
              ? 'bg-indigo-500 border-indigo-500 text-white'
              : 'border-slate-300 hover:border-indigo-400'
          }`}
          aria-label={todo.completed ? "Mark as incomplete" : "Mark as complete"}
        >
          {todo.completed && <Check size={14} strokeWidth={3} />}
        </button>
        
        <div className="flex flex-col">
          <span className={`text-lg font-medium transition-all ${todo.completed ? 'line-through text-slate-500' : 'text-slate-800'}`}>
            {todo.text}
          </span>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${priorityColors[todo.priority]}`}>
              {todo.priority}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {todo.category}
            </span>
          </div>
        </div>
      </div>

      <button
        onClick={() => onDelete(todo.id)}
        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
        aria-label="Delete task"
      >
        <Trash2 size={18} />
      </button>
    </div>
  );
};
