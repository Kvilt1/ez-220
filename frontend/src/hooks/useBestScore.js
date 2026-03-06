const PREFIX = 'ez_challenge_best_';

export function loadBest(challengeId) {
    try {
        const raw = localStorage.getItem(PREFIX + challengeId);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function saveBest(challengeId, timeSeconds, accuracyPct, grade) {
    const data = { time_seconds: timeSeconds, accuracy_pct: accuracyPct, grade, date: new Date().toISOString() };
    localStorage.setItem(PREFIX + challengeId, JSON.stringify(data));
}
