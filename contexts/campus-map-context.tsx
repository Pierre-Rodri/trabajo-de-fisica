/**
 * VENTANA DEL MAPA DEL CAMPUS, disponible desde cualquier pantalla.
 * Tiene dos modos:
 *  - viewer (espectador): tocar un pin muestra el nombre y el detalle.
 *  - admin: al elegir una facultad se puede mover su pin y guardar la nueva ubicación.
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { campusLight } from '@/constants/campus-theme';
import {
  CampusMapView,
  type CampusMapViewRef,
} from '@/features/campus/components/campus-map-view';
import { FacultadDetailContent } from '@/features/campus/components/facultad-detail-content';
import { useFacultades } from '@/features/campus/hooks/use-campus-queries';
import { updateFacultad } from '@/lib/api/campus';
import { queryKeys } from '@/lib/query-keys';

// Modo en el que está abierto el mapa.
type MapMode = 'viewer' | 'admin';

// Funciones para abrir y cerrar el mapa desde otras pantallas.
type CampusMapContextValue = {
  openCampusMap: (facultadId?: string | null) => void;
  openAdminCampusMap: (facultadId?: string | null) => void;
  /** Cierra modals de navegación primero; abre el mapa tras la animación del stack. */
  openCampusMapDeferred: (facultadId?: string | null) => void;
  closeCampusMap: () => void;
  isMapOpen: boolean;
};

const CampusMapContext = React.createContext<CampusMapContextValue | null>(null);

// Atajo para usar el mapa desde cualquier componente.
export function useCampusMap() {
  const ctx = React.useContext(CampusMapContext);
  if (!ctx) {
    throw new Error('useCampusMap debe usarse dentro de CampusMapProvider');
  }
  return ctx;
}

