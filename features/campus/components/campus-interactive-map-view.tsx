/**
 * MAPA INTERACTIVO (MapLibre + OpenStreetMap, gratuito y sin clave de API).
 * Se reutiliza en todas las pantallas que muestran un mapa.
 * Para ubicar un punto, el pin queda fijo en el centro y el usuario mueve el mapa debajo.
 * Ojo: MapLibre usa las coordenadas en orden [longitud, latitud].
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  Camera,
  type CameraRef,
  Map,
  Marker,
  UserLocation,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import * as React from 'react';
import { Alert, Pressable, StyleSheet, Text, View, type NativeSyntheticEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import {
  ANIM_MS,
  DEFAULT_CAMPUS_CENTER,
  DEFAULT_ZOOM,
  FOCUS_ZOOM,
  osmRasterStyle,
} from '@/constants/campus-map-style';
import { campusLight } from '@/constants/campus-theme';
import type { Facultad } from '@/types/campus';

const PIN_SIZE = 36;

// Opciones que recibe el mapa.
export type CampusMapViewProps = {
  facultades: Facultad[];
  selectedId?: string | null;
  onSelectFacultad?: (id: string) => void;
  onMapBackgroundPress?: () => void;
  zoomable?: boolean;
  editablePin?: {
    latitud: number;
    longitud: number;
    onPinChange: (lat: number, lng: number) => void;
  };
  /** Con editablePin activo, igual muestra el resto de facultades como referencia (no seleccionables). */
  showFacultadesWhileEditing?: boolean;
};

// Órdenes que otro componente puede darle al mapa.
export type CampusMapViewRef = {
  focusOnFacultad: (id: string) => void;
  resetView: () => void;
};

// Dibujo del pin.
function PinIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
        fill={color}
      />
      <Circle cx="12" cy="9" r="2.35" fill="#FFFFFF" />
    </Svg>
  );
}

