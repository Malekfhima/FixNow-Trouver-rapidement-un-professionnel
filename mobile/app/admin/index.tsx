import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { confirmAction } from '@/lib/dialogs';
import { useAsync } from '@/lib/hooks';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage, formatRelative } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import type { AdminStats, Paginated, Professional, Report } from '@/lib/types';
import { AuthGate } from '@/components/AuthGate';
import { Avatar, Badge, Button, Card, EmptyState, ErrorBanner, Loading, SectionHeader } from '@/components/ui';

export default function AdminScreen() {
  return (
    <AuthGate>
      <AdminContent />
    </AuthGate>
  );
}

function AdminContent() {
  const { user } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/profile');
  const [acting, setActing] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, refresh, refreshing } = useAsync<{
    stats: AdminStats;
    pendingPros: Professional[];
    reports: Report[];
  }>(async () => {
    const [stats, pros, reports] = await Promise.all([
      api.get<{ stats: AdminStats }>('/admin/stats'),
      api.get<Paginated<Professional>>('/admin/professionals?status=pending&limit=20'),
      api.get<Paginated<Report>>('/admin/reports?status=open&limit=20'),
    ]);
    return { stats: stats.stats, pendingPros: pros.items, reports: reports.items };
  }, []);

  if (user?.role !== 'admin') {
    return (
      <View style={styles.root}>
        <EmptyState
          icon="lock-closed-outline"
          title={t('Accès réservé')}
          message={t('Cet espace est réservé aux administrateurs.')}
          actionLabel={t('Retour')}
          onAction={goBack}
        />
      </View>
    );
  }

  const act = async (key: string, action: () => Promise<unknown>) => {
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

  const setProStatus = (pro: Professional, status: 'approved' | 'rejected') =>
    confirmAction(
      status === 'approved' ? t('Valider ce professionnel ?') : t('Refuser ce professionnel ?'),
      status === 'approved'
        ? t('{name} sera visible par les clients.', { name: pro.name })
        : t('{name} sera averti du refus.', { name: pro.name }),
      t('Confirmer'),
      () =>
        void act(`${pro.id}-${status}`, () =>
          api.patch(`/admin/professionals/${pro.id}/status`, { status }),
        ),
      { destructive: status !== 'approved' },
    );

  const stats = data?.stats;
  const cards = [
    { label: t('Utilisateurs'), value: stats?.users ?? 0, icon: 'people-outline', color: colors.primary },
    { label: t('Pros validés'), value: stats?.approvedProfessionals ?? 0, icon: 'construct-outline', color: colors.success },
    { label: t('En attente'), value: stats?.pendingProfessionals ?? 0, icon: 'time-outline', color: colors.warning },
    { label: t('Demandes'), value: stats?.requests ?? 0, icon: 'receipt-outline', color: colors.info },
    { label: t('Avis'), value: stats?.reviews ?? 0, icon: 'star-outline', color: colors.accent },
    { label: t('Signalements'), value: stats?.openReports ?? 0, icon: 'flag-outline', color: colors.danger },
  ];

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('Administration')}</Text>
          <Text style={styles.subtitle}>{t('Validation des pros et modération')}</Text>
        </View>
        <Pressable onPress={refresh} style={styles.back} hitSlop={8}>
          {refreshing ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="refresh" size={19} color={colors.text} />}
        </Pressable>
      </View>

      {loading && !data ? (
        <Loading label={t('Chargement du tableau de bord…')} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ErrorBanner message={actionError ?? error} />

          <View style={styles.grid}>
            {cards.map((card) => (
              <View key={card.label} style={styles.statCard}>
                <View style={[styles.statIcon, { backgroundColor: `${card.color}1A` }]}>
                  <Ionicons name={card.icon as never} size={18} color={card.color} />
                </View>
                <Text style={styles.statValue}>{card.value}</Text>
                <Text style={styles.statLabel}>{card.label}</Text>
              </View>
            ))}
          </View>

          <SectionHeader
            title={t('Pros à valider ({count})', { count: data?.pendingPros.length ?? 0 })}
          />
          {data?.pendingPros.length === 0 ? (
            <EmptyState
              icon="checkmark-done-outline"
              title={t('Aucun profil en attente')}
              message={t('Tous les professionnels ont été traités.')}
            />
          ) : (
            data?.pendingPros.map((pro) => (
              <Card key={pro.id} style={styles.proCard}>
                <View style={styles.proTop}>
                  <Avatar uri={pro.avatarUrl} name={pro.name} size={44} />
                  <Pressable style={{ flex: 1 }} onPress={() => router.push(`/pro/${pro.id}`)}>
                    <Text style={styles.proName}>{pro.name}</Text>
                    <Text style={styles.proMeta}>
                      {pro.city || t('Ville non renseignée')} ·{' '}
                      {pro.categories.map((c) => c.name).join(', ') || t('Aucun métier')}
                    </Text>
                    <Text style={styles.proDate}>
                      {t('Inscrit {when}', { when: formatRelative(pro.createdAt) })}
                    </Text>
                  </Pressable>
                </View>
                {pro.bio ? <Text style={styles.proBio} numberOfLines={2}>{pro.bio}</Text> : null}
                <View style={styles.proActions}>
                  <Button
                    title={t('Valider')}
                    icon="checkmark"
                    variant="success"
                    size="sm"
                    loading={acting === `${pro.id}-approved`}
                    onPress={() => setProStatus(pro, 'approved')}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title={t('Refuser')}
                    icon="close"
                    variant="danger"
                    size="sm"
                    loading={acting === `${pro.id}-rejected`}
                    onPress={() => setProStatus(pro, 'rejected')}
                    style={{ flex: 1 }}
                  />
                  <Button title={t('Voir')} variant="outline" size="sm" onPress={() => router.push(`/pro/${pro.id}`)} style={{ flex: 1 }} />
                </View>
              </Card>
            ))
          )}

          <SectionHeader
            title={t('Signalements ouverts ({count})', { count: data?.reports.length ?? 0 })}
          />
          {data?.reports.length === 0 ? (
            <EmptyState
              icon="shield-checkmark-outline"
              title={t('Aucun signalement')}
              message={t('La modération est à jour.')}
            />
          ) : (
            data?.reports.map((report) => (
              <Card key={report.id} style={styles.reportCard}>
                <View style={styles.reportTop}>
                  <Ionicons name="flag" size={16} color={colors.danger} />
                  <Text style={styles.reportTarget}>
                    {report.targetType} · {report.targetId.slice(0, 10)}…
                  </Text>
                  <Badge status={report.status} />
                </View>
                <Text style={styles.reportReason}>{report.reason}</Text>
                <Text style={styles.reportMeta}>
                  {t('Par {name}', { name: report.reporter?.name ?? t('inconnu') })} ·{' '}
                  {formatRelative(report.createdAt)}
                </Text>
                <View style={styles.reportActions}>
                  <Button
                    title={t('Résoudre')}
                    size="sm"
                    variant="success"
                    loading={acting === `${report.id}-resolved`}
                    onPress={() => act(`${report.id}-resolved`, () => api.patch(`/admin/reports/${report.id}`, { status: 'resolved' }))}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title={t('Ignorer')}
                    size="sm"
                    variant="outline"
                    loading={acting === `${report.id}-dismissed`}
                    onPress={() => act(`${report.id}-dismissed`, () => api.patch(`/admin/reports/${report.id}`, { status: 'dismissed' }))}
                    style={{ flex: 1 }}
                  />
                </View>
              </Card>
            ))
          )}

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
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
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
  title: { fontSize: 19, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 11, color: colors.textTertiary },
  content: { padding: spacing.lg, paddingTop: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statCard: {
    width: '31.5%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.md,
  },
  statIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 10, color: colors.textTertiary, marginTop: 1 },
  proCard: { marginBottom: spacing.md },
  proTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  proName: { fontSize: 14, fontWeight: '700', color: colors.text },
  proMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  proDate: { fontSize: 10, color: colors.textTertiary, marginTop: 2 },
  proBio: { fontSize: 12, color: colors.textSecondary, lineHeight: 17, marginTop: spacing.sm },
  proActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  reportCard: { marginBottom: spacing.md },
  reportTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reportTarget: { flex: 1, fontSize: 11, fontWeight: '600', color: colors.textSecondary, textTransform: 'capitalize' },
  reportReason: { fontSize: 13, color: colors.text, marginTop: spacing.sm, lineHeight: 18 },
  reportMeta: { fontSize: 10, color: colors.textTertiary, marginTop: 4 },
  reportActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
