import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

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
  signIn: (tokens: { access_token: string; refresh_token: string }) => Promise<void>;
  signOut: () => Promise<void>;
  can: (perm: string) => boolean;
};

const Ctx = createContext<Session | null>(null);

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

  const meQ = useQuery({ queryKey: ['me'], queryFn: () => api<Me>('GET', '/me'), enabled: signedIn });

  const signIn = useCallback(
    async (tokens: { access_token: string; refresh_token: string }) => {
      await tokenStore.save(tokens.access_token, tokens.refresh_token);
      qc.clear();
      setSignedIn(true);
      await qc.fetchQuery({ queryKey: ['me'], queryFn: () => api<Me>('GET', '/me') });
    },
    [qc],
  );

  const signOut = useCallback(async () => {
    const rt = await tokenStore.getRefresh();
    if (rt) await api('POST', '/auth/logout', { refresh_token: rt }).catch(() => undefined);
    await tokenStore.clear();
    qc.clear();
    setSignedIn(false);
  }, [qc]);

  const can = useCallback((perm: string) => !!meQ.data?.permissions.includes(perm), [meQ.data]);

  return (
    <Ctx.Provider value={{ ready: ready && (!signedIn || !meQ.isLoading), signedIn, me: meQ.data, signIn, signOut, can }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
}
