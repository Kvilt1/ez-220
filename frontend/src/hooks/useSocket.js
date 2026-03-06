import { useEffect } from 'react';
import socket from '../socket';

/**
 * Subscribe to one or more socket events.
 * Pass an object: { eventName: handlerFn, ... }
 * Automatically cleans up on unmount.
 */
export default function useSocket(handlers) {
    useEffect(() => {
        const entries = Object.entries(handlers);
        entries.forEach(([event, fn]) => socket.on(event, fn));
        return () => entries.forEach(([event, fn]) => socket.off(event, fn));
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
