/**
 * ProgressDots — renders N dots representing challenge rounds.
 * Props:
 *   total (number)
 *   currentIdx (number) — the active round index
 *   filledCount (number) — how many are fully completed
 */
export default function ProgressDots({ total, currentIdx, filledCount }) {
    return (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 320 }}>
            {Array.from({ length: total }, (_, i) => {
                let cls = 'progress-dot';
                if (i < filledCount) cls += ' filled';
                else if (i === currentIdx) cls += ' current';
                return <div key={i} className={cls} />;
            })}
        </div>
    );
}
