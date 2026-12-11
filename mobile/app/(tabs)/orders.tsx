import React, { useCallback, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/hooks';
import { colors, spacing } from '@/lib/theme';
import type { Paginated, ServiceRequest } from '@/lib/types';
import { Button, Chip, EmptyState, ErrorBanner, Loading } from '@/components/ui';
import { RequestCard } from '@/components/RequestCard';

const FILTERS = [
  { value: '', label: 'Toutes' },
  { value: 'pending', label: 'En attente' },
  { value: 'quoted', label: 'Devis' },
  { value: 'accepted,inProgress', label: 'En cours' },
  { value: 'completed', label: 'Terminées' },
  { value: 'cancelled,declined', label: 'Annulées' },
];

export default function OrdersScreen() {
  const { user } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const isPro = user?.role === 'pro';
  const [filter, setFilter] = useState('');
  const firstFocus = useRef(true);

  const { data, loading, refreshing, error, refresh } = useAsync<Paginated<ServiceRequest>>(
    () => api.get<Paginated<ServiceRequest>>(`/requests?limit=50${filter ? `&status=${filter}` : ''}`),
    [filter],
  );

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  const role = user?.role === 'admin' ? 'admin' : isPro ? 'pro' : 'client';

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{isPro ? t('Mes demandes') : t('Mes commandes')}</Text>
          <Text style={styles.subtitle}>
            {isPro ? t('Gérez les demandes reçues et vos devis.') : t('Suivez vos demandes et vos devis.')}
          </Text>
        </View>
        {!isPro ? (
          <Button
            title={t('Nouveau')}
            icon="add"
            size="sm"
            fullWidth={false}
            onPress={() => router.push('/(tabs)/search')}
          />
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {FILTERS.map((option) => (
          <Chip
            key={option.value}
            label={t(option.label)}
            active={filter === option.value}
            onPress={() => setFilter(option.value)}
          />
        ))}
      </ScrollView>

      <ErrorBanner message={error} />

      {loading && !data ? (
        <Loading label={t('Chargement de vos demandes…')} />
      ) : (
        <FlatList
          data={data?.items ?? []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <RequestCard request={item} viewerRole={role} />}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={refresh}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title={isPro ? t('Aucune demande reçue') : t('Aucune demande pour le moment')}
              message={
                isPro
                  ? t('Complétez votre profil pour être visible et recevoir vos premières demandes.')
                  : t('Trouvez un professionnel et envoyez votre première demande de devis.')
              }
              actionLabel={isPro ? t('Modifier mon profil') : t('Trouver un professionnel')}
              onAction={() => router.push(isPro ? '/pro/edit' : '/(tabs)/search')}
            />
          }
          ListFooterComponent={
            data && data.total > 0 ? (
              <View style={styles.footer}>
                <Ionicons name="information-circle-outline" size={14} color={colors.textTertiary} />
                <Text style={styles.footerText}>
                  {t(data.total > 1 ? '{count} demandes au total' : '{count} demande au total', {
                    count: data.total,
                  })}
                </Text>
              </View>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  filters: { gap: spacing.sm, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
  list: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, flexGrow: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: spacing.lg },
  footerText: { fontSize: 11, color: colors.textTertiary },
});
