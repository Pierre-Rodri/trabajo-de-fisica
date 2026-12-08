/**
 * Red de seguridad: si una pantalla falla, muestra un mensaje en vez de cerrar la app.
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ErrorInfo, ReactNode } from 'react';
import { Component } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { accentPrimary, appBackdropBase } from '@/constants/theme';
import { captureException } from '@/lib/sentry';

type Props = {
  children: ReactNode;
};

type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    captureException(error, { componentStack: errorInfo.componentStack ?? '' });
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <View style={styles.container}>
          <MaterialIcons name="error-outline" size={48} color="#B0B0B0" />
          <Text style={styles.title}>Algo salió mal</Text>
          <Text style={styles.message} numberOfLines={3}>
            {this.state.error.message}
          </Text>
          <TouchableOpacity style={styles.button} onPress={this.reset} activeOpacity={0.85}>
            <Text style={styles.buttonText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: appBackdropBase,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  title: { color: '#FFF', fontSize: 20, fontWeight: '800', marginTop: 16, marginBottom: 8 },
  message: { color: '#B0B0B0', fontSize: 15, textAlign: 'center', marginBottom: 24 },
  button: {
    backgroundColor: accentPrimary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  buttonText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});
