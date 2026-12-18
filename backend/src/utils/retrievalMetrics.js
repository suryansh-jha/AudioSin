// =====================================================
// Retrieval metrics (thesis Section 4.4)
// -----------------------------------------------------
// Relevance scale: 0 = not relevant, 1 = partly relevant,
// 2 = highly relevant. Unjudged results count as 0 and are
// reported separately (judgement coverage).
//
//  Precision@k  share of the top k results with relevance >= 1
//               (always divided by k, also if fewer results)
//  NDCG@k       DCG@k / IDCG@k with gain 2^rel - 1 and discount
//               log2(rank + 1) (Jarvelin & Kekalainen, 2002;
//               exponential gain as in Burges et al., 2005).
//               IDCG uses every judged item of the query, so a
//               relevant sample that no mode retrieved still counts.
// =====================================================

export const RELEVANCE_LEVELS = [0, 1, 2];

export function gain(relevance) {
    return 2 ** relevance - 1;
}

export function precisionAtK(relevances, k) {
    if (!(k > 0)) throw new Error("k must be positive.");
    const hits = relevances.slice(0, k).filter((r) => r >= 1).length;
    return hits / k;
}

export function dcgAtK(relevances, k) {
    return relevances
        .slice(0, k)
        .reduce((sum, rel, index) => sum + gain(rel) / Math.log2(index + 2), 0);
}

// judgedRelevances: all relevance values judged for this query.
// Returns null when the query has no relevant item (undefined NDCG).
export function ndcgAtK(relevances, judgedRelevances, k) {
    const ideal = [...judgedRelevances].sort((a, b) => b - a);
    const idcg = dcgAtK(ideal, k);
    if (idcg === 0) return null;
    return dcgAtK(relevances, k) / idcg;
}

// ranking: array of asset ids in rank order
// judgments: Map assetId -> relevance (0/1/2) for this query
export function evaluateRanking(ranking, judgments, k = 10) {
    const top = ranking.slice(0, k);
    const relevances = top.map((id) => judgments.get(id) ?? 0);
    const unjudged = top.filter((id) => !judgments.has(id)).length;
    const judged = [...judgments.values()];

    return {
        p5: precisionAtK(relevances, 5),
        p10: precisionAtK(relevances, 10),
        ndcg10: ndcgAtK(relevances, judged, 10),
        unjudgedInTop10: unjudged,
        relevances
    };
}
