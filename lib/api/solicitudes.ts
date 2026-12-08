/**
 * ACCESO A DATOS: solicitudes.
 * Flujo: el usuario crea (pendiente) y el administrador aprueba o rechaza.
 */

import { createFacultad, updateFacultad } from '@/lib/api/campus';
import { ok, err, type ApiResult } from '@/lib/api-result';
import { mapSupabaseError } from '@/lib/supabase-errors';
import { supabase } from '@/lib/supabase';
import type { Solicitud, SolicitudInsert } from '@/types/campus';

// Solicitudes de un usuario.
export async function fetchMisSolicitudes(userId: string): Promise<ApiResult<Solicitud[]>> {
  const { data, error } = await supabase
    .from('solicitudes')
    .select('*')
    .eq('solicitante_id', userId)
    .order('creado_en', { ascending: false });

  if (error) return err(mapSupabaseError(error.message));
  return ok(data ?? []);
}

// Solicitudes por revisar.
export async function fetchSolicitudesPendientes(): Promise<ApiResult<Solicitud[]>> {
  const { data, error } = await supabase
    .from('solicitudes')
    .select('*')
    .eq('estado', 'pendiente')
    .order('creado_en', { ascending: true });

  if (error) return err(mapSupabaseError(error.message));
  return ok(data ?? []);
}

// Enviar una solicitud nueva.
export async function createSolicitud(payload: SolicitudInsert): Promise<ApiResult<Solicitud>> {
  const { data, error } = await supabase.from('solicitudes').insert(payload).select('*').single();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}

// Corregir una solicitud (la base de datos solo se lo permite al admin).
export async function updateSolicitud(
  id: string,
  payload: Partial<
    Pick<Solicitud, 'nombre' | 'detalles' | 'imagen_storage_path' | 'latitud' | 'longitud'>
  >
): Promise<ApiResult<Solicitud>> {
  const { data, error } = await supabase
    .from('solicitudes')
    .update({ ...payload, actualizado_en: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}

// Aprobar: primero crea o actualiza la facultad y después marca la solicitud como aprobada.
export async function approveSolicitud(
  solicitud: Solicitud,
  adminId: string
): Promise<ApiResult<Solicitud>> {
  if (solicitud.tipo === 'edicion' && !solicitud.facultad_id) {
    return err('Esa facultad ya no existe. Rechazá la solicitud.');
  }

  const facultadResult =
    solicitud.tipo === 'alta'
      ? await createFacultad({
          nombre: solicitud.nombre ?? '',
          detalles: solicitud.detalles ?? '',
          latitud: solicitud.latitud,
          longitud: solicitud.longitud,
          imagen_storage_path: solicitud.imagen_storage_path,
        })
      : await updateFacultad(solicitud.facultad_id!, {
          latitud: solicitud.latitud,
          longitud: solicitud.longitud,
        });

  if (!facultadResult.ok) return err(facultadResult.error);

  const { data, error } = await supabase
    .from('solicitudes')
    .update({
      estado: 'aprobada',
      revisado_por: adminId,
      revisado_en: new Date().toISOString(),
      actualizado_en: new Date().toISOString(),
      facultad_id: solicitud.tipo === 'alta' ? facultadResult.data.id : solicitud.facultad_id,
    })
    .eq('id', solicitud.id)
    .select('*')
    .single();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}

// Rechazar guardando el motivo.
export async function rejectSolicitud(
  id: string,
  adminId: string,
  motivo: string | null
): Promise<ApiResult<Solicitud>> {
  const { data, error } = await supabase
    .from('solicitudes')
    .update({
      estado: 'rechazada',
      motivo_rechazo: motivo,
      revisado_por: adminId,
      revisado_en: new Date().toISOString(),
      actualizado_en: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) return err(mapSupabaseError(error.message));
  return ok(data);
}
