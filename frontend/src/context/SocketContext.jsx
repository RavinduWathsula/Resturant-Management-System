import { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { getAccessToken } from '../api/axios';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setSocket(null);
      setConnected(false);
      return undefined;
    }

    const token = getAccessToken();
    if (!token) return undefined;

    let cancelled = false;
    let instance = null;
    import('socket.io-client').then(({ io }) => {
      if (cancelled) return;
      const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
      instance = io(socketUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
      });

      instance.on('connect', () => { if (!cancelled) setConnected(true); });
      instance.on('disconnect', () => { if (!cancelled) setConnected(false); });

      setSocket(instance);
    }).catch(() => {
      if (!cancelled) setConnected(false);
    });

    return () => {
      cancelled = true;
      instance?.disconnect();
      setSocket((current) => current === instance ? null : current);
      setConnected(false);
    };
  }, [isAuthenticated]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
