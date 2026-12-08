/**
 * Lee la URL y la clave pública de Supabase desde las variables de entorno (.env).
 */

/** Placeholder válido para que la app no crashee si faltan env vars en el APK. */
const PLACEHOLDER_URL = 'https://placeholder.supabase.co';
const PLACEHOLDER_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDk5NTAzMjAsImV4cCI6MTk2NTUyNjMyMH0.placeholder';

export function getSupabaseCredentials() {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
  const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  const configured = Boolean(url && anonKey);

  return {
    url: configured ? url : PLACEHOLDER_URL,
    anonKey: configured ? anonKey : PLACEHOLDER_ANON_KEY,
    configured,
  };
}

export const isSupabaseConfigured = getSupabaseCredentials().configured;
