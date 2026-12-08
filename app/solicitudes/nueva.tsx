/**
 * FORMULARIO DE SOLICITUD (espectador).
 * Dos tipos:
 *  - edicion: corregir la ubicación de una facultad existente.
 *  - alta: proponer una facultad nueva con nombre, detalles, foto y ubicación.
 * Nada se publica hasta que un administrador lo aprueba.
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
import { useAuth } from '@/contexts/auth-context';
import { CampusMapView } from '@/features/campus/components/campus-map-view';
import { useFacultades } from '@/features/campus/hooks/use-campus-queries';
import { uploadFile } from '@/lib/api/campus';
import { createSolicitud } from '@/lib/api/solicitudes';
import { BUCKETS } from '@/lib/storage-urls';
import { queryKeys } from '@/lib/query-keys';
import type { Facultad } from '@/types/campus';

type Tipo = 'edicion' | 'alta';

// Pantalla del formulario.
export default function NuevaSolicitudScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const facultades = useFacultades();
  // Si se llega desde una facultad concreta, su id viene en la dirección.
  const { facultadId: facultadIdParam } = useLocalSearchParams<{ facultadId?: string }>();

  const [tipo, setTipo] = React.useState<Tipo>('edicion');
  const [facultadId, setFacultadId] = React.useState<string | null>(null);
  const preselectedRef = React.useRef(false);
  const [nombre, setNombre] = React.useState('');
  const [detalles, setDetalles] = React.useState('');
  const [latitud, setLatitud] = React.useState(-17.3934);
  const [longitud, setLongitud] = React.useState(-66.145);
  const [localImageUri, setLocalImageUri] = React.useState<string | null>(null);
  const [localMime, setLocalMime] = React.useState('image/jpeg');
  const [pickerOpen, setPickerOpen] = React.useState(false);

  const list = facultades.data ?? [];
  // En ese caso la facultad queda fija y solo se puede mover el pin.
  const isFacultadLocked = !!facultadIdParam;
  const selectedFacultad = list.find((f) => f.id === facultadId) ?? null;

  // Al elegir una facultad, el pin parte de su ubicación actual.
  const selectFacultad = (f: Facultad) => {
    setFacultadId(f.id);
    setLatitud(f.latitud);
    setLongitud(f.longitud);
    setPickerOpen(false);
  };

  // Preselecciona una sola vez la facultad recibida.
  React.useEffect(() => {
    if (preselectedRef.current || !facultadIdParam || !facultades.data?.length) return;
    const f = facultades.data.find((x) => x.id === facultadIdParam);
    if (f) {
      setTipo('edicion');
      selectFacultad(f);
    }
    preselectedRef.current = true;
  }, [facultadIdParam, facultades.data]);

  // Pide permiso y abre la galería del teléfono.
  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso', 'Necesitamos acceso a la galería.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!result.canceled && result.assets[0]) {
      setLocalImageUri(result.assets[0].uri);
      setLocalMime(result.assets[0].mimeType ?? 'image/jpeg');
    }
  };

  // Envía la solicitud a la base de datos.
  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!session) throw new Error('Necesitás iniciar sesión.');

      if (tipo === 'edicion') {
        if (!facultadId) throw new Error('Elegí qué facultad querés ubicar.');
        const created = await createSolicitud({
          tipo: 'edicion',
          solicitante_id: session.user.id,
          facultad_id: facultadId,
          latitud,
          longitud,
        });
        if (!created.ok) throw new Error(created.error);
        return created.data;
      }

      const trimmed = nombre.trim();
      if (!trimmed) throw new Error('El nombre de la facultad es obligatorio.');

      // La imagen se sube antes: un espectador no tiene permiso para actualizar su solicitud.
      let imagenPath: string | null = null;
      if (localImageUri) {
        const ext = localMime.includes('png') ? 'png' : 'jpg';
        const path = `solicitudes/${session.user.id}-${Date.now()}/imagen.${ext}`;
        const up = await uploadFile(BUCKETS.facultadImagen, path, localImageUri, localMime);
        if (!up.ok) throw new Error(up.error);
        imagenPath = up.data;
      }

      const created = await createSolicitud({
        tipo: 'alta',
        solicitante_id: session.user.id,
        nombre: trimmed,
        detalles: detalles.trim(),
        latitud,
        longitud,
        imagen_storage_path: imagenPath,
      });
      if (!created.ok) throw new Error(created.error);

      return created.data;
    },
    onSuccess: () => {
      if (session) void queryClient.invalidateQueries({ queryKey: queryKeys.misSolicitudes(session.user.id) });
      router.replace('/solicitudes/mias');
    },
  });

  // Sin sesión no se puede enviar nada.
  if (!session) {
    return <Redirect href={{ pathname: '/cuenta', params: { next: '/solicitudes/nueva' } }} />;
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Proponer al mapa', headerShown: true }} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Selector del tipo de solicitud. */}
        {!isFacultadLocked && (
          <View style={styles.toggle}>
            <Pressable
              style={[styles.toggleBtn, tipo === 'edicion' && styles.toggleBtnActive]}
              onPress={() => setTipo('edicion')}
            >
              <Text style={[styles.toggleText, tipo === 'edicion' && styles.toggleTextActive]}>
                Ubicar facultad existente
              </Text>
            </Pressable>
            <Pressable
              style={[styles.toggleBtn, tipo === 'alta' && styles.toggleBtnActive]}
              onPress={() => setTipo('alta')}
            >
              <Text style={[styles.toggleText, tipo === 'alta' && styles.toggleTextActive]}>
                Proponer facultad nueva
              </Text>
            </Pressable>
          </View>
        )}

        {tipo === 'edicion' && isFacultadLocked && (
          <>
            <Text style={styles.label}>Facultad</Text>
            <View style={styles.lockedFacultad}>
              <MaterialIcons name="school" size={20} color={campusLight.accent} />
              <Text style={styles.lockedFacultadText} numberOfLines={2}>
                {selectedFacultad?.nombre ?? 'Cargando…'}
              </Text>
            </View>
          </>
        )}

        {/* Lista desplegable para elegir la facultad. */}
        {tipo === 'edicion' && !isFacultadLocked && (
          <>
            <Text style={styles.label}>¿Qué facultad querés ubicar o corregir?</Text>
            <Pressable style={styles.dropdownBtn} onPress={() => setPickerOpen(true)}>
              <Text
                style={[styles.dropdownBtnText, !selectedFacultad && styles.dropdownPlaceholder]}
                numberOfLines={1}
              >
                {selectedFacultad?.nombre ?? 'Elegí una facultad…'}
              </Text>
              <MaterialIcons name="arrow-drop-down" size={24} color={campusLight.textMuted} />
            </Pressable>

            <Modal
              visible={pickerOpen}
              transparent
              animationType="fade"
              onRequestClose={() => setPickerOpen(false)}
            >
              <Pressable style={styles.pickerScrim} onPress={() => setPickerOpen(false)}>
                <View style={styles.pickerCard}>
                  <Text style={styles.pickerTitle}>Elegí una facultad</Text>
                  <ScrollView style={styles.pickerList}>
                    {list.map((f) => (
                      <Pressable
                        key={f.id}
                        style={[styles.pickerRow, f.id === facultadId && styles.pickerRowActive]}
                        onPress={() => selectFacultad(f)}
                      >
                        <Text
                          style={[
                            styles.pickerRowText,
                            f.id === facultadId && styles.pickerRowTextActive,
                          ]}
                        >
                          {f.nombre}
                        </Text>
                        {f.id === facultadId && (
                          <MaterialIcons name="check" size={20} color={campusLight.accent} />
                        )}
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              </Pressable>
            </Modal>
          </>
        )}

        {/* Campos de la facultad nueva. */}
        {tipo === 'alta' && (
          <>
            <Text style={styles.label}>Imagen (opcional)</Text>
            <Pressable onPress={pickImage}>
              {localImageUri ? (
                <Image source={{ uri: localImageUri }} style={styles.hero} contentFit="cover" />
              ) : (
                <View style={styles.heroPlaceholder}>
                  <MaterialIcons name="add-a-photo" size={32} color={campusLight.accent} />
                  <Text style={styles.placeholderText}>Tocá para elegir imagen</Text>
                </View>
              )}
            </Pressable>

            <Text style={styles.label}>Nombre de la facultad</Text>
            <TextInput
              style={styles.input}
              value={nombre}
              onChangeText={setNombre}
              placeholder="Ej. Facultad de Ingeniería"
            />

            <Text style={styles.label}>Detalles</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={detalles}
              onChangeText={setDetalles}
              placeholder="Edificio, horarios, contacto…"
              multiline
              textAlignVertical="top"
            />
          </>
        )}

        <Text style={styles.label}>Ubicación en el mapa</Text>
        <Text style={styles.hint}>
          Movés el mapa hasta dejar el pin (azul) en el lugar correcto. Los demás pines son las
          facultades ya cargadas, para que te ubiques.
        </Text>
        <View style={styles.mapBox}>
          <CampusMapView
            key={tipo === 'edicion' ? (facultadId ?? 'sin-seleccion') : 'alta'}
            facultades={list}
            showFacultadesWhileEditing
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
          onPress={() => submitMutation.mutate()}
          disabled={submitMutation.isPending}
        >
          {submitMutation.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryBtnText}>Enviar solicitud</Text>
          )}
        </Pressable>

        {submitMutation.error && (
          <Text style={styles.error}>{(submitMutation.error as Error).message}</Text>
        )}

        <Text style={styles.footerHint}>
          Un administrador revisará tu propuesta antes de que aparezca en el mapa público. Podés ver el
          estado en «Mis solicitudes».
        </Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 8 },
  toggle: {
    flexDirection: 'row',
    backgroundColor: campusLight.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: campusLight.border,
    padding: 4,
    marginBottom: 8,
  },
  toggleBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 9 },
  toggleBtnActive: { backgroundColor: campusLight.accent },
  toggleText: { fontWeight: '700', color: campusLight.textMuted, fontSize: 13, textAlign: 'center' },
  toggleTextActive: { color: '#FFFFFF' },
  label: { fontSize: 14, fontWeight: '700', color: campusLight.text, marginTop: 8 },
  hint: { fontSize: 13, color: campusLight.textMuted, marginBottom: 4 },
  lockedFacultad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: campusLight.surface,
    borderWidth: 1,
    borderColor: campusLight.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 4,
  },
  lockedFacultadText: { flex: 1, color: campusLight.text, fontWeight: '700', fontSize: 15 },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: campusLight.surface,
    borderWidth: 1,
    borderColor: campusLight.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 4,
  },
  dropdownBtnText: { flex: 1, color: campusLight.text, fontWeight: '600', fontSize: 15 },
  dropdownPlaceholder: { color: campusLight.textMuted, fontWeight: '400' },
  pickerScrim: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  pickerCard: {
    width: '100%',
    maxHeight: '70%',
    backgroundColor: campusLight.surface,
    borderRadius: 16,
    padding: 16,
  },
  pickerTitle: { fontSize: 16, fontWeight: '800', color: campusLight.text, marginBottom: 8 },
  pickerList: { flexGrow: 0 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  pickerRowActive: { backgroundColor: campusLight.background },
  pickerRowText: { flex: 1, color: campusLight.text, fontSize: 15, fontWeight: '600' },
  pickerRowTextActive: { color: campusLight.accent },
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
  mapBox: { height: 320 },
  primaryBtn: {
    backgroundColor: campusLight.accent,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  error: { color: '#B91C1C', textAlign: 'center' },
  footerHint: {
    fontSize: 12,
    color: campusLight.textMuted,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
});
