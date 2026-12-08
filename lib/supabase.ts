/**
 * Cliente de Supabase: la conexión con la base de datos, el login y los archivos.
 */

import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

import { getSupabaseCredentials, isSupabaseConfigured } from '@/lib/supabase-config';

const { url, anonKey, configured } = getSupabaseCredentials();

if (__DEV__ && !configured) {
  console.warn(
    '[Supabase] Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_ANON_KEY. Copiá .env.example → .env.local'
  );
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export { isSupabaseConfigured };
