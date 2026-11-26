import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { api, setSignedOutHandler } from './api';
import { tokenStore } from './tokenStore';
import type { Me } from './types';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000, refetchOnWindowFocus: true },
  },
});

type Session = {
  ready: boolean;
  signedIn: boolean;
  me: Me | undefined;
  signIn: (tokens: { access_token: string; refresh_token: string }) => Promise<Me>;
  /** Re-read /me (e.g. after creating a garage) and re-render everything that uses the session. */
  refreshSession: () => Promise<Me>;
  signOut: () => Promise<void>;
  can: (perm: string) => boolean;
};

const Ctx = createContext<Session | null>(null);

export const meKey = (generation: number) => ['me', generation] as const;

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    tokenStore.getAccess().then((t) => {
      setSignedIn(!!t);
      setReady(true);
    });
    setSignedOutHandler(() => {
      setSignedIn(false);
      qc.clear();
    });
  }, [qc]);

  // The profile query is keyed by a session generation. Bumping it makes the mounted
  // useQuery re-subscribe to a fresh entry. Previously signIn() did qc.clear() + fetchQuery(['me'])
  // while already signed in: the mounted observer kept pointing at the removed entry and no
  // re-render happened, so onboarding never saw the new garage (bug: "You already belong to a garage").
  const [generation, setGeneration] = useState(0);
  const nextGeneration = useRef(0);
  const meQ = useQuery({ queryKey: meKey(generation), queryFn: () => api<Me>('GET', '/me'), enabled: signedIn });

  const loadNextGeneration = useCallback(
    async () => {
      const next = ++nextGeneration.current;
      const me = await qc.fetchQuery({ queryKey: meKey(next), queryFn: () => api<Me>('GET', '/me') });
      setGeneration(next);
      setSignedIn(true);
      return me;
    },
    [qc],
  );

  const signIn = useCallback(
    async (tokens: { access_token: string; refresh_token: string }) => {
      await tokenStore.save(tokens.access_token, tokens.refresh_token);
      qc.clear(); // drop any previous user's cached data
      return loadNextGeneration();
    },
    [qc, loadNextGeneration],
  );

  const refreshSession = loadNextGeneration;

  const signOut = useCallback(async () => {
    const rt = await tokenStore.getRefresh();
    if (rt) await api('POST', '/auth/logout', { refresh_token: rt }).catch(() => undefined);
    await tokenStore.clear();
    qc.clear();
    setSignedIn(false);
  }, [qc]);

  const can = useCallback((perm: string) => !!meQ.data?.permissions.includes(perm), [meQ.data]);

  return (
    <Ctx.Provider value={{ ready: ready && (!signedIn || !meQ.isLoading), signedIn, me: meQ.data, signIn, refreshSession, signOut, can }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
}
