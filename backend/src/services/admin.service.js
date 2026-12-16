import prisma from "../config/prisma.js";
import { getAnalysisWorkerInfo } from "./aiEmbedding.service.js";

export async function getAllUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      email: true,
      userRole: true,
      isActive: true,
      registeredAt: true,
      updatedAt: true
    },
    orderBy: {
      registeredAt: "desc"
    }
  });
}

export async function getAllAssets() {
  return prisma.audioAsset.findMany({
    include: {
      user: {
        select: {
          id: true,
          email: true,
          userRole: true
        }
      },
      tags: {
        include: {
          tag: true
        }
      },
      descriptor: true
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function getAllLogs() {
  return prisma.interactionLog.findMany({
    include: {
      user: {
        select: {
          id: true,
          email: true,
          userRole: true
        }
      }
    },
    orderBy: {
      timestamp: "desc"
    },
    take: 100
  });
}

export async function getSystemStats() {
  const [
    userCount,
    assetCount,
    logCount,
    uploadCount,
    aiProcessedAssets
  ] = await Promise.all([
    prisma.user.count(),
    prisma.audioAsset.count(),
    prisma.interactionLog.count(),
    prisma.interactionLog.count({
      where: {
        actionType: "UPLOAD"
      }
    }),
    prisma.audioAsset.count({
      where: {
        embedding: {
          not: null
        }
      }
    })
  ]);

  // Batch 3: how many assets have usable tempo / key / tags.
  const [tempoByStatus, keyByStatus, taggedAssets] = await Promise.all([
    prisma.audioDescriptor.groupBy({ by: ["tempoStatus"], _count: { _all: true } }),
    prisma.audioDescriptor.groupBy({ by: ["keyStatus"], _count: { _all: true } }),
    prisma.audioAsset.count({ where: { tags: { some: {} } } })
  ]);

  const toMap = (rows, field) =>
    Object.fromEntries(rows.map((row) => [row[field], row._count._all]));

  const worker = getAnalysisWorkerInfo();

  return {
    userCount,
    assetCount,
    logCount,
    uploadCount,
    aiProcessedAssets,
    embeddingModel: worker?.model || "VGGISH_TORCHVGGISH",
    embeddingDimensions: 128,
    similaritySearchEnabled: true,
    descriptorBackend: worker?.descriptorBackend || null,
    taggedAssets,
    tempoStatus: toMap(tempoByStatus, "tempoStatus"),
    keyStatus: toMap(keyByStatus, "keyStatus")
  };
}
