// Converts a database asset into a safe API representation.
// Removed from every response:
//  - filePath: internal server storage location
//  - the raw 128-value embedding vector (large, not needed by the UI)
//  - any user field other than id, email and role (e.g. password hash)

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
    const { filePath, embedding, user, ...rest } = asset;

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

    if (user !== undefined) {
        serialized.user = serializeUser(user);
    }

    return serialized;
}
