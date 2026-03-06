import GradeDisplay from '../components/GradeDisplay';
import { getGrade, formatTime } from '../utils/grading';
import { loadBest, saveBest } from '../hooks/useBestScore';
import useSocket from '../hooks/useSocket';
import { useState } from 'react';

export default function ChallengeCompleteScreen({ challengeRegistry, onPlayAgain, onBack }) {
    const [result, setResult] = useState(null);

    useSocket({
        challenge_complete: (data) => {
            const grade = getGrade(data.elapsed_seconds, data.accuracy_pct);
            const reg = challengeRegistry.find(c => c.id === data.challenge_id);
            const existing = loadBest(data.challenge_id);
            const isNewBest = !existing || data.elapsed_seconds < existing.time_seconds;
            if (isNewBest) saveBest(data.challenge_id, data.elapsed_seconds, data.accuracy_pct, grade);
            setResult({
                name: reg ? reg.name : data.challenge_id,
                elapsed: data.elapsed_seconds,
                accuracy: data.accuracy_pct,
                grade,
                isNewBest,
            });
        },
    });

    if (!result) return null;

    return (
        <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', padding: '80px 24px', width: '100%', textAlign: 'center',
        }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 16 }}>
                Challenge Complete
            </p>
            <h1 className="text-gradient" style={{ fontSize: '2.25rem', fontWeight: 800, marginBottom: 32 }}>
                {result.name}
            </h1>

            <GradeDisplay grade={result.grade} size="6rem" />

            {result.isNewBest && (
                <div style={{
                    marginTop: 8, marginBottom: 32, padding: '8px 20px',
                    background: 'rgba(234,179,8,0.15)', border: '1px solid rgba(234,179,8,0.4)',
                    borderRadius: 999, color: '#facc15', fontWeight: 700, fontSize: '0.875rem', letterSpacing: '0.05em',
                }}>
                    New Best!
                </div>
            )}
            {!result.isNewBest && <div style={{ marginBottom: 32 }} />}

            <div style={{ display: 'flex', gap: 64, marginBottom: 40 }}>
                <div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Time</p>
                    <p style={{ fontSize: '2.25rem', fontWeight: 800, color: '#fff' }}>{formatTime(result.elapsed)}</p>
                </div>
                <div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Accuracy</p>
                    <p style={{ fontSize: '2.25rem', fontWeight: 800, color: '#fff' }}>{result.accuracy}%</p>
                </div>
            </div>

            <div style={{ display: 'flex', gap: 16 }}>
                <button onClick={onPlayAgain} style={{ padding: '12px 24px', background: '#0ea5e9', color: '#fff', fontWeight: 700, borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: '1rem', transition: 'background 0.15s' }}
                    onMouseEnter={e => e.target.style.background = '#38bdf8'}
                    onMouseLeave={e => e.target.style.background = '#0ea5e9'}>
                    Play Again
                </button>
                <button onClick={onBack} style={{ padding: '12px 24px', background: 'var(--bg-surface2)', color: '#fff', fontWeight: 700, borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: '1rem' }}>
                    Back to Challenges
                </button>
            </div>
        </div>
    );
}
