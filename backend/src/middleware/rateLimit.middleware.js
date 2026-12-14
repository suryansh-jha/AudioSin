// Small in-memory fixed-window rate limiter (no extra dependency).
// Suitable for a single backend instance. Limits are configurable
// through environment variables so they can be relaxed for testing.

export function createRateLimiter({ windowMs, max, keyGenerator, message }) {
    const hits = new Map();

    // Periodically drop expired windows so memory stays bounded.
    const sweep = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits) {
            if (entry.resetAt <= now) {
                hits.delete(key);
            }
        }
    }, Math.max(windowMs, 60000));
    sweep.unref();

    return function rateLimit(req, res, next) {
        const key = keyGenerator(req);
        const now = Date.now();
        let entry = hits.get(key);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        entry.count += 1;

        if (entry.count > max) {
            const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
            res.set("Retry-After", String(retryAfter));
            return res.status(429).json({ message });
        }

        return next();
    };
}

const minutes = (value) => Number(value) * 60 * 1000;

// Login: keyed by IP and email so one user cannot lock out everyone
// behind the same development proxy.
export const loginLimiter = createRateLimiter({
    windowMs: minutes(process.env.LOGIN_RATE_WINDOW_MIN || 15),
    max: Number(process.env.LOGIN_RATE_MAX || 20),
    keyGenerator: (req) =>
        `login:${req.ip}:${String(req.body?.email || "").toLowerCase()}`,
    message: "Too many login attempts. Please try again later."
});

export const registerLimiter = createRateLimiter({
    windowMs: minutes(process.env.REGISTER_RATE_WINDOW_MIN || 60),
    max: Number(process.env.REGISTER_RATE_MAX || 10),
    keyGenerator: (req) => `register:${req.ip}`,
    message: "Too many registration attempts. Please try again later."
});

// Uploads are expensive (decoding + AI analysis), so they are limited
// per authenticated user.
export const uploadLimiter = createRateLimiter({
    windowMs: minutes(process.env.UPLOAD_RATE_WINDOW_MIN || 10),
    max: Number(process.env.UPLOAD_RATE_MAX || 30),
    keyGenerator: (req) => `upload:${req.user?.id || req.ip}`,
    message: "Upload limit reached. Please wait before uploading again."
});
