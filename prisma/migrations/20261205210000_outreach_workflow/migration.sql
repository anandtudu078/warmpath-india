-- Extend email-draft lifecycle for guarded Gmail dispatch.
ALTER TYPE "EmailDraftStatus" ADD VALUE 'SENDING';

-- Store the uploaded resume PDF and its filename for optional email attachment.
ALTER TABLE "UserProfile"
ADD COLUMN "resumePdf" BYTEA,
ADD COLUMN "resumeFileName" TEXT;

-- Keep imported contacts private and draft recipients editable.
ALTER TABLE "Contact" ADD COLUMN "ownerUserId" TEXT;
ALTER TABLE "EmailDraft"
ADD COLUMN "recipientEmail" TEXT,
ADD COLUMN "attachResume" BOOLEAN NOT NULL DEFAULT false;

DROP INDEX "Contact_email_key";
CREATE UNIQUE INDEX "Contact_ownerUserId_email_key" ON "Contact"("ownerUserId", "email");
CREATE INDEX "Contact_ownerUserId_idx" ON "Contact"("ownerUserId");

ALTER TABLE "Contact"
ADD CONSTRAINT "Contact_ownerUserId_fkey"
FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;