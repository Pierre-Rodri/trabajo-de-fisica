/**
 * Punto único para importar el mapa; además arma la URL pública de la foto de una facultad.
 */

import { BUCKETS, publicStorageUrl } from '@/lib/storage-urls';

export {
  CampusMapView,
  type CampusMapViewProps,
  type CampusMapViewRef,
} from '@/features/campus/components/campus-interactive-map-view';

export function facultadImagenUrl(path: string | null | undefined) {
  return publicStorageUrl(BUCKETS.facultadImagen, path);
}
