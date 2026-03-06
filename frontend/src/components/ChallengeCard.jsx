import { GRADE_CLASSES, formatTime } from '../utils/grading';

/**
 * ChallengeCard — one card on the selector grid.
 * Props:
 *   challenge: { id, name, description, rounds }
 *   best: { grade, time_seconds, accuracy_pct } | null
 *   onStart(id): fn
 */
export default function ChallengeCard({ challenge, best, onStart }) {
    const bestContent = best
        ? (
            <>
                Best:{' '}
                <span className={GRADE_CLASSES[best.grade] || 'grade-f'} style={{ fontWeight: 800 }}>{best.grade}</span>
                {' '}&nbsp;·&nbsp;{' '}
                {formatTime(best.time_seconds)}
                {' '}&nbsp;·&nbsp;{' '}
                {best.accuracy_pct}%
            </>
        )
        : 'No record yet';

    return (
        <div className="challenge-card">
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', marginBottom: 4 }}>{challenge.name}</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 16 }}>{challenge.description}</p>
            <p style={{ color: 'var(--accent-blue)', fontSize: '0.75rem', fontWeight: 600, marginBottom: 24 }}>{bestContent}</p>
            <button
                onClick={() => onStart(challenge.id)}
                style={{
                    width: '100%', padding: '12px 0', background: '#0ea5e9',
                    color: '#fff', fontWeight: 700, borderRadius: 12, border: 'none',
                    cursor: 'pointer', fontSize: '0.875rem', transition: 'background 0.15s',
                }}
                onMouseEnter={e => e.target.style.background = '#38bdf8'}
                onMouseLeave={e => e.target.style.background = '#0ea5e9'}
            >
                Start Challenge
            </button>
        </div>
    );
}
