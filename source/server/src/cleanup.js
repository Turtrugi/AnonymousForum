import { PrismaClient } from '@prisma/client';
import { unlink } from 'fs/promises';

const prisma = new PrismaClient();

export function startCleanupJob(io) {
  const intervalMs = parseInt(process.env.FORUM_CLEANUP_INTERVAL_MS || '3600000', 10);
  const inactivityDays = parseInt(process.env.FORUM_INACTIVITY_DAYS || '7', 10);

  setInterval(async () => {
    try {
      const cutoff = new Date(Date.now() - inactivityDays * 24 * 60 * 60 * 1000);

      const staleForums = await prisma.forum.findMany({
        where: { lastActivityAt: { lt: cutoff } },
        include: {
          messages: { include: { attachment: true } },
        },
      });

      for (const forum of staleForums) {
        // Delete attachment files from disk
        for (const message of forum.messages) {
          if (message.attachment) {
            await unlink(message.attachment.path).catch(() => {});
          }
        }

        await prisma.forum.delete({ where: { id: forum.id } });

        io?.to(forum.id).emit('forum:deleted', { forumId: forum.id });
        console.log(`Deleted inactive forum: ${forum.id} (${forum.name})`);
      }
    } catch (err) {
      console.error('Cleanup job error:', err.message);
    }
  }, intervalMs);

  console.log(`Forum cleanup job started (every ${intervalMs}ms, threshold: ${inactivityDays}d)`);
}
