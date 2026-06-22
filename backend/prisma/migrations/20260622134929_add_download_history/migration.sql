-- CreateTable
CREATE TABLE "download_history" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "download_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "download_history_userId_assetId_key" ON "download_history"("userId", "assetId");

-- AddForeignKey
ALTER TABLE "download_history" ADD CONSTRAINT "download_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "download_history" ADD CONSTRAINT "download_history_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "audio_assets"("sampleId") ON DELETE CASCADE ON UPDATE CASCADE;
