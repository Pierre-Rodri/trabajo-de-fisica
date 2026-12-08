/**
 * Configuración del mapa: de dónde salen las imágenes (OpenStreetMap), centro del campus y zoom.
 */

import type { StyleSpecification } from '@maplibre/maplibre-react-native';

/**
 * Estilo mínimo de MapLibre: tiles raster públicos de OpenStreetMap, sin API key
 * ni cuenta en ningún servicio (política de uso de OSM: solo tráfico liviano, sin
 * uso comercial masivo — razonable para el mapa de un campus universitario).
 */
export const osmRasterStyle: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm',
      type: 'raster',
      source: 'osm',
    },
  ],
};

/** Centro aproximado de la Ciudad Universitaria UMSS (Cochabamba, Bolivia). Orden [lng, lat]. */
export const DEFAULT_CAMPUS_CENTER: [number, number] = [-66.145, -17.3934];
export const DEFAULT_ZOOM = 15;
export const FOCUS_ZOOM = 17;
export const ANIM_MS = 400;
