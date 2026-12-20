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

// AI-powered forum search: sends the user's natural-language query along with
// every forum's name, description and tags to OpenRouter, and asks the model
// to pick which forums satisfy the query. Returns an array of forum IDs.
export async function aiSearchForums(query, prisma) {
  const forums = await prisma.forum.findMany({
    select: { id: true, name: true, description: true, tags: true },
  });

  if (forums.length === 0) return [];

  const catalog = forums
    .map((f) => {
      const tags = f.tags.map((t) => t.name).join(', ');
      const desc = f.description || '(no description)';
      return `- id: ${f.id}\n  name: ${f.name}\n  description: ${desc}\n  tags: ${tags || '(none)'}`;
    })
    .join('\n');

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
          'You are a search engine for an anonymous forum. ' +
          'The user gives a natural-language query describing topics they want to discuss. ' +
          'You are given a catalog of forums, each with an id, name, description and tags. ' +
          'Select every forum whose subject matches the user query, even if the match is thematic rather than literal. ' +
          'If nothing matches, select none. ' +
          'Respond ONLY with a JSON object of the form {"forumIds": ["<id>", ...]}. No prose, no markdown.',
      },
      {
        role: 'user',
        content: `Forum catalog:\n${catalog}\n\nUser query: ${query}`,
      },
    ],
    response_format: { type: 'json_object' },
  });

  const raw = response.choices[0]?.message?.content ?? '{"forumIds":[]}';

  // Some models wrap the JSON in markdown fences or stray prose — strip to the
  // outermost {...} block before parsing so a formatting quirk doesn't zero out results.
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  let forumIds;
  try {
    forumIds = JSON.parse(jsonMatch ? jsonMatch[0] : raw).forumIds;
  } catch {
    forumIds = [];
  }

  if (!Array.isArray(forumIds)) return [];
  return forumIds.filter((id) => typeof id === 'string');
}
