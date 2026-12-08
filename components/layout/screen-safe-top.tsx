/**
 * Contenedor que evita que el contenido quede tapado por la barra de estado o la cámara.
 */

import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import type { Edge } from 'react-native-safe-area-context';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  children: ReactNode;
  backgroundColor: string;
  edges?: readonly Edge[];
};

export function ScreenSafeTop({ children, backgroundColor, edges = ['top'] }: Props) {
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor }]} edges={edges}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
