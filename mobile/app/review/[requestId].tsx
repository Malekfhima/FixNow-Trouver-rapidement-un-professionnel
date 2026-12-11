import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/hooks';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import type { ServiceRequest } from '@/lib/types';
import { AuthGate } from '@/components/AuthGate';
import { Avatar, Button, Card, ErrorBanner, Loading } from '@/components/ui';

const LABELS: Record<number, string> = {
  1: 'Très déçu',
  2: 'Déçu',
  3: 'Correct',
  4: 'Très bien',
  5: 'Excellent',
};

export default function ReviewScreen() {
  return (
    <AuthGate>
      <ReviewContent />
    </AuthGate>
  );
}

function ReviewContent() {
  const { t } = useI18n();
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  const router = useRouter();
  const goBack = useGoBack(`/orders/${String(requestId)}`);

  const { data, loading, error } = useAsync<{ request: ServiceRequest }>(
    () => api.get<{ request: ServiceRequest }>(`/requests/${requestId}`),
    [requestId],
  );

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    setFormError(null);
    if (rating === 0) {
      setFormError(t('Sélectionnez une note entre 1 et 5 étoiles.'));
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/reviews', { requestId, rating, comment: comment.trim() || undefined });
      router.replace(`/orders/${String(requestId)}`);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const pro = data?.request.professional;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('Laisser un avis')}</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading && !data ? (
        <Loading />
      ) : !data ? (
        <ErrorBanner message={error ?? t('Demande introuvable.')} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card style={styles.proCard}>
            <Avatar uri={pro?.avatarUrl} name={pro?.name} size={58} />
            <Text style={styles.proName}>{pro?.name ?? t('Professionnel')}</Text>
            <Text style={styles.proMeta}>{data.request.category?.name ?? t('Prestation')}</Text>
          </Card>

          <Text style={styles.question}>{t('Comment s’est passée la prestation ?')}</Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable key={star} onPress={() => setRating(star)} hitSlop={6} style={styles.starButton}>
                <Ionicons
                  name={rating >= star ? 'star' : 'star-outline'}
                  size={36}
                  color={rating >= star ? colors.warning : colors.border}
                />
              </Pressable>
            ))}
          </View>
          <Text style={styles.ratingLabel}>
            {rating > 0 ? t(LABELS[rating]) : t('Touchez une étoile pour noter')}
          </Text>

          <ErrorBanner message={formError} />

          <Text style={styles.label}>{t('Votre commentaire (optionnel)')}</Text>
          <TextInput
            style={styles.textArea}
            multiline
            placeholder={t('Décrivez votre expérience : ponctualité, qualité du travail, communication…')}
            placeholderTextColor={colors.textTertiary}
            value={comment}
            onChangeText={setComment}
            maxLength={1000}
          />
          <Text style={styles.counter}>{comment.length}/1000</Text>

          <Button title={t('Publier mon avis')} icon="send-outline" size="lg" loading={submitting} onPress={submit} />
          <Text style={styles.legal}>{t('Votre avis sera public et ne pourra plus être modifié.')}</Text>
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
  content: { padding: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.xxxl },
  proCard: { alignItems: 'center', gap: 4 },
  proName: { fontSize: 17, fontWeight: '800', color: colors.text, marginTop: spacing.sm },
  proMeta: { fontSize: 12, color: colors.textSecondary },
  question: { fontSize: 15, fontWeight: '700', color: colors.text, textAlign: 'center', marginTop: spacing.xxl },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.lg },
  starButton: { padding: 2 },
  ratingLabel: { fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.xxl },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  textArea: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 130,
    fontSize: 14,
    color: colors.text,
    textAlignVertical: 'top',
  },
  counter: { fontSize: 10, color: colors.textTertiary, textAlign: 'right', marginTop: 4, marginBottom: spacing.xl },
  legal: { fontSize: 10, color: colors.textTertiary, textAlign: 'center', marginTop: spacing.md },
});
