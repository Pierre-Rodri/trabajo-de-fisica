/**
 * SESIÓN DEL USUARIO, compartida con toda la app mediante un Context de React.
 * Cualquier pantalla puede saber quién está conectado y si es administrador usando useAuth().
 */

import type { Session } from '@supabase/supabase-js';
import * as React from 'react';

import { fetchPerfil } from '@/lib/api/campus';
import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';
import type { Perfil } from '@/types/campus';
import { useQuery, useQueryClient } from '@tanstack/react-query';

// Datos y acciones que este contexto ofrece al resto de la app.
type AuthContextValue = {
  session: Session | null;
  perfil: Perfil | null;
  isAdmin: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, nombreCompleto?: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
};

// Traduce al español los errores que devuelve Supabase.
const AUTH_ERRORS: Record<string, string> = {
  'Invalid login credentials': 'Correo o contraseña incorrectos.',
  'User already registered': 'Ya existe una cuenta con ese correo. Iniciá sesión.',
  'Email not confirmed': 'Falta confirmar el correo de esta cuenta.',
  'Signups not allowed for this instance': 'El registro de cuentas está desactivado por ahora.',
};

const authError = (message?: string) => (message ? (AUTH_ERRORS[message] ?? message) : null);

const AuthContext = React.createContext<AuthContextValue | null>(null);

// Proveedor: mantiene la sesión actualizada y la reparte a las pantallas.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = React.useState<Session | null>(null);
  const [authReady, setAuthReady] = React.useState(false);

  // Recupera la sesión guardada en el teléfono y escucha cuando cambia (entrar o salir).
  React.useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      void queryClient.invalidateQueries({ queryKey: queryKeys.session });
    });

    return () => sub.subscription.unsubscribe();
  }, [queryClient]);

  const userId = session?.user.id;

  // El rol (admin o estudiante) está en la tabla "perfiles"; se consulta aquí.
  const perfilQuery = useQuery({
    queryKey: userId ? queryKeys.perfil(userId) : ['perfil', 'none'],
    queryFn: async () => {
      if (!userId) return null;
      const result = await fetchPerfil(userId);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    enabled: !!userId,
  });

  // Iniciar sesión con correo y contraseña.
  const signIn = React.useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: authError(error?.message) };
  }, []);

  // Crear cuenta. La base de datos le asigna automáticamente el rol "estudiante".
  const signUp = React.useCallback(
    async (email: string, password: string, nombreCompleto?: string) => {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: nombreCompleto ? { data: { nombre_completo: nombreCompleto } } : undefined,
      });
      return { error: authError(error?.message) };
    },
    []
  );

  // Cerrar sesión y borrar de la memoria los datos del usuario anterior.
  const signOut = React.useCallback(async () => {
    setSession(null);
    queryClient.removeQueries({ queryKey: ['perfil'] });
    await supabase.auth.signOut();
    queryClient.removeQueries({ queryKey: queryKeys.session });
  }, [queryClient]);

  const value: AuthContextValue = {
    session,
    perfil: perfilQuery.data ?? null,
    isAdmin: perfilQuery.data?.rol === 'admin',
    isLoading: !authReady || (!!userId && perfilQuery.isLoading),
    signIn,
    signUp,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Atajo para leer la sesión desde cualquier componente.
export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
