-- Políticas RLS de Storage (ejecutar DESPUÉS de schema.sql y setup-storage.sql)
--
-- Si aparece "must be owner of table objects", NO uses este archivo:
-- creá las políticas desde el Dashboard (ver supabase/storage-policies-dashboard.md).
--
-- Requiere la función public.is_admin() de schema.sql.

DROP POLICY IF EXISTS "campus_mapas_public_read" ON storage.objects;
DROP POLICY IF EXISTS "campus_mapas_admin_write" ON storage.objects;
DROP POLICY IF EXISTS "campus_mapas_admin_update" ON storage.objects;
DROP POLICY IF EXISTS "campus_mapas_admin_delete" ON storage.objects;
DROP POLICY IF EXISTS "facultad_imagenes_public_read" ON storage.objects;
DROP POLICY IF EXISTS "facultad_imagenes_admin_write" ON storage.objects;
DROP POLICY IF EXISTS "facultad_imagenes_admin_update" ON storage.objects;
DROP POLICY IF EXISTS "facultad_imagenes_admin_delete" ON storage.objects;
DROP POLICY IF EXISTS "facultad_imagenes_solicitante_write" ON storage.objects;

CREATE POLICY "campus_mapas_public_read"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'campus-mapas');

CREATE POLICY "campus_mapas_admin_write"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'campus-mapas' AND public.is_admin());

CREATE POLICY "campus_mapas_admin_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'campus-mapas' AND public.is_admin())
WITH CHECK (bucket_id = 'campus-mapas' AND public.is_admin());

CREATE POLICY "campus_mapas_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'campus-mapas' AND public.is_admin());

CREATE POLICY "facultad_imagenes_public_read"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'facultad-imagenes');

CREATE POLICY "facultad_imagenes_admin_write"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'facultad-imagenes' AND public.is_admin());

CREATE POLICY "facultad_imagenes_admin_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'facultad-imagenes' AND public.is_admin())
WITH CHECK (bucket_id = 'facultad-imagenes' AND public.is_admin());

CREATE POLICY "facultad_imagenes_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'facultad-imagenes' AND public.is_admin());

-- Cualquier usuario autenticado puede subir la imagen de SU propia solicitud
-- (carpeta solicitudes/{id}/...), sin poder tocar las carpetas {facultadId}/...
-- de facultades ya aprobadas (esas siguen siendo admin-only, arriba).
CREATE POLICY "facultad_imagenes_solicitante_write"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'facultad-imagenes'
  AND (storage.foldername(name))[1] = 'solicitudes'
);
