/**
 * CREAR, EDITAR O ELIMINAR UNA FACULTAD (solo admin).
 * Si el id de la dirección es "nueva", se crea; si no, se edita la existente.
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { campusLight } from '@/constants/campus-theme';
import {
  CampusMapView,
  facultadImagenUrl,
} from '@/features/campus/components/campus-map-view';
import { useFacultad } from '@/features/campus/hooks/use-campus-queries';
import {
  createFacultad,
  deleteFacultad,
  updateFacultad,
  uploadFacultadImagen,
} from '@/lib/api/campus';
import { queryKeys } from '@/lib/query-keys';

export default function AdminFacultadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'nueva';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  // Al editar, se traen los datos actuales.
  const existing = useFacultad(isNew ? undefined : id);

  const [nombre, setNombre] = React.useState('');
  const [detalles, setDetalles] = React.useState('');
  const [latitud, setLatitud] = React.useState(-17.3934);
  const [longitud, setLongitud] = React.useState(-66.145);
  const [localImageUri, setLocalImageUri] = React.useState<string | null>(null);
  const [localMime, setLocalMime] = React.useState('image/jpeg');
  // El mapa se muestra solo cuando los datos ya cargaron, para centrarse donde corresponde.
  const [hydrated, setHydrated] = React.useState(isNew);

  // Rellena el formulario con los datos existentes.
  React.useEffect(() => {
    if (hydrated) return;
    if (existing.data) {
      setNombre(existing.data.nombre);
      setDetalles(existing.data.detalles);
      setLatitud(existing.data.latitud);
      setLongitud(existing.data.longitud);
      setHydrated(true);
    }
  }, [hydrated, existing.data]);

  // Guardar: crea o actualiza, y sube la foto si se eligió una.
  const saveMutation = useMutation({
    mutationFn: async () => {
      const trimmed = nombre.trim();
      if (!trimmed) throw new Error('El nombre es obligatorio');

      if (isNew) {
        const created = await createFacultad({
          nombre: trimmed,
          detalles: detalles.trim(),
          latitud,
          longitud,
        });
        if (!created.ok) throw new Error(created.error);
        if (localImageUri) {
          const up = await uploadFacultadImagen(created.data.id, localImageUri, localMime);
          if (!up.ok) throw new Error(up.error);
          const updated = await updateFacultad(created.data.id, {
            imagen_storage_path: up.data,
          });
          if (!updated.ok) throw new Error(updated.error);
        }
        return created.data.id;
      }

      const updated = await updateFacultad(id!, {
        nombre: trimmed,
        detalles: detalles.trim(),
        latitud,
        longitud,
      });
      if (!updated.ok) throw new Error(updated.error);

      if (localImageUri) {
        const up = await uploadFacultadImagen(id!, localImageUri, localMime);
        if (!up.ok) throw new Error(up.error);
        const withImg = await updateFacultad(id!, { imagen_storage_path: up.data });
        if (!withImg.ok) throw new Error(withImg.error);
      }
      return id!;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.facultades });
      router.back();
    },
  });

  // Eliminar la facultad.
  const deleteMutation = useMutation({
    mutationFn: async () => {
      const result = await deleteFacultad(id!);
      if (!result.ok) throw new Error(result.error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.facultades });
      router.back();
    },
    onError: (e: Error) => Alert.alert('No se pudo eliminar', e.message),
  });

  // Elegir una foto de la galería.
  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso', 'Necesitamos acceso a la galería.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      setLocalImageUri(result.assets[0].uri);
      setLocalMime(result.assets[0].mimeType ?? 'image/jpeg');
    }
  };

  const previewImage =
    localImageUri ?? facultadImagenUrl(existing.data?.imagen_storage_path ?? null);

  // Pide confirmación antes de borrar.
  const confirmDelete = () => {
    Alert.alert('Eliminar facultad', '¿Seguro que querés eliminar esta facultad?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => deleteMutation.mutate() },
    ]);
  };

  if (existing.isLoading || (!hydrated && existing.data)) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={campusLight.accent} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: isNew ? 'Nueva facultad' : 'Editar facultad',
          headerShown: true,
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>Imagen de la facultad</Text>
        <Pressable onPress={pickImage}>
          {previewImage ? (
            <Image source={{ uri: previewImage }} style={styles.hero} contentFit="cover" />
          ) : (
            <View style={styles.heroPlaceholder}>
              <MaterialIcons name="add-a-photo" size={32} color={campusLight.accent} />
              <Text style={styles.placeholderText}>Tocá para elegir imagen</Text>
            </View>
          )}
        </Pressable>

        <Text style={styles.label}>Nombre</Text>
        <TextInput style={styles.input} value={nombre} onChangeText={setNombre} placeholder="Ej. Facultad de Ingeniería" />

        <Text style={styles.label}>Detalles</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={detalles}
          onChangeText={setDetalles}
          placeholder="Edificio, piso, horarios, contacto…"
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.label}>Ubicación en el mapa</Text>
        <Text style={styles.hint}>Mové el mapa hasta dejar el pin en su lugar y tocá Guardar.</Text>
        <View style={styles.mapBox}>
          <CampusMapView
            facultades={[]}
            editablePin={{
              latitud,
              longitud,
              onPinChange: (lat, lng) => {
                setLatitud(lat);
                setLongitud(lng);
              },
            }}
          />
        </View>

        <Pressable
          style={styles.primaryBtn}
          onPress={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
        >
          {saveMutation.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryBtnText}>Guardar</Text>
          )}
        </Pressable>

        {saveMutation.error && (
          <Text style={styles.error}>{(saveMutation.error as Error).message}</Text>
        )}

        {!isNew && (
          <Pressable style={styles.dangerBtn} onPress={confirmDelete} disabled={deleteMutation.isPending}>
            <Text style={styles.dangerBtnText}>Eliminar facultad</Text>
          </Pressable>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: campusLight.text, marginTop: 8 },
  hint: { fontSize: 13, color: campusLight.textMuted, marginBottom: 4 },
  input: {
    backgroundColor: campusLight.surface,
    borderWidth: 1,
    borderColor: campusLight.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: campusLight.text,
  },
  multiline: { minHeight: 100 },
  hero: { width: '100%', height: 160, borderRadius: 12 },
  heroPlaceholder: {
    height: 160,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: campusLight.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  placeholderText: { color: campusLight.textMuted },
  mapBox: { height: 360 },
  primaryBtn: {
    backgroundColor: campusLight.accent,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  dangerBtn: { paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  dangerBtnText: { color: '#B91C1C', fontWeight: '700' },
  error: { color: '#B91C1C', textAlign: 'center' },
});
