# Trabajo de Física

App Android (Expo) — **mapa del campus** con facultades, pins en un plano e panel de administración.

## Funciones

- **Espectador (sin login):** mapa, búsqueda por nombre, detalle con imagen, nombre, detalles y ubicación.
- **Administrador (correo + contraseña):** subir plano del campus, crear/editar facultades, arrastrar pins, imágenes.

## Stack

Expo Router, React Query, Supabase (DB + Storage + Auth), EAS Build (Android).

## Arranque local

```bash
cp .env.example .env.local
# EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY
pnpm install
pnpm start
pnpm android
```

Configuración de Supabase: ver [supabase/README.md](./supabase/README.md).

## APK

**Antes del build**, subí las variables de Supabase a EAS (si no, el APK crasheaba al abrir):

```bash
pnpm eas:env:sync:preview
pnpm eas:android:preview
```

Perfil `preview` en `eas.json` genera APK instalable.

### Repartir el APK

1. En [expo.dev](https://expo.dev) → tu build → **Download** (archivo `.apk`).
2. Compartilo por **WhatsApp, Drive o Telegram** (más confiable que el link/QR de Expo).
3. En el celular: **Ajustes → Instalar apps desconocidas** → permitir el navegador o archivos que use.
4. Si Play Protect avisa, elegir **Instalar de todos modos** (es un APK de desarrollo, no está en Play Store).

## Package

`com.soliz.trabajodefisica`
