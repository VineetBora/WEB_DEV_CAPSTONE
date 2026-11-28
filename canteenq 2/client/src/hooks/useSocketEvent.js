import { useEffect, useRef } from 'react';
import { connectSocket } from '../socket';

// useSocketEvent('order:updated', (order) => ...)
// Listens while the component is on screen. The newest handler is always used.
export function useSocketEvent(event, handler) {
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => {
    const socket = connectSocket();
    const listener = (...args) => latest.current(...args);
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [event]);
}
