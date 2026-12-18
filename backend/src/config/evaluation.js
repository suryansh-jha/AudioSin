import path from "node:path";

// Folder with the evaluation inputs (queries, judgements, labels) and
// outputs (results/). Relative paths resolve against backend/.
export const EVAL_DIR = path.resolve(process.env.AUDIOSIN_EVAL_DIR || "evaluation");

export const EVAL_FILES = {
    queries: path.join(EVAL_DIR, "queries.json"),
    relevance: path.join(EVAL_DIR, "relevance.csv"),
    pool: path.join(EVAL_DIR, "pool.json"),
    labels: path.join(EVAL_DIR, "descriptor_labels.csv"),
    library: path.join(EVAL_DIR, "library.csv"),
    results: path.join(EVAL_DIR, "results")
};

// Returns the absolute path only if it lies inside EVAL_DIR.
export function resolveEvalFile(relativePath) {
    if (typeof relativePath !== "string" || relativePath === "") return null;
    const absolute = path.resolve(EVAL_DIR, relativePath);
    const relative = path.relative(EVAL_DIR, absolute);
    if (relative.startsWith("..") || path.isAbsolute(relative) || relative === "") return null;
    return absolute;
}
