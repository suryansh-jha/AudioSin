-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CONTRIBUTOR', 'PRODUCER', 'ADMIN');

-- CreateEnum
CREATE TYPE "ActionType" AS ENUM ('UPLOAD', 'SEARCH', 'DOWNLOAD', 'LOGIN', 'DELETE');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "userRole" "UserRole" NOT NULL DEFAULT 'CONTRIBUTOR',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audio_assets" (
    "sampleId" TEXT NOT NULL,
    "stringSku" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "fileSizeInBytes" BIGINT NOT NULL,
    "duration" DOUBLE PRECISION NOT NULL,
    "sampleRate" INTEGER NOT NULL,
    "bitDepth" INTEGER NOT NULL,
    "embedding" JSONB,
    "licenseType" TEXT NOT NULL DEFAULT 'CC0 1.0 Universal',
    "uploadedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audio_assets_pkey" PRIMARY KEY ("sampleId")
);

-- CreateTable
CREATE TABLE "interaction_logs" (
    "logId" TEXT NOT NULL,
    "activityContext" TEXT NOT NULL,
    "actionType" "ActionType" NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "interaction_logs_pkey" PRIMARY KEY ("logId")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "audio_assets_stringSku_key" ON "audio_assets"("stringSku");

-- AddForeignKey
ALTER TABLE "audio_assets" ADD CONSTRAINT "audio_assets_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interaction_logs" ADD CONSTRAINT "interaction_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
