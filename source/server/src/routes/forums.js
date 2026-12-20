import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { triggerAiResponse, aiSearchForums } from '../services/ai.js';
import { summarizeReactions } from './messages.js';

const router = Router();
const prisma = new PrismaClient();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');

const ALLOWED_MIME_TYPES = new Set([
  'application/json',
  'application/xml',
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
]);

const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_UPLOAD_BYTES || '5242880', 10) },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype.startsWith('text/') ||
      ALLOWED_MIME_TYPES.has(file.mimetype)
    ) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

// GET /api/forums
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    const viewerToken = req.headers['x-viewer-token'];
    const forums = await prisma.forum.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { tags: { some: { name: { contains: search, mode: 'insensitive' } } } },
            ],
          }
        : undefined,
      include: {
        tags: true,
        _count: { select: { messages: true } },
      },
      orderBy: { lastActivityAt: 'desc' },
    });
    // Strip creatorToken; annotate _isCreator for the viewer
    const safe = forums.map(({ creatorToken, ...f }) => ({
      ...f,
      _isCreator: viewerToken ? creatorToken === viewerToken : false,
    }));
    res.json(safe);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/forums
router.post('/', async (req, res) => {
  try {
    const { name, description, tags, creatorToken } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });

    const forum = await prisma.forum.create({
      data: {
        name,
        description,
        creatorToken: creatorToken || null,
        tags: tags?.length
          ? {
              connectOrCreate: tags.map((t) => ({
                where: { name: t },
                create: { name: t },
              })),
            }
          : undefined,
      },
      include: { tags: true, _count: { select: { messages: true } } },
    });

    // Broadcast new forum to all connected clients (strip creatorToken)
    const io = req.app.get('io');
    const { creatorToken: _ct, ...safeForum } = forum;
    io?.emit('forum:new', safeForum);

    // Return _isCreator: true to the creating client
    res.status(201).json({ ...safeForum, _isCreator: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/forums/:id — update forum name/description/tags (creator only)
router.patch('/:id', async (req, res) => {
  try {
    const { name, description, tags, creatorToken } = req.body;
    if (!creatorToken) return res.status(400).json({ error: 'creatorToken is required' });

    const forum = await prisma.forum.findUnique({ where: { id: req.params.id } });
    if (!forum) return res.status(404).json({ error: 'Forum not found' });
    if (forum.creatorToken !== creatorToken) return res.status(403).json({ error: 'Not authorised' });

    const updated = await prisma.forum.update({
      where: { id: req.params.id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(tags !== undefined && {
          tags: {
            set: [],
            connectOrCreate: tags.map((t) => ({
              where: { name: t },
              create: { name: t },
            })),
          },
        }),
      },
      include: { tags: true, _count: { select: { messages: true } } },
    });

    // Broadcast the update to everyone in the forum room (no tokens included)
    const io = req.app.get('io');
    io?.to(req.params.id).emit('forum:updated', {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      tags: updated.tags,
    });

    // Strip creatorToken; return _isCreator to the editing client
    const { creatorToken: _ct2, ...safeUpdated } = updated;
    res.json({ ...safeUpdated, _isCreator: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/forums/ai-search — AI-powered semantic forum search
// Body: { query: "natural language description of what you're looking for" }
// Returns: { forumIds: [...], forums: [...] }
router.post('/ai-search', async (req, res) => {
  try {
    const { query } = req.body || {};
    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'query is required' });
    }

    if (!process.env.OPENROUTER_API_KEY) {
      return res.status(503).json({ error: 'AI search is not configured (missing OPENROUTER_API_KEY)' });
    }

    const forumIds = await aiSearchForums(query.trim(), prisma);

    let forums = [];
    if (forumIds.length) {
      const found = await prisma.forum.findMany({
        where: { id: { in: forumIds } },
        include: { tags: true, _count: { select: { messages: true } } },
      });
      // Preserve the ordering the AI returned (most relevant first)
      const byId = new Map(found.map((f) => [f.id, f]));
      // Strip creatorToken before sending to clients
      forums = forumIds.map((id) => byId.get(id)).filter(Boolean).map(({ creatorToken, ...f }) => f);
    }

    res.json({ forumIds, forums });
  } catch (err) {
    console.error('AI forum search error:', err.message);
    res.status(500).json({ error: 'AI search failed' });
  }
});

// GET /api/forums/:id
router.get('/:id', async (req, res) => {
  try {
    const forum = await prisma.forum.findUnique({
      where: { id: req.params.id },
      include: {
        tags: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          include: {
            attachment: true,
            reactions: { select: { emoji: true, authorToken: true } },
          },
        },
      },
    });
    if (!forum) return res.status(404).json({ error: 'Forum not found' });

    // Strip authorToken from messages before sending; annotate ownership and reactions for the viewer
    const viewerToken = req.headers['x-viewer-token'];
    const { creatorToken, ...forumMeta } = forum;
    forumMeta._isCreator = viewerToken ? creatorToken === viewerToken : false;
    forumMeta.messages = forum.messages.map(({ authorToken, reactions: reactionRows, ...m }) => ({
      ...m,
      _isOwn: viewerToken ? authorToken === viewerToken : false,
      reactions: summarizeReactions(reactionRows || [], viewerToken),
    }));
    res.json(forumMeta);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/forums/:id/messages
router.post('/:id/messages', upload.single('file'), async (req, res) => {
  try {
    const { authorName, authorToken, content, replyToId } = req.body;
    if (!authorName || !authorToken) {
      return res.status(400).json({ error: 'authorName and authorToken are required' });
    }

    const forum = await prisma.forum.findUnique({ where: { id: req.params.id } });
    if (!forum) return res.status(404).json({ error: 'Forum not found' });

    const isAiCommand = typeof content === 'string' && content.trim().startsWith('/ai ');

    const message = await prisma.message.create({
      data: {
        forumId: req.params.id,
        authorName,
        authorToken,
        content: req.file ? null : content,
        replyToId: replyToId || null,
        attachment: req.file
          ? {
              create: {
                filename: req.file.originalname,
                mimeType: req.file.mimetype,
                size: req.file.size,
                path: req.file.path,
              },
            }
          : undefined,
      },
      include: { attachment: true },
    });

    await prisma.forum.update({
      where: { id: req.params.id },
      data: { lastActivityAt: new Date() },
    });

    // Emit to room (strip token; _isOwn is false for all other clients)
    const { authorToken: _t, ...safeMessage } = message;
    const io = req.app.get('io');
    io?.to(req.params.id).emit('message:new', { ...safeMessage, reactions: [], _isOwn: false });

    // Trigger AI if /ai command
    if (isAiCommand && !req.file) {
      triggerAiResponse(req.params.id, content.trim(), io, prisma);
    }

    // Return _isOwn: true to the posting client
    res.status(201).json({ ...safeMessage, reactions: [], _isOwn: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
