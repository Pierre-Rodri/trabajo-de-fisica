/**
 * Convierte los errores técnicos de Supabase en mensajes claros en español.
 */

export function mapSupabaseError(message: string): string {
  if (message.includes('row-level security')) {
    return 'Tu cuenta no tiene permiso para esta acción.';
  }
  if (message.includes('Bucket not found')) {
    return 'No se pudo guardar la imagen.';
  }
  if (message.includes('Network request failed')) {
    return 'Error de red. Revisá tu conexión.';
  }
  if (message.includes('JWT') || message.includes('not authenticated')) {
    return 'Tu sesión expiró. Cerrá sesión e iniciá de nuevo.';
  }
  return message;
}
