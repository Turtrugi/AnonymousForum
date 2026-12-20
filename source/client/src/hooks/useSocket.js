import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

let socket;

function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, { autoConnect: false });
  }
  return socket;
}

export function useSocket(forumId, handlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const s = getSocket();

    if (!s.connected) s.connect();

    s.emit('join_forum', { forumId });

    const { onNewMessage, onEditMessage, onDeleteMessage, onReaction, onAiThinking, onAiDone, onForumDeleted, onForumUpdated } =
      handlersRef.current;

    if (onNewMessage) s.on('message:new', onNewMessage);
    if (onEditMessage) s.on('message:edit', onEditMessage);
    if (onDeleteMessage) s.on('message:delete', onDeleteMessage);
    if (onReaction) s.on('message:reaction', onReaction);
    if (onAiThinking) s.on('ai:thinking', onAiThinking);
    if (onAiDone) s.on('ai:done', onAiDone);
    if (onForumDeleted) s.on('forum:deleted', onForumDeleted);
    if (onForumUpdated) s.on('forum:updated', onForumUpdated);

    return () => {
      s.emit('leave_forum', { forumId });
      s.off('message:new', onNewMessage);
      s.off('message:edit', onEditMessage);
      s.off('message:delete', onDeleteMessage);
      s.off('message:reaction', onReaction);
      s.off('ai:thinking', onAiThinking);
      s.off('ai:done', onAiDone);
      s.off('forum:deleted', onForumDeleted);
      s.off('forum:updated', onForumUpdated);
    };
  }, [forumId]);
}
