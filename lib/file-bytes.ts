/**
 * Convierte un archivo del teléfono (la foto elegida) en bytes para poder subirlo.
 */

import { File } from 'expo-file-system';

/** Lee una URI local (file://, content://) o remota como ArrayBuffer. */
export async function readUriAsArrayBuffer(uri: string): Promise<ArrayBuffer> {
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('No se pudo leer la imagen.');
    return response.arrayBuffer();
  }

  const file = new File(uri);
  return file.arrayBuffer();
}
