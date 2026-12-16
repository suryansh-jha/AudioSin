// Error with an HTTP status code that controllers can pass on to the client.
export function httpError(statusCode, message, extra = {}) {
    const error = new Error(message);
    error.statusCode = statusCode;
    Object.assign(error, extra);
    return error;
}
