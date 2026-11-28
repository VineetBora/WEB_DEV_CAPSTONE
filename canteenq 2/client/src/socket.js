import { io } from 'socket.io-client';
import { getAccessToken, refreshTokens } from './api';

let socket = null;
let authRetries = 0;

// One shared connection for the whole app. The token is read again on every (re)connect,
// so after a refresh the socket logs in with the newest access token.
export function connectSocket() {
  if (socket) return socket;

  socket = io(import.meta.env.VITE_SERVER_URL || undefined, {
    autoConnect: false,
    auth: (cb) => cb({ token: getAccessToken() }),
  });

  socket.on('connect', () => {
    authRetries = 0;
  });

  socket.on('connect_error', async (err) => {
    if (err.message !== 'unauthorized' || authRetries >= 2) return;
    authRetries += 1;
    socket.disconnect();
    if (await refreshTokens()) socket?.connect();
  });

  socket.connect();
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
