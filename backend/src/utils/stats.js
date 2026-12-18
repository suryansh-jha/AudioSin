// Descriptive statistics and paired comparisons used in the evaluation.
// Random procedures use a fixed seed so every run gives the same numbers.

export function mean(values) {
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

export function percentile(values, p) {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const index = (sorted.length - 1) * p;
    const low = Math.floor(index);
    const high = Math.ceil(index);
    return sorted[low] + (sorted[high] - sorted[low]) * (index - low);
}

export function median(values) {
    return percentile(values, 0.5);
}

export function standardDeviation(values) {
    if (values.length < 2) return null;
    const m = mean(values);
    return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / (values.length - 1));
}

// Small deterministic PRNG (mulberry32).
export function seededRandom(seed = 42) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const EPS = 1e-12;

// Paired comparison of two systems on the same queries.
// diffs = scoreB - scoreA per query.
//  - wins / ties / losses for B
//  - two-sided paired randomisation (sign-flip) test of the mean
//    difference: exact for n <= 16, otherwise 20 000 seeded samples
//  - 95 % percentile-bootstrap confidence interval of the mean difference
export function pairedComparison(a, b, { iterations = 20000, seed = 42 } = {}) {
    if (a.length !== b.length) throw new Error("Paired samples must have equal length.");
    const diffs = b.map((value, i) => value - a[i]);
    const n = diffs.length;

    if (n === 0) {
        return { n: 0, meanA: null, meanB: null, meanDiff: null, wins: 0, ties: 0, losses: 0, pValue: null, ci95: null };
    }

    const observed = Math.abs(mean(diffs));
    let extreme = 0;
    let total = 0;

    if (n <= 16) {
        for (let mask = 0; mask < 2 ** n; mask += 1) {
            let sum = 0;
            for (let i = 0; i < n; i += 1) sum += mask & (1 << i) ? -diffs[i] : diffs[i];
            if (Math.abs(sum / n) >= observed - EPS) extreme += 1;
            total += 1;
        }
    } else {
        const random = seededRandom(seed);
        for (let it = 0; it < iterations; it += 1) {
            let sum = 0;
            for (let i = 0; i < n; i += 1) sum += random() < 0.5 ? -diffs[i] : diffs[i];
            if (Math.abs(sum / n) >= observed - EPS) extreme += 1;
            total += 1;
        }
    }

    const random = seededRandom(seed + 1);
    const means = [];
    for (let it = 0; it < 10000; it += 1) {
        let sum = 0;
        for (let i = 0; i < n; i += 1) sum += diffs[Math.floor(random() * n)];
        means.push(sum / n);
    }

    return {
        n,
        meanA: mean(a),
        meanB: mean(b),
        meanDiff: mean(diffs),
        wins: diffs.filter((d) => d > EPS).length,
        ties: diffs.filter((d) => Math.abs(d) <= EPS).length,
        losses: diffs.filter((d) => d < -EPS).length,
        pValue: extreme / total,
        ci95: [percentile(means, 0.025), percentile(means, 0.975)]
    };
}
