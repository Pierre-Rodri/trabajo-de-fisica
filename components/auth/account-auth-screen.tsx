/**
 * FORMULARIO DE INICIO DE SESIÓN Y REGISTRO.
 * Un solo formulario para administradores y espectadores: el rol no se elige aquí,
 * lo decide la base de datos (tabla perfiles).
 */

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { campusLight } from '@/constants/campus-theme';
import { useAuth } from '@/contexts/auth-context';

// El formulario tiene dos modos: iniciar sesión o crear cuenta.
type Mode = 'signIn' | 'signUp';

export function AccountAuthScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // "next" indica a qué pantalla volver después de iniciar sesión.
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { session, signIn, signUp, isLoading: authLoading } = useAuth();

  const [mode, setMode] = React.useState<Mode>('signIn');
  const [nombreCompleto, setNombreCompleto] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [info, setInfo] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // En cuanto hay sesión, sale del formulario: va a "next" o vuelve atrás.
  React.useEffect(() => {
    if (authLoading || !session) return;
    if (next) router.replace(next as Href);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [authLoading, session, next, router]);

  // Valida los campos y envía los datos a Supabase.
  const onSubmit = async () => {
    setError(null);
    setInfo(null);

    if (!email.trim() || !password) {
      setError('Ingresá correo y contraseña.');
      return;
    }
    // Regla de la versión beta: solo se aceptan registros con @gmail.com (puede ser inventado).
    if (mode === 'signUp' && !email.trim().toLowerCase().endsWith('@gmail.com')) {
      setError('Por ahora (versión beta) el correo tiene que terminar en @gmail.com. Puede ser inventado.');
      return;
    }
    if (mode === 'signUp' && password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    const result =
      mode === 'signIn'
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password, nombreCompleto.trim() || undefined);
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (mode === 'signUp') {
      setInfo('Cuenta creada. Si tu proyecto pide confirmar el correo, revisá tu email antes de continuar.');
    }
  };

  if (authLoading || session) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={campusLight.accent} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={12}
        style={[styles.closeBtn, { top: insets.top + 8 }]}
        accessibilityLabel="Volver"
      >
        <MaterialIcons name="close" size={28} color={campusLight.text} />
      </Pressable>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: 56 + insets.top, paddingBottom: 32 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brand}>
            <View style={styles.logoWrap}>
              <MaterialIcons name="person" size={36} color={campusLight.accent} />
            </View>
            <Text style={styles.appName}>Iniciar sesión</Text>
            <Text style={styles.tagline}>
              Con tu cuenta (admin o espectador) o creá una nueva para proponer facultades y
              ubicaciones en el mapa.
            </Text>
          </View>

          <View style={styles.toggle}>
            <Pressable
              style={[styles.toggleBtn, mode === 'signIn' && styles.toggleBtnActive]}
              onPress={() => setMode('signIn')}
            >
              <Text style={[styles.toggleText, mode === 'signIn' && styles.toggleTextActive]}>
                Iniciar sesión
              </Text>
            </Pressable>
            <Pressable
              style={[styles.toggleBtn, mode === 'signUp' && styles.toggleBtnActive]}
              onPress={() => setMode('signUp')}
            >
              <Text style={[styles.toggleText, mode === 'signUp' && styles.toggleTextActive]}>
                Crear cuenta
              </Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            {mode === 'signUp' && (
              <>
                <Text style={styles.label}>Nombre completo</Text>
                <View style={styles.inputWrap}>
                  <MaterialIcons name="badge" size={20} color={campusLight.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="Tu nombre"
                    placeholderTextColor={campusLight.textMuted}
                    value={nombreCompleto}
                    onChangeText={setNombreCompleto}
                  />
                </View>
              </>
            )}

            <Text style={styles.label}>Correo electrónico</Text>
            {mode === 'signUp' && (
              <Text style={styles.emailHint}>
                Versión beta: tiene que terminar en @gmail.com (puede ser inventado).
              </Text>
            )}
            <View style={styles.inputWrap}>
              <MaterialIcons name="mail-outline" size={20} color={campusLight.textMuted} />
              <TextInput
                style={styles.input}
                placeholder={mode === 'signUp' ? 'tucorreo@gmail.com' : 'tucorreo@ejemplo.com'}
                placeholderTextColor={campusLight.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <Text style={styles.label}>Contraseña</Text>
            <View style={styles.inputWrap}>
              <MaterialIcons name="lock-outline" size={20} color={campusLight.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={campusLight.textMuted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>

            {error && <Text style={styles.error}>{error}</Text>}
            {info && <Text style={styles.info}>{info}</Text>}

            <Pressable style={styles.primaryBtn} onPress={onSubmit} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {mode === 'signIn' ? 'Iniciar sesión' : 'Crear cuenta'}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  closeBtn: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: campusLight.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 32 },
  brand: { alignItems: 'center', marginBottom: 20 },
  logoWrap: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: campusLight.surface,
    borderWidth: 1,
    borderColor: campusLight.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  appName: { fontSize: 22, fontWeight: '900', color: campusLight.text },
  tagline: {
    fontSize: 14,
    color: campusLight.textMuted,
    marginTop: 4,
    textAlign: 'center',
    lineHeight: 20,
  },
  toggle: {
    flexDirection: 'row',
    backgroundColor: campusLight.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: campusLight.border,
    padding: 4,
    marginBottom: 16,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 9,
  },
  toggleBtnActive: { backgroundColor: campusLight.accent },
  toggleText: { fontWeight: '700', color: campusLight.textMuted },
  toggleTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: campusLight.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: campusLight.border,
    padding: 22,
  },
  label: { fontSize: 13, fontWeight: '700', color: campusLight.text, marginBottom: 6, marginTop: 4 },
  emailHint: { fontSize: 12, color: campusLight.textMuted, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: campusLight.background,
    borderWidth: 1,
    borderColor: campusLight.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  input: { flex: 1, paddingVertical: 12, fontSize: 16, color: campusLight.text },
  error: { color: '#B91C1C', fontSize: 14, marginBottom: 8, lineHeight: 20 },
  info: { color: '#166534', fontSize: 14, marginBottom: 8, lineHeight: 20 },
  primaryBtn: {
    backgroundColor: campusLight.accent,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
