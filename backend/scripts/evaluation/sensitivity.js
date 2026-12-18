// Weight grid for the sensitivity analysis of R4.
// The acoustic weight is varied; the remaining weight is shared by
// tags, tempo and key in the base proportion 0.20 : 0.15 : 0.15.
import { BASE_WEIGHTS } from "../../src/utils/hybridRanking.js";

export const ACOUSTIC_GRID = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8];

export function sensitivityWeights() {
    const rest = BASE_WEIGHTS.context + BASE_WEIGHTS.tempo + BASE_WEIGHTS.key;
    return ACOUSTIC_GRID.map((vggish) => {
        const share = (1 - vggish) / rest;
        return {
            name: `vggish=${vggish.toFixed(2)}`,
            weights: {
                vggish,
                context: BASE_WEIGHTS.context * share,
                tempo: BASE_WEIGHTS.tempo * share,
                key: BASE_WEIGHTS.key * share
            }
        };
    });
}
