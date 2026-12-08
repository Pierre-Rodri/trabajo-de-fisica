/**
 * Reexporta las piezas comunes de acceso a datos para importarlas desde un solo lugar.
 */

export { ok, err, toApiResult, type ApiResult } from '@/lib/api-result';
export { queryClient } from '@/lib/query-client';
export { queryKeys } from '@/lib/query-keys';
export { supabase } from '@/lib/supabase';
