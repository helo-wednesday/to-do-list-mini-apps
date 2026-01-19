
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Todo, Priority, Category, SubTask } from './types';
import { getSmartBreakdown, getProductivityInsight } from './services/geminiService';
import TodoItem from './components/TodoItem';

const App: React.FC = () => {
  const [todos, setTodos] = useState<Todo[]>(() => {
    const saved = localStorage.getItem('smartdo-tasks');
    return saved ? JSON.parse(saved) : [];
  });
  const [inputValue, setInputValue] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [isBreakingDown, setIsBreakingDown] = useState<string | null>(null);
  const [insight, setInsight] = useState<{ quote: string; tip: string } | null>(null);
  const [isLoadingInsight, setIsLoadingInsight] = useState(false);

  // Persistence
  useEffect(() => {
    localStorage.setItem('smartdo-tasks', JSON.stringify(todos));
  }, [todos]);

  // Initial Motivation
  useEffect(() => {
    const fetchInsight = async () => {
      setIsLoadingInsight(true);
      const activeTasks = todos.filter(t => !t.completed).map(t => t.text);
      const data = await getProductivityInsight(activeTasks);
      setInsight(data);
      setIsLoadingInsight(false);
    };
    fetchInsight();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const newTodo: Todo = {
      id: crypto.randomUUID(),
      text: inputValue,
      completed: false,
      priority: Priority.MEDIUM,
      category: Category.OTHER,
      createdAt: Date.now(),
      subTasks: []
    };

    setTodos([newTodo, ...todos]);
    setInputValue('');
  };

  const toggleTodo = (id: string) => {
    setTodos(todos.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const deleteTodo = (id: string) => {
    setTodos(todos.filter(t => t.id !== id));
  };

  const toggleSubTask = (todoId: string, subId: string) => {
    setTodos(todos.map(t => {
      if (t.id === todoId && t.subTasks) {
        return {
          ...t,
          subTasks: t.subTasks.map(s => s.id === subId ? { ...s, completed: !s.completed } : s)
        };
      }
      return t;
    }));
  };

  const handleBreakdown = async (id: string) => {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;

    setIsBreakingDown(id);
    const breakdown = await getSmartBreakdown(todo.text);
    
    if (breakdown) {
      setTodos(todos.map(t => {
        if (t.id === id) {
          return {
            ...t,
            priority: breakdown.suggestedPriority as Priority,
            category: breakdown.suggestedCategory as Category,
            aiBreakdown: true,
            subTasks: breakdown.subtasks.map((st: string) => ({
              id: crypto.randomUUID(),
              text: st,
              completed: false
            }))
          };
        }
        return t;
      }));
    }
    setIsBreakingDown(null);
  };

  const filteredTodos = useMemo(() => {
    switch (filter) {
      case 'active': return todos.filter(t => !t.completed);
      case 'completed': return todos.filter(t => t.completed);
      default: return todos;
    }
  }, [todos, filter]);

  const stats = {
    total: todos.length,
    completed: todos.filter(t => t.completed).length,
    active: todos.filter(t => !t.completed).length,
    progress: todos.length === 0 ? 0 : Math.round((todos.filter(t => t.completed).length / todos.length) * 100)
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
              <i className="fas fa-check-double text-sm"></i>
            </div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight">SmartDo</h1>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400 font-medium uppercase tracking-widest">Progress</p>
            <p className="text-lg font-bold text-indigo-600">{stats.progress}%</p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 mt-8">
        {/* Insight Section */}
        {insight && (
          <div className="bg-indigo-600 rounded-2xl p-6 mb-8 text-white shadow-xl shadow-indigo-100 relative overflow-hidden">
            <div className="relative z-10">
              <p className="italic text-lg font-light mb-4 opacity-90 leading-relaxed">"{insight.quote}"</p>
              <div className="flex items-center gap-3 bg-white/10 rounded-xl p-3 backdrop-blur-sm">
                <i className="fas fa-lightbulb text-yellow-300"></i>
                <p className="text-sm font-medium">{insight.tip}</p>
              </div>
            </div>
            <div className="absolute top-[-20%] right-[-10%] w-48 h-48 bg-white/10 rounded-full blur-3xl"></div>
          </div>
        )}

        {/* Task Input */}
        <form onSubmit={addTodo} className="mb-8">
          <div className="relative group">
            <input 
              type="text" 
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="What needs to be done?"
              className="w-full bg-white border border-slate-200 rounded-2xl py-4 pl-6 pr-16 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
            <button 
              type="submit"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center hover:bg-slate-800 transition-colors"
            >
              <i className="fas fa-plus"></i>
            </button>
          </div>
        </form>

        {/* Filters & Stats */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm self-start">
            <button 
              onClick={() => setFilter('all')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${filter === 'all' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
            >
              All
            </button>
            <button 
              onClick={() => setFilter('active')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${filter === 'active' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Active
            </button>
            <button 
              onClick={() => setFilter('completed')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${filter === 'completed' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Done
            </button>
          </div>
          <p className="text-sm text-slate-400 font-medium">{stats.active} tasks left today</p>
        </div>

        {/* List */}
        <div className="space-y-3">
          {filteredTodos.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-200">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300">
                <i className="fas fa-layer-group text-2xl"></i>
              </div>
              <h3 className="text-slate-800 font-bold mb-1">No tasks found</h3>
              <p className="text-slate-400 text-sm">Create a task to get started on your day!</p>
            </div>
          ) : (
            filteredTodos.map(todo => (
              <TodoItem 
                key={todo.id} 
                todo={todo}
                onToggle={toggleTodo}
                onDelete={deleteTodo}
                onToggleSubTask={toggleSubTask}
                onBreakdown={handleBreakdown}
                isBreakingDown={isBreakingDown === todo.id}
              />
            ))
          )}
        </div>
      </main>

      {/* Floating Action Hint */}
      {stats.active > 3 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-20">
          <div className="bg-slate-900 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-bounce">
            <i className="fas fa-wand-magic-sparkles text-indigo-400"></i>
            <span className="text-sm font-medium whitespace-nowrap">Use AI to breakdown complex tasks!</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
