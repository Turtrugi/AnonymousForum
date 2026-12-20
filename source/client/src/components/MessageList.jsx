import { useEffect, useRef } from 'react';
import MessageItem from './MessageItem.jsx';

export default function MessageList({ messages, currentUserId, aiThinking, onEdit, onDelete, onReply, onReact }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiThinking]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
      {messages.map((msg) => (
        <MessageItem
          key={msg.id}
          message={msg}
          isOwn={msg._isOwn === true}
          currentUserId={currentUserId}
          onEdit={onEdit}
          onDelete={onDelete}
          onReply={onReply}
          onReact={onReact}
          allMessages={messages}
        />
      ))}
      {aiThinking && (
        <div className="flex items-center gap-2 px-3 py-2 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-700 rounded-lg w-fit">
          <span className="text-sm text-indigo-600 dark:text-indigo-400 italic">AI is thinking…</span>
          <span className="animate-bounce text-indigo-500 dark:text-indigo-400">●</span>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}
