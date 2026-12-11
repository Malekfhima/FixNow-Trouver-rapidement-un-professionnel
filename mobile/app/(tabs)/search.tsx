import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useDebounced } from '@/lib/hooks';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage } from '@/lib/format';
import type { Category, Paginated, Professional } from '@/lib/types';
import { Chip, EmptyState, ErrorBanner } from '@/components/ui';
import { ProCard } from '@/components/ProCard';

const SORTS = [
  { value: 'rating', label: 'Mieux notés' },
  { value: 'price', label: 'Prix' },
  { value: 'recent', label: 'Récents' },
] as const;

const RATINGS = [
  { value: 0, label: 'Toutes notes' },
  { value: 4, label: '4★ et +' },
  { value: 4.5, label: '4,5★ et +' },
] as const;

export default function SearchScreen() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ category?: string }>();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounced(query);
  const [city, setCity] = useState('');
  const debouncedCity = useDebounced(city);
  const [category, setCategory] = useState<string | undefined>(params.category);
  const [sort, setSort] = useState<(typeof SORTS)[number]['value']>('rating');
  const [minRating, setMinRating] = useState<number>(0);

  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Professional[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    api
      .get<{ items: Category[] }>('/categories')
      .then((result) => setCategories(result.items))
      .catch(() => {});
  }, []);

  const buildQuery = useCallback(
    (nextPage: number) => {
      const parts = [`page=${nextPage}`, 'limit=10', `sort=${sort}`];
      if (debouncedQuery.trim()) parts.push(`q=${encodeURIComponent(debouncedQuery.trim())}`);
      if (debouncedCity.trim()) parts.push(`city=${encodeURIComponent(debouncedCity.trim())}`);
      if (category) parts.push(`category=${encodeURIComponent(category)}`);
      if (minRating > 0) parts.push(`minRating=${minRating}`);
      return `/professionals?${parts.join('&')}`;
    },
    [category, debouncedCity, debouncedQuery, minRating, sort],
  );

  const load = useCallback(
    async (nextPage: number, mode: 'reset' | 'more' | 'refresh') => {
      const id = ++requestId.current;
      if (mode === 'more') setLoadingMore(true);
      else if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const result = await api.get<Paginated<Professional>>(buildQuery(nextPage));
        if (id !== requestId.current) return;
        setItems((current) => (mode === 'more' ? [...current, ...result.items] : result.items));
        setPage(result.page);
        setHasMore(result.hasMore);
        setTotal(result.total);
      } catch (err) {
        if (id !== requestId.current) return;
        setError(errorMessage(err));
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [buildQuery],
  );

  useEffect(() => {
    load(1, 'reset');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildQuery]);

  const loadMore = () => {
    if (loading || loadingMore || refreshing || !hasMore) return;
    load(page + 1, 'more');
  };

  const activeFilters = (category ? 1 : 0) + (minRating > 0 ? 1 : 0);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ProCard pro={item} />}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        refreshing={refreshing}
        onRefresh={() => load(1, 'refresh')}
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={styles.title}>{t('Recherche')}</Text>
              <Text style={styles.count}>
                {loading
                  ? t('Chargement…')
                  : t(total > 1 ? '{count} professionnels' : '{count} professionnel', {
                      count: total,
                    })}
              </Text>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search" size={19} color={colors.textTertiary} />
              <TextInput
                style={styles.searchInput}
                placeholder={t('Nom, métier, mot-clé…')}
                placeholderTextColor={colors.textTertiary}
                value={query}
                onChangeText={setQuery}
                returnKeyType="search"
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.cityBox}>
              <Ionicons name="location-outline" size={16} color={colors.textTertiary} />
              <TextInput
                style={styles.cityInput}
                placeholder={t('Ville (ex. Lyon)')}
                placeholderTextColor={colors.textTertiary}
                value={city}
                onChangeText={setCity}
                autoCapitalize="words"
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip
                label={t('Tout')}
                active={!category}
                onPress={() => setCategory(undefined)}
              />
              {categories.map((entry) => (
                <Chip
                  key={entry.id}
                  label={entry.name}
                  active={category === entry.slug}
                  onPress={() => setCategory(category === entry.slug ? undefined : entry.slug)}
                />
              ))}
            </ScrollView>

            <View style={styles.filtersRow}>
              <Text style={styles.filterLabel}>{t('Tri')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {SORTS.map((option) => (
                  <Chip
                    key={option.value}
                    label={t(option.label)}
                    active={sort === option.value}
                    onPress={() => setSort(option.value)}
                  />
                ))}
              </ScrollView>
            </View>

            <View style={styles.filtersRow}>
              <Text style={styles.filterLabel}>{t('Note')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {RATINGS.map((option) => (
                  <Chip
                    key={option.value}
                    label={t(option.label)}
                    active={minRating === option.value}
                    onPress={() => setMinRating(option.value)}
                  />
                ))}
              </ScrollView>
            </View>

            {activeFilters > 0 ? (
              <Pressable
                onPress={() => {
                  setCategory(undefined);
                  setMinRating(0);
                }}
                style={styles.reset}
              >
                <Ionicons name="refresh" size={14} color={colors.primary} />
                <Text style={styles.resetText}>{t('Réinitialiser les filtres')}</Text>
              </Pressable>
            ) : null}

            <ErrorBanner message={error} />
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyLoading}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <EmptyState
              icon="search-outline"
              title={t('Aucun professionnel trouvé')}
              message={t('Essayez une autre ville, une autre catégorie ou élargissez vos filtres.')}
            />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : items.length > 0 && !hasMore ? (
            <Text style={styles.endText}>{t('Fin des résultats')}</Text>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  count: { fontSize: 12, color: colors.textTertiary, marginBottom: 3 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 48,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.text },
  cityBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
    marginTop: spacing.sm,
  },
  cityInput: { flex: 1, fontSize: 13, color: colors.text },
  chips: { gap: spacing.sm, paddingVertical: spacing.lg, paddingRight: spacing.lg },
  filtersRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  filterLabel: { width: 36, fontSize: 11, fontWeight: '700', color: colors.textTertiary, textTransform: 'uppercase' },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: spacing.sm },
  resetText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  emptyLoading: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  footer: { paddingVertical: spacing.xl, alignItems: 'center' },
  endText: { textAlign: 'center', color: colors.textTertiary, fontSize: 11, paddingVertical: spacing.lg },
});
