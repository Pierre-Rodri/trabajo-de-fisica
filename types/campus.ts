/**
 * Tipos de datos del proyecto (TypeScript). Reflejan las tablas de la base de datos.
 */

// Roles posibles.
export type RolUsuario = 'admin' | 'estudiante';

// Datos de un usuario.
export interface Perfil {
  id: string;
  nombre_completo: string;
  rol: RolUsuario;
  fecha_creacion: string;
}

// Configuración del campus.
export interface CampusConfig {
  id: number;
  mapa_storage_path: string | null;
  actualizado_en: string;
}

// Una facultad en el mapa.
export interface Facultad {
  id: string;
  nombre: string;
  detalles: string;
  imagen_storage_path: string | null;
  latitud: number;
  longitud: number;
  creado_en: string;
  actualizado_en: string;
}

// Datos para crear y para actualizar.
export type FacultadInsert = Pick<Facultad, 'nombre' | 'detalles' | 'latitud' | 'longitud'> & {
  imagen_storage_path?: string | null;
};

export type FacultadUpdate = Partial<
  Pick<Facultad, 'nombre' | 'detalles' | 'imagen_storage_path' | 'latitud' | 'longitud'>
>;

// Tipo y estado de una solicitud.
export type SolicitudTipo = 'alta' | 'edicion';
export type SolicitudEstado = 'pendiente' | 'aprobada' | 'rechazada';

// Una solicitud enviada por un usuario.
export interface Solicitud {
  id: string;
  tipo: SolicitudTipo;
  facultad_id: string | null;
  solicitante_id: string;
  nombre: string | null;
  detalles: string | null;
  imagen_storage_path: string | null;
  latitud: number;
  longitud: number;
  estado: SolicitudEstado;
  motivo_rechazo: string | null;
  revisado_por: string | null;
  revisado_en: string | null;
  creado_en: string;
  actualizado_en: string;
}

// Datos para enviar una solicitud.
export type SolicitudInsert = Pick<
  Solicitud,
  'tipo' | 'solicitante_id' | 'latitud' | 'longitud'
> &
  Partial<Pick<Solicitud, 'facultad_id' | 'nombre' | 'detalles' | 'imagen_storage_path'>>;
