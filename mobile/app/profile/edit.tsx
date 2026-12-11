import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { api, uploadImage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { notify } from '@/lib/dialogs';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import { AuthGate } from '@/components/AuthGate';
import { Avatar, Button, Card, ErrorBanner, Input } from '@/components/ui';

export default function EditProfileScreen() {
  return (
    <AuthGate>
      <EditProfileContent />
    </AuthGate>
  );
}

function EditProfileContent() {
  const { user, refresh } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/profile');

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const pickAvatar = async () => {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(t('Autorisez l’accès aux photos pour changer votre avatar.'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled || !result.assets[0]) return;
    setUploading(true);
    try {
      setAvatarUrl(await uploadImage(result.assets[0].uri));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setError(null);
    if (name.trim().length < 2)
      return setError(t('Le nom doit contenir au moins 2 caractères.'));
    setSaving(true);
    try {
      await api.patch('/auth/me', {
        name: name.trim(),
        phone: phone.trim() || undefined,
        city: city.trim() || undefined,
        avatarUrl: avatarUrl || undefined,
      });
      await refresh();
      notify(t('Enregistré'), t('Vos informations ont été mises à jour.'));
      router.replace('/(tabs)/profile');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    setError(null);
    if (!currentPassword || newPassword.length < 6) {
      return setError(
        t('Renseignez le mot de passe actuel et un nouveau mot de passe (6 caractères minimum).'),
      );
    }
    setChangingPassword(true);
    try {
      await api.post('/auth/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      notify(t('Mot de passe modifié'), t('Votre nouveau mot de passe est actif.'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('Mes informations')}</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.avatarBlock}>
          <Pressable onPress={pickAvatar}>
            <Avatar uri={avatarUrl} name={name} size={92} />
            <View style={styles.avatarEdit}>
              {uploading ? (
                <ActivityIndicator size="small" color={colors.textInverse} />
              ) : (
                <Ionicons name="camera" size={15} color={colors.textInverse} />
              )}
            </View>
          </Pressable>
          <Text style={styles.avatarHint}>{t('Touchez pour changer la photo')}</Text>
        </View>

        <ErrorBanner message={error} />

        <Card style={styles.card}>
          <Input label={t('Nom complet')} icon="person-outline" value={name} onChangeText={setName} />
          <Input label={t('E-mail')} icon="mail-outline" value={user?.email ?? ''} editable={false} />
          <Input label={t('Téléphone')} icon="call-outline" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
          <Input label={t('Ville')} icon="location-outline" value={city} onChangeText={setCity} />
          <Button title={t('Enregistrer')} icon="checkmark" loading={saving} onPress={save} />
        </Card>

        <Card style={[styles.card, { marginTop: spacing.lg }]}>
          <Text style={styles.sectionTitle}>{t('Changer de mot de passe')}</Text>
          <Input
            label={t('Mot de passe actuel')}
            icon="lock-closed-outline"
            secureTextEntry
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />
          <Input
            label={t('Nouveau mot de passe')}
            icon="key-outline"
            secureTextEntry
            value={newPassword}
            onChangeText={setNewPassword}
          />
          <Button
            title={t('Mettre à jour le mot de passe')}
            variant="outline"
            loading={changingPassword}
            onPress={changePassword}
          />
        </Card>

        <View style={{ height: spacing.xxxl }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: 60,
    paddingBottom: spacing.md,
  },
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  content: { padding: spacing.xl, paddingTop: spacing.sm },
  avatarBlock: { alignItems: 'center', marginBottom: spacing.xl },
  avatarEdit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHint: { fontSize: 11, color: colors.textTertiary, marginTop: spacing.sm },
  card: {},
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
});
