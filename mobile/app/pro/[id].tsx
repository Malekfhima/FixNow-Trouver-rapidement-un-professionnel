import React, { useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, imageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/hooks';
import { colors, radius, shadow, spacing } from '@/lib/theme';
import { availabilityLabel, errorMessage, formatDate, money } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import type { Paginated, Professional, Review } from '@/lib/types';
import { AuthGate } from '@/components/AuthGate';
import { Avatar, Button, EmptyState, ErrorBanner, Loading, Stars } from '@/components/ui';

export default function ProfessionalScreen() {
  return (
    <AuthGate>
      <ProfessionalContent />
    </AuthGate>
  );
}

function ProfessionalContent() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/search');
  const { user } = useAuth();
  const [openingChat, setOpeningChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const { data, loading, error } = useAsync<{ professional: Professional; reviews: Review[] }>(async () => {
    const [detail, reviews] = await Promise.all([
      api.get<{ professional: Professional }>(`/professionals/${id}`),
      api.get<Paginated<Review>>(`/professionals/${id}/reviews?limit=10`),
    ]);
    return { professional: detail.professional, reviews: reviews.items };
  }, [id]);

  const openChat = async () => {
    setChatError(null);
    setOpeningChat(true);
    try {
      const result = await api.post<{ chat: { id: string } }>('/chats', { proId: id });
      router.push({ pathname: '/chat/[id]', params: { id: result.chat.id, name: data?.professional.name ?? '' } });
    } catch (err) {
      setChatError(errorMessage(err));
    } finally {
      setOpeningChat(false);
    }
  };

  if (loading && !data) {
    return (
      <View style={styles.loadingRoot}>
        <Loading label={t('Chargement du profil…')} />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.loadingRoot}>
        <EmptyState
          icon="alert-circle-outline"
          title={t('Profil indisponible')}
          message={error ?? t('Ce professionnel n’existe pas ou n’est plus visible.')}
          actionLabel={t('Retour')}
          onAction={goBack}
        />
      </View>
    );
  }

  const pro = data.professional;
  const isOwnProfile = user?.id === pro.userId;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <Pressable onPress={goBack} style={styles.heroButton} hitSlop={8}>
              <Ionicons name="arrow-back" size={21} color={colors.text} />
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => router.push('/notifications')} style={styles.heroButton} hitSlop={8}>
                <Ionicons name="notifications-outline" size={20} color={colors.text} />
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.profileCard}>
          <Avatar uri={pro.avatarUrl} name={pro.name} size={84} />
          <Text style={styles.name}>{pro.name}</Text>
          <Text style={styles.trade}>
            {pro.categories.map((category) => category.name).join(' · ') || t('Professionnel')}
          </Text>
          <Stars rating={pro.ratingAvg} count={pro.ratingCount} size={15} />

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{money(pro.hourlyRate)}</Text>
              <Text style={styles.statLabel}>{t('par heure')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{pro.experienceYears || '—'}</Text>
              <Text style={styles.statLabel}>{t('ans d’expérience')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{pro.reviewCount}</Text>
              <Text style={styles.statLabel}>{t('avis')}</Text>
            </View>
          </View>

          {pro.status !== 'approved' ? (
            <View style={styles.pending}>
              <Ionicons name="time-outline" size={15} color="#B45309" />
              <Text style={styles.pendingText}>
                {t('Profil en attente de validation — visible uniquement par vous.')}
              </Text>
            </View>
          ) : null}
        </View>

        <ErrorBanner message={chatError} />

        {!isOwnProfile ? (
          <View style={styles.actions}>
            <Button
              title={t('Demander un devis')}
              icon="document-text-outline"
              onPress={() => router.push({ pathname: '/booking/[proId]', params: { proId: pro.id } })}
              style={{ flex: 1 }}
            />
            <Pressable onPress={openChat} style={styles.chatButton}>
              {openingChat ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Ionicons name="chatbubble-outline" size={20} color={colors.primary} />
              )}
            </Pressable>
          </View>
        ) : (
          <Button
            title={t('Modifier mon profil professionnel')}
            icon="create-outline"
            variant="outline"
            onPress={() => router.push('/pro/edit')}
          />
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Présentation')}</Text>
          <Text style={styles.bio}>
            {pro.bio || t('Ce professionnel n’a pas encore renseigné de présentation.')}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Informations')}</Text>
          <InfoLine icon="location-outline" text={`${pro.address ? `${pro.address}, ` : ''}${pro.city || t('Ville non renseignée')}`} />
          <InfoLine
            icon="calendar-outline"
            text={t('Disponible : {days}', { days: availabilityLabel(pro.availability) })}
          />
          {pro.phone ? <InfoLine icon="call-outline" text={pro.phone} /> : null}
        </View>

        {pro.gallery.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('Réalisations')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
              {pro.gallery.map((photo) => (
                <Image key={photo} source={{ uri: imageUrl(photo) }} style={styles.galleryImage} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionTitle}>{t('Avis clients')}</Text>
            <Text style={styles.reviewCount}>{
              t('{count} avis', { count: pro.ratingCount })
            }</Text>
          </View>
          {data.reviews.length === 0 ? (
            <EmptyState
              icon="star-outline"
              title={t('Pas encore d’avis')}
              message={t('Ce professionnel n’a pas encore reçu d’avis.')}
            />
          ) : (
            data.reviews.map((review) => (
              <View key={review.id} style={styles.review}>
                <View style={styles.reviewTop}>
                  <Avatar uri={review.client?.avatarUrl} name={review.client?.name} size={34} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reviewName}>{review.client?.name ?? t('Client')}</Text>
                    <Text style={styles.reviewDate}>{formatDate(review.createdAt)}</Text>
                  </View>
                  <Stars rating={review.rating} size={12} />
                </View>
                {review.comment ? <Text style={styles.reviewText}>{review.comment}</Text> : null}
              </View>
            ))
          )}
        </View>

        <View style={{ height: spacing.xxxl }} />
      </ScrollView>
    </View>
  );
}

function InfoLine({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={styles.infoLine}>
      <Ionicons name={icon} size={16} color={colors.textTertiary} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  loadingRoot: { flex: 1, backgroundColor: colors.background, justifyContent: 'center' },
  content: { paddingBottom: spacing.xxxl },
  hero: {
    height: 120,
    backgroundColor: colors.primarySoft,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  profileCard: {
    marginTop: -50,
    marginHorizontal: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadow.floating,
  },
  name: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: spacing.md, textAlign: 'center' },
  trade: { fontSize: 12, color: colors.textSecondary, marginTop: 2, marginBottom: 6, textAlign: 'center' },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    alignSelf: 'stretch',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { fontSize: 14, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 10, color: colors.textTertiary, marginTop: 2 },
  statDivider: { width: 1, height: 26, backgroundColor: colors.borderLight },
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.warningSoft,
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginTop: spacing.md,
    alignSelf: 'stretch',
  },
  pendingText: { flex: 1, fontSize: 10, color: '#92400E', lineHeight: 14 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginHorizontal: spacing.xl, marginTop: spacing.lg },
  chatButton: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  bio: { fontSize: 13, color: colors.textSecondary, lineHeight: 20 },
  infoLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 9 },
  infoText: { flex: 1, fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  galleryImage: { width: 160, height: 110, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  reviewsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reviewCount: { fontSize: 11, color: colors.textTertiary },
  review: { borderTopWidth: 1, borderTopColor: colors.borderLight, paddingTop: spacing.md, marginTop: spacing.md },
  reviewTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  reviewName: { fontSize: 12, fontWeight: '700', color: colors.text },
  reviewDate: { fontSize: 10, color: colors.textTertiary },
  reviewText: { fontSize: 12, color: colors.textSecondary, lineHeight: 18, marginTop: spacing.sm },
});
