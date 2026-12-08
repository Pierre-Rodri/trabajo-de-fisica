/**
 * MIS SOLICITUDES: el espectador ve el estado de lo que envió
 * (pendiente, aprobada o rechazada con su motivo).
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Redirect, Stack } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { campusLight } from '@/constants/campus-theme';
import { useAuth } from '@/contexts/auth-context';
import { useFacultades } from '@/features/campus/hooks/use-campus-queries';
import { useMisSolicitudes } from '@/features/solicitudes/hooks/use-solicitudes-queries';
import type { Solicitud, SolicitudEstado } from '@/types/campus';

// Texto de cada estado.
const ESTADO_LABEL: Record<SolicitudEstado, string> = {
  pendiente: 'Pendiente',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
};

// Color de cada estado.
const ESTADO_COLOR: Record<SolicitudEstado, string> = {
  pendiente: '#B45309',
  aprobada: '#166534',
  rechazada: '#B91C1C',
};

export default function MisSolicitudesScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const misSolicitudes = useMisSolicitudes(session?.user.id);
  const facultades = useFacultades();

  if (!session) {
    return <Redirect href={{ pathname: '/cuenta', params: { next: '/solicitudes/mias' } }} />;
  }

  // Título de cada solicitud según su tipo.
  const nombreFacultad = (s: Solicitud) => {
    if (s.tipo === 'alta') return s.nombre ?? 'Facultad nueva';
    const f = facultades.data?.find((x) => x.id === s.facultad_id);
    return f ? `Ubicación de ${f.nombre}` : 'Ubicación de facultad';
  };

  // Tarjeta de una solicitud.
  const renderItem = (s: Solicitud) => (
    <View key={s.id} style={styles.row}>
      <View style={styles.rowHeader}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {nombreFacultad(s)}
        </Text>
        <View style={[styles.badge, { backgroundColor: `${ESTADO_COLOR[s.estado]}1A` }]}>
          <Text style={[styles.badgeText, { color: ESTADO_COLOR[s.estado] }]}>
            {ESTADO_LABEL[s.estado]}
          </Text>
        </View>
      </View>
      <Text style={styles.rowMeta}>
        {s.tipo === 'alta' ? 'Alta de facultad' : 'Edición de ubicación'} ·{' '}
        {new Date(s.creado_en).toLocaleDateString()}
      </Text>
      {s.estado === 'rechazada' && s.motivo_rechazo && (
        <Text style={styles.motivo}>Motivo: {s.motivo_rechazo}</Text>
      )}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: 'Mis solicitudes', headerShown: true }} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: 16 + insets.bottom }]}
        refreshControl={
          <RefreshControl
            refreshing={misSolicitudes.isRefetching}
            onRefresh={() => void misSolicitudes.refetch()}
          />
        }
      >
        {misSolicitudes.isError && (
          <Text style={styles.motivo}>No se pudieron cargar. Deslizá hacia abajo para reintentar.</Text>
        )}

        {misSolicitudes.isLoading && (
          <View style={styles.centered}>
            <ActivityIndicator color={campusLight.accent} />
          </View>
        )}

        {misSolicitudes.isSuccess && misSolicitudes.data.length === 0 && (
          <View style={styles.centered}>
            <MaterialIcons name="inbox" size={32} color={campusLight.textMuted} />
            <Text style={styles.empty}>Todavía no enviaste ninguna solicitud.</Text>
          </View>
        )}

        {(misSolicitudes.data ?? []).map(renderItem)}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: campusLight.background },
  content: { flexGrow: 1, padding: 16, gap: 10 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 60 },
  empty: { color: campusLight.textMuted, textAlign: 'center' },
  row: {
    backgroundColor: campusLight.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: campusLight.border,
    padding: 14,
  },
  rowHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  rowTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: campusLight.text },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  rowMeta: { fontSize: 12, color: campusLight.textMuted, marginTop: 6 },
  motivo: { fontSize: 13, color: '#B91C1C', marginTop: 6 },
});