// Componente del mapa.
export const CampusMapView = React.forwardRef<CampusMapViewRef, CampusMapViewProps>(
  function CampusMapView(
    {
      facultades,
      selectedId,
      onSelectFacultad,
      onMapBackgroundPress,
      zoomable = true,
      editablePin,
      showFacultadesWhileEditing = false,
    },
    ref
  ) {
    const cameraRef = React.useRef<CameraRef>(null);
    const zoomRef = React.useRef(DEFAULT_ZOOM);
    const [locationEnabled, setLocationEnabled] = React.useState(false);

    const isEditable = !!editablePin;

    // Expone las funciones de centrar en una facultad o volver a la vista general.
    React.useImperativeHandle(
      ref,
      () => ({
        focusOnFacultad: (id: string) => {
          const f = facultades.find((x) => x.id === id);
          if (f) {
            cameraRef.current?.flyTo({
              center: [f.longitud, f.latitud],
              zoom: FOCUS_ZOOM,
              duration: ANIM_MS,
            });
          }
        },
        resetView: () => {
          cameraRef.current?.flyTo({
            center: DEFAULT_CAMPUS_CENTER,
            zoom: DEFAULT_ZOOM,
            duration: ANIM_MS,
          });
        },
      }),
      [facultades]
    );

    // Al seleccionar una facultad, la cámara viaja hasta ella.
    React.useEffect(() => {
      if (!selectedId) return;
      const f = facultades.find((x) => x.id === selectedId);
      if (f) {
        cameraRef.current?.flyTo({
          center: [f.longitud, f.latitud],
          zoom: FOCUS_ZOOM,
          duration: ANIM_MS,
        });
      }
    }, [selectedId, facultades]);

    // Al terminar de mover el mapa, informa la coordenada del centro (donde está el pin).
    const handleRegionDidChange = (event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
      zoomRef.current = event.nativeEvent.zoom;
      if (!editablePin) return;
      const [lng, lat] = event.nativeEvent.center;
      editablePin.onPinChange(lat, lng);
    };

    // Botones + y -.
    const zoomBy = (delta: number) => {
      cameraRef.current?.zoomTo(zoomRef.current + delta, { duration: ANIM_MS });
    };

    // Botón de GPS: pide permiso y centra el mapa en la posición del teléfono.
    const centerOnMyLocation = async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permiso denegado', 'No podemos centrar el mapa sin acceso a tu ubicación.');
        return;
      }
      setLocationEnabled(true);
      try {
        const position = await Location.getCurrentPositionAsync({});
        editablePin?.onPinChange(position.coords.latitude, position.coords.longitude);
        cameraRef.current?.flyTo({
          center: [position.coords.longitude, position.coords.latitude],
          zoom: FOCUS_ZOOM,
          duration: ANIM_MS,
        });
      } catch {
        Alert.alert('Ubicación', 'No pudimos obtener tu ubicación actual.');
      }
    };

    // Posición con la que se abre el mapa: el pin editable, la facultad elegida o el campus.
    const selected = facultades.find((x) => x.id === selectedId);
    const target = editablePin ?? selected;
    const initialCenter: [number, number] = target
      ? [target.longitud, target.latitud]
      : DEFAULT_CAMPUS_CENTER;
    const initialZoom = target ? FOCUS_ZOOM : DEFAULT_ZOOM;

    return (
      <View style={styles.container}>
        <Map
          style={styles.map}
          mapStyle={osmRasterStyle}
          onPress={isEditable ? undefined : onMapBackgroundPress}
          onRegionDidChange={handleRegionDidChange}
          dragPan={zoomable}
          touchZoom={zoomable}
          doubleTapZoom={zoomable}
          touchRotate={false}
          touchPitch={false}
        >
          <Camera
            ref={cameraRef}
            initialViewState={{ center: initialCenter, zoom: initialZoom }}
          />

          {locationEnabled && <UserLocation animated accuracy />}

          {/* Un marcador por cada facultad. Mientras se edita, son solo de referencia. */}
          {(!isEditable || showFacultadesWhileEditing) &&
            facultades.map((f) => (
              <Marker
                key={f.id}
                id={f.id}
                lngLat={[f.longitud, f.latitud]}
                anchor="bottom"
                onPress={isEditable ? undefined : () => onSelectFacultad?.(f.id)}
              >
                <Pressable
                  style={styles.markerTouchArea}
                  hitSlop={12}
                  disabled={isEditable}
                  onPress={isEditable ? undefined : () => onSelectFacultad?.(f.id)}
                >
                  <PinIcon
                    size={PIN_SIZE}
                    color={f.id === selectedId ? campusLight.pinSelected : campusLight.pin}
                  />
                </Pressable>
              </Marker>
            ))}
        </Map>

        {/* Pin azul fijo en el centro, visible solo al elegir una ubicación. */}
        {isEditable && (
          <View pointerEvents="none" style={styles.centerPinWrap}>
            <PinIcon size={PIN_SIZE} color={campusLight.pinSelected} />
          </View>
        )}

        <View style={styles.controls} pointerEvents="box-none">
          <Pressable style={styles.controlBtn} onPress={() => zoomBy(1)}>
            <MaterialIcons name="add" size={22} color={campusLight.text} />
          </Pressable>
          <Pressable style={styles.controlBtn} onPress={() => zoomBy(-1)}>
            <MaterialIcons name="remove" size={22} color={campusLight.text} />
          </Pressable>
          <Pressable style={styles.controlBtn} onPress={centerOnMyLocation}>
            <MaterialIcons name="my-location" size={20} color={campusLight.text} />
          </Pressable>
        </View>

        {isEditable && (
          <View style={styles.editableHint} pointerEvents="none">
            <Text style={styles.editableHintText}>Movés el mapa para ubicar el pin</Text>
          </View>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: campusLight.mapCanvas,
    overflow: 'hidden',
    minHeight: 280,
  },
  map: { flex: 1 },
  markerTouchArea: {
    width: PIN_SIZE,
    height: PIN_SIZE,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  centerPinWrap: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -PIN_SIZE / 2,
    marginTop: -PIN_SIZE,
  },
  controls: {
    position: 'absolute',
    top: 8,
    right: 8,
    gap: 6,
  },
  controlBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: campusLight.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editableHint: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    alignItems: 'center',
  },
  editableHintText: {
    fontSize: 11,
    color: campusLight.textMuted,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: campusLight.border,
  },
});
