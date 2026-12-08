/**
 * Consultas de solicitudes con React Query.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMisSolicitudes, fetchSolicitudesPendientes } from '@/lib/api/solicitudes';
import { queryKeys } from '@/lib/query-keys';

// Las pendientes de revisión (vista del admin).
export function useSolicitudesPendientes(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.solicitudesPendientes,
    queryFn: async () => {
      const result = await fetchSolicitudesPendientes();
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    enabled,
    refetchOnMount: 'always',
  });
}

// Las del usuario actual.
export function useMisSolicitudes(userId: string | undefined) {
  return useQuery({
    queryKey: userId ? queryKeys.misSolicitudes(userId) : ['solicitudes', 'mias', 'none'],
    queryFn: async () => {
      if (!userId) return [];
      const result = await fetchMisSolicitudes(userId);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    enabled: !!userId,
    refetchOnMount: 'always',
  });
}
