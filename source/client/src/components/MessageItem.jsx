import { useState } from 'react';
import FileViewer from './FileViewer.jsx';

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function MessageItem({ message, isOwn, onEdit, onDelete, onReply, allMessages }) {
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content || '');
  const [showFile, setShowFile] = useState(false);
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
    <div className={`group flex flex-col gap-0.5 ${message.replyToId ? 'pl-6 border-l-2 border-indigo-200 dark:border-indigo-700' : ''}`}>
      {parent && (
        <p className="text-xs text-gray-400 dark:text-gray-500 italic truncate">
          ↩ {parent.authorName}: {parent.content?.slice(0, 60) || parent.attachment?.filename || '(attachment)'}
          {(parent.content?.length ?? 0) > 60 ? '…' : ''}
        </p>
      )}

      <div className="flex items-center gap-1 w-fit max-w-full">
        <div
          className={`rounded-lg px-3 py-2 w-fit max-w-prose ${
            message.isAI
              ? 'bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-700'
              : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700'
          }`}
        >
          <div className="flex items-baseline gap-2 mb-0.5">
            {message.isAI && <span className="text-indigo-500 text-xs">🤖</span>}
            <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{message.authorName}</span>
            <span className="text-xs text-gray-400 dark:text-gray-500">{formatTime(message.createdAt)}</span>
            {message.editedAt && (
              <span className="text-xs text-gray-400 dark:text-gray-500 italic">(edited)</span>
            )}
          </div>

          {editing ? (
            <div className="flex gap-2 items-end mt-1">
              <textarea
                autoFocus
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={2}
                className="border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded px-2 py-1 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <button onClick={saveEdit} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline">Save</button>
              <button onClick={() => setEditing(false)} className="text-sm text-gray-400 hover:underline">Cancel</button>
            </div>
          ) : (
            <>
              {message.content && (
                <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap">{message.content}</p>
              )}
              {message.attachment && (
                <div className="mt-1">
                  <div className="flex items-center justify-between gap-2">
                    {message.attachment.mimeType.startsWith('image/') ? (
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        📎 {message.attachment.filename}{' '}
                        <span className="text-xs text-gray-400 dark:text-gray-500">
                          ({Math.round(message.attachment.size / 1024)} KB)
                        </span>
                      </span>
                    ) : (
                      <button
                        onClick={() => setShowFile((v) => !v)}
                        className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        📎 {message.attachment.filename}{' '}
                        <span className="text-xs text-gray-400 dark:text-gray-500">
                          ({Math.round(message.attachment.size / 1024)} KB)
                        </span>{' '}
                        — {showFile ? 'hide' : 'view'}
                      </button>
                    )}
                    <a
                      href={`/api/files/${message.attachment.id}`}
                      download={message.attachment.filename}
                      className="ml-2 text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-gray-300 dark:border-gray-600 rounded px-1.5 py-0.5 leading-tight"
                      title="Download file"
                    >
                      ⬇ Download
                    </a>
                  </div>
                  {showFile && !message.attachment.mimeType.startsWith('image/') && (
                    <FileViewer attachment={message.attachment} />
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Actions — appear to the right of the card on hover */}
        <div className="opacity-0 group-hover:opacity-100 transition flex items-center gap-2 self-center">
          <button
            onClick={() => onReply?.(message)}
            className="text-xs text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400"
            title="Reply"
          >
            ↩
          </button>
          {isOwn && !message.isAI && (
            <>
              {!message.attachment && (
                <button
                  onClick={() => onEdit && setEditing(true)}
                  className="text-xs text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                  title="Edit"
                >
                  ✎
                </button>
              )}
              <button
                onClick={() => onDelete(message.id)}
                className="text-xs text-gray-400 hover:text-red-500 dark:hover:text-red-400"
                title="Delete"
              >
                ✕
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
