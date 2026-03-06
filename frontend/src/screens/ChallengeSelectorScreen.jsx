import ChallengeCard from '../components/ChallengeCard';
import { loadBest } from '../hooks/useBestScore';

/**
 * ChallengeSelectorScreen — shows a grid of ChallengeCards.
 * Auto-renders one card per challenge from the server registry.
 * To add a new challenge: append a dict to backend/challenges.py — no frontend changes needed.
 */
export default function ChallengeSelectorScreen({ challenges, onStart }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 24px', width: '100%' }}>
            <h2 className="text-gradient" style={{ fontSize: '2.25rem', fontWeight: 800, marginBottom: 8 }}>Challenges</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 40 }}>Test your muscle memory against the clock.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'center', maxWidth: 896, width: '100%' }}>
                {challenges.map(ch => (
                    <ChallengeCard
                        key={ch.id}
                        challenge={ch}
                        best={loadBest(ch.id)}
                        onStart={onStart}
                    />
                ))}
            </div>
        </div>
    );
}
