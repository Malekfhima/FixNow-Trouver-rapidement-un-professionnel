import React, { useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { api, imageUrl, uploadImage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/hooks';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage, money } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import type { Professional } from '@/lib/types';
import { AuthGate } from '@/components/AuthGate';
import { Avatar, Button, Card, Chip, ErrorBanner, Input, Loading } from '@/components/ui';

const MAX_PHOTOS = 5;

export default function BookingScreen() {
  return (
    <AuthGate>
      <BookingContent />
    </AuthGate>
  );
}

function BookingContent() {
  const { t } = useI18n();
  const { proId } = useLocalSearchParams<{ proId: string }>();
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/search');

  const { data, loading, error } = useAsync<{ professional: Professional }>(
    () => api.get<{ professional: Professional }>(`/professionals/${proId}`),
    [proId],
  );

  const pro = data?.professional;

  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [date, setDate] = useState('');
  const [budget, setBudget] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const pickPhoto = async () => {
    setFormError(null);
    if (photos.length >= MAX_PHOTOS) {
      setFormError(t('{max} photos maximum.', { max: MAX_PHOTOS }));
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setFormError(t('Autorisez l’accès aux photos pour joindre des images.'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsMultipleSelection: false,
    });
    if (result.canceled || !result.assets[0]) return;

    setUploading(true);
    try {
      const url = await uploadImage(result.assets[0].uri);
      setPhotos((current) => [...current, url]);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    setFormError(null);
    if (!pro) return;
    if (description.trim().length < 10)
      return setFormError(t('Décrivez votre besoin (10 caractères minimum).'));
    if (address.trim().length < 5)
      return setFormError(t('Renseignez une adresse d’intervention.'));

    let scheduledDate: string | undefined;
    if (date.trim()) {
      const parsed = new Date(date.trim());
      if (Number.isNaN(parsed.getTime())) {
        return setFormError(t('Date invalide. Utilisez le format AAAA-MM-JJ.'));
      }
      scheduledDate = parsed.toISOString();
    }

    setSubmitting(true);
    try {
      const result = await api.post<{ request: { id: string } }>('/requests', {
        proId: pro.id,
        categoryId,
        description: description.trim(),
        address: address.trim(),
        scheduledDate,
        budget: budget.trim() ? Number(budget.replace(',', '.')) : undefined,
        photos,
      });
      router.replace(`/orders/${result.request.id}`);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('Nouvelle demande')}</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading && !pro ? (
        <Loading />
      ) : error || !pro ? (
        <ErrorBanner message={error ?? t('Professionnel introuvable.')} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card style={styles.proCard}>
            <Avatar uri={pro.avatarUrl} name={pro.name} size={46} />
            <View style={{ flex: 1 }}>
              <Text style={styles.proName}>{pro.name}</Text>
              <Text style={styles.proMeta}>
                {pro.categories.map((category) => category.name).join(' · ') || t('Professionnel')} ·{' '}
                {money(pro.hourlyRate)}/h
              </Text>
            </View>
          </Card>

          <ErrorBanner message={formError} />

          <Text style={styles.label}>{t('Prestation concernée')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {pro.categories.map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                active={categoryId === category.id}
                onPress={() => setCategoryId(categoryId === category.id ? undefined : category.id)}
              />
            ))}
          </ScrollView>

          <Text style={styles.label}>{t('Description du besoin *')}</Text>
          <TextInput
            style={styles.textArea}
            multiline
            numberOfLines={5}
            placeholder={t('Ex. Fuite sous l’évier, l’eau coule en continu depuis ce matin…')}
            placeholderTextColor={colors.textTertiary}
            value={description}
            onChangeText={setDescription}
            maxLength={2000}
          />
          <Text style={styles.counter}>{description.length}/2000</Text>

          <Input
            label={t('Adresse d’intervention *')}
            icon="location-outline"
            placeholder="25 rue Garibaldi, 69003 Lyon"
            value={address}
            onChangeText={setAddress}
          />

          <Input
            label={t('Date souhaitée (optionnel)')}
            icon="calendar-outline"
            placeholder={t('AAAA-MM-JJ')}
            value={date}
            onChangeText={setDate}
            autoCapitalize="none"
          />

          <Input
            label={t('Budget indicatif (€, optionnel)')}
            icon="cash-outline"
            placeholder="120"
            keyboardType="numeric"
            value={budget}
            onChangeText={setBudget}
          />

          <Text style={styles.label}>
            {t('Photos ({count}/{max})', { count: photos.length, max: MAX_PHOTOS })}
          </Text>
          <View style={styles.photos}>
            {photos.map((photo) => (
              <View key={photo} style={styles.photoWrapper}>
                <Image source={{ uri: imageUrl(photo) }} style={styles.photo} />
                <Pressable
                  onPress={() => setPhotos((current) => current.filter((item) => item !== photo))}
                  style={styles.removePhoto}
                  hitSlop={6}
                >
                  <Ionicons name="close" size={13} color={colors.textInverse} />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <Pressable onPress={pickPhoto} style={styles.addPhoto} disabled={uploading}>
                {uploading ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <>
                    <Ionicons name="camera-outline" size={22} color={colors.primary} />
                    <Text style={styles.addPhotoText}>{t('Ajouter')}</Text>
                  </>
                )}
              </Pressable>
            ) : null}
          </View>

          <View style={styles.info}>
            <Ionicons name="information-circle-outline" size={17} color={colors.primaryDark} />
            <Text style={styles.infoText}>
              {t('Le professionnel vous répondra avec un devis. Le paiement se fait directement entre vous et le pro.')}
            </Text>
          </View>

          <Button
            title={t('Envoyer la demande')}
            icon="send-outline"
            size="lg"
            loading={submitting}
            disabled={uploading}
            onPress={submit}
            style={{ marginTop: spacing.md }}
          />
        </ScrollView>
      )}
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
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  proCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xl },
  proName: { fontSize: 15, fontWeight: '700', color: colors.text },
  proMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6, marginTop: spacing.sm },
  chips: { gap: spacing.sm, paddingBottom: spacing.lg },
  textArea: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 120,
    fontSize: 14,
    color: colors.text,
    textAlignVertical: 'top',
  },
  counter: { fontSize: 10, color: colors.textTertiary, textAlign: 'right', marginTop: 4, marginBottom: spacing.md },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  photoWrapper: { position: 'relative' },
  photo: { width: 78, height: 78, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  removePhoto: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhoto: {
    width: 78,
    height: 78,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  addPhotoText: { fontSize: 10, fontWeight: '600', color: colors.primary },
  info: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.infoSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  infoText: { flex: 1, fontSize: 11, color: colors.primaryDark, lineHeight: 16 },
});
