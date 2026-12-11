import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, imageUrl } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/hooks';
import { confirmAction, notify } from '@/lib/dialogs';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage, formatDate, money, statusColors } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import type { ServiceRequest } from '@/lib/types';
import { AuthGate } from '@/components/AuthGate';
import { Avatar, Badge, Button, Card, Divider, ErrorBanner, Loading } from '@/components/ui';

type ViewerRole = 'client' | 'pro' | 'admin';

export default function OrderScreen() {
  return (
    <AuthGate>
      <OrderContent />
    </AuthGate>
  );
}

function OrderContent() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/orders');
  const firstFocus = useRef(true);

  const { data, loading, error, refresh } = useAsync<{
    request: ServiceRequest;
    viewerRole: ViewerRole;
  }>(() => api.get<{ request: ServiceRequest; viewerRole: ViewerRole }>(`/requests/${id}`), [id]);

  const [actionError, setActionError] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteNote, setQuoteNote] = useState('');
  const [openingChat, setOpeningChat] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  const request = data?.request;
  const role = data?.viewerRole ?? 'client';

  const run = async (key: string, action: () => Promise<unknown>) => {
    setActionError(null);
    setActing(key);
    try {
      await action();
      await refresh();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setActing(null);
    }
  };

  const changeStatus = (status: string) =>
    run(`status-${status}`, () => api.patch(`/requests/${id}/status`, { status }));

  const acceptQuote = () => run('accept', () => api.post(`/requests/${id}/accept-quote`));

  const submitQuote = async () => {
    const price = Number(quotePrice.replace(',', '.'));
    if (!Number.isFinite(price) || price < 0) {
      setActionError(t('Montant du devis invalide.'));
      return;
    }
    await run('quote', () => api.post(`/requests/${id}/quote`, { quotePrice: price, quoteNote: quoteNote.trim() || undefined }));
    setQuoteOpen(false);
    setQuotePrice('');
    setQuoteNote('');
  };

  const openChat = async () => {
    if (!request) return;
    const other = role === 'pro' ? request.client : request.professional;
    if (!other) return;
    setOpeningChat(true);
    setActionError(null);
    try {
      const result = await api.post<{ chat: { id: string } }>('/chats', { userId: other.id });
      router.push({ pathname: '/chat/[id]', params: { id: result.chat.id, name: other.name } });
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setOpeningChat(false);
    }
  };

  const report = () => {
    confirmAction(
      t('Signaler cette demande'),
      t('Confirmez-vous vouloir signaler ce contenu à la modération ?'),
      t('Signaler'),
      () => {
        void run('report', () =>
          api.post('/reports', {
            targetType: 'request',
            targetId: id,
            reason: 'Signalement envoyé depuis le détail de la demande.',
          }),
        ).then(() =>
          notify(t('Merci'), t('Votre signalement a été transmis à la modération.')),
        );
      },
      { destructive: true },
    );
  };

  if (loading && !request) {
    return (
      <View style={styles.root}>
        <Loading label={t('Chargement de la demande…')} />
      </View>
    );
  }

  if (!request) {
    return (
      <View style={styles.root}>
        <Header onBack={goBack} title={t('Demande')} />
        <ErrorBanner message={error ?? t('Demande introuvable.')} />
      </View>
    );
  }

  const meta = statusColors(request.status);
  const other = role === 'pro' ? request.client : request.professional;
  const canCancel = ['pending', 'accepted', 'quoted', 'inProgress'].includes(request.status);

  return (
    <View style={styles.root}>
      <Header onBack={goBack} title={t('Détail de la demande')} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={[styles.statusCard, { backgroundColor: meta.bg, borderColor: meta.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: meta.color }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.statusTitle, { color: meta.color }]}>{meta.label}</Text>
            <Text style={styles.statusText}>
              {request.status === 'quoted'
                ? t('Un devis attend votre décision.')
                : request.status === 'completed'
                  ? t('La prestation est terminée.')
                  : request.status === 'pending'
                    ? t('En attente de réponse du professionnel.')
                    : request.status === 'inProgress'
                      ? t('La prestation est en cours.')
                      : request.status === 'accepted'
                        ? t('La demande a été acceptée.')
                        : t('Statut : {status}.', { status: meta.label })}
            </Text>
          </View>
        </Card>

        <ErrorBanner message={actionError} />

        {other ? (
          <Pressable onPress={openChat} style={styles.personCard}>
            <Avatar uri={other.avatarUrl} name={other.name} size={46} />
            <View style={{ flex: 1 }}>
              <Text style={styles.personName}>{other.name}</Text>
              <Text style={styles.personRole}>
                {role === 'pro' ? t('Client') : t('Professionnel')}
              </Text>
            </View>
            {openingChat ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <View style={styles.chatLink}>
                <Ionicons name="chatbubble-outline" size={16} color={colors.primary} />
                <Text style={styles.chatLinkText}>{t('Message')}</Text>
              </View>
            )}
          </Pressable>
        ) : null}

        {request.quotePrice != null ? (
          <Card style={styles.quoteCard}>
            <View style={styles.quoteHeader}>
              <Ionicons name="document-text-outline" size={18} color={colors.primary} />
              <Text style={styles.quoteTitle}>{t('Devis proposé')}</Text>
              <Text style={styles.quoteAmount}>{money(request.quotePrice)}</Text>
            </View>
            {request.quoteNote ? <Text style={styles.quoteNote}>{request.quoteNote}</Text> : null}
            {role === 'client' && request.status === 'quoted' ? (
              <View style={styles.quoteActions}>
                <Button
                  title={t('Accepter')}
                  icon="checkmark"
                  variant="success"
                  size="sm"
                  loading={acting === 'accept'}
                  onPress={acceptQuote}
                  style={{ flex: 1 }}
                />
                <Button
                  title={t('Refuser')}
                  variant="danger"
                  size="sm"
                  loading={acting === 'status-declined'}
                  onPress={() => changeStatus('declined')}
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </Card>
        ) : null}

        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Description')}</Text>
          <Text style={styles.description}>{request.description}</Text>
          {request.photos.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, marginTop: spacing.md }}>
              {request.photos.map((photo) => (
                <Image key={photo} source={{ uri: imageUrl(photo) }} style={styles.photo} />
              ))}
            </ScrollView>
          ) : null}
        </Card>

        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Informations')}</Text>
          <Row icon="pricetag-outline" label={t('Catégorie')} value={request.category?.name ?? t('Non précisée')} />
          <Row icon="location-outline" label={t('Adresse')} value={request.address} />
          <Row icon="calendar-outline" label={t('Date souhaitée')} value={formatDate(request.scheduledDate)} />
          <Row icon="cash-outline" label={t('Budget indicatif')} value={request.budget != null ? money(request.budget) : '—'} />
          <Row icon="time-outline" label={t('Créée le')} value={formatDate(request.createdAt, true)} />
        </Card>

        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Historique')}</Text>
          {[...request.statusHistory].reverse().map((entry, index) => {
            const entryMeta = statusColors(entry.status);
            return (
              <View key={`${entry.status}-${entry.at}-${index}`} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View style={[styles.timelineDot, { backgroundColor: entryMeta.color }]} />
                  {index < request.statusHistory.length - 1 ? <View style={styles.timelineLine} /> : null}
                </View>
                <View style={{ flex: 1, paddingBottom: spacing.md }}>
                  <Text style={styles.timelineTitle}>{entryMeta.label}</Text>
                  <Text style={styles.timelineDate}>{formatDate(entry.at, true)}</Text>
                </View>
              </View>
            );
          })}
        </Card>

        {role === 'pro' && quoteOpen ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>{t('Proposer un devis')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('Montant en €')}
              placeholderTextColor={colors.textTertiary}
              keyboardType="numeric"
              value={quotePrice}
              onChangeText={setQuotePrice}
            />
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              placeholder={t('Détail du devis (optionnel)')}
              placeholderTextColor={colors.textTertiary}
              value={quoteNote}
              onChangeText={setQuoteNote}
              multiline
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <Button title={t('Envoyer')} size="sm" loading={acting === 'quote'} onPress={submitQuote} style={{ flex: 1 }} />
              <Button title={t('Annuler')} size="sm" variant="ghost" onPress={() => setQuoteOpen(false)} style={{ flex: 1 }} />
            </View>
          </Card>
        ) : null}

        <View style={styles.actions}>
          {role === 'pro' ? (
            <>
              {request.status === 'pending' ? (
                <>
                  <Button
                    title={t('Accepter la demande')}
                    icon="checkmark-circle-outline"
                    loading={acting === 'status-accepted'}
                    onPress={() => changeStatus('accepted')}
                  />
                  <Button
                    title={t('Refuser')}
                    variant="outline"
                    loading={acting === 'status-declined'}
                    onPress={() => changeStatus('declined')}
                  />
                </>
              ) : null}
              {['pending', 'quoted'].includes(request.status) && !quoteOpen ? (
                <Button title={t('Proposer un devis')} icon="document-text-outline" variant="outline" onPress={() => setQuoteOpen(true)} />
              ) : null}
              {request.status === 'accepted' ? (
                <Button
                  title={t('Démarrer la prestation')}
                  icon="play-outline"
                  loading={acting === 'status-inProgress'}
                  onPress={() => changeStatus('inProgress')}
                />
              ) : null}
              {request.status === 'inProgress' ? (
                <Button
                  title={t('Marquer comme terminée')}
                  icon="checkmark-done-outline"
                  variant="success"
                  loading={acting === 'status-completed'}
                  onPress={() => changeStatus('completed')}
                />
              ) : null}
            </>
          ) : null}

          {role === 'client' ? (
            <>
              {request.status === 'completed' && !request.reviewed ? (
                <Button
                  title={t('Laisser un avis')}
                  icon="star-outline"
                  onPress={() => router.push(`/review/${request.id}`)}
                />
              ) : null}
              {request.status === 'completed' && request.reviewed ? (
                <View style={styles.done}>
                  <Ionicons name="checkmark-circle" size={17} color={colors.success} />
                  <Text style={styles.doneText}>{t('Vous avez laissé un avis pour cette prestation.')}</Text>
                </View>
              ) : null}
            </>
          ) : null}

          <Button title={t('Envoyer un message')} icon="chatbubble-outline" variant="outline" loading={openingChat} onPress={openChat} />

          {canCancel && role !== 'admin' ? (
            <Button
              title={role === 'client' ? t('Annuler la demande') : t('Annuler')}
              variant="danger"
              loading={acting === 'status-cancelled'}
              onPress={() =>
                confirmAction(
                  t('Annulation'),
                  t('Cette action est définitive. Confirmer ?'),
                  t('Oui, annuler'),
                  () => void changeStatus('cancelled'),
                  { destructive: true },
                )
              }
            />
          ) : null}

          <Pressable onPress={report} style={styles.report}>
            <Ionicons name="flag-outline" size={14} color={colors.textTertiary} />
            <Text style={styles.reportText}>{t('Signaler')}</Text>
          </Pressable>
        </View>

        <Divider />
        <Text style={styles.legal}>
          {t('Le paiement s’effectue directement entre le client et le professionnel. FixNow ne prélève aucun paiement.')}
        </Text>
        <View style={{ height: spacing.xxxl }} />
      </ScrollView>
    </View>
  );
}

