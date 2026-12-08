/**
 * Ruta "/facultad/[id]": ficha de una facultad a pantalla completa. [id] es su identificador.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { campusLight } from '@/constants/campus-theme';
import { useCampusMap } from '@/contexts/campus-map-context';
import { FacultadDetailContent } from '@/features/campus/components/facultad-detail-content';

export default function FacultadDetailScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const router = useRouter();
  const { openCampusMapDeferred, closeCampusMap } = useCampusMap();

  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  if (!id) {
    return null;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <FacultadDetailContent
        id={id}
        variant="full"
        onClose={() => router.back()}
        onCloseMap={closeCampusMap}
        onOpenMap={() => {
          openCampusMapDeferred(id);
          router.back();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: campusLight.background },
});
