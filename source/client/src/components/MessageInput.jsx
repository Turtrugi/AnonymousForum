import { useState, useRef } from 'react';

const MAX_UPLOAD_BYTES = parseInt(import.meta.env.VITE_MAX_UPLOAD_BYTES || '5242880', 10);

export default function MessageInput({ onSend, replyTo, onCancelReply }) {
  const [text, setText] = useState('');
  const fileRef = useRef(null);

  function submit() {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend({ content: trimmed, replyToId: replyTo?.id });
    setText('');
    onCancelReply?.();
  }

  function pickFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      alert('File exceeds the 5 MB limit.');
      e.target.value = '';
      return;
    }
    onSend({ file, replyToId: replyTo?.id });
    onCancelReply?.();
    e.target.value = '';
  }

  return (
    <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3">
      {replyTo && (
        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded px-2 py-1 mb-2">
          <span className="truncate">
            Replying to <b>{replyTo.authorName}</b>: {replyTo.content?.slice(0, 50) || replyTo.attachment?.filename}
          </span>
          <button onClick={onCancelReply} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 ml-2">✕</button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          onClick={() => fileRef.current?.click()}
          title="Attach a file"
          className="text-gray-400 hover:text-indigo-500 text-lg px-1"
        >
          📎
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={pickFile}
        />

        <input
          type="text"
          placeholder="Type a message… (/ai <question> to ask the AI)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className="flex-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-none px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
        />

        <button
          onClick={submit}
          className="bg-indigo-600 text-white px-4 py-2 rounded-none text-sm hover:bg-indigo-700 transition"
        >
          Send
        </button>
      </div>
    </div>
  );
}
