import OpenAI from 'openai';

const AI_CONTEXT_MESSAGES = 20;

export async function triggerAiResponse(forumId, userPrompt, io, prisma) {
  const question = userPrompt.replace(/^\/ai\s+/i, '').trim();

  io?.to(forumId).emit('ai:thinking', { forumId });

  try {
    const recentMessages = await prisma.message.findMany({
      where: { forumId, isAI: false, content: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: AI_CONTEXT_MESSAGES,
    });
    recentMessages.reverse();

    const contextLines = recentMessages.map(
      (m) => `${m.authorName}: ${m.content}`
    );

    const client = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY,
    });

    const response = await client.chat.completions.create({
      model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'You are an anonymous participant in an online forum. ' +
            'Answer questions helpfully and concisely. ' +
            'You have access to recent forum context below.',
        },
        ...contextLines.map((line) => ({ role: 'user', content: line })),
        { role: 'user', content: question },
      ],
    });

    const aiContent = response.choices[0]?.message?.content ?? '(no response)';

    const aiMessage = await prisma.message.create({
      data: {
        forumId,
        authorName: 'AI',
        authorToken: 'ai-system',
        content: aiContent,
        isAI: true,
      },
    });

    await prisma.forum.update({
      where: { id: forumId },
      data: { lastActivityAt: new Date() },
    });

    const { authorToken: _t, ...safeMessage } = aiMessage;
    io?.to(forumId).emit('ai:done', { ...safeMessage, reactions: [] });
  } catch (err) {
    console.error('AI error:', err.message);
    io?.to(forumId).emit('ai:done', null);
  }
}