// Proveedor: guarda el estado del mapa y dibuja la ventana.
export function CampusMapProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const mapRef = React.useRef<CampusMapViewRef>(null);
  const queryClient = useQueryClient();

  // Estado: si está abierto, en qué modo, qué facultad está elegida y el pin sin guardar.
  const [mapOpen, setMapOpen] = React.useState(false);
  const [mapMode, setMapMode] = React.useState<MapMode>('viewer');
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [detailInMapId, setDetailInMapId] = React.useState<string | null>(null);
  const [adminDraftPin, setAdminDraftPin] = React.useState<{ lat: number; lng: number } | null>(
    null
  );

  const facultades = useFacultades();
  const isLoading = facultades.isLoading;
  const list = facultades.data ?? [];

  const selectedFacultad = React.useMemo(
    () => list.find((f) => f.id === selectedId) ?? null,
    [list, selectedId]
  );

  const isAdminMode = mapMode === 'admin';
  const adminPinDirty = isAdminMode && adminDraftPin !== null;

  // Guarda en la base de datos la nueva ubicación que puso el administrador.
  const savePinMutation = useMutation({
    mutationFn: async () => {
      if (!selectedId || !adminDraftPin) return;
      const result = await updateFacultad(selectedId, {
        latitud: adminDraftPin.lat,
        longitud: adminDraftPin.lng,
      });
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.facultades });
      setAdminDraftPin(null);
      Alert.alert('Guardado', 'Ubicación actualizada en el mapa.');
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const openTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Deja el mapa como nuevo.
  const resetMapState = React.useCallback(() => {
    setSelectedId(null);
    setDetailInMapId(null);
    setAdminDraftPin(null);
    setMapMode('viewer');
  }, []);

  // Abre el mapa en modo espectador.
  const openCampusMap = React.useCallback((facultadId?: string | null) => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setMapMode('viewer');
    setAdminDraftPin(null);
    setSelectedId(facultadId ?? null);
    setDetailInMapId(null);
    setMapOpen(true);
  }, []);

  // Abre el mapa en modo administrador.
  const openAdminCampusMap = React.useCallback((facultadId?: string | null) => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setMapMode('admin');
    setAdminDraftPin(null);
    setSelectedId(facultadId ?? null);
    setDetailInMapId(null);
    setMapOpen(true);
  }, []);

  // Espera a que se cierre otra ventana antes de abrir el mapa (evita que se encimen).
  const openCampusMapDeferred = React.useCallback((facultadId?: string | null) => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      openCampusMap(facultadId);
    }, 450);
  }, [openCampusMap]);

  // Cierra el mapa y limpia su estado.
  const closeCampusMap = React.useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setMapOpen(false);
    resetMapState();
  }, [resetMapState]);

  // Guarda cuándo se tocó un pin, para que ese mismo toque no lo deseleccione.
  const lastSelectAtRef = React.useRef(0);

  // Se ejecuta al tocar un pin.
  const selectFacultadInMap = React.useCallback(
    (id: string) => {
      lastSelectAtRef.current = Date.now();
      setSelectedId(id);
      setDetailInMapId(null);
      if (isAdminMode) setAdminDraftPin(null);
    },
    [isAdminMode]
  );

  const otherFacultades = React.useMemo(
    () => (isAdminMode && selectedId ? list.filter((f) => f.id !== selectedId) : list),
    [isAdminMode, selectedId, list]
  );

  // Pin que el administrador está moviendo; solo existe en modo admin.
  const editablePin = React.useMemo(() => {
    if (!isAdminMode || !selectedFacultad) return undefined;
    return {
      latitud: adminDraftPin?.lat ?? selectedFacultad.latitud,
      longitud: adminDraftPin?.lng ?? selectedFacultad.longitud,
      onPinChange: (lat: number, lng: number) => {
        const moved =
          Math.abs(lat - selectedFacultad.latitud) > 1e-6 ||
          Math.abs(lng - selectedFacultad.longitud) > 1e-6;
        setAdminDraftPin(moved ? { lat, lng } : null);
      },
    };
  }, [isAdminMode, selectedFacultad, adminDraftPin]);

  React.useEffect(
    () => () => {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
    },
    []
  );

  // Lo que se comparte con el resto de la app.
  const value = React.useMemo(
    () => ({
      openCampusMap,
      openAdminCampusMap,
      openCampusMapDeferred,
      closeCampusMap,
      isMapOpen: mapOpen,
    }),
    [openCampusMap, openAdminCampusMap, openCampusMapDeferred, closeCampusMap, mapOpen]
  );

  return (
    <CampusMapContext.Provider value={value}>
      {children}

      {mapOpen ? (
      <Modal
        visible
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={closeCampusMap}
      >
        <View style={[styles.mapModal, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <View style={styles.mapModalHeader}>
            <Pressable onPress={closeCampusMap} hitSlop={12} style={styles.mapCloseBtn}>
              <MaterialIcons name="close" size={26} color={campusLight.text} />
            </Pressable>
            <Text style={styles.mapModalTitle}>
              {isAdminMode ? 'Ubicar en el mapa' : 'Mapa del campus'}
            </Text>
            <View style={styles.mapCloseBtn} />
          </View>

          <View style={styles.mapModalBody}>
            {isLoading ? (
              <View style={styles.mapLoading}>
                <ActivityIndicator color={campusLight.accent} />
              </View>
            ) : (
              <CampusMapView
                // Se vuelve a montar al editar otra facultad para centrar el mapa en ella.
                key={editablePin ? `edit-${selectedId}` : 'browse'}
                ref={mapRef}
                facultades={isAdminMode ? otherFacultades : list}
                selectedId={selectedId}
                editablePin={editablePin}
                onSelectFacultad={selectFacultadInMap}
                onMapBackgroundPress={() => {
                  if (isAdminMode) return;
                  if (Date.now() - lastSelectAtRef.current < 350) return;
                  setSelectedId(null);
                  setDetailInMapId(null);
                }}
              />
            )}
          </View>

          {/* Barra inferior: cambia según el modo y si hay una facultad elegida. */}
          {isAdminMode && !selectedFacultad && (
            <View style={styles.previewBar}>
              <Text style={styles.adminMapHint}>Tocá un pin rojo para elegir qué facultad ubicar.</Text>
            </View>
          )}

          {isAdminMode && selectedFacultad && (
            <View style={styles.previewBar}>
              <View style={styles.previewTextWrap}>
                <Text style={styles.previewLabel}>Editando</Text>
                <Text style={styles.previewName} numberOfLines={1}>
                  {selectedFacultad.nombre}
                </Text>
              </View>
              {adminPinDirty ? (
                <Pressable
                  style={styles.previewBtn}
                  onPress={() => savePinMutation.mutate()}
                  disabled={savePinMutation.isPending}
                >
                  {savePinMutation.isPending ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <Text style={styles.previewBtnText}>Guardar</Text>
                      <MaterialIcons name="check" size={18} color="#FFFFFF" />
                    </>
                  )}
                </Pressable>
              ) : (
                <Text style={styles.adminHint}>Mové el mapa</Text>
              )}
            </View>
          )}

          {!isAdminMode && selectedFacultad && !detailInMapId && (
            <View style={styles.previewBar}>
              <View style={styles.previewTextWrap}>
                <Text style={styles.previewLabel}>Seleccionada</Text>
                <Text style={styles.previewName} numberOfLines={1}>
                  {selectedFacultad.nombre}
                </Text>
              </View>
              <Pressable
                style={styles.previewBtn}
                onPress={() => setDetailInMapId(selectedFacultad.id)}
              >
                <Text style={styles.previewBtnText}>Ver detalle</Text>
                <MaterialIcons name="arrow-forward" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          )}

          {/* Panel con la ficha de la facultad, superpuesto sobre el mapa. */}
          {!isAdminMode && detailInMapId && (
            <>
              <Pressable
                style={styles.detailScrim}
                onPress={() => setDetailInMapId(null)}
                accessibilityLabel="Cerrar detalle"
              />
              <View
                style={[
                  styles.detailSheet,
                  { paddingBottom: insets.bottom, height: Math.round(windowHeight * 0.52) },
                ]}
              >
                <View style={styles.sheetHandle} />
                <View style={styles.detailSheetBody}>
                  <FacultadDetailContent
                    id={detailInMapId}
                    variant="sheet"
                    onClose={() => setDetailInMapId(null)}
                    onCloseMap={closeCampusMap}
                    showMapButton={false}
                  />
                </View>
              </View>
            </>
          )}
        </View>
      </Modal>
      ) : null}
    </CampusMapContext.Provider>
  );
}

const styles = StyleSheet.create({
  mapModal: {
    flex: 1,
    backgroundColor: campusLight.background,
  },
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
  mapModalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: campusLight.text,
  },
  mapCloseBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapModalBody: {
    flex: 1,
  },
  mapLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: campusLight.mapCanvas,
  },
  detailScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    zIndex: 19,
  },
  detailSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: campusLight.background,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: 'hidden',
    zIndex: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  detailSheetBody: {
    flex: 1,
    minHeight: 0,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: campusLight.border,
    marginTop: 8,
    marginBottom: 2,
  },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: campusLight.surface,
    borderTopWidth: 1,
    borderTopColor: campusLight.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  previewTextWrap: { flex: 1 },
  previewLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: campusLight.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  previewName: {
    fontSize: 16,
    fontWeight: '700',
    color: campusLight.text,
    marginTop: 2,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: campusLight.accent,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  previewBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  adminHint: {
    fontSize: 13,
    fontWeight: '600',
    color: campusLight.textMuted,
    maxWidth: 120,
    textAlign: 'right',
  },
  adminMapHint: {
    flex: 1,
    fontSize: 14,
    color: campusLight.textMuted,
    lineHeight: 20,
  },
});
