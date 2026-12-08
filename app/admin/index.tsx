/**
 * PANEL DEL ADMINISTRADOR.
 * Pestaña Facultades: crear, editar y ver en el mapa.
 * Pestaña Solicitudes: revisar lo que envían los espectadores, corregirlo, aprobarlo o rechazarlo.
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ScreenSafeTop } from '@/components/layout/screen-safe-top';
import { campusLight } from '@/constants/campus-theme';
import { useAuth } from '@/contexts/auth-context';
import { useCampusMap } from '@/contexts/campus-map-context';
import { CampusMapView, facultadImagenUrl } from '@/features/campus/components/campus-map-view';
import { useFacultades } from '@/features/campus/hooks/use-campus-queries';
import { useSolicitudesPendientes } from '@/features/solicitudes/hooks/use-solicitudes-queries';
import { approveSolicitud, rejectSolicitud, updateSolicitud } from '@/lib/api/solicitudes';
import { queryKeys } from '@/lib/query-keys';
import type { Facultad, Solicitud } from '@/types/campus';

// Las dos pestañas del panel.
type Tab = 'facultades' | 'solicitudes';

export default function AdminPanelScreen() {
  const { signOut, session } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { openAdminCampusMap } = useCampusMap();

  // Pestaña visible.
  const [activeTab, setActiveTab] = React.useState<Tab>('facultades');

  // Datos: facultades registradas y solicitudes pendientes.
  const facultades = useFacultades();
  const list = facultades.data ?? [];
  const pendientes = useSolicitudesPendientes(true);
  const pendientesList = pendientes.data ?? [];
  const pendientesCount = pendientesList.length;

  // --- Tab "Facultades" ---
  // Facultad marcada en la lista.
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const selectFacultad = (f: Facultad) => setSelectedId(f.id);

  // --- Tab "Solicitudes" ---
  // Solicitud que se está rechazando y el motivo escrito.
  const [rejectTarget, setRejectTarget] = React.useState<Solicitud | null>(null);
  const [motivo, setMotivo] = React.useState('');

  // Solicitud abierta en revisión, con copias editables de sus datos.
  const [reviewTarget, setReviewTarget] = React.useState<Solicitud | null>(null);
  const [editNombre, setEditNombre] = React.useState('');
  const [editDetalles, setEditDetalles] = React.useState('');
  const [editLat, setEditLat] = React.useState(0);
  const [editLng, setEditLng] = React.useState(0);

  // Abre la revisión y copia los datos de la solicitud al formulario.
  const openReview = (s: Solicitud) => {
    setReviewTarget(s);
    setEditNombre(s.nombre ?? '');
    setEditDetalles(s.detalles ?? '');
    setEditLat(s.latitud);
    setEditLng(s.longitud);
  };

  // Indica si el admin cambió algo respecto a lo que envió el usuario.
  const isDirty =
    !!reviewTarget &&
    (editNombre !== (reviewTarget.nombre ?? '') ||
      editDetalles !== (reviewTarget.detalles ?? '') ||
      editLat !== reviewTarget.latitud ||
      editLng !== reviewTarget.longitud);

  // Tras un cambio, vuelve a pedir los datos para que la pantalla se actualice.
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.solicitudesPendientes });
    void queryClient.invalidateQueries({ queryKey: queryKeys.facultades });
  };

  // Aprobar: la propuesta se publica en el mapa.
  const approveMutation = useMutation({
    mutationFn: async (s: Solicitud) => {
      if (!session) throw new Error('Sesión inválida.');
      const result = await approveSolicitud(s, session.user.id);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    onSuccess: invalidate,
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  // Rechazar: se guarda el motivo para que el usuario lo vea.
  const rejectMutation = useMutation({
    mutationFn: async ({ id, motivo: reason }: { id: string; motivo: string }) => {
      if (!session) throw new Error('Sesión inválida.');
      const result = await rejectSolicitud(id, session.user.id, reason || null);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    onSuccess: () => {
      invalidate();
      setRejectTarget(null);
      setReviewTarget(null);
      setMotivo('');
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  // Guardar las correcciones del admin sin aprobar todavía.
  const saveEditsMutation = useMutation({
    mutationFn: async () => {
      if (!reviewTarget) throw new Error('Nada para guardar.');
      const payload =
        reviewTarget.tipo === 'alta'
          ? { nombre: editNombre.trim(), detalles: editDetalles.trim(), latitud: editLat, longitud: editLng }
          : { latitud: editLat, longitud: editLng };
      const result = await updateSolicitud(reviewTarget.id, payload);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    onSuccess: (data) => {
      if (data) setReviewTarget(data);
      invalidate();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  // Nombre a mostrar en cada solicitud.
  const nombreDe = (s: Solicitud) => {
    if (s.tipo === 'alta') return s.nombre;
    const f = list.find((x) => x.id === s.facultad_id);
    return f ? `Mover: ${f.nombre}` : 'Facultad eliminada';
  };

  // Aprobar usando los datos ya corregidos por el admin.
  const approveWithEdits = () => {
    if (!reviewTarget) return;
    if (reviewTarget.tipo === 'alta' && !editNombre.trim()) {
      Alert.alert('Falta el nombre', 'Escribí el nombre de la facultad antes de aprobar.');
      return;
    }
    const merged: Solicitud = {
      ...reviewTarget,
      nombre: reviewTarget.tipo === 'alta' ? editNombre.trim() : reviewTarget.nombre,
      detalles: reviewTarget.tipo === 'alta' ? editDetalles.trim() : reviewTarget.detalles,
      latitud: editLat,
      longitud: editLng,
    };
    approveMutation.mutate(merged);
    setReviewTarget(null);
  };

  return (
    <ScreenSafeTop backgroundColor={campusLight.background}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom, paddingHorizontal: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={pendientes.isRefetching}
            onRefresh={() => {
              void pendientes.refetch();
              void facultades.refetch();
            }}
          />
        }
      >
        <View style={styles.topHeader}>
          <Text style={styles.title}>Panel admin</Text>
          <Pressable
            onPress={() => {
              void signOut();
            }}
          >
            <Text style={styles.link}>Cerrar sesión</Text>
          </Pressable>
        </View>

        <View style={styles.tabBar}>
          <Pressable
            style={[styles.tabBtn, activeTab === 'facultades' && styles.tabBtnActive]}
            onPress={() => setActiveTab('facultades')}
          >
            <Text style={[styles.tabText, activeTab === 'facultades' && styles.tabTextActive]}>
              Facultades
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabBtn, activeTab === 'solicitudes' && styles.tabBtnActive]}
            onPress={() => setActiveTab('solicitudes')}
          >
            <Text style={[styles.tabText, activeTab === 'solicitudes' && styles.tabTextActive]}>
              Solicitudes
            </Text>
            {pendientesCount > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{pendientesCount}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* Pestaña 1: facultades. */}
        {activeTab === 'facultades' && (
          <>
            <Text style={styles.section}>Ubicar facultades en el plano</Text>
            <Text style={styles.hint}>
              Elegí una facultad de la lista y abrí el mapa para mover su pin con zoom.
            </Text>

            <Pressable
              style={styles.openMapBtn}
              onPress={() => openAdminCampusMap(selectedId ?? undefined)}
            >
              <MaterialIcons name="map" size={22} color="#FFFFFF" />
              <Text style={styles.openMapBtnText}>Ver mapa del campus</Text>
            </Pressable>

            <View style={styles.adminHeader}>
              <Text style={styles.section}>Facultades</Text>
              <Pressable onPress={() => router.push('/admin/facultad/nueva')}>
                <MaterialIcons name="add-circle" size={28} color={campusLight.accent} />
              </Pressable>
            </View>

            {list.map((f) => {
              const isSelected = f.id === selectedId;
              return (
                <View key={f.id} style={[styles.facRow, isSelected && styles.facRowSelected]}>
                  <Pressable style={styles.facRowMain} onPress={() => selectFacultad(f)}>
                    {facultadImagenUrl(f.imagen_storage_path) ? (
                      <Image
                        source={{ uri: facultadImagenUrl(f.imagen_storage_path)! }}
                        style={styles.thumb}
                      />
                    ) : (
                      <View style={styles.thumbPlaceholder}>
                        <MaterialIcons name="school" size={20} color={campusLight.textMuted} />
                      </View>
                    )}
                    <Text style={styles.facName}>{f.nombre}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => router.push(`/admin/facultad/${f.id}`)}
                    hitSlop={8}
                    style={styles.editBtn}
                  >
                    <MaterialIcons name="edit" size={22} color={campusLight.accent} />
                  </Pressable>
                </View>
              );
            })}
          </>
        )}

        {/* Pestaña 2: solicitudes pendientes. */}
        {activeTab === 'solicitudes' && (
          <>
            <Text style={styles.section}>Solicitudes pendientes</Text>
            <Text style={styles.hint}>
              Aprobar una solicitud crea o actualiza la facultad real en el mapa. Rechazarla no
              cambia nada.
            </Text>

            {pendientes.isLoading && (
              <View style={styles.centered}>
                <ActivityIndicator color={campusLight.accent} />
              </View>
            )}

            {!pendientes.isLoading && pendientesList.length === 0 && (
              <View style={styles.centered}>
                <MaterialIcons name="check-circle" size={32} color={campusLight.textMuted} />
                <Text style={styles.empty}>No hay solicitudes pendientes.</Text>
              </View>
            )}

            {pendientesList.map((s) => (
              <View key={s.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  {facultadImagenUrl(s.imagen_storage_path) ? (
                    <Image
                      source={{ uri: facultadImagenUrl(s.imagen_storage_path)! }}
                      style={styles.thumb}
                    />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <MaterialIcons name="school" size={20} color={campusLight.textMuted} />
                    </View>
                  )}
                  <View style={styles.cardHeaderText}>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {nombreDe(s)}
                    </Text>
                    <Text style={styles.cardMeta}>
                      {s.tipo === 'alta' ? 'Alta de facultad' : 'Edición de ubicación'} ·{' '}
                      {new Date(s.creado_en).toLocaleDateString()}
                    </Text>
                  </View>
                </View>

                {s.detalles ? <Text style={styles.cardDetalles}>{s.detalles}</Text> : null}
                <Text style={styles.cardCoords}>
                  {s.latitud.toFixed(5)}, {s.longitud.toFixed(5)}
                </Text>

                <Pressable style={styles.mapPreviewBtn} onPress={() => openReview(s)}>
                  <MaterialIcons name="map" size={18} color={campusLight.accent} />
                  <Text style={styles.mapPreviewBtnText}>Revisar y editar en el mapa</Text>
                </Pressable>

                <View style={styles.actionsRow}>
                  <Pressable
                    style={styles.rejectBtn}
                    onPress={() => {
                      setMotivo('');
                      setRejectTarget(s);
                    }}
                    disabled={approveMutation.isPending || rejectMutation.isPending}
                  >
                    <Text style={styles.rejectBtnText}>Rechazar</Text>
                  </Pressable>
                  <Pressable
                    style={styles.approveBtn}
                    onPress={() => approveMutation.mutate(s)}
                    disabled={approveMutation.isPending || rejectMutation.isPending}
                  >
                    {approveMutation.isPending ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={styles.approveBtnText}>Aprobar tal cual</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* Ventana para escribir el motivo del rechazo. */}
      <Modal visible={!!rejectTarget} transparent animationType="fade" onRequestClose={() => setRejectTarget(null)}>
        <View style={styles.modalScrim}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rechazar solicitud</Text>
            <Text style={styles.modalHint}>Motivo (opcional, se muestra al espectador):</Text>
            <TextInput
              style={styles.modalInput}
              value={motivo}
              onChangeText={setMotivo}
              placeholder="Ej. Ya existe una facultad en esa zona"
              multiline
            />
            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancelBtn} onPress={() => setRejectTarget(null)}>
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={styles.modalConfirmBtn}
                onPress={() => rejectTarget && rejectMutation.mutate({ id: rejectTarget.id, motivo })}
                disabled={rejectMutation.isPending}
              >
                {rejectMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalConfirmText}>Rechazar</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Ventana de revisión: mapa y datos editables antes de aprobar. */}
      <Modal
        visible={!!reviewTarget}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setReviewTarget(null)}
      >
        <View style={[styles.mapModal, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <View style={styles.mapModalHeader}>
            <Pressable onPress={() => setReviewTarget(null)} hitSlop={12} style={styles.mapCloseBtn}>
              <MaterialIcons name="close" size={26} color={campusLight.text} />
            </Pressable>
            <Text style={styles.mapModalTitle}>
              {reviewTarget?.tipo === 'alta' ? 'Revisar alta de facultad' : 'Revisar ubicación'}
            </Text>
            <View style={styles.mapCloseBtn} />
          </View>

          {reviewTarget?.tipo === 'alta' && (
            <View style={styles.editFields}>
              <TextInput
                style={styles.editInput}
                value={editNombre}
                onChangeText={setEditNombre}
                placeholder="Nombre de la facultad"
              />
              <TextInput
                style={[styles.editInput, styles.editInputMultiline]}
                value={editDetalles}
                onChangeText={setEditDetalles}
                placeholder="Detalles"
                multiline
              />
            </View>
          )}

          <View style={styles.mapModalBody}>
            <CampusMapView
              facultades={list}
              showFacultadesWhileEditing
              editablePin={{
                latitud: editLat,
                longitud: editLng,
                onPinChange: (lat, lng) => {
                  setEditLat(lat);
                  setEditLng(lng);
                },
              }}
            />
          </View>

          <View style={styles.reviewBar}>
            <Text style={styles.reviewHint}>
              Movés el mapa para ajustar el pin (azul) de lo que propuso el espectador.
            </Text>
            <View style={styles.reviewActionsRow}>
              <Pressable
                style={styles.reviewRejectBtn}
                onPress={() => {
                  if (reviewTarget) setRejectTarget(reviewTarget);
                  setReviewTarget(null);
                }}
              >
                <Text style={styles.rejectBtnText}>Rechazar</Text>
              </Pressable>
              {isDirty && (
                <Pressable
                  style={styles.reviewSaveBtn}
                  onPress={() => saveEditsMutation.mutate()}
                  disabled={saveEditsMutation.isPending}
                >
                  {saveEditsMutation.isPending ? (
                    <ActivityIndicator color={campusLight.accent} size="small" />
                  ) : (
                    <Text style={styles.reviewSaveBtnText}>Guardar cambios</Text>
                  )}
                </Pressable>
              )}
              <Pressable
                style={styles.mapApproveBtn}
                onPress={approveWithEdits}
                disabled={approveMutation.isPending}
              >
                {approveMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.approveBtnText}>Aprobar</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenSafeTop>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '800', color: campusLight.text, flex: 1, },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 12,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: campusLight.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: campusLight.border,
    padding: 4,
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  tabBtnActive: { backgroundColor: campusLight.accent },
  tabText: { fontWeight: '700', color: campusLight.textMuted, fontSize: 14 },
  tabTextActive: { color: '#FFFFFF' },
  tabBadge: {
    backgroundColor: '#DC2626',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  tabBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  adminHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 8,
  },
  section: { fontSize: 16, fontWeight: '700', color: campusLight.text },
  hint: { fontSize: 14, color: campusLight.textMuted, lineHeight: 20, marginBottom: 12 },
  link: { color: campusLight.accent, fontWeight: '600' },
  openMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: campusLight.accent,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  openMapBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  facRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: campusLight.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: campusLight.border,
    marginBottom: 8,
    overflow: 'hidden',
  },
  facRowSelected: {
    borderColor: campusLight.accent,
    backgroundColor: '#EFF6FF',
  },
  facRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  editBtn: { paddingHorizontal: 14, paddingVertical: 12 },
  thumb: { width: 44, height: 44, borderRadius: 8 },
  thumbPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: campusLight.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  facName: { flex: 1, fontSize: 16, fontWeight: '600', color: campusLight.text },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 40 },
  empty: { color: campusLight.textMuted, textAlign: 'center' },
  card: {
    backgroundColor: campusLight.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: campusLight.border,
    padding: 14,
    gap: 8,
    marginBottom: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardHeaderText: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: campusLight.text },
  cardMeta: { fontSize: 12, color: campusLight.textMuted, marginTop: 2 },
  cardDetalles: { fontSize: 14, color: campusLight.text },
  cardCoords: { fontSize: 12, color: campusLight.textMuted },
  mapPreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: campusLight.border,
  },
  mapPreviewBtnText: { color: campusLight.accent, fontWeight: '700', fontSize: 13 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  rejectBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  rejectBtnText: { color: '#B91C1C', fontWeight: '700' },
  approveBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: campusLight.accent,
  },
  approveBtnText: { color: '#FFFFFF', fontWeight: '700' },
  modalScrim: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: campusLight.surface,
    borderRadius: 16,
    padding: 20,
    gap: 8,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: campusLight.text },
  modalHint: { fontSize: 13, color: campusLight.textMuted },
  modalInput: {
    borderWidth: 1,
    borderColor: campusLight.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 80,
    fontSize: 15,
    color: campusLight.text,
    textAlignVertical: 'top',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalCancelBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 10 },
  modalCancelText: { color: campusLight.textMuted, fontWeight: '700' },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#B91C1C',
  },
  modalConfirmText: { color: '#FFFFFF', fontWeight: '700' },
  mapModal: { flex: 1, backgroundColor: campusLight.background },
  mapModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: campusLight.surface,
    borderBottomWidth: 1,
    borderBottomColor: campusLight.border,
  },
  mapModalTitle: { fontSize: 17, fontWeight: '700', color: campusLight.text },
  mapCloseBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mapModalBody: { flex: 1 },
  editFields: {
    backgroundColor: campusLight.surface,
    borderBottomWidth: 1,
    borderBottomColor: campusLight.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  editInput: {
    borderWidth: 1,
    borderColor: campusLight.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: campusLight.text,
    backgroundColor: campusLight.background,
  },
  editInputMultiline: { minHeight: 50, textAlignVertical: 'top' },
  reviewBar: {
    backgroundColor: campusLight.surface,
    borderTopWidth: 1,
    borderTopColor: campusLight.border,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 8,
  },
  reviewHint: { fontSize: 12, color: campusLight.textMuted, lineHeight: 17 },
  reviewActionsRow: { flexDirection: 'row', gap: 8 },
  reviewRejectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  reviewSaveBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: campusLight.accent,
  },
  reviewSaveBtnText: { color: campusLight.accent, fontWeight: '700' },
  mapApproveBtn: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: campusLight.accent,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
});
