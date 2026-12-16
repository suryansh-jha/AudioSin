// Pure helpers for contextual tags (no database access, unit-tested).
// A tag is identified by a key "CATEGORY:value", e.g. "MOOD:dark".

import {
    MAX_TAGS_PER_CATEGORY,
    VOCABULARY_KEYS,
    TAG_CATEGORIES
} from "../config/vocabulary.js";
import { httpError } from "./httpError.js";

const CATEGORY_ORDER = TAG_CATEGORIES.map((c) => c.category);
const MAX_INPUT_TAGS = 50;

// Accepts what the client may send:
//  - undefined / "" / null         -> []
//  - an array of keys              -> as is
//  - a JSON string with an array   (multipart form field)
//  - a comma-separated string      (query parameter)
export function parseTagInput(raw) {
    if (raw === undefined || raw === null || raw === "") {
        return [];
    }

    let list = raw;

    if (typeof raw === "string") {
        const text = raw.trim();

        if (text.startsWith("[")) {
            try {
                list = JSON.parse(text);
            } catch {
                throw httpError(400, "Tags must be a JSON array of tag keys.");
            }
        } else {
            list = text.split(",");
        }
    }

    if (!Array.isArray(list)) {
        throw httpError(400, "Tags must be a list of tag keys.");
    }

    if (list.length > MAX_INPUT_TAGS) {
        throw httpError(400, "Too many tags.");
    }

    return list.map((item) => {
        if (typeof item !== "string") {
            throw httpError(400, "Each tag must be a text key such as MOOD:dark.");
        }
        return item.trim();
    }).filter(Boolean);
}

// Groups keys by category: { MOOD: ["dark"], ... }
export function groupTagKeys(keys) {
    const groups = {};

    for (const key of keys) {
        const [category, value] = key.split(":");
        (groups[category] ||= []).push(value);
    }

    return groups;
}

// Checks keys against the vocabulary. Removes duplicates.
// limitPerCategory=false is used for search filters (any number allowed).
export function validateTagKeys(keys, { limitPerCategory = true } = {}) {
    const unique = [...new Set(keys)];
    const unknown = unique.filter((key) => !VOCABULARY_KEYS.has(key));

    if (unknown.length > 0) {
        throw httpError(400, `Unknown tag: ${unknown[0]}`);
    }

    if (limitPerCategory) {
        for (const [category, values] of Object.entries(groupTagKeys(unique))) {
            if (values.length > MAX_TAGS_PER_CATEGORY) {
                throw httpError(
                    400,
                    `At most ${MAX_TAGS_PER_CATEGORY} tags can be selected for ${category}.`
                );
            }
        }
    }

    return unique;
}

// Prisma "where" clauses for tag filtering:
// OR within one category, AND between categories.
// Example: drums OR percussion, AND dark
export function buildTagFilterClauses(keys) {
    return Object.entries(groupTagKeys(keys)).map(([category, values]) => ({
        tags: {
            some: {
                tag: {
                    category,
                    value: { in: values }
                }
            }
        }
    }));
}

// Converts the Prisma include result into a simple sorted list.
export function formatAssetTags(assetTags) {
    return (assetTags || [])
        .map(({ tag }) => ({
            key: `${tag.category}:${tag.value}`,
            category: tag.category,
            value: tag.value,
            label: tag.label
        }))
        .sort((a, b) =>
            CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
            a.label.localeCompare(b.label)
        );
}
