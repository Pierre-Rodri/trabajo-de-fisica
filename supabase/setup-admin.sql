-- Configurar administrador — ejecutar en SQL Editor de Supabase
--
-- IMPORTANTE: el login de la app usa CORREO + CONTRASEÑA de Authentication,
-- NO el campo nombre_completo de perfiles.

-- 1) Ver usuarios de Auth y su perfil vinculado
SELECT
  u.id AS auth_user_id,
  u.email,
  p.rol,
  p.nombre_completo,
  CASE
    WHEN p.id IS NULL THEN 'FALTA fila en perfiles'
    WHEN p.rol = 'admin' THEN 'OK admin'
    ELSE 'existe pero rol = estudiante'
  END AS estado
FROM auth.users u
LEFT JOIN public.perfiles p ON p.id = u.id
ORDER BY u.created_at;

-- 2) Promover a admin (reemplazá el email por el tuyo)
UPDATE public.perfiles
SET rol = 'admin'
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'tu-correo@ejemplo.com' LIMIT 1
);

-- 3) Si el usuario existe en Auth pero NO tiene fila en perfiles, crearla:
INSERT INTO public.perfiles (id, nombre_completo, rol)
SELECT id, split_part(email, '@', 1), 'admin'
FROM auth.users
WHERE email = 'tu-correo@ejemplo.com'
ON CONFLICT (id) DO UPDATE SET rol = 'admin';

-- 4) Verificar
SELECT u.email, p.rol FROM auth.users u
JOIN public.perfiles p ON p.id = u.id
WHERE p.rol = 'admin';
