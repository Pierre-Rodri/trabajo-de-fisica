/**
 * Nombres de las carpetas de almacenamiento y armado de la URL pública de un archivo.
 */

import { supabase } from '@/lib/supabase';

export const BUCKETS = {
  campusMap: 'campus-mapas',
  facultadImagen: 'facultad-imagenes',
} as const;

export function publicStorageUrl(bucket: string, path: string | null | undefined): string | null {
  if (!path) return null;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
