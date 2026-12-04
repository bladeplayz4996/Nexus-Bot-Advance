import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api_client.js';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'authenticated' | 'unauthenticated'
    user: null,
    guilds: [],
    error: null,
  });
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const me = await api.getMe();
      const guildsData = await api.get('/guilds').catch(() => ({ guilds: [] }));
      setState({
        status: 'authenticated',
        user: me.user,
        guilds: guildsData.guilds ?? [],
        error: null,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setState({ status: 'unauthenticated', user: null, guilds: [], error: null });
      } else {
        setState((s) => ({ ...s, error: err?.message ?? 'Session error', status: s.status === 'loading' ? 'unauthenticated' : s.status }));
      }
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const refreshGuilds = useCallback(async () => {
    try {
      const data = await api.get('/guilds');
      setState((s) => ({ ...s, guilds: data.guilds ?? [] }));
    } catch { /* silently ignore */ }
  }, []);

  const logout = useCallback(async () => {
    await api.logout().catch(() => {});
    setState({ status: 'unauthenticated', user: null, guilds: [], error: null });
  }, []);

  const value = useMemo(
    () => ({ ...state, refresh, refreshGuilds, logout }),
    [state, refresh, refreshGuilds, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within <SessionProvider>');
  return ctx;
}