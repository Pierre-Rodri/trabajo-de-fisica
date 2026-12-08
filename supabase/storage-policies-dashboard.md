# Políticas de Storage desde el Dashboard

Si al ejecutar `storage-policies.sql` aparece:

`must be owner of table objects`

es normal en algunos proyectos Supabase. **Creá las políticas desde la interfaz** (no hace falta SQL).

Requisito previo: haber ejecutado `schema.sql` (función `is_admin`) y `setup-storage.sql` (buckets).

## Bucket `facultad-imagenes`

**Storage → facultad-imagenes → Policies → New policy**

| Nombre | Operación | Roles | Expresión |
|--------|-----------|-------|-----------|
| Lectura pública | SELECT | — (público) | `bucket_id = 'facultad-imagenes'` |
| Admin sube | INSERT | authenticated | `bucket_id = 'facultad-imagenes' AND public.is_admin()` |
| Admin actualiza | UPDATE | authenticated | `bucket_id = 'facultad-imagenes' AND public.is_admin()` |
| Admin elimina | DELETE | authenticated | `bucket_id = 'facultad-imagenes' AND public.is_admin()` |

En el asistente del Dashboard:
- **SELECT:** elegí “Allow access to everyone” o policy custom con la expresión de arriba.
- **INSERT / UPDATE / DELETE:** elegí “For authenticated users only” y pegá la expresión con `is_admin()`.

Repetí lo mismo para el bucket **`campus-mapas`** (mismo patrón, cambiando el nombre del bucket).

## Verificar

1. Tu usuario tiene `rol = 'admin'` en `perfiles` (`setup-admin.sql`).
2. Cerrá sesión en la app y volvé a entrar.
3. Subí una foto de facultad de nuevo.
