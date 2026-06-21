import {
  getAllUsers,
  getAllAssets,
  getAllLogs,
  getSystemStats
} from "../services/admin.service.js";

function serializeAsset(asset) {
  return {
    ...asset,
    fileSizeInBytes: asset.fileSizeInBytes?.toString()
  };
}

export async function listUsers(req, res) {
  try {
    const users = await getAllUsers();

    return res.status(200).json({
      users
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message
    });
  }
}

export async function listAllAssets(req, res) {
  try {
    const assets = await getAllAssets();

    return res.status(200).json({
      assets: assets.map(serializeAsset)
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message
    });
  }
}

export async function listLogs(req, res) {
  try {
    const logs = await getAllLogs();

    return res.status(200).json({
      logs
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message
    });
  }
}

export async function systemStats(req, res) {
  try {
    const stats = await getSystemStats();

    return res.status(200).json({
      stats
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message
    });
  }
}