-- AudioSin thesis extension (Batch 2)
-- Adds controlled contextual tags, the musical-descriptor table used in
-- Batch 3, a content hash for duplicate detection, and an UPDATE audit action.

-- AlterEnum
ALTER TYPE "ActionType" ADD VALUE 'UPDATE';

-- CreateEnum
CREATE TYPE "TagCategory" AS ENUM ('SOUND_SOURCE', 'FUNCTIONAL_ROLE', 'GENRE_STYLE', 'MOOD');

-- CreateEnum
CREATE TYPE "DescriptorStatus" AS ENUM ('PENDING', 'PROCESSING', 'AVAILABLE', 'UNRELIABLE', 'NOT_APPLICABLE', 'FAILED');

-- AlterTable
ALTER TABLE "audio_assets" ADD COLUMN "contentHash" TEXT;

-- CreateTable
CREATE TABLE "context_tags" (
    "id" TEXT NOT NULL,
    "category" "TagCategory" NOT NULL,
    "value" TEXT NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "context_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_tags" (
    "assetId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_tags_pkey" PRIMARY KEY ("assetId","tagId")
);

-- CreateTable
CREATE TABLE "audio_descriptors" (
    "assetId" TEXT NOT NULL,
    "bpm" DOUBLE PRECISION,
    "tempoConfidence" DOUBLE PRECISION,
    "tempoStatus" "DescriptorStatus" NOT NULL DEFAULT 'PENDING',
    "keyTonic" TEXT,
    "keyMode" TEXT,
    "keyStrength" DOUBLE PRECISION,
    "keyStatus" "DescriptorStatus" NOT NULL DEFAULT 'PENDING',
    "analysisBackend" TEXT,
    "analysisMs" INTEGER,
    "errorMessage" TEXT,
    "analyzedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audio_descriptors_pkey" PRIMARY KEY ("assetId")
);

-- CreateIndex
CREATE INDEX "audio_assets_contentHash_idx" ON "audio_assets"("contentHash");

-- CreateIndex
CREATE UNIQUE INDEX "context_tags_category_value_key" ON "context_tags"("category", "value");

-- CreateIndex
CREATE INDEX "asset_tags_tagId_idx" ON "asset_tags"("tagId");

-- CreateIndex
CREATE INDEX "audio_descriptors_tempoStatus_bpm_idx" ON "audio_descriptors"("tempoStatus", "bpm");

-- CreateIndex
CREATE INDEX "audio_descriptors_keyStatus_keyTonic_keyMode_idx" ON "audio_descriptors"("keyStatus", "keyTonic", "keyMode");

-- AddForeignKey
ALTER TABLE "asset_tags" ADD CONSTRAINT "asset_tags_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "audio_assets"("sampleId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_tags" ADD CONSTRAINT "asset_tags_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "context_tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_descriptors" ADD CONSTRAINT "audio_descriptors_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "audio_assets"("sampleId") ON DELETE CASCADE ON UPDATE CASCADE;
