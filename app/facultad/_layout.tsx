/**
 * Las fichas de facultad se abren como ventana emergente.
 */

import { Stack } from 'expo-router';

export default function FacultadLayout() {
  return <Stack screenOptions={{ presentation: 'modal', headerShown: false }} />;
}
