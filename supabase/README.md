# Mapa del campus — Supabase

## ¿Proyecto nuevo en Supabase?

**Sí, conviene crear un proyecto Supabase solo para esta app** (trabajo de física / mapa del campus):

1. [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
2. Elegí organización, nombre (ej. `campus-map`), contraseña de Postgres (guardala).
3. Cuando esté listo: **Project Settings → API**:
   - **Project URL** → `EXPO_PUBLIC_SUPABASE_URL` en `.env.local`
   - **anon public** key → `EXPO_PUBLIC_SUPABASE_ANON_KEY` en `.env.local`
4. No hace falta otra “base de datos” aparte: un proyecto Supabase ya incluye Postgres + Auth + Storage.

Si reutilizás un proyecto viejo (ej. OnPlay), mezclás tablas y buckets; para la entrega universitaria es más limpio uno nuevo.

## Mapa del campus

El mapa es interactivo (MapLibre + tiles de OpenStreetMap, sin API key), no una imagen fija.
Cada facultad se ubica con coordenadas GPS reales (`latitud`/`longitud`) que el admin ajusta
arrastrando el pin sobre el mapa real, desde **Admin → editar facultad**.

## 1. SQL

**Proyecto nuevo:**
1. Ejecutá `supabase/schema.sql` en el SQL Editor (ya incluye `facultades` con `latitud`/`longitud` y la tabla `solicitudes`).
2. Ejecutá `supabase/setup-storage.sql` (crea los buckets públicos).
3. Políticas de Storage (elegí **una** opción):
   - **SQL:** `supabase/storage-policies.sql`
   - **Dashboard** (si SQL da `must be owner of table objects`): ver `supabase/storage-policies-dashboard.md`

**Proyecto ya existente** (creado antes de MapLibre/solicitudes): además de lo anterior, ejecutá
`supabase/migrate-002-solicitudes-geolocalizacion.sql` — convierte `pin_x`/`pin_y` a `latitud`/`longitud`
(con un backfill temporal al centro del campus) y crea la tabla `solicitudes`.

Buckets requeridos: `campus-mapas` (sin uso actualmente, se deja creado por compatibilidad) y
`facultad-imagenes` (ambos **públicos**).

## 2. Usuario administrador

El rol **no se elige en la app**: se asigna en la tabla `perfiles`, y el `id` **debe ser el mismo UUID** que el usuario en **Authentication → Users**.

### Pasos correctos

1. **Authentication → Users → Add user**  
   Creá el usuario con **correo** y **contraseña** (ej. `admin@umss.edu`).

2. Al crearlo, el trigger crea una fila en `perfiles` con `rol = estudiante`.

3. En **SQL Editor**, ejecutá (cambiá el correo):

```sql
UPDATE public.perfiles
SET rol = 'admin'
WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@umss.edu' LIMIT 1);
```

4. En la app: login con ese **correo** y **contraseña** (no con `nombre_completo`).

### Si algo falla

Ejecutá `supabase/setup-admin.sql`: lista Auth + perfiles y te muestra si falta vincular o promover.

**Error común:** insertar a mano en `perfiles` con un `id` inventado. Eso no sirve: tiene que ser el `id` del usuario en Authentication.

**En tu captura:** si ya ves `rol = admin`, comprobá que ese `id` coincida con el usuario con el que iniciás sesión (consulta del paso 1 del script).

## 3. Contenido inicial

**Opción rápida (datos de prueba):** ejecutá `supabase/seed.sql` en el SQL Editor. Carga 7 facultades con pins sobre el plano UMSS.

**Opción manual:**

1. Entrá a la pestaña **Admin** en la app.
2. Creá cada **facultad** (imagen, nombre, detalles, pin en el mapa real).

## 4. Solicitudes de espectadores

Cualquier persona puede crear una cuenta (rol `estudiante`, se autoregistra en la app) y proponer
la ubicación de una facultad ya existente o el alta de una nueva. Esas propuestas quedan en
`solicitudes` con `estado = 'pendiente'` hasta que un admin las apruebe o rechace desde
**Admin → Solicitudes**. Aprobar crea/actualiza la fila real en `facultades`; nada aparece en el
mapa público sin ese paso.
