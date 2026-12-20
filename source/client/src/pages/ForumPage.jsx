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
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">{forum.name}</h1>
            {forum.description && (
              <p className="text-sm text-gray-500 dark:text-gray-400">{forum.description}</p>
            )}
            {forum.tags?.length > 0 && (
              <div className="flex gap-1 mt-1">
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
    </div>
  );
}
