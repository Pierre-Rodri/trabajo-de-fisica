/**
 * Formato común de respuesta: o salió bien (con datos) o falló (con un mensaje).
 */

export type ApiResult<T> =
  | { ok: true; data: T; error?: never }
  | { ok: false; data?: never; error: string };

export function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data };
}

export function err<T>(message: string): ApiResult<T> {
  return { ok: false, error: message };
}

export async function toApiResult<T>(fn: () => Promise<T>): Promise<ApiResult<T>> {
  try {
    const data = await fn();
    return ok(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (__DEV__) console.warn('[API]', msg, e);
    return err(msg);
  }
}
