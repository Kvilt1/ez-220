import { useEffect, useRef } from 'react';
import socket from '../socket';

const KEY_LABELS = ['C', 'C#<br>Db', 'D', 'D#<br>Eb', 'E', 'F', 'F#<br>Gb', 'G', 'G#<br>Ab', 'A', 'A#<br>Bb', 'B'];
const IS_BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const KEY_WIDTH = 46;
const BLACK_W = 28;
const PAD_LEFT = 24;

/**
 * Piano component — renders all 61 keys (MIDI 36–96).
 * Key state (lit, pressed, challenge-correct) is managed via direct DOM
 * class manipulation from socket events for maximum performance.
 *
 * Props:
 *   onReady(containerRef) — called when the DOM is ready. Optional.
 */
export default function Piano({ onReady }) {
    const containerRef = useRef(null);
    const builtRef = useRef(false);

    useEffect(() => {
        if (builtRef.current) return;
        builtRef.current = true;

        const container = containerRef.current;
        container.innerHTML = '';
        let whiteKeyIndex = 0;

        for (let i = 36; i <= 96; i++) {
            const noteInOctave = i % 12;
            const key = document.createElement('div');
            key.id = 'note-' + i;

            const label = KEY_LABELS[noteInOctave];
            key.innerHTML = `
        <div class="note-label" style="font-size:${IS_BLACK[noteInOctave] ? '11px' : '16px'};font-weight:${IS_BLACK[noteInOctave] ? '700' : '800'};text-align:center;line-height:1.1;">${label}</div>
        <div class="degree-label"></div>
      `;

            key.addEventListener('mousedown', () => socket.emit('play_note', { note: i, velocity: 64 }));
            key.addEventListener('mouseup', () => socket.emit('stop_note', { note: i }));
            key.addEventListener('mouseleave', () => socket.emit('stop_note', { note: i }));

            if (IS_BLACK[noteInOctave]) {
                key.className = 'key black';
                const boundaryX = PAD_LEFT + whiteKeyIndex * KEY_WIDTH;
                key.style.left = `${boundaryX - BLACK_W / 2}px`;
            } else {
                key.className = 'key white';
                whiteKeyIndex++;
            }

            container.appendChild(key);
        }

        container.style.width = `${whiteKeyIndex * KEY_WIDTH + 48}px`;
        onReady?.();
    }, []);

    return (
        <div className="piano-wrapper">
            <div className="piano" ref={containerRef} id="piano-container" />
        </div>
    );
}
