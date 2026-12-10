export function parseTopK(value, defaultValue = 5) {

    if (
        value === undefined ||
        value === null ||
        value === ""
    ) {
        return defaultValue;
    }

    const text = String(value);

    if (!/^[1-9][0-9]*$/.test(text)) {
        const error = new Error(
            "topK must be a positive integer."
        );

        error.status = 400;
        throw error;
    }

    const parsed = Number(text);

    if (
        !Number.isSafeInteger(parsed) ||
        parsed > 100
    ) {
        const error = new Error(
            "topK must be between 1 and 100."
        );

        error.status = 400;
        throw error;
    }

    return parsed;
}