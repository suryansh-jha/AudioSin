// Builds the Prisma "where" for catalogue search and for the candidate
// pool of similarity search. The same filters are applied before
// ranking in every mode (R1-R4), so modes rank the same candidates.

import { httpError } from "./httpError.js";
import { parseTagInput, validateTagKeys, buildTagFilterClauses } from "./tags.js";
import { parseKey } from "./musicKey.js";

function optionalNumber(value, name, { min = 0, max = Infinity } = {}) {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number < min || number > max) {
        throw httpError(400, `${name} must be a number between ${min} and ${max}.`);
    }

    return number;
}

export function parseSearchFilters(input = {}) {
    const filters = {
        query: typeof input.query === "string" ? input.query.trim().slice(0, 200) : "",
        minDuration: optionalNumber(input.minDuration, "minDuration", { max: 36000 }),
        maxDuration: optionalNumber(input.maxDuration, "maxDuration", { max: 36000 }),
        bpmMin: optionalNumber(input.bpmMin, "bpmMin", { min: 1, max: 400 }),
        bpmMax: optionalNumber(input.bpmMax, "bpmMax", { min: 1, max: 400 }),
        key: input.key ? parseKey(input.key) : undefined,
        tags: validateTagKeys(parseTagInput(input.tags), { limitPerCategory: false })
    };

    if (filters.bpmMin !== undefined && filters.bpmMax !== undefined && filters.bpmMin > filters.bpmMax) {
        throw httpError(400, "bpmMin cannot be greater than bpmMax.");
    }

    if (
        filters.minDuration !== undefined &&
        filters.maxDuration !== undefined &&
        filters.minDuration > filters.maxDuration
    ) {
        throw httpError(400, "minDuration cannot be greater than maxDuration.");
    }

    return filters;
}

// Tempo and key filters only match AVAILABLE (reliable) estimates.
export function buildAssetWhere(filters) {
    const and = [];

    if (filters.query) {
        and.push({ title: { contains: filters.query, mode: "insensitive" } });
    }

    if (filters.minDuration !== undefined || filters.maxDuration !== undefined) {
        and.push({
            duration: {
                ...(filters.minDuration !== undefined ? { gte: filters.minDuration } : {}),
                ...(filters.maxDuration !== undefined ? { lte: filters.maxDuration } : {})
            }
        });
    }

    and.push(...buildTagFilterClauses(filters.tags || []));

    if (filters.bpmMin !== undefined || filters.bpmMax !== undefined) {
        and.push({
            descriptor: {
                is: {
                    tempoStatus: "AVAILABLE",
                    bpm: {
                        ...(filters.bpmMin !== undefined ? { gte: filters.bpmMin } : {}),
                        ...(filters.bpmMax !== undefined ? { lte: filters.bpmMax } : {})
                    }
                }
            }
        });
    }

    if (filters.key) {
        and.push({
            descriptor: {
                is: {
                    keyStatus: "AVAILABLE",
                    keyTonic: filters.key.tonic,
                    keyMode: filters.key.mode
                }
            }
        });
    }

    return and.length > 0 ? { AND: and } : {};
}
