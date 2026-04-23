import React, { useState } from 'react';
import { Plus, Sparkles, Loader2 } from 'lucide-react';
import { parseSmartTask } from '../services/geminiService';
import { SmartTaskResponse } from '../types';

interface TodoFormProps {
  onAdd: (text: string, priority: 'Low' | 'Medium' | 'High', category: string) => void;
}

export const TodoForm: React.FC<TodoFormProps> = ({ onAdd }) => {
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    
    // Default manual add
    onAdd(input.trim(), 'Medium', 'General');
    setInput('');
    setError(null);
  };

  const handleSmartAdd = async () => {
    if (!input.trim()) return;
    
    setIsProcessing(true);
    setError(null);
    
    try {
      const parsedTask: SmartTaskResponse = await parseSmartTask(input);
      onAdd(parsedTask.text, parsedTask.priority, parsedTask.category);
      setInput('');
    } catch (err) {
      setError("Could not parse task. Try manual add or rephrase.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="mb-8">
      <form onSubmit={handleSubmit} className="relative flex items-center">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g., Buy milk tomorrow (High priority)"
          className="w-full pl-4 pr-32 py-4 bg-white border border-slate-200 rounded-2xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-slate-700 placeholder-slate-400 text-lg transition-all"
          disabled={isProcessing}
        />
        
        <div className="absolute right-2 flex gap-2">
          <button
            type="button"
            onClick={handleSmartAdd}
            disabled={isProcessing || !input.trim()}
            className="flex items-center justify-center p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Smart Add (AI)"
          >
            {isProcessing ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
          </button>
          <button
            type="submit"
            disabled={isProcessing || !input.trim()}
            className="flex items-center justify-center p-2 text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Manual Add"
          >
            <Plus size={20} />
          </button>
        </div>
      </form>
      {error && <p className="mt-2 text-sm text-red-500 px-2">{error}</p>}
    </div>
  );
};
