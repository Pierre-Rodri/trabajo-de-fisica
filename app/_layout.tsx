/**
 * PUNTO DE ENTRADA de la app (layout raíz de Expo Router).
 * Envuelve todas las pantallas con los "proveedores" compartidos: gestos, áreas seguras,
 * caché de datos (React Query), sesión del usuario y el mapa del campus.
 */

import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, DefaultTheme } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import * as React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary } from '@/components/shared/error-boundary';
import { campusLight } from '@/constants/campus-theme';
import { AuthProvider } from '@/contexts/auth-context';
import { CampusMapProvider } from '@/contexts/campus-map-context';
import { queryClient } from '@/lib/query-client';
import { repairStaleSupabaseSession } from '@/lib/supabase-auth-session';

void SplashScreen.preventAutoHideAsync();

// Colores que usa la navegación entre pantallas.
const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: campusLight.background,
    card: campusLight.surface,
    text: campusLight.text,
    primary: campusLight.accent,
    border: campusLight.border,
  },
};

// Componente raíz: todo lo que se ve en la app cuelga de aquí.
export default function RootLayout() {
  // Oculta la pantalla de carga inicial (splash) cuando la app ya está lista.
  React.useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  // Si quedó guardada una sesión vencida o rota, la limpia para evitar errores al abrir.
  React.useEffect(() => {
    void repairStaleSupabaseSession();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: campusLight.background }}>
      <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <CampusMapProvider>
          <ThemeProvider value={navTheme}>
            <ErrorBoundary>
              {/* Lista de pantallas disponibles. "modal" significa que se abre por encima de la actual. */}
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: campusLight.background },
                  headerBackButtonDisplayMode: 'minimal',
                  headerBackTitle: '',
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="cuenta" options={{ presentation: 'modal' }} />
                <Stack.Screen name="facultad" options={{ presentation: 'modal' }} />
                <Stack.Screen name="solicitudes" options={{ presentation: 'modal' }} />
                <Stack.Screen name="admin" />
              </Stack>
              <StatusBar style="dark" />
            </ErrorBoundary>
          </ThemeProvider>
          </CampusMapProvider>
        </AuthProvider>
      </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
