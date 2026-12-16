import prisma from "../config/prisma.js";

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
      }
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

  return {
    userCount,
    assetCount,
    logCount,
    uploadCount,
    aiProcessedAssets,
    embeddingModel: "VGGISH_TORCHVGGISH",
    embeddingDimensions: 128,
    similaritySearchEnabled: true
  };
}
