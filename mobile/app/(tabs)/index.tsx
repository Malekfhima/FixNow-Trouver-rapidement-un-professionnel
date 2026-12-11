import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/hooks';
import { colors, radius, shadow, spacing } from '@/lib/theme';
import type { Category, Paginated, Professional } from '@/lib/types';
import { Avatar, Card, ErrorBanner, IconButton, Loading, SectionHeader } from '@/components/ui';
import { ProCard } from '@/components/ProCard';

type HomeData = {
  categories: Category[];
  professionals: Professional[];
  unread: number;
};

export default function HomeScreen() {
  const { user } = useAuth();
  const { t } = useI18n();
  const router = useRouter();

  const { data, loading, error, refresh, refreshing } = useAsync<HomeData>(async () => {
    const [categories, professionals, notifications] = await Promise.all([
      api.get<{ items: Category[] }>('/categories'),
      api.get<Paginated<Professional>>('/professionals?limit=6&sort=rating'),
      api.get<{ unreadCount: number }>('/notifications?limit=1'),
    ]);
    return {
      categories: categories.items,
      professionals: professionals.items,
      unread: notifications.unreadCount ?? 0,
    };
  });

  const firstName = user?.name?.split(' ')[0] ?? '';

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.push('/(tabs)/profile')} style={styles.userBlock}>
          <Avatar uri={user?.avatarUrl} name={user?.name} size={44} />
          <View>
            <Text style={styles.hello}>{t('Bonjour 👋')}</Text>
            <Text style={styles.name}>{firstName}</Text>
          </View>
        </Pressable>
        <IconButton icon="notifications-outline" onPress={() => router.push('/notifications')} badge={data?.unread} />
      </View>

      <Pressable onPress={() => router.push('/(tabs)/search')} style={styles.search}>
        <Ionicons name="search" size={19} color={colors.textTertiary} />
        <Text style={styles.searchText}>{t('Plombier, électricien, ménage…')}</Text>
        <View style={styles.filterDot}>
          <Ionicons name="options-outline" size={16} color={colors.primary} />
        </View>
      </Pressable>

      <View style={styles.banner}>
        <View style={styles.bannerBody}>
          <Text style={styles.bannerTitle}>{t('Un souci à la maison ?')}</Text>
          <Text style={styles.bannerText}>
            {t('Des professionnels vérifiés, un devis clair, un suivi jusqu’à la fin des travaux.')}
          </Text>
          <Pressable onPress={() => router.push('/(tabs)/search')} style={styles.bannerButton}>
            <Text style={styles.bannerButtonText}>{t('Trouver un pro')}</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.primary} />
          </Pressable>
        </View>
        <View style={styles.bannerIcon}>
          <Ionicons name="construct" size={38} color={colors.primary} />
        </View>
      </View>

      <ErrorBanner message={error} />

      <SectionHeader title={t('Catégories')} actionLabel={t('Tout voir')} onAction={() => router.push('/(tabs)/search')} />
      {loading && !data ? (
        <Loading />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
          {(data?.categories ?? []).map((category) => (
            <Pressable
              key={category.id}
              onPress={() => router.push({ pathname: '/(tabs)/search', params: { category: category.slug } })}
              style={styles.categoryItem}
            >
              <View style={[styles.categoryIcon, { backgroundColor: category.bgColor }]}>
                <Ionicons name={category.icon as never} size={22} color={category.color} />
              </View>
              <Text style={styles.categoryLabel} numberOfLines={2}>
                {category.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <SectionHeader
        title={t('Les mieux notés')}
        actionLabel={t('Voir plus')}
        onAction={() => router.push('/(tabs)/search')}
      />
      {loading && !data ? (
        <Loading />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.sm }}>
          {(data?.professionals ?? []).map((pro) => (
            <ProCard key={pro.id} pro={pro} horizontal />
          ))}
        </ScrollView>
      )}

      <SectionHeader title={t('Comment ça marche ?')} />
      <Card style={styles.stepsCard}>
        {[
          { icon: 'search-outline', title: 'Recherchez', text: 'Filtrez par métier, ville, note et tarif.' },
          { icon: 'document-text-outline', title: 'Demandez un devis', text: 'Décrivez votre besoin, ajoutez des photos.' },
          { icon: 'checkmark-done-outline', title: 'Faites réaliser', text: 'Suivez la demande et laissez un avis.' },
        ].map((step, index) => (
          <View key={step.title} style={[styles.step, index > 0 && styles.stepBorder]}>
            <View style={styles.stepIcon}>
              <Ionicons name={step.icon as never} size={19} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepTitle}>{t(step.title)}</Text>
              <Text style={styles.stepText}>{t(step.text)}</Text>
            </View>
          </View>
        ))}
      </Card>

      {refreshing ? <Loading label={t('Actualisation…')} /> : null}
      <View style={{ height: spacing.xxxl }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  userBlock: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hello: { fontSize: 12, color: colors.textSecondary },
  name: { fontSize: 18, fontWeight: '800', color: colors.text },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    height: 50,
    marginTop: spacing.xl,
  },
  searchText: { flex: 1, color: colors.textTertiary, fontSize: 14 },
  filterDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginTop: spacing.lg,
    overflow: 'hidden',
  },
  bannerBody: { flex: 1 },
  bannerTitle: { fontSize: 17, fontWeight: '800', color: colors.primaryDark },
  bannerText: { fontSize: 12, color: colors.primaryDark, opacity: 0.8, marginTop: 4, lineHeight: 17 },
  bannerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    marginTop: spacing.md,
  },
  bannerButtonText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  bannerIcon: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.md,
  },
  categories: { gap: spacing.md, paddingBottom: spacing.sm },
  categoryItem: { width: 76, alignItems: 'center' },
  categoryIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  categoryLabel: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, textAlign: 'center' },
  stepsCard: { gap: 0 },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  stepBorder: { borderTopWidth: 1, borderTopColor: colors.borderLight },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  stepText: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
});
