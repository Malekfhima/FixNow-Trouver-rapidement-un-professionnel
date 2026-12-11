import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { api, imageUrl, uploadImage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { notify } from '@/lib/dialogs';
import { useAsync } from '@/lib/hooks';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage, WEEK_DAYS } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import type { Category, Professional } from '@/lib/types';
import { AuthGate } from '@/components/AuthGate';
import { Badge, Button, Card, Chip, ErrorBanner, Input, Loading } from '@/components/ui';

const DAY_LABELS: Record<string, string> = {
  lun: 'Lun',
  mar: 'Mar',
  mer: 'Mer',
  jeu: 'Jeu',
  ven: 'Ven',
  sam: 'Sam',
  dim: 'Dim',
};

export default function EditProProfileScreen() {
  return (
    <AuthGate>
      <EditProProfileContent />
    </AuthGate>
  );
}

function EditProProfileContent() {
  const { user, refresh } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/profile');

  const { data, loading, error } = useAsync<{ professional: Professional | null; categories: Category[] }>(
    async () => {
      const [me, categories] = await Promise.all([
        api.get<{ professional: Professional | null }>('/professionals/me'),
        api.get<{ items: Category[] }>('/categories'),
      ]);
      return { professional: me.professional, categories: categories.items };
    },
    [],
  );

  const [bio, setBio] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [city, setCity] = useState(user?.city ?? '');
  const [address, setAddress] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [availability, setAvailability] = useState<string[]>([]);
  const [gallery, setGallery] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!data || hydrated) return;
    const pro = data.professional;
    if (pro) {
      setBio(pro.bio);
      setHourlyRate(pro.hourlyRate ? String(pro.hourlyRate) : '');
      setCity(pro.city || user?.city || '');
      setAddress(pro.address);
      setExperienceYears(pro.experienceYears ? String(pro.experienceYears) : '');
      setCategories(pro.categories.map((category) => category.id));
      setAvailability(pro.availability);
      setGallery(pro.gallery);
    }
    setHydrated(true);
  }, [data, hydrated, user?.city]);

  const toggle = (value: string, list: string[], setList: (next: string[]) => void) => {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const addPhoto = async () => {
    setFormError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return setFormError(t('Autorisez l’accès aux photos.'));
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    setUploading(true);
    try {
      const url = await uploadImage(result.assets[0].uri);
      setGallery((current) => [...current, url].slice(0, 20));
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setFormError(null);
    if (bio.trim().length < 20)
      return setFormError(t('Présentez votre activité en 20 caractères minimum.'));
    if (categories.length === 0) return setFormError(t('Sélectionnez au moins un métier.'));
    if (!city.trim()) return setFormError(t('Renseignez votre ville d’intervention.'));

    setSaving(true);
    try {
      await api.put('/professionals/me', {
        bio: bio.trim(),
        hourlyRate: hourlyRate.trim() ? Number(hourlyRate.replace(',', '.')) : 0,
        city: city.trim(),
        address: address.trim(),
        experienceYears: experienceYears.trim() ? Number(experienceYears) : 0,
        categories,
        availability,
        gallery,
      });
      await refresh();
      notify(t('Profil enregistré'), t('Vos informations professionnelles sont à jour.'));
      router.replace('/(tabs)/profile');
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const pro = data?.professional;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('Profil professionnel')}</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading && !data ? (
        <Loading />
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{t('Mon activité')}</Text>
              <Text style={styles.subtitle}>{t('Ces informations sont visibles par les clients.')}</Text>
            </View>
            {pro ? <Badge status={pro.status} /> : <Badge status="pending" label={t('À créer')} />}
          </View>

          {pro?.status === 'pending' ? (
            <View style={styles.notice}>
              <Ionicons name="time-outline" size={17} color="#B45309" />
              <Text style={styles.noticeText}>
                {t('Profil en attente de validation : complétez-le puis attendez l’approbation d’un administrateur.')}
              </Text>
            </View>
          ) : null}
          {pro?.status === 'rejected' ? (
            <View style={[styles.notice, { backgroundColor: colors.dangerSoft }]}>
              <Ionicons name="close-circle-outline" size={17} color={colors.danger} />
              <Text style={[styles.noticeText, { color: '#B91C1C' }]}>
                {t('Profil refusé : améliorez votre présentation et vos informations, puis contactez le support.')}
              </Text>
            </View>
          ) : null}

          {pro ? (
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{pro.ratingAvg.toFixed(1)}</Text>
                <Text style={styles.statLabel}>{t('note moyenne')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{pro.reviewCount}</Text>
                <Text style={styles.statLabel}>{t('avis reçus')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>
                  {pro.status === 'approved' ? t('Visible') : t('Masqué')}
                </Text>
                <Text style={styles.statLabel}>{t('visibilité')}</Text>
              </View>
            </View>
          ) : null}

          <ErrorBanner message={formError ?? error} />

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>{t('Présentation')}</Text>
            <TextInput
              style={styles.textArea}
              multiline
              placeholder={t('Décrivez votre métier, votre expérience et vos garanties…')}
              placeholderTextColor={colors.textTertiary}
              value={bio}
              onChangeText={setBio}
              maxLength={2000}
            />
            <Text style={styles.counter}>{bio.length}/2000</Text>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Input
                  label={t('Tarif horaire (€)')}
                  icon="cash-outline"
                  keyboardType="numeric"
                  placeholder="45"
                  value={hourlyRate}
                  onChangeText={setHourlyRate}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label={t('Expérience (années)')}
                  icon="ribbon-outline"
                  keyboardType="numeric"
                  placeholder="10"
                  value={experienceYears}
                  onChangeText={setExperienceYears}
                />
              </View>
            </View>

            <Input label={t('Ville d’intervention')} icon="location-outline" placeholder="Lyon" value={city} onChangeText={setCity} />
            <Input label={t('Adresse (optionnel)')} icon="map-outline" placeholder="12 rue de la République" value={address} onChangeText={setAddress} />
          </Card>

          <Card style={[styles.card, { marginTop: spacing.lg }]}>
            <Text style={styles.sectionTitle}>{t('Métiers')}</Text>
            <View style={styles.chips}>
              {(data?.categories ?? []).map((category) => (
                <Chip
                  key={category.id}
                  label={category.name}
                  active={categories.includes(category.id)}
                  onPress={() => toggle(category.id, categories, setCategories)}
                />
              ))}
            </View>
          </Card>

          <Card style={[styles.card, { marginTop: spacing.lg }]}>
            <Text style={styles.sectionTitle}>{t('Disponibilités')}</Text>
            <View style={styles.chips}>
              {WEEK_DAYS.map((day) => (
                <Chip
                  key={day}
                  label={t(DAY_LABELS[day])}
                  active={availability.includes(day)}
                  onPress={() => toggle(day, availability, setAvailability)}
                />
              ))}
            </View>
          </Card>

          <Card style={[styles.card, { marginTop: spacing.lg }]}>
            <Text style={styles.sectionTitle}>
              {t('Photos de réalisations ({count}/{max})', { count: gallery.length, max: 20 })}
            </Text>
            <View style={styles.gallery}>
              {gallery.map((photo) => (
                <View key={photo} style={styles.photoWrapper}>
                  <Image source={{ uri: imageUrl(photo) }} style={styles.photo} />
                  <Pressable
                    onPress={() => setGallery((current) => current.filter((item) => item !== photo))}
                    style={styles.removePhoto}
                    hitSlop={6}
                  >
                    <Ionicons name="close" size={13} color={colors.textInverse} />
                  </Pressable>
                </View>
              ))}
              {gallery.length < 20 ? (
                <Pressable onPress={addPhoto} style={styles.addPhoto} disabled={uploading}>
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
          </Card>

          <Button title={t('Enregistrer mon profil')} icon="checkmark" size="lg" loading={saving} onPress={save} style={{ marginTop: spacing.xl }} />
          <View style={{ height: spacing.xxxl }} />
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
  content: { padding: spacing.xl, paddingTop: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  notice: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  noticeText: { flex: 1, fontSize: 11, color: '#92400E', lineHeight: 16 },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    marginTop: spacing.lg,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 14, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 10, color: colors.textTertiary, marginTop: 2 },
  statDivider: { width: 1, height: 26, backgroundColor: colors.borderLight },
  card: { marginTop: spacing.lg },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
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
  row: { flexDirection: 'row', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photoWrapper: { position: 'relative' },
  photo: { width: 82, height: 82, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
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
    width: 82,
    height: 82,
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
});
