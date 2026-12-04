// Medición de intervalos entre actualizaciones reales del motor, sin limitar dt.
export function summarizeFrameTimes(times) {
    if (!times.length || times.some(t => !Number.isFinite(t) || t <= 0)) return null;
    const elapsed = times.reduce((sum, t) => sum + t, 0);
    const sorted = [...times].sort((a, b) => a - b);
    return {
        frames: times.length,
        seconds: elapsed / 1000,
        fps: 1000 * times.length / elapsed,
        meanMs: elapsed / times.length,
        p95Ms: sorted[Math.ceil(0.95 * sorted.length) - 1],
        maxMs: sorted[sorted.length - 1]
    };
}

export function createFrameBenchmark(durationMs = 10000) {
    let active = false, previous = null, startTime = null, times = [];
    return {
        get active() { return active; },
        start() { active = true; previous = null; startTime = null; times = []; },
        cancel() { active = false; previous = null; startTime = null; times = []; },
        sample(now) {
            if (!active || !Number.isFinite(now)) return null;
            if (previous === null) { previous = startTime = now; return null; }
            if (now <= previous) return null;
            times.push(now - previous);
            previous = now;
            if (now - startTime < durationMs) return null;
            active = false;
            return summarizeFrameTimes(times);
        }
    };
}
