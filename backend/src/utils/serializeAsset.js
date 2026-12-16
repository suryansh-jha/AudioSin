import { formatAssetTags } from "./tags.js";
import { serializeDescriptor } from "./descriptorData.js";

// Converts a database asset into a safe API representation.
// Removed from every response:
//  - filePath: internal server storage location
//  - the raw 128-value embedding vector (large, not needed by the UI)
//  - any user field other than id, email and role (e.g. password hash)
//  - contentHash (internal duplicate check)
//  - descriptor error messages (may contain server details)
// Tags are returned as a flat list: [{ key, category, value, label }].

function serializeUser(user) {
    if (!user) {
        return user;
    }

    return {
        id: user.id,
        email: user.email,
        userRole: user.userRole
    };
}

export function serializeAsset(asset) {
    if (!asset) {
        return asset;
    }

    // eslint-disable-next-line no-unused-vars
    const { filePath, embedding, user, contentHash, tags, descriptor, ...rest } = asset;

    const serialized = {
        ...rest,
        fileSizeInBytes: asset.fileSizeInBytes?.toString(),
        embedding: embedding?.vector
            ? {
                model: embedding.model,
                dimensions: embedding.dimensions ?? embedding.vector.length
            }
            : null
    };

    if (tags !== undefined) {
        serialized.tags = formatAssetTags(tags);
    }

    if (descriptor !== undefined) {
        serialized.descriptor = serializeDescriptor(descriptor);
    }

    if (user !== undefined) {
        serialized.user = serializeUser(user);
    }

    return serialized;
}
