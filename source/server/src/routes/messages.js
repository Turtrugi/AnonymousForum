import { Router } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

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
