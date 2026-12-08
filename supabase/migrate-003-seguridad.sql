-- Ejecutar en el SQL Editor de Supabase.

-- Nadie puede cambiarse el rol desde la app (solo desde el SQL Editor).
REVOKE UPDATE ON public.perfiles FROM anon, authenticated;
GRANT UPDATE (nombre_completo) ON public.perfiles TO authenticated;

-- Permite eliminar una facultad que tiene solicitudes de edición.
ALTER TABLE public.solicitudes DROP CONSTRAINT IF EXISTS solicitudes_edicion_requiere_facultad;

-- Revisá que en esta lista solo aparezcan tus administradores.
SELECT u.email, p.rol FROM auth.users u JOIN public.perfiles p ON p.id = u.id WHERE p.rol = 'admin';
