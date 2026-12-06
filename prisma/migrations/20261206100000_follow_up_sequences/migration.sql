ALTER TYPE "EmailDraftStatus" ADD VALUE 'CANCELLED';

ALTER TABLE "EmailDraft"
ADD COLUMN "sequenceStep" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "parentDraftId" TEXT,
ADD COLUMN "followUpDelayDays" INTEGER;

CREATE UNIQUE INDEX "EmailDraft_parentDraftId_sequenceStep_key"
ON "EmailDraft"("parentDraftId", "sequenceStep");

ALTER TABLE "EmailDraft"
ADD CONSTRAINT "EmailDraft_parentDraftId_fkey"
FOREIGN KEY ("parentDraftId") REFERENCES "EmailDraft"("id") ON DELETE SET NULL ON UPDATE CASCADE;