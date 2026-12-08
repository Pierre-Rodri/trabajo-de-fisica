-- Mapa del campus — ejecutar en el SQL Editor de Supabase

-- Perfiles (admin se asigna manualmente: UPDATE perfiles SET rol = 'admin' WHERE id = '...')

CREATE TABLE IF NOT EXISTS perfiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre_completo TEXT NOT NULL DEFAULT '',
  rol TEXT NOT NULL DEFAULT 'estudiante' CHECK (rol IN ('admin', 'estudiante')),
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.perfiles (id, nombre_completo)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nombre_completo', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.perfiles
    WHERE id = auth.uid() AND rol = 'admin'
  );
$$;

-- Configuración del campus (una fila)

CREATE TABLE IF NOT EXISTS campus_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  mapa_storage_path TEXT,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO campus_config (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Facultades

CREATE TABLE IF NOT EXISTS facultades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  detalles TEXT NOT NULL DEFAULT '',
  imagen_storage_path TEXT,
  latitud DOUBLE PRECISION NOT NULL DEFAULT -17.3934 CHECK (latitud BETWEEN -90 AND 90),
  longitud DOUBLE PRECISION NOT NULL DEFAULT -66.1450 CHECK (longitud BETWEEN -180 AND 180),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS facultades_nombre_idx ON facultades (nombre);

-- Solicitudes de espectadores (alta o edición de ubicación de una facultad)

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

-- RLS

ALTER TABLE perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE campus_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE facultades ENABLE ROW LEVEL SECURITY;
ALTER TABLE solicitudes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "perfiles_select_own"
  ON perfiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "perfiles_update_own"
  ON perfiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "campus_config_select_public"
  ON campus_config FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "campus_config_update_admin"
  ON campus_config FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "facultades_select_public"
  ON facultades FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "facultades_insert_admin"
  ON facultades FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "facultades_update_admin"
  ON facultades FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "facultades_delete_admin"
  ON facultades FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Un espectador ve y crea solo sus propias solicitudes
CREATE POLICY "solicitudes_select_own"
  ON solicitudes FOR SELECT
  TO authenticated
  USING (auth.uid() = solicitante_id);

CREATE POLICY "solicitudes_insert_own"
  ON solicitudes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = solicitante_id AND estado = 'pendiente');

-- El admin ve y actualiza (aprueba/rechaza) todas las solicitudes
CREATE POLICY "solicitudes_select_admin"
  ON solicitudes FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "solicitudes_update_admin"
  ON solicitudes FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Nadie borra solicitudes desde el cliente (ni siquiera admin, por ahora)

-- Storage (crear buckets en Dashboard o vía SQL si tu proyecto lo permite)

-- Bucket: campus-mapas (público lectura)
-- Bucket: facultad-imagenes (público lectura)

-- Políticas típicas en Storage:
-- SELECT público en ambos buckets
-- INSERT/UPDATE/DELETE solo authenticated + is_admin() vía policy

-- Nadie puede cambiarse el rol desde la app (solo desde el SQL Editor).
REVOKE UPDATE ON public.perfiles FROM anon, authenticated;
GRANT UPDATE (nombre_completo) ON public.perfiles TO authenticated;

-- Permite eliminar una facultad que tiene solicitudes de edición.
ALTER TABLE public.solicitudes DROP CONSTRAINT IF EXISTS solicitudes_edicion_requiere_facultad;
