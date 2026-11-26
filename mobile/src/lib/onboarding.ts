import type { Me } from './types';

export type SessionRoute = 'login' | 'loading' | 'create-garage' | 'parts-setup' | 'app';

/**
 * Single source of truth for where a session belongs (used by the tab gate and onboarding).
 * - no garage                      -> create it (onboarding steps 1–2)
 * - owner, onboarding not complete -> only the pending parts step (step 3)
 * - everyone else                  -> the app (mechanics/managers never see onboarding)
 */
export function sessionRoute(signedIn: boolean, me: Me | undefined): SessionRoute {
  if (!signedIn) return 'login';
  if (!me) return 'loading';
  if (!me.garage) return 'create-garage';
  if (me.user.role === 'owner' && me.garage.onboarding && !me.garage.onboarding.completed) return 'parts-setup';
  return 'app';
}
