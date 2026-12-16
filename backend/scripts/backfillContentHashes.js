// =====================================================
// Adds SHA-256 content hashes to assets uploaded before
// Batch 2 and reports exact duplicate files.
//
//   npm run assets:hashes            fill missing hashes + report
//   npm run assets:hashes -- --report-only
//
// Nothing is deleted. Duplicates are only listed so you can
// decide which copies to remove (e.g. before the evaluation,
// where duplicates would inflate Precision@K).
// =====================================================

import "dotenv/config";
import prisma from "../src/config/prisma.js";
import { resolveStoredFile } from "../src/config/paths.js";
import { hashFile } from "../src/utils/fileHash.js";

const reportOnly = process.argv.includes("--report-only");

async function backfill() {
    const assets = await prisma.audioAsset.findMany({
        where: { contentHash: null },
        select: { sampleId: true, title: true, filePath: true }
    });

    let updated = 0;
    const missing = [];

    for (const asset of assets) {
        const file = resolveStoredFile(asset.filePath);

        try {
            if (!file) throw new Error("path outside upload directory");
            const contentHash = await hashFile(file);
            await prisma.audioAsset.update({
                where: { sampleId: asset.sampleId },
                data: { contentHash }
            });
            updated += 1;
        } catch (error) {
            missing.push(`${asset.sampleId}  "${asset.title}"  (${error.code || error.message})`);
        }
    }

    console.log(`Assets without a hash: ${assets.length}`);
    console.log(`Hashes added:          ${updated}`);

    if (missing.length > 0) {
        console.log(`\nFiles that could not be read (${missing.length}):`);
        missing.forEach((line) => console.log(`  ${line}`));
    }
}

async function reportDuplicates() {
    const groups = await prisma.audioAsset.groupBy({
        by: ["contentHash"],
        where: { contentHash: { not: null } },
        _count: { _all: true },
        having: { contentHash: { _count: { gt: 1 } } }
    });

    if (groups.length === 0) {
        console.log("\nNo exact duplicates found.");
        return;
    }

    console.log(`\nExact duplicate groups: ${groups.length}`);

    for (const group of groups) {
        const copies = await prisma.audioAsset.findMany({
            where: { contentHash: group.contentHash },
            select: { sampleId: true, title: true, createdAt: true },
            orderBy: { createdAt: "asc" }
        });

        console.log(`\n  ${copies.length} copies (hash ${group.contentHash.slice(0, 12)}...)`);
        copies.forEach((copy, index) => {
            const note = index === 0 ? "  <- oldest" : "";
            console.log(`    ${copy.sampleId}  "${copy.title}"  ${copy.createdAt.toISOString()}${note}`);
        });
    }
}

try {
    if (!reportOnly) {
        await backfill();
    }
    await reportDuplicates();
} finally {
    await prisma.$disconnect();
}
