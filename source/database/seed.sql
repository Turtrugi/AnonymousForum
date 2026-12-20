-- Seed data for AnonymousForum demo
-- Load with: psql -d anonforum -f seed.sql

-- Tags
INSERT INTO "Tag" ("id", "name") VALUES
  ('tag-1', 'general'),
  ('tag-2', 'tech'),
  ('tag-3', 'off-topic'),
  ('tag-4', 'help')
ON CONFLICT DO NOTHING;

-- Forums
INSERT INTO "Forum" ("id", "name", "description", "createdAt", "lastActivityAt") VALUES
  ('forum-1', 'Welcome', 'Introductions and general chat for new users.', NOW() - INTERVAL '3 days', NOW() - INTERVAL '1 hour'),
  ('forum-2', 'Tech Talk', 'Discuss programming, tools, and technology.', NOW() - INTERVAL '5 days', NOW() - INTERVAL '30 minutes'),
  ('forum-3', 'Random', 'Anything goes.', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 hours')
ON CONFLICT DO NOTHING;

-- Forum ↔ Tag relationships
INSERT INTO "_ForumToTag" ("A", "B") VALUES
  ('forum-1', 'tag-1'),
  ('forum-2', 'tag-2'),
  ('forum-3', 'tag-1'),
  ('forum-3', 'tag-3')
ON CONFLICT DO NOTHING;

-- Messages
INSERT INTO "Message" ("id", "forumId", "authorName", "authorToken", "content", "isAI", "createdAt") VALUES
  ('msg-1',  'forum-1', 'alice',   'token-alice',   'Hey everyone! Glad this forum exists.', false, NOW() - INTERVAL '3 days'),
  ('msg-2',  'forum-1', 'bob',     'token-bob',     'Welcome, alice! Enjoy the anonymity.', false, NOW() - INTERVAL '2 days 23 hours'),
  ('msg-3',  'forum-1', 'charlie', 'token-charlie', '/ai What is an anonymous forum good for?', false, NOW() - INTERVAL '2 days 22 hours'),
  ('msg-4',  'forum-1', 'AI',      'ai-system',
   'Anonymous forums let people speak freely without reputational risk. They are useful for sharing sensitive experiences, asking embarrassing questions, and brainstorming without social pressure.',
   true, NOW() - INTERVAL '2 days 22 hours'),
  ('msg-5',  'forum-2', 'dev42',   'token-dev42',   'Anyone using Bun instead of Node these days?', false, NOW() - INTERVAL '1 day'),
  ('msg-6',  'forum-2', 'rustlvr', 'token-rust',    'Tried it. Cold-start is noticeably faster.', false, NOW() - INTERVAL '23 hours'),
  ('msg-7',  'forum-3', 'anon99',  'token-anon99',  'First post in Random. This is my experimental thread.', false, NOW() - INTERVAL '2 days'),
  ('msg-8',  'forum-3', 'anon99',  'token-anon99',  'Update: still experimenting.', false, NOW() - INTERVAL '1 day')
ON CONFLICT DO NOTHING;

-- A reply: msg-6 replies to msg-5
UPDATE "Message" SET "replyToId" = 'msg-5' WHERE "id" = 'msg-6';

-- An edited message
UPDATE "Message" SET "content" = 'Update: still experimenting. (edited for clarity)', "editedAt" = NOW() - INTERVAL '20 hours'
WHERE "id" = 'msg-8';
