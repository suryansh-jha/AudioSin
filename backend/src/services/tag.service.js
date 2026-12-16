import prisma from "../config/prisma.js";
import {
    VOCABULARY_ENTRIES,
    TAG_CATEGORIES,
    MAX_TAGS_PER_CATEGORY
} from "../config/vocabulary.js";

// Adds new vocabulary values to context_tags and keeps labels up to date.
// Called once at server start. Existing tag links are never removed.
export async function syncVocabulary() {
    await prisma.contextTag.createMany({
        data: VOCABULARY_ENTRIES.map(({ category, value, label }) => ({
            category,
            value,
            label
        })),
        skipDuplicates: true
    });

    for (const { category, value, label } of VOCABULARY_ENTRIES) {
        await prisma.contextTag.updateMany({
            where: { category, value, NOT: { label } },
            data: { label }
        });
    }

    return VOCABULARY_ENTRIES.length;
}

// Vocabulary in the shape the frontend needs.
export function getVocabulary() {
    return {
        maxPerCategory: MAX_TAGS_PER_CATEGORY,
        categories: TAG_CATEGORIES.map(({ category, label }) => ({
            category,
            label,
            tags: VOCABULARY_ENTRIES
                .filter((entry) => entry.category === category)
                .map(({ key, value, label: tagLabel }) => ({ key, value, label: tagLabel }))
        }))
    };
}

// Resolves validated keys ("MOOD:dark") to context_tags ids.
export async function findTagIds(keys, client = prisma) {
    if (keys.length === 0) {
        return [];
    }

    const pairs = keys.map((key) => {
        const [category, value] = key.split(":");
        return { category, value };
    });

    const tags = await client.contextTag.findMany({
        where: { OR: pairs },
        select: { id: true }
    });

    if (tags.length !== keys.length) {
        throw new Error("Tag vocabulary is not synchronised. Restart the backend.");
    }

    return tags.map((tag) => tag.id);
}
