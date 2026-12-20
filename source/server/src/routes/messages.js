import { Router } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// Group raw reaction rows into a summary list: [{ emoji, count, selfReacted? }]
// viewerToken is optional — when present, selfReacted is computed for that client.
export function summarizeReactions(reactionRows, viewerToken) {
  const map = new Map();
  for (const r of reactionRows) {
    const entry = map.get(r.emoji) || { emoji: r.emoji, count: 0, selfReacted: false };
    entry.count += 1;
    if (viewerToken && r.authorToken === viewerToken) entry.selfReacted = true;
    map.set(r.emoji, entry);
  }
  return [...map.values()];
}

// POST /api/messages/:id/reactions — toggle a reaction for the requesting user
router.post('/:id/reactions', async (req, res) => {
  try {
    const { authorToken, emoji } = req.body;
    if (!authorToken || !emoji) {
      return res.status(400).json({ error: 'authorToken and emoji are required' });
    }

    const message = await prisma.message.findUnique({ where: { id: req.params.id } });
    if (!message) return res.status(404).json({ error: 'Message not found' });

    const existing = await prisma.reaction.findUnique({
      where: { messageId_emoji_authorToken: { messageId: req.params.id, emoji, authorToken } },
    });

    if (existing) {
      await prisma.reaction.delete({ where: { id: existing.id } });
    } else {
      await prisma.reaction.create({
        data: { messageId: req.params.id, emoji, authorToken },
      });
    }

    const rows = await prisma.reaction.findMany({ where: { messageId: req.params.id } });
    const reactions = summarizeReactions(rows, authorToken);

    const io = req.app.get('io');
    io?.to(message.forumId).emit('message:reaction', {
      messageId: req.params.id,
      reactions: reactions.map(({ emoji: e, count }) => ({ emoji: e, count })),
    });

    res.json({ messageId: req.params.id, reactions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/messages/:id
router.patch('/:id', async (req, res) => {
  try {
    const { authorToken, content } = req.body;
    if (!authorToken || !content) {
      return res.status(400).json({ error: 'authorToken and content are required' });
    }

    const message = await prisma.message.findUnique({ where: { id: req.params.id } });
    if (!message) return res.status(404).json({ error: 'Message not found' });
    if (message.authorToken !== authorToken) return res.status(403).json({ error: 'Forbidden' });
    if (message.attachment) return res.status(400).json({ error: 'Cannot edit attachment messages' });

    const updated = await prisma.message.update({
      where: { id: req.params.id },
      data: { content, editedAt: new Date() },
    });

    const io = req.app.get('io');
    io?.to(message.forumId).emit('message:edit', {
      id: updated.id,
      content: updated.content,
      editedAt: updated.editedAt,
    });

    res.json({ id: updated.id, content: updated.content, editedAt: updated.editedAt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/messages/:id
router.delete('/:id', async (req, res) => {
  try {
    const { authorToken } = req.body;
    if (!authorToken) return res.status(400).json({ error: 'authorToken is required' });

    const message = await prisma.message.findUnique({
      where: { id: req.params.id },
      include: { attachment: true },
    });
    if (!message) return res.status(404).json({ error: 'Message not found' });
    if (message.authorToken !== authorToken) return res.status(403).json({ error: 'Forbidden' });

    // Delete attachment file from disk and its DB row if present
    if (message.attachment) {
      const { unlink } = await import('fs/promises');
      await unlink(message.attachment.path).catch(() => {});
      await prisma.attachment.delete({ where: { id: message.attachment.id } });
    }

    await prisma.message.delete({ where: { id: req.params.id } });

    const io = req.app.get('io');
    io?.to(message.forumId).emit('message:delete', { id: req.params.id });

    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
