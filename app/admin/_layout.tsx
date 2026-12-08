/**
 * PROTECCIÓN DEL PANEL ADMIN: ninguna pantalla bajo /admin se muestra a quien no sea administrador.
 * La seguridad real además está en la base de datos (políticas RLS).
 */

import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { campusLight } from '@/constants/campus-theme';
import { useAuth } from '@/contexts/auth-context';

export default function AdminLayout() {
  const { isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: campusLight.background }}>
        <ActivityIndicator color={campusLight.accent} />
      </View>
    );
  }

  // Si no es admin, se le devuelve al inicio.
  if (!isAdmin) {
    return <Redirect href="/" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: campusLight.background },
        headerBackButtonDisplayMode: 'minimal',
        headerBackTitle: '',
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Panel admin' }} />
      <Stack.Screen
        name="facultad/[id]"
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: campusLight.background },
          headerTintColor: campusLight.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
        }}
      />
    </Stack>
  );
}
