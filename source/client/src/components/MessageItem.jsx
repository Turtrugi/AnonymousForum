import { useState } from 'react';
import FileViewer from './FileViewer.jsx';

const API_URL = import.meta.env.VITE_API_URL || '';

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function MessageItem({ message, currentUserId, onEdit, onDelete, allMessages }) {
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content || '');
  const [showFile, setShowFile] = useState(false);

  const isOwn = message._ownToken === currentUserId;
  const parent = message.replyToId
    ? allMessages.find((m) => m.id === message.replyToId)
    : null;

  function saveEdit() {
    if (editContent.trim()) {
      onEdit(message.id, editContent.trim());
    }
    setEditing(false);
  }

  return (
    <div
      className={`group flex flex-col gap-0.5 ${message.replyToId ? 'pl-6 border-l-2 border-indigo-200' : ''}`}
    >
      {parent && (
        <p className="text-xs text-gray-400 italic truncate">
          ↩ {parent.authorName}: {parent.content?.slice(0, 60)}
          {(parent.content?.length ?? 0) > 60 ? '…' : ''}
        </p>
      )}

      <div
        className={`rounded-lg px-3 py-2 w-fit max-w-prose ${
          message.isAI
            ? 'bg-indigo-50 border border-indigo-200'
            : 'bg-white border border-gray-200'
        }`}
      >
        <div className="flex items-baseline gap-2 mb-0.5">
          {message.isAI && <span className="text-indigo-500 text-xs">🤖</span>}
          <span className="text-sm font-medium text-gray-900">{message.authorName}</span>
          <span className="text-xs text-gray-400">{formatTime(message.createdAt)}</span>
          {message.editedAt && (
            <span className="text-xs text-gray-400 italic">(edited)</span>
          )}
        </div>

        {editing ? (
          <div className="flex gap-2 items-end mt-1">
            <textarea
              autoFocus
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              rows={2}
              className="border rounded px-2 py-1 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button onClick={saveEdit} className="text-sm text-indigo-600 hover:underline">Save</button>
            <button onClick={() => setEditing(false)} className="text-sm text-gray-400 hover:underline">Cancel</button>
          </div>
        ) : (
          <>
            {message.content && (
              <p className="text-sm text-gray-800 whitespace-pre-wrap">{message.content}</p>
            )}
            {message.attachment && (
              <div className="mt-1">
                <button
                  onClick={() => setShowFile((v) => !v)}
                  className="text-sm text-indigo-600 hover:underline"
                >
                  📎 {message.attachment.filename}{' '}
                  <span className="text-xs text-gray-400">
                    ({Math.round(message.attachment.size / 1024)} KB)
                  </span>{' '}
                  — {showFile ? 'hide' : 'view'}
                </button>
                {showFile && (
                  <FileViewer attachment={message.attachment} />
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Action row — hidden until hover */}
      <div className="opacity-0 group-hover:opacity-100 transition flex gap-3 pl-1">
        <button
          onClick={() => onEdit && !message.attachment && setEditing(true)}
          className={`text-xs text-gray-400 hover:text-indigo-600 ${
            message.isAI || message.attachment ? 'invisible' : ''
          }`}
          title="Edit"
        >
          Edit
        </button>
        <button
          onClick={() => onDelete(message.id)}
          className={`text-xs text-gray-400 hover:text-red-500 ${message.isAI ? 'invisible' : ''}`}
          title="Delete"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
