import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, radius, shadow, spacing } from '@/lib/theme';
import { errorMessage } from '@/lib/format';
import { Button, ErrorBanner, Input } from '@/components/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

const DEMO_ACCOUNTS = [
  { label: 'Client', email: 'client@fixnow.app', password: 'Client123!' },
  { label: 'Pro', email: 'pro@fixnow.app', password: 'Pro12345!' },
  { label: 'Admin', email: 'admin@fixnow.app', password: 'Admin123!' },
];

export default function LoginScreen() {
  const { login, signingIn } = useAuth();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [secure, setSecure] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError(t('Renseignez votre e-mail et votre mot de passe.'));
      return;
    }
    try {
      await login(email, password);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={['#2F6BFF', '#1A4FD9']} style={styles.hero}>
          <View style={styles.logo}>
            <Ionicons name="construct" size={28} color={colors.primary} />
          </View>
          <Text style={styles.brand}>FixNow</Text>
          <Text style={styles.tagline}>
            {t('Trouvez un professionnel de confiance, près de chez vous.')}
          </Text>
        </LinearGradient>

        <View style={styles.sheet}>
          <Text style={styles.title}>{t('Connexion')}</Text>
          <Text style={styles.subtitle}>{t('Bon retour parmi nous 👋')}</Text>

          <ErrorBanner message={error} />

          <Input
            label={t('Adresse e-mail')}
            icon="mail-outline"
            placeholder="vous@exemple.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          <Input
            label={t('Mot de passe')}
            icon="lock-closed-outline"
            placeholder="••••••••"
            secureTextEntry={secure}
            value={password}
            onChangeText={setPassword}
            right={
              <Pressable onPress={() => setSecure((value) => !value)} hitSlop={8}>
                <Ionicons name={secure ? 'eye-outline' : 'eye-off-outline'} size={19} color={colors.textTertiary} />
              </Pressable>
            }
          />

          <Button title={t('Se connecter')} onPress={onSubmit} loading={signingIn} size="lg" style={{ marginTop: spacing.sm }} />

          <View style={styles.footer}>
            <Text style={styles.footerText}>{t('Pas encore de compte ? ')}</Text>
            <Link href="/(auth)/register" asChild>
              <Pressable hitSlop={6}>
                <Text style={styles.footerLink}>{t('Créer un compte')}</Text>
              </Pressable>
            </Link>
          </View>

          <Text style={styles.demoTitle}>{t('Comptes de démonstration')}</Text>
          <View style={styles.demoRow}>
            {DEMO_ACCOUNTS.map((account) => (
              <Pressable
                key={account.label}
                onPress={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                  setError(null);
                }}
                style={styles.demoChip}
              >
                <Ionicons name="person-circle-outline" size={15} color={colors.primary} />
                <Text style={styles.demoText}>{t(account.label)}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.language}>
            <LanguageSwitcher align="center" />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.background },
  hero: {
    paddingTop: 76,
    paddingBottom: 64,
    paddingHorizontal: spacing.xxl,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  logo: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  brand: { fontSize: 32, fontWeight: '800', color: colors.textInverse, letterSpacing: -0.5 },
  tagline: { fontSize: 14, color: 'rgba(255,255,255,0.85)', marginTop: spacing.sm, maxWidth: 280, lineHeight: 20 },
  sheet: {
    marginTop: -36,
    marginHorizontal: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xxl,
    ...shadow.floating,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 4, marginBottom: spacing.xl },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: spacing.xl },
  footerText: { fontSize: 13, color: colors.textSecondary },
  footerLink: { fontSize: 13, fontWeight: '700', color: colors.primary },
  demoTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: spacing.xxl,
    marginBottom: spacing.sm,
  },
  demoRow: { flexDirection: 'row', gap: spacing.sm },
  demoChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: 8,
  },
  demoText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  language: { marginTop: spacing.xxl, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.borderLight },
});
