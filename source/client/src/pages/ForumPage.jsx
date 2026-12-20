import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useIdentity } from '../hooks/useIdentity.js';
import { useSocket } from '../hooks/useSocket.js';
import MessageList from '../components/MessageList.jsx';
import MessageInput from '../components/MessageInput.jsx';
import NamePrompt from '../components/NamePrompt.jsx';

const API_URL = import.meta.env.VITE_API_URL || '';

export default function ForumPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userId, displayName, saveName } = useIdentity();
  const [forum, setForum] = useState(null);
  const [messages, setMessages] = useState([]);
  const [aiThinking, setAiThinking] = useState(false);
  const [deletedNotice, setDeletedNotice] = useState(false);
  const [loading, setLoading] = useState(true);
  const [replyTo, setReplyTo] = useState(null);
  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/api/forums/${id}`, {
        headers: { 'x-viewer-token': userId },
      })
      .then((r) => r.json())
      .then((data) => {
        setForum(data);
        setMessages(data.messages || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  useSocket(id, {
    onNewMessage: (msg) => setMessages((prev) =>
      prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
    ),
    onEditMessage: ({ id: msgId, content, editedAt }) =>
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, content, editedAt } : m))
      ),
    onDeleteMessage: ({ id: msgId }) =>
      setMessages((prev) => prev.filter((m) => m.id !== msgId)),
    onReaction: ({ messageId, reactions: newCounts }) =>
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          // Merge incoming counts with existing selfReacted flags (preserve my own reactions)
          const existing = m.reactions || [];
          const merged = newCounts.map(({ emoji, count }) => {
            const prior = existing.find((r) => r.emoji === emoji);
            return { emoji, count, selfReacted: prior?.selfReacted ?? false };
          });
          return { ...m, reactions: merged };
        })
      ),
    onAiThinking: () => setAiThinking(true),
    onAiDone: (msg) => {
      setAiThinking(false);
      if (msg) setMessages((prev) => [...prev, msg]);
    },
    onForumDeleted: ({ forumId }) => {
      if (forumId === id) {
        setDeletedNotice(true);
        setTimeout(() => navigate('/'), 3000);
      }
    },
    onForumUpdated: ({ id: forumId, name, description, tags }) => {
      if (forumId !== id) return;
      setForum((prev) => (prev ? { ...prev, name, description, tags } : prev));
    },
  });

  async function sendMessage({ content, file, replyToId }) {
    const formData = new FormData();
    formData.append('authorName', displayName);
    formData.append('authorToken', userId);
    if (content) formData.append('content', content);
    if (replyToId) formData.append('replyToId', replyToId);
    if (file) formData.append('file', file);

    const res = await fetch(`${API_URL}/api/forums/${id}/messages`, {
      method: 'POST',
      body: formData,
    });
    const newMsg = await res.json();
    // Upsert the message from the POST response (_isOwn: true). The socket
    // broadcast may have already added a copy with _isOwn: false — replace it.
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === newMsg.id);
      if (idx === -1) return [...prev, newMsg];
      const next = [...prev];
      next[idx] = newMsg;
      return next;
    });
  }

  async function editMessage(msgId, content) {
    await fetch(`${API_URL}/api/messages/${msgId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorToken: userId, content }),
    });
  }

  async function deleteMessage(msgId) {
    await fetch(`${API_URL}/api/messages/${msgId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorToken: userId }),
    });
  }

  async function reactToMessage(msgId, emoji) {
    const res = await fetch(`${API_URL}/api/messages/${msgId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorToken: userId, emoji }),
    });
    const { reactions } = await res.json();
    // Apply the server-computed reaction summary (selfReacted included) directly.
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, reactions } : m))
    );
  }

  function openEditModal() {
    setEditName(forum.name);
    setEditDesc(forum.description || '');
    setEditTags(forum.tags?.map((t) => t.name).join(', ') || '');
    setShowEdit(true);
  }

  async function saveForumEdit(e) {
    e.preventDefault();
    const tags = editTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    setEditSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/forums/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName, description: editDesc, tags, creatorToken: userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to update forum');
        return;
      }
      setForum((prev) => ({ ...prev, name: data.name, description: data.description, tags: data.tags }));
      setShowEdit(false);
    } catch (err) {
      alert('Network error: ' + err.message);
    } finally {
      setEditSaving(false);
    }
  }

  if (!displayName) return <NamePrompt onSave={saveName} />;
  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-black text-gray-700 dark:text-gray-300">
      Loading…
    </div>
  );
  if (!forum) return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-black text-red-500">
      Forum not found.
    </div>
  );

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-black">
      {deletedNotice && (
        <div className="bg-red-500 text-white text-center py-2 px-4 text-sm">
          This forum has been deleted due to inactivity. Redirecting…
        </div>
      )}

      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-none transition"
          >
            ← Back
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100 truncate">{forum.name}</h1>
              {forum._isCreator && (
                <button
                  onClick={openEditModal}
                  title="Edit forum details"
                  className="flex-shrink-0 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                  aria-label="Edit forum"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                    <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
                  </svg>
                </button>
              )}
            </div>
            {forum.description && (
              <p className="text-sm text-gray-500 dark:text-gray-400">{forum.description}</p>
            )}
            {forum.tags?.length > 0 && (
              <div className="flex gap-1 mt-1 flex-wrap">
                {forum.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="text-xs bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full"
                  >
                    {tag.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <MessageList
        messages={messages}
        currentUserId={userId}
        aiThinking={aiThinking}
        onEdit={editMessage}
        onDelete={deleteMessage}
        onReply={setReplyTo}
        onReact={reactToMessage}
      />

      <MessageInput
        onSend={sendMessage}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
      />

      {showEdit && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <form
            onSubmit={saveForumEdit}
            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl p-6 w-full max-w-md space-y-4"
          >
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Edit Forum</h2>
            <input
              required
              placeholder="Forum name *"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <textarea
              placeholder="Description (optional)"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              rows={3}
              className="w-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              placeholder="Tags (comma-separated, optional)"
              value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowEdit(false)}
                className="px-4 py-2 rounded-none border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="bg-indigo-600 text-white px-4 py-2 rounded-none hover:bg-indigo-700 disabled:opacity-50 transition"
              >
                {editSaving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
