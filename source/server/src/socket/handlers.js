export function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    socket.on('join_forum', ({ forumId }) => {
      socket.join(forumId);
    });

    socket.on('leave_forum', ({ forumId }) => {
      socket.leave(forumId);
    });
  });
}
