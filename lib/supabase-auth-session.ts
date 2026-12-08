/**
 * Detecta y limpia sesiones vencidas o dañadas guardadas en el teléfono.
 */

import { supabase } from '@/lib/supabase';

export function isInvalidRefreshTokenError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message)
        : String(error ?? '');
  return /refresh token not found/i.test(msg) || /invalid refresh token/i.test(msg);
}

export async function clearStaleSupabaseSession(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    /* vaciar storage local */
  }
}

export async function repairStaleSupabaseSession(): Promise<void> {
  try {
    const { error } = await supabase.auth.getSession();
    if (error && isInvalidRefreshTokenError(error)) {
      await clearStaleSupabaseSession();
    }
  } catch (e) {
    if (isInvalidRefreshTokenError(e)) {
      await clearStaleSupabaseSession();
    }
  }
}

export async function getSupabaseSessionSafe() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error && isInvalidRefreshTokenError(error)) {
    await clearStaleSupabaseSession();
    return null;
  }

  if (error) return null;
  return session;
}
