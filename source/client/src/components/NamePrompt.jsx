import { useState } from 'react';

export default function NamePrompt({ onSave }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  function submit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a display name.');
      return;
    }
    onSave(trimmed);
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <form onSubmit={submit} className="bg-white border rounded-xl shadow-sm p-8 w-full max-w-sm space-y-4">
        <h1 className="text-xl font-bold text-gray-900">Welcome to AnonymousForum</h1>
        <p className="text-sm text-gray-500">
          Pick a display name to join the conversation. No account needed — the name is not unique.
        </p>
        <input
          autoFocus
          placeholder="Your display name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
        />
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button
          type="submit"
          className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 transition"
        >
          Enter the forum
        </button>
      </form>
    </div>
  );
}
