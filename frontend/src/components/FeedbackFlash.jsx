import { useRef, useEffect } from 'react';

/**
 * FeedbackFlash — shows a ✓ or ✗ icon that fades after a moment.
 * Control via the `feedback` prop: { text: '✓', color: '#4ade80' } | null
 */
export default function FeedbackFlash({ feedback }) {
    const elRef = useRef(null);
    const timerRef = useRef(null);

    useEffect(() => {
        if (!feedback) return;
        const el = elRef.current;
        el.classList.remove('fading');
        el.style.color = feedback.color;
        el.innerText = feedback.text;
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => el.classList.add('fading'), 400);
    }, [feedback]);

    return <div ref={elRef} className="feedback-text" />;
}
