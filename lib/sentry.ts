/**
 * Reporte de errores. Por ahora es un sustituto vacío, preparado para conectar Sentry.
 */

/** Stub sin Sentry: la app no lo usa en producción por ahora. */

export function captureException(error: unknown, context?: Record<string, unknown>) {
  if (__DEV__) {
    console.error('[ErrorBoundary]', error, context);
  }
}

export const sentryNavigationIntegration = {
  registerNavigationContainer() {},
};

export const Sentry = {
  captureException,
};
