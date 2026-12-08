-- Crear buckets de Storage (ejecutar en SQL Editor)
-- Las políticas RLS van en storage-policies.sql o en Storage → Policies (Dashboard)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'campus-mapas',
    'campus-mapas',
    true,
    52428800,
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
  ),
  (
    'facultad-imagenes',
    'facultad-imagenes',
    true,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
