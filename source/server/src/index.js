import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { registerSocketHandlers } from './socket/handlers.js';
import forumsRouter from './routes/forums.js';
import messagesRouter from './routes/messages.js';
import filesRouter from './routes/files.js';
import { startCleanupJob } from './cleanup.js';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
});

app.use(cors());
app.set('io', io);
app.use(express.json());

app.use('/api/forums', forumsRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/files', filesRouter);

registerSocketHandlers(io);
startCleanupJob(io);

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
