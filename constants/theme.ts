/**
 * Colores base adicionales.
 */

/** Acento principal (física / ciencia). */
export const accentPrimary = '#4F8EF7';

/** Fondo global oscuro tipo pizarra / espacio. */
export const appBackdropBase = '#0a1020';

export const surfaceElevated = '#121a2e';

export const palette = {
  cardBg: '#141e34',
  cardBorder: 'rgba(255,255,255,0.08)',
  meta: '#9aa8c0',
  title: '#FFFFFF',
  accentFill: 'rgba(79,142,247,0.14)',
} as const;

export const Colors = {
  light: {
    text: '#FFFFFF',
    background: 'transparent',
    tabBarBackground: '#070b14',
    surfaceElevated,
    tint: accentPrimary,
    icon: '#FFFFFF',
    tabIconDefault: '#FFFFFF',
    tabIconSelected: accentPrimary,
  },
  dark: {
    text: '#FFFFFF',
    background: 'transparent',
    tabBarBackground: '#070b14',
    surfaceElevated,
    tint: accentPrimary,
    icon: '#FFFFFF',
    tabIconDefault: '#FFFFFF',
    tabIconSelected: accentPrimary,
  },
};