function Header({ onBack, title }: { onBack: () => void; title: string }) {
  return (
    <View style={styles.header}>
      <Pressable onPress={onBack} style={styles.back} hitSlop={8}>
        <Ionicons name="arrow-back" size={21} color={colors.text} />
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={{ width: 38 }} />
    </View>
  );
}

function Row({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={16} color={colors.textTertiary} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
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
  content: { padding: spacing.xl, paddingTop: 0, paddingBottom: spacing.xxxl },
  statusCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusTitle: { fontSize: 14, fontWeight: '800' },
  statusText: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  personCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  personName: { fontSize: 14, fontWeight: '700', color: colors.text },
  personRole: { fontSize: 11, color: colors.textTertiary },
  chatLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chatLinkText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  quoteCard: { marginTop: spacing.md, borderColor: colors.primary, borderWidth: 1.5 },
  quoteHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  quoteTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
  quoteAmount: { fontSize: 18, fontWeight: '800', color: colors.primary },
  quoteNote: { fontSize: 12, color: colors.textSecondary, marginTop: spacing.sm, lineHeight: 18 },
  quoteActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  section: { marginTop: spacing.md },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  description: { fontSize: 13, color: colors.textSecondary, lineHeight: 20 },
  photo: { width: 110, height: 90, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, paddingVertical: 6 },
  infoLabel: { width: 100, fontSize: 11, color: colors.textTertiary },
  infoValue: { flex: 1, fontSize: 12, color: colors.text, fontWeight: '500' },
  timelineRow: { flexDirection: 'row', gap: spacing.md },
  timelineRail: { alignItems: 'center', width: 12 },
  timelineDot: { width: 8, height: 8, borderRadius: 4, marginTop: 3 },
  timelineLine: { width: 2, flex: 1, backgroundColor: colors.border, marginTop: 2 },
  timelineTitle: { fontSize: 12, fontWeight: '600', color: colors.text },
  timelineDate: { fontSize: 10, color: colors.textTertiary, marginTop: 1 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 46,
    fontSize: 14,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  inputMultiline: { height: 80, paddingTop: spacing.md, textAlignVertical: 'top' },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.successSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  doneText: { flex: 1, fontSize: 12, color: '#15803D' },
  report: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: spacing.md },
  reportText: { fontSize: 11, color: colors.textTertiary },
  legal: { fontSize: 10, color: colors.textTertiary, lineHeight: 15, textAlign: 'center' },
});
