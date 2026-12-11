import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import { Button, ErrorBanner, Input } from '@/components/ui';

export default function RegisterScreen() {
  const { register, signingIn } = useAuth();
  const { t } = useI18n();
  const goBack = useGoBack('/(auth)/login');
  const [role, setRole] = useState<'client' | 'pro'>('client');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    if (name.trim().length < 2) return setError(t('Le nom doit contenir au moins 2 caractères.'));
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('Adresse e-mail invalide.'));
    if (password.length < 6) return setError(t('Le mot de passe doit contenir au moins 6 caractères.'));

    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        phone: phone.trim() || undefined,
        city: city.trim() || undefined,
      });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable onPress={goBack} style={styles.back} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>

        <Text style={styles.title}>{t('Créer un compte')}</Text>
        <Text style={styles.subtitle}>{t('Rejoignez FixNow en quelques secondes.')}</Text>

        <View style={styles.roleRow}>
          {(
            [
              { value: 'client', label: 'Je suis client', icon: 'person-outline', hint: 'Je cherche un pro' },
              { value: 'pro', label: 'Je suis pro', icon: 'construct-outline', hint: 'Je propose mes services' },
            ] as const
          ).map((option) => {
            const active = role === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setRole(option.value)}
                style={[styles.roleCard, active && styles.roleCardActive]}
              >
                <Ionicons name={option.icon} size={22} color={active ? colors.primary : colors.textTertiary} />
                <Text style={[styles.roleLabel, active && styles.roleLabelActive]}>
                  {t(option.label)}
                </Text>
                <Text style={styles.roleHint}>{t(option.hint)}</Text>
              </Pressable>
            );
          })}
        </View>

        {role === 'pro' ? (
          <View style={styles.notice}>
            <Ionicons name="information-circle-outline" size={17} color={colors.primaryDark} />
            <Text style={styles.noticeText}>
              {t('Votre profil professionnel sera créé et devra être validé par un administrateur avant d’être visible.')}
            </Text>
          </View>
        ) : null}

        <ErrorBanner message={error} />

        <Input label={t('Nom complet')} icon="person-outline" placeholder="Awa Diallo" value={name} onChangeText={setName} />
        <Input
          label={t('Adresse e-mail')}
          icon="mail-outline"
          placeholder="vous@exemple.com"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />
        <Input
          label={t('Mot de passe')}
          icon="lock-closed-outline"
          placeholder="6 caractères minimum"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <Input label={t('Téléphone (optionnel)')} icon="call-outline" placeholder="+33 6 12 34 56 78" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
        <Input label={t('Ville (optionnel)')} icon="location-outline" placeholder="Lyon" value={city} onChangeText={setCity} />

        <Button title={t('Créer mon compte')} onPress={onSubmit} loading={signingIn} size="lg" />

        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('Déjà inscrit ? ')}</Text>
          <Link href="/(auth)/login" asChild>
            <Pressable hitSlop={6}>
              <Text style={styles.footerLink}>{t('Se connecter')}</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: spacing.xxl, paddingTop: 64, backgroundColor: colors.background },
  back: {
    position: 'absolute',
    top: 56,
    left: spacing.xl,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, marginTop: 40 },
  subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 4, marginBottom: spacing.xxl },
  roleRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  roleCard: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: 4,
  },
  roleCardActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  roleLabel: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  roleLabelActive: { color: colors.primaryDark },
  roleHint: { fontSize: 10, color: colors.textTertiary },
  notice: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.infoSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  noticeText: { flex: 1, fontSize: 12, color: colors.primaryDark, lineHeight: 17 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
  footerText: { fontSize: 13, color: colors.textSecondary },
  footerLink: { fontSize: 13, fontWeight: '700', color: colors.primary },
});
