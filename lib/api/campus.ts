/**
 * ACCESO A DATOS: facultades, imágenes y perfiles en Supabase.
 * Las pantallas no hablan con la base de datos directamente; pasan por estas funciones.
 */

import { ok, err, type ApiResult } from '@/lib/api-result';
import { readUriAsArrayBuffer } from '@/lib/file-bytes';
import { mapSupabaseError } from '@/lib/supabase-errors';
import { BUCKETS } from '@/lib/storage-urls';
import { supabase } from '@/lib/supabase';
import type { CampusConfig, Facultad, FacultadInsert, FacultadUpdate, Perfil } from '@/types/campus';

// Lee la configuración del campus.
export async function fetchCampusConfig(): Promise<ApiResult<CampusConfig | null>> {
  const { data, error } = await supabase.from('campus_config').select('*').eq('id', 1).maybeSingle();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}

// Lista las facultades.
export async function fetchFacultades(): Promise<ApiResult<Facultad[]>> {
  const { data, error } = await supabase.from('facultades').select('*').order('nombre');

  if (error) return err(mapSupabaseError(error.message));
  return ok(data ?? []);
}

// Busca una facultad.
export async function fetchFacultadById(id: string): Promise<ApiResult<Facultad | null>> {
  const { data, error } = await supabase.from('facultades').select('*').eq('id', id).maybeSingle();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}

// Crea una facultad.
export async function createFacultad(payload: FacultadInsert): Promise<ApiResult<Facultad>> {
  const { data, error } = await supabase.from('facultades').insert(payload).select('*').single();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}

// Actualiza una facultad.
export async function updateFacultad(id: string, payload: FacultadUpdate): Promise<ApiResult<Facultad>> {
  const { data, error } = await supabase
    .from('facultades')
    .update({ ...payload, actualizado_en: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}

// Elimina una facultad.
export async function deleteFacultad(id: string): Promise<ApiResult<void>> {
  const { error } = await supabase.from('facultades').delete().eq('id', id);

  if (error) return err(mapSupabaseError(error.message));
  return ok(undefined);
}

// Sube un archivo al almacenamiento (Storage).
export async function uploadFile(
  bucket: string,
  storagePath: string,
  uri: string,
  contentType: string
): Promise<ApiResult<string>> {
  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await readUriAsArrayBuffer(uri);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'No se pudo leer la imagen.';
    return err(message);
  }

  const { error } = await supabase.storage.from(bucket).upload(storagePath, arrayBuffer, {
    contentType,
    upsert: true,
  });

  if (error) return err(mapSupabaseError(error.message));
  return ok(storagePath);
}

// Sube la foto de una facultad.
export async function uploadFacultadImagen(
  facultadId: string,
  uri: string,
  mimeType: string
): Promise<ApiResult<string>> {
  const ext = mimeType.includes('png') ? 'png' : 'jpg';
  const path = `${facultadId}/portada.${ext}`;
  return uploadFile(BUCKETS.facultadImagen, path, uri, mimeType);
}

// Lee el perfil (y rol) de un usuario.
export async function fetchPerfil(userId: string): Promise<ApiResult<Perfil | null>> {
  const { data, error } = await supabase.from('perfiles').select('*').eq('id', userId).maybeSingle();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}
