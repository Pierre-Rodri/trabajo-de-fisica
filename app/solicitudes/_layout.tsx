/**
 * Las pantallas de solicitudes se abren como ventana emergente.
 */

import { Stack } from 'expo-router';

export default function SolicitudesLayout() {
  return <Stack screenOptions={{ presentation: 'modal', headerShown: false }} />;
}
