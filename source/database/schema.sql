-- Auto-generated from Prisma schema. Regenerate with:
--   npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE "Forum" (
    "id"             TEXT         NOT NULL DEFAULT gen_random_uuid()::text,
    "name"           TEXT         NOT NULL,
    "description"    TEXT,
    "creatorToken"   TEXT,
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Forum_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Tag" (
    "id"   TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL,
    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "_ForumToTag" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

CREATE TABLE "Message" (
    "id"          TEXT         NOT NULL DEFAULT gen_random_uuid()::text,
    "forumId"     TEXT         NOT NULL,
    "authorName"  TEXT         NOT NULL,
    "authorToken" TEXT         NOT NULL,
    "content"     TEXT,
    "isAI"        BOOLEAN      NOT NULL DEFAULT false,
    "editedAt"    TIMESTAMP(3),
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "replyToId"   TEXT,
    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Attachment" (
    "id"        TEXT    NOT NULL DEFAULT gen_random_uuid()::text,
    "messageId" TEXT    NOT NULL,
    "filename"  TEXT    NOT NULL,
    "mimeType"  TEXT    NOT NULL,
    "size"      INTEGER NOT NULL,
    "path"      TEXT    NOT NULL,
    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- Unique / index constraints
CREATE UNIQUE INDEX "_ForumToTag_AB_unique" ON "_ForumToTag"("A", "B");
CREATE INDEX "_ForumToTag_B_index" ON "_ForumToTag"("B");
CREATE UNIQUE INDEX "Attachment_messageId_key" ON "Attachment"("messageId");

-- Foreign keys
ALTER TABLE "_ForumToTag"
    ADD CONSTRAINT "_ForumToTag_A_fkey" FOREIGN KEY ("A") REFERENCES "Forum"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ForumToTag"
    ADD CONSTRAINT "_ForumToTag_B_fkey" FOREIGN KEY ("B") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Message"
    ADD CONSTRAINT "Message_forumId_fkey" FOREIGN KEY ("forumId") REFERENCES "Forum"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message"
    ADD CONSTRAINT "Message_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Attachment"
    ADD CONSTRAINT "Attachment_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Reaction" (
    "id"          TEXT         NOT NULL DEFAULT gen_random_uuid()::text,
    "messageId"   TEXT         NOT NULL,
    "emoji"       TEXT         NOT NULL,
    "authorToken" TEXT         NOT NULL,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Reaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Reaction_messageId_emoji_authorToken_key" ON "Reaction"("messageId", "emoji", "authorToken");

ALTER TABLE "Reaction"
    ADD CONSTRAINT "Reaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
