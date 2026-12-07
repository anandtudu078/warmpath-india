ALTER TABLE "User"
ADD COLUMN "outreachEmail" TEXT,
ADD COLUMN "settings" JSONB;

CREATE TABLE "PastChat" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contactId" TEXT,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PastChat_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PastChat_userId_email_key" ON "PastChat"("userId", "email");
CREATE INDEX "PastChat_userId_createdAt_idx" ON "PastChat"("userId", "createdAt");
CREATE INDEX "PastChat_contactId_idx" ON "PastChat"("contactId");

ALTER TABLE "PastChat"
ADD CONSTRAINT "PastChat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "PastChat_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;