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
  const [userCount, assetCount, logCount, uploadCount] = await Promise.all([
    prisma.user.count(),
    prisma.audioAsset.count(),
    prisma.interactionLog.count(),
    prisma.interactionLog.count({
      where: {
        actionType: "UPLOAD"
      }
    })
  ]);

  return {
    userCount,
    assetCount,
    logCount,
    uploadCount
  };
}