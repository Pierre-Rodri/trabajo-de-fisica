/**
 * Nombres de cada consulta en caché; sirven para saber qué actualizar tras un cambio.
 */

/** Claves de React Query — agregar aquí cada recurso de la app. */
export const queryKeys = {
  health: ['health'] as const,
  campusConfig: ['campus', 'config'] as const,
  facultades: ['facultades'] as const,
  facultad: (id: string) => ['facultades', id] as const,
  perfil: (userId: string) => ['perfil', userId] as const,
  session: ['auth', 'session'] as const,
  solicitudesPendientes: ['solicitudes', 'pendientes'] as const,
  misSolicitudes: (userId: string) => ['solicitudes', 'mias', userId] as const,
};
