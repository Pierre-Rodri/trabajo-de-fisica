/**
 * Consultas de facultades con React Query: guarda los datos en caché y expone cargando/error.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchCampusConfig, fetchFacultades, fetchFacultadById } from '@/lib/api/campus';
import { queryKeys } from '@/lib/query-keys';

// Configuración general del campus.
export function useCampusConfig() {
  return useQuery({
    queryKey: queryKeys.campusConfig,
    queryFn: async () => {
      const result = await fetchCampusConfig();
      if (!result.ok) {
        if (__DEV__) console.warn('[campus_config]', result.error);
        return null;
      }
      return result.data;
    },
    retry: 1,
  });
}

// Todas las facultades.
export function useFacultades() {
  return useQuery({
    queryKey: queryKeys.facultades,
    queryFn: async () => {
      const result = await fetchFacultades();
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    retry: 1,
  });
}

// Una sola facultad por su id.
export function useFacultad(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.facultad(id) : ['facultades', 'none'],
    queryFn: async () => {
      if (!id) return null;
      const result = await fetchFacultadById(id);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    enabled: !!id,
  });
}
