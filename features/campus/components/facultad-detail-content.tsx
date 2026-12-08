/**
 * FICHA DE UNA FACULTAD: foto, nombre y descripción.
 * Se usa en dos lugares: como pantalla completa y como panel encima del mapa.
 * El espectador tiene además el botón para proponer una corrección de ubicación.
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { campusLight } from '@/constants/campus-theme';
import { useAuth } from '@/contexts/auth-context';
import { facultadImagenUrl } from '@/features/campus/components/campus-map-view';
import { useFacultad } from '@/features/campus/hooks/use-campus-queries';

// Datos y acciones que recibe la ficha.
type Props = {
  id: string;
  onClose: () => void;
  onOpenMap?: () => void;
  /** Cierra el modal del mapa si está abierto (evita navegar "detrás" de él). */
  onCloseMap?: () => void;
  showMapButton?: boolean;
  /** `sheet` = panel compacto (p. ej. sobre el mapa). `full` = pantalla modal completa. */
  variant?: 'full' | 'sheet';
};

export function FacultadDetailContent({
  id,
  onClose,
  onOpenMap,
  onCloseMap,
  showMapButton = true,
  variant = 'full',
}: Props) {
  // Trae la facultad desde la base de datos.
  const facultad = useFacultad(id);
  const f = facultad.data;
  const imagenUrl = facultadImagenUrl(f?.imagen_storage_path);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isSheet = variant === 'sheet';
  const router = useRouter();
  const { session, isAdmin } = useAuth();
  const navigatingRef = React.useRef(false);

  // Cierra el mapa y abre el formulario con esta facultad ya elegida.
  const goToProposeEdit = () => {
    onCloseMap?.();
    onClose();
    router.push({ pathname: '/solicitudes/nueva', params: { facultadId: id } } as Href);
  };

  // Al tocar "Proponer corrección": si no hay sesión, primero pide iniciarla.
  const proposeEdit = () => {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    setTimeout(() => {
      navigatingRef.current = false;
    }, 1000);

    if (!session) {
      Alert.alert(
        'Iniciá sesión',
        'Necesitás una cuenta para proponer una corrección de ubicación.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Iniciar sesión',
            onPress: () => {
              onCloseMap?.();
              onClose();
              router.push({
                pathname: '/cuenta',
                params: { next: `/solicitudes/nueva?facultadId=${id}` },
              } as Href);
            },
          },
        ]
      );
      return;
    }

    goToProposeEdit();
  };

  const heroHeight = isSheet
    ? Math.min(120, windowWidth * 0.3)
    : Math.min(220, windowWidth * 0.52);

  return (
    <View style={[styles.wrap, isSheet && styles.wrapSheet]}>
      <View style={[styles.header, isSheet && styles.headerSheet]}>
        <Pressable onPress={onClose} hitSlop={12} style={styles.iconBtn}>
          <MaterialIcons name="close" size={isSheet ? 24 : 26} color={campusLight.text} />
        </Pressable>
        <Text style={[styles.headerTitle, isSheet && styles.headerTitleSheet]} numberOfLines={1}>
          Facultad
        </Text>
        <View style={styles.iconBtn} />
      </View>

      {facultad.isLoading && (
        <View style={styles.centered}>
          <ActivityIndicator color={campusLight.accent} />
        </View>
      )}

      {!facultad.isLoading && !f && (
        <Text style={styles.error}>No se encontró esta facultad.</Text>
      )}

      {f && (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 12) + 8 },
          ]}
          showsVerticalScrollIndicator={false}
          bounces={isSheet}
        >
          {imagenUrl ? (
            <Image
              source={{ uri: imagenUrl }}
              style={[styles.hero, { height: heroHeight }]}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.heroPlaceholder, { height: heroHeight }]}>
              <MaterialIcons name="photo" size={isSheet ? 32 : 40} color={campusLight.textMuted} />
              <Text style={styles.placeholderText}>Sin imagen</Text>
            </View>
          )}

          <Text style={[styles.nombre, isSheet && styles.nombreSheet]}>{f.nombre}</Text>

          {f.detalles ? (
            <Text style={styles.detalles}>{f.detalles}</Text>
          ) : (
            <Text style={styles.detallesMuted}>Sin detalles adicionales.</Text>
          )}

          {showMapButton && onOpenMap && (
            <Pressable style={styles.mapOpenBtn} onPress={onOpenMap}>
              <MaterialIcons name="map" size={22} color="#FFFFFF" />
              <Text style={styles.mapOpenBtnText}>Ver en mapa del campus</Text>
            </Pressable>
          )}

          {!isAdmin && (
            <Pressable style={styles.proposeEditBtn} onPress={proposeEdit}>
              <MaterialIcons name="edit-location-alt" size={20} color={campusLight.accent} />
              <Text style={styles.proposeEditBtnText}>Proponer corrección de ubicación</Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: campusLight.background,
  },
  wrapSheet: {
    minHeight: 0,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: campusLight.border,
    backgroundColor: campusLight.surface,
  },
  headerSheet: {
    paddingVertical: 6,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: campusLight.text },
  headerTitleSheet: { fontSize: 16 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  hero: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: campusLight.border,
  },
  heroPlaceholder: {
    borderRadius: 12,
    backgroundColor: campusLight.surface,
    borderWidth: 1,
    borderColor: campusLight.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  placeholderText: { color: campusLight.textMuted, fontSize: 13 },
  nombre: {
    fontSize: 22,
    fontWeight: '800',
    color: campusLight.text,
    marginTop: 14,
    marginBottom: 8,
    lineHeight: 28,
  },
  nombreSheet: {
    fontSize: 19,
    lineHeight: 25,
    marginTop: 12,
  },
  detalles: { fontSize: 16, lineHeight: 24, color: campusLight.text },
  detallesMuted: { fontSize: 15, color: campusLight.textMuted, fontStyle: 'italic' },
  mapOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    backgroundColor: campusLight.accent,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  mapOpenBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  proposeEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: campusLight.border,
  },
  proposeEditBtnText: {
    color: campusLight.accent,
    fontSize: 15,
    fontWeight: '700',
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  error: { color: '#B91C1C', padding: 20, textAlign: 'center' },
});
