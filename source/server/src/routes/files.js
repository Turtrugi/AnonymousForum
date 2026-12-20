import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import path from 'path';

const router = Router();
const prisma = new PrismaClient();

// GET /api/files/:attachmentId
router.get('/:attachmentId', async (req, res) => {
  try {
    const attachment = await prisma.attachment.findUnique({
      where: { id: req.params.attachmentId },
    });
    if (!attachment) return res.status(404).json({ error: 'File not found' });

    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${path.basename(attachment.filename)}"`
    );
    res.sendFile(path.resolve(attachment.path));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
