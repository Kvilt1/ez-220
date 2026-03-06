// Shared grading logic — used by ChallengeCompleteScreen and ChallengeCard
export const GRADE_CLASSES = {
    'S+': 'grade-splus', S: 'grade-s', A: 'grade-a',
    B: 'grade-b', C: 'grade-c', D: 'grade-d', E: 'grade-e', F: 'grade-f',
};

export function getGrade(timeSecs, accuracyPct) {
    const timeScore = Math.max(0, 100 * (1 - timeSecs / 600));
    const score = 0.6 * accuracyPct + 0.4 * timeScore;
    if (score >= 96 && accuracyPct >= 98) return 'S+';
    if (score >= 90 && accuracyPct >= 93) return 'S';
    if (score >= 80 && accuracyPct >= 85) return 'A';
    if (score >= 68 && accuracyPct >= 75) return 'B';
    if (score >= 55 && accuracyPct >= 62) return 'C';
    if (score >= 40 && accuracyPct >= 48) return 'D';
    if (score >= 25 && accuracyPct >= 30) return 'E';
    return 'F';
}

export function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = (seconds % 60).toFixed(1).padStart(4, '0');
    return `${m}:${s}`;
}
