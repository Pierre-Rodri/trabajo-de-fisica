/**
 * PANTALLA DE INICIO (ruta "/"), la que ve el espectador.
 * Muestra el buscador, el botón del mapa, la opción de proponer cambios y la lista de facultades.
 * Si quien entra es administrador, lo envía directamente al panel admin.
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlatList } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenSafeTop } from '@/components/layout/screen-safe-top';
import { campusLight } from '@/constants/campus-theme';
import { useAuth } from '@/contexts/auth-context';
import { useCampusMap } from '@/contexts/campus-map-context';
import { useFacultades } from '@/features/campus/hooks/use-campus-queries';
import { useMisSolicitudes } from '@/features/solicitudes/hooks/use-solicitudes-queries';
import { isSupabaseConfigured } from '@/lib/supabase-config';
import type { Facultad } from '@/types/campus';

// Nota: el nombre es MapaScreen porque es la pantalla principal del mapa del campus.
export default function MapaScreen() {
  const router = useRouter();
  const { session, isAdmin, isLoading: authLoading, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const { openCampusMap } = useCampusMap();
  const [query, setQuery] = React.useState('');
  // Solicitudes del usuario actual, para mostrar cuántas siguen pendientes.
  const misSolicitudes = useMisSolicitudes(!isAdmin ? session?.user.id : undefined);
  const misSolicitudesPendientes =
    misSolicitudes.data?.filter((s) => s.estado === 'pendiente').length ?? 0;
  // Candado para que varios toques seguidos no abran la misma pantalla repetida.
  const navigatingRef = React.useRef(false);

  // Botón "Proponer": exige tener sesión; si no la hay, avisa y ofrece iniciar sesión.
  const goToPropose = () => {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    setTimeout(() => {
      navigatingRef.current = false;
    }, 1000);

    if (!session) {
      Alert.alert(
        'Iniciá sesión',
        'Necesitás una cuenta para proponer una facultad o ubicación.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Iniciar sesión',
            onPress: () =>
              router.push({ pathname: '/cuenta', params: { next: '/solicitudes/nueva' } }),
          },
        ]
      );
      return;
    }

    router.push('/solicitudes/nueva');
  };

  // Lista de facultades traída desde la base de datos.
  const facultades = useFacultades();
  const isLoading = facultades.isLoading;
  const list = facultades.data ?? [];
  // Buscador: filtra por nombre. useMemo evita recalcular si nada cambió.
  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((f) => f.nombre.toLowerCase().includes(q));
  }, [list, query]);

  // El administrador no usa esta pantalla: se le redirige a su panel.
  React.useEffect(() => {
    if (authLoading || !isAdmin) return;
    router.replace('/admin');
  }, [authLoading, isAdmin, router]);

  if (authLoading || isAdmin) {
    return (
      <ScreenSafeTop backgroundColor={campusLight.background}>
        <View style={styles.bootLoading}>
          <ActivityIndicator color={campusLight.accent} />
        </View>
      </ScreenSafeTop>
    );
  }

  // Cómo se dibuja cada fila de la lista; al tocarla se abre su ficha.
  const renderItem = ({ item }: { item: Facultad }) => (
    <Pressable style={styles.row} onPress={() => router.push(`/facultad/${item.id}`)}>
      <MaterialIcons name="school" size={22} color={campusLight.accent} />
      <Text style={styles.rowText} numberOfLines={2}>
        {item.nombre}
      </Text>
      <MaterialIcons name="chevron-right" size={22} color={campusLight.textMuted} />
    </Pressable>
  );

  // Todo lo que va arriba de la lista (título, buscador y botones).
  const listHeader = (
    <View>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Campus UMSS</Text>
        <View style={styles.headerActions}>
          {session && (
            <Pressable onPress={() => void signOut()} hitSlop={8}>
              <Text style={styles.signOutText}>Cerrar sesión</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() =>
              router.push(isAdmin ? '/admin' : session ? '/solicitudes/mias' : '/cuenta')
            }
            hitSlop={12}
            style={styles.adminBtn}
            accessibilityLabel={isAdmin ? 'Ir al panel admin' : session ? 'Mis solicitudes' : 'Iniciar sesión'}
          >
            <MaterialIcons
              name={isAdmin ? 'admin-panel-settings' : 'account-circle'}
              size={22}
              color={campusLight.accent}
            />
          </Pressable>
        </View>
      </View>

      {!isSupabaseConfigured && (
        <Text style={styles.configWarn}>
          Este APK no tiene Supabase configurado. Reinstalá un build con las variables de entorno en EAS.
        </Text>
      )}

      <TextInput
        style={styles.search}
        placeholder="Buscar facultad por nombre…"
        placeholderTextColor={campusLight.textMuted}
        value={query}
        onChangeText={setQuery}
        autoCapitalize="words"
        autoCorrect={false}
      />

      <Pressable style={styles.openMapBtn} onPress={() => openCampusMap()}>
        <MaterialIcons name="map" size={22} color="#FFFFFF" />
        <Text style={styles.openMapBtnText}>Ver mapa del campus</Text>
      </Pressable>

      {!isAdmin && (
        <Pressable style={styles.proposeBtn} onPress={goToPropose}>
          <MaterialIcons name="add-location-alt" size={20} color={campusLight.accent} />
          <Text style={styles.proposeBtnText}>Proponer facultad o ubicación</Text>
        </Pressable>
      )}

      {!isAdmin && session && (
        <Pressable style={styles.misSolicitudesBtn} onPress={() => router.push('/solicitudes/mias')}>
          <Text style={styles.misSolicitudesText}>Mis solicitudes</Text>
          {misSolicitudesPendientes > 0 && (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>{misSolicitudesPendientes}</Text>
            </View>
          )}
          <MaterialIcons name="chevron-right" size={18} color={campusLight.textMuted} />
        </Pressable>
      )}

      {facultades.isError && (
        <Text style={styles.warn}>
          No se pudieron cargar las facultades. Revisá tu conexión y deslizá hacia abajo.
        </Text>
      )}

      <Text style={styles.sectionLabel}>Facultades</Text>
    </View>
  );

  return (
    <ScreenSafeTop backgroundColor={campusLight.background} edges={['top']}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl
            refreshing={!isLoading && facultades.isRefetching}
            onRefresh={() => void facultades.refetch()}
          />
        }
        ListHeaderComponent={listHeader}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.listContent, { paddingBottom: 16 + insets.bottom }]}
        style={styles.root}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {list.length === 0
              ? 'Aún no hay facultades cargadas.'
              : 'No hay facultades que coincidan con la búsqueda.'}
          </Text>
        }
      />
    </ScreenSafeTop>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: campusLight.text,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  adminBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: campusLight.surface,
    borderWidth: 1,
    borderColor: campusLight.border,
  },
  search: {
    backgroundColor: campusLight.surface,
    borderWidth: 1,
    borderColor: campusLight.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: campusLight.text,
    marginBottom: 10,
  },
  openMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: campusLight.accent,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  openMapBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  proposeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: campusLight.surface,
    borderWidth: 1,
    borderColor: campusLight.border,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  proposeBtnText: {
    color: campusLight.accent,
    fontSize: 15,
    fontWeight: '700',
  },
  misSolicitudesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
  },
  misSolicitudesText: { color: campusLight.textMuted, fontSize: 14, fontWeight: '600' },
  signOutText: { color: '#B91C1C', fontSize: 13, fontWeight: '600' },
  pendingBadge: {
    backgroundColor: '#DC2626',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  pendingBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  warn: { color: '#B45309', fontSize: 13, marginBottom: 8, lineHeight: 18 },
  configWarn: {
    color: '#B91C1C',
    fontSize: 13,
    marginBottom: 10,
    lineHeight: 18,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: campusLight.textMuted,
    marginBottom: 8,
  },
  listContent: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: campusLight.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: campusLight.border,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  rowText: { flex: 1, fontSize: 16, color: campusLight.text, fontWeight: '600' },
  empty: { color: campusLight.textMuted, textAlign: 'center', marginTop: 24 },
  bootLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
