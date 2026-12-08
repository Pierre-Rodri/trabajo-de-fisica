-- Migración 002 — ejecutar en el SQL Editor de Supabase sobre un proyecto YA EXISTENTE
-- (un proyecto nuevo puede arrancar directo desde schema.sql, que ya incluye este estado final).
--
-- Reemplaza pin_x/pin_y (coordenadas normalizadas sobre el plano.png) por latitud/longitud
-- (GPS real) y agrega la tabla `solicitudes` para el flujo de alta/edición propuesta por
-- espectadores y aprobada por el admin.

-- 1. facultades: pin_x/pin_y -> latitud/longitud

ALTER TABLE facultades ADD COLUMN IF NOT EXISTS latitud DOUBLE PRECISION;
ALTER TABLE facultades ADD COLUMN IF NOT EXISTS longitud DOUBLE PRECISION;

-- Backfill temporal al centro del campus (UMSS, Cochabamba); el admin reubica cada
-- pin arrastrándolo en el mapa real una vez migrado.
UPDATE facultades SET latitud = -17.3934, longitud = -66.1450
  WHERE latitud IS NULL OR longitud IS NULL;

ALTER TABLE facultades ALTER COLUMN latitud SET NOT NULL;
ALTER TABLE facultades ALTER COLUMN longitud SET NOT NULL;

ALTER TABLE facultades DROP CONSTRAINT IF EXISTS facultades_latitud_check;
ALTER TABLE facultades ADD CONSTRAINT facultades_latitud_check CHECK (latitud BETWEEN -90 AND 90);
ALTER TABLE facultades DROP CONSTRAINT IF EXISTS facultades_longitud_check;
ALTER TABLE facultades ADD CONSTRAINT facultades_longitud_check CHECK (longitud BETWEEN -180 AND 180);

ALTER TABLE facultades DROP COLUMN IF EXISTS pin_x;
ALTER TABLE facultades DROP COLUMN IF EXISTS pin_y;

-- 2. Tabla solicitudes

CREATE TABLE IF NOT EXISTS solicitudes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo TEXT NOT NULL CHECK (tipo IN ('alta', 'edicion')),
  facultad_id UUID REFERENCES facultades(id) ON DELETE SET NULL,
  solicitante_id UUID NOT NULL REFERENCES perfiles(id) ON DELETE CASCADE,
  nombre TEXT,
  detalles TEXT,
  imagen_storage_path TEXT,
  latitud DOUBLE PRECISION NOT NULL CHECK (latitud BETWEEN -90 AND 90),
  longitud DOUBLE PRECISION NOT NULL CHECK (longitud BETWEEN -180 AND 180),
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  motivo_rechazo TEXT,
  revisado_por UUID REFERENCES perfiles(id),
  revisado_en TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT solicitudes_edicion_requiere_facultad
    CHECK (tipo = 'alta' OR facultad_id IS NOT NULL),
  CONSTRAINT solicitudes_alta_requiere_nombre
    CHECK (tipo = 'edicion' OR (nombre IS NOT NULL AND length(trim(nombre)) > 0))
);

CREATE INDEX IF NOT EXISTS solicitudes_estado_idx ON solicitudes (estado);
CREATE INDEX IF NOT EXISTS solicitudes_solicitante_idx ON solicitudes (solicitante_id);

ALTER TABLE solicitudes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "solicitudes_select_own" ON solicitudes;
CREATE POLICY "solicitudes_select_own"
  ON solicitudes FOR SELECT
  TO authenticated
  USING (auth.uid() = solicitante_id);

DROP POLICY IF EXISTS "solicitudes_insert_own" ON solicitudes;
CREATE POLICY "solicitudes_insert_own"
  ON solicitudes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = solicitante_id AND estado = 'pendiente');

DROP POLICY IF EXISTS "solicitudes_select_admin" ON solicitudes;
CREATE POLICY "solicitudes_select_admin"
  ON solicitudes FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "solicitudes_update_admin" ON solicitudes;
CREATE POLICY "solicitudes_update_admin"
  ON solicitudes FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. Storage: permitir que cualquier usuario autenticado suba imágenes de su propia
-- solicitud, en una subcarpeta dedicada, sin tocar los permisos admin-only existentes
-- sobre las carpetas {facultadId}/... de facultades ya aprobadas.

DROP POLICY IF EXISTS "facultad_imagenes_solicitante_write" ON storage.objects;
CREATE POLICY "facultad_imagenes_solicitante_write"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'facultad-imagenes'
  AND (storage.foldername(name))[1] = 'solicitudes'
);

-- Verificación
SELECT id, nombre, latitud, longitud FROM facultades ORDER BY nombre;
SELECT count(*) AS solicitudes_pendientes FROM solicitudes WHERE estado = 'pendiente';
