// Prints a JSON summary of the database state for the evidence report.
// Counts only: no e-mails, passwords, file paths or embedding vectors.
import "dotenv/config";
import prisma from "../src/config/prisma.js";

const map = (rows, key) => Object.fromEntries(rows.map((r) => [r[key] ?? "null", r._count._all]));
const out = {};
try {
    out.assets = await prisma.audioAsset.count();
    out.assetsWithEmbedding = await prisma.audioAsset.count({ where: { embedding: { not: null } } });
    const models = await prisma.$queryRaw`SELECT embedding->>'model' AS model, COUNT(*)::int AS n FROM audio_assets WHERE embedding IS NOT NULL GROUP BY 1`;
    out.embeddingModels = Object.fromEntries(models.map((m) => [m.model ?? "unknown", Number(m.n)]));
    out.taggedAssets = await prisma.audioAsset.count({ where: { tags: { some: {} } } });
    out.contextTags = await prisma.contextTag.count();
    out.descriptors = await prisma.audioDescriptor.count();
    out.tempoStatus = map(await prisma.audioDescriptor.groupBy({ by: ["tempoStatus"], _count: { _all: true } }), "tempoStatus");
    out.keyStatus = map(await prisma.audioDescriptor.groupBy({ by: ["keyStatus"], _count: { _all: true } }), "keyStatus");
    out.descriptorBackends = map(await prisma.audioDescriptor.groupBy({ by: ["analysisBackend"], _count: { _all: true } }), "analysisBackend");
    const hashes = await prisma.audioAsset.groupBy({ by: ["contentHash"], where: { contentHash: { not: null } }, _count: { _all: true } });
    out.duplicateGroups = hashes.filter((h) => h._count._all > 1).length;
    out.assetsWithoutHash = await prisma.audioAsset.count({ where: { contentHash: null } });
    out.usersByRole = map(await prisma.user.groupBy({ by: ["userRole"], _count: { _all: true } }), "userRole");
    out.logsByAction = map(await prisma.interactionLog.groupBy({ by: ["actionType"], _count: { _all: true } }), "actionType");
    out.ok = true;
} catch (error) {
    out.ok = false;
    out.error = String(error.message).split("\n")[0].slice(0, 200);
} finally {
    await prisma.$disconnect().catch(() => {});
}
console.log(JSON.stringify(out));
