CREATE TYPE "DirectoryProfileRequestType" AS ENUM ('CLAIM', 'REMOVE');

CREATE TABLE "DirectoryProfileRequest" (
    "id" TEXT NOT NULL,
    "requestType" "DirectoryProfileRequestType" NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "profileUrl" TEXT,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DirectoryProfileRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DirectoryProfileRequest_createdAt_idx" ON "DirectoryProfileRequest"("createdAt");
CREATE INDEX "DirectoryProfileRequest_email_idx" ON "DirectoryProfileRequest"("email");