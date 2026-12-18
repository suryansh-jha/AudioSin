import { getPool, saveJudgment, getQueryAudioPath } from "../services/evaluation.service.js";

function sendError(res, error) {
    const status = error.statusCode || 500;
    if (status >= 500) {
        console.error("[Evaluation]", error.message);
        return res.status(500).json({ message: "Request could not be completed." });
    }
    return res.status(status).json({ message: error.message });
}

export async function getEvaluationPool(req, res) {
    try {
        return res.status(200).json(await getPool());
    } catch (error) {
        return sendError(res, error);
    }
}

export async function putJudgment(req, res) {
    try {
        const { queryId, assetId, relevance } = req.body ?? {};
        if (typeof queryId !== "string" || typeof assetId !== "string") {
            return res.status(400).json({ message: "queryId and assetId are required." });
        }
        return res.status(200).json(await saveJudgment(queryId, assetId, relevance ?? null));
    } catch (error) {
        return sendError(res, error);
    }
}

export async function streamQueryAudio(req, res) {
    try {
        const { file, contentType } = await getQueryAudioPath(req.params.queryId);
        return res.sendFile(file, {
            headers: { "Content-Type": contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }
        });
    } catch (error) {
        return sendError(res, error);
    }
}
