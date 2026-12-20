import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useIdentity } from '../hooks/useIdentity.js';
import { useTheme } from '../hooks/useTheme.js';
import ForumCard from '../components/ForumCard.jsx';
import NamePrompt from '../components/NamePrompt.jsx';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

const API_URL = import.meta.env.VITE_API_URL || '';

export default function HomePage() {
  const { userId, displayName, saveName } = useIdentity();
  const { isDark, toggleTheme } = useTheme();
  const [forums, setForums] = useState([]);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTags, setNewTags] = useState('');
  const [nameInput, setNameInput] = useState(displayName);
  const [nameSaved, setNameSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [aiSearchActive, setAiSearchActive] = useState(false);
  const [aiSearching, setAiSearching] = useState(false);
  const [aiError, setAiError] = useState(null);
  const navigate = useNavigate();

  function sortForums(list) {
    const welcome = list.filter((f) => f.name.toLowerCase() === 'welcome');
    const rest = list
      .filter((f) => f.name.toLowerCase() !== 'welcome')
      .sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));
    return [...welcome, ...rest];
  }

  // Normal debounced search — only runs when AI mode is not active
  useEffect(() => {
    if (aiSearchActive) return;
    const timer = setTimeout(() => {
      fetch(`${API_URL}/api/forums?search=${encodeURIComponent(search)}`)
        .then((r) => r.json())
        .then((data) => setForums(sortForums(data)))
        .catch(console.error)
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, aiSearchActive]);

  async function runAiSearch() {
    if (!search.trim()) return;
    setAiSearching(true);
    setAiError(null);
    setAiSearchActive(true);
    try {
      const res = await fetch(`${API_URL}/api/forums/ai-search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: search.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI search failed');
        setAiSearchActive(false);
        return;
      }
      // Preserve the order the AI returned — don't re-sort by activity
      setForums(data.forums);
    } catch (err) {
      setAiError('Network error: ' + err.message);
      setAiSearchActive(false);
    } finally {
      setAiSearching(false);
    }
  }

  function clearAiSearch() {
    setAiSearchActive(false);
    setAiError(null);
    // Refetch the normal (non-AI) list explicitly — setting state to the same
    // value would not re-run the debounced search effect.
    fetch(`${API_URL}/api/forums?search=${encodeURIComponent(search)}`)
      .then((r) => r.json())
      .then((data) => setForums(sortForums(data)))
      .catch(console.error);
  }

  // Listen for forums created by other clients
  useEffect(() => {
    const socket = io(SOCKET_URL, { autoConnect: true });
    socket.on('forum:new', (forum) => {
      setForums((prev) => {
        // Avoid duplicates (the creator already adds it optimistically)
        if (prev.some((f) => f.id === forum.id)) return prev;
        return sortForums([...prev, forum]);
      });
    });
    return () => {
      socket.off('forum:new');
      socket.disconnect();
    };
  }, []);

  function handleRename(e) {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    saveName(trimmed);
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 2000);
  }

  async function createForum(e) {
    e.preventDefault();
    const tags = newTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    try {
      const res = await fetch(`${API_URL}/api/forums`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, description: newDesc, tags, creatorToken: userId }),
      });
      const forum = await res.json();
      if (!res.ok) {
        alert(forum.error || 'Failed to create forum');
        return;
      }
      // Optimistically prepend to list so it's visible if the user returns home
      setForums((prev) => [forum, ...prev]);
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      setNewTags('');
      navigate(`/forum/${forum.id}`);
    } catch (err) {
      alert('Network error: ' + err.message);
    }
  }

  if (!displayName) return <NamePrompt onSave={saveName} />;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-black">
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">AnonymousForum</h1>
        <form onSubmit={handleRename} className="flex items-center gap-2">
          <span className="text-sm text-gray-500 dark:text-gray-400 hidden sm:block">
            Chatting as <span className="font-medium text-gray-700 dark:text-gray-300">{displayName}</span>
          </span>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Your display name"
            className="border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-none px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 w-36"
          />
          <button
            type="submit"
            className="text-sm bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-3 py-1.5 rounded-none transition"
          >
            {nameSaved ? '✓ Saved' : 'Rename'}
          </button>
        </form>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6">
        {/* Search row */}
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            placeholder="Search forums by name or tag…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (aiSearchActive) {
                setAiSearchActive(false);
                setAiError(null);
              }
            }}
            className="flex-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
          <button
            onClick={runAiSearch}
            disabled={aiSearching || !search.trim()}
            title="Use AI to find the most relevant forums"
            className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2 rounded-lg transition whitespace-nowrap"
          >
            {aiSearching ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
                Searching…
              </>
            ) : (
              <>
                <span>✦</span> AI Search
              </>
            )}
          </button>
        </div>

        {/* AI search status banner */}
        {aiError && (
          <p className="text-red-500 dark:text-red-400 text-sm mb-4">{aiError}</p>
        )}
        {aiSearchActive && !aiError && (
          <div className="flex items-center gap-2 mb-4 text-sm text-violet-700 dark:text-violet-400">
            <span>✦ Showing AI-selected results for <strong>"{search}"</strong></span>
            <button
              onClick={clearAiSearch}
              className="ml-auto text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 underline"
            >
              Clear
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-gray-500 dark:text-gray-400 text-center">Loading…</p>
        ) : forums.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 text-center">No forums found. Create one!</p>
        ) : (
          <div className="space-y-4">
            {forums.map((forum) => (
              <ForumCard key={forum.id} forum={forum} />
            ))}
          </div>
        )}
      </main>

      {/* Dark mode toggle — bottom left */}
      <button
        onClick={toggleTheme}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed bottom-6 left-6 z-40 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 w-11 h-11 rounded-full shadow-lg transition flex items-center justify-center text-lg"
        aria-label="Toggle dark mode"
      >
        {isDark ? '☀️' : '🌙'}
      </button>

      {/* Floating create button — bottom right */}
      <button
        onClick={() => setShowCreate(true)}
        className="fixed bottom-6 right-6 z-40 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-5 py-3 rounded-none shadow-lg transition flex items-center gap-2"
      >
        <span className="text-lg leading-none">+</span> Create Forum
      </button>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <form
            onSubmit={createForum}
            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl p-6 w-full max-w-md space-y-4"
          >
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Create a Forum</h2>
            <input
              required
              placeholder="Forum name *"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <textarea
              placeholder="Description (optional)"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={3}
              className="w-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              placeholder="Tags (comma-separated, optional)"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-none border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-indigo-600 text-white px-4 py-2 rounded-none hover:bg-indigo-700 transition"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
