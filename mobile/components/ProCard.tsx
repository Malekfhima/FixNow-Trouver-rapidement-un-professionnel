import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Professional } from '@/lib/types';
import { colors, radius, shadow, spacing } from '@/lib/theme';
import { money } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { Avatar, Stars } from './ui';

export function ProCard({ pro, horizontal = false }: { pro: Professional; horizontal?: boolean }) {
  const router = useRouter();
  const { t } = useI18n();

  if (horizontal) {
    return (
      <Pressable
        onPress={() => router.push(`/pro/${pro.id}`)}
        style={({ pressed }) => [styles.horizontal, pressed && styles.pressed]}
      >
        <Avatar uri={pro.avatarUrl} name={pro.name} size={56} />
        <Text style={styles.name} numberOfLines={1}>
          {pro.name}
        </Text>
        <Text style={styles.trade} numberOfLines={1}>
          {pro.categories[0]?.name ?? 'Professionnel'}
        </Text>
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={12} color={colors.warning} />
          <Text style={styles.ratingText}>
            {pro.ratingAvg > 0 ? pro.ratingAvg.toFixed(1) : 'Nouveau'}
          </Text>
        </View>
        <Text style={styles.price}>{money(pro.hourlyRate)}/h</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => router.push(`/pro/${pro.id}`)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Avatar uri={pro.avatarUrl} name={pro.name} size={52} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {pro.name}
          </Text>
          {pro.distanceKm != null ? (
            <Text style={styles.distance}>{pro.distanceKm} km</Text>
          ) : null}
        </View>
        <Text style={styles.trade} numberOfLines={1}>
          {pro.categories.map((category) => category.name).join(' · ') || 'Professionnel'}
        </Text>
        <View style={styles.metaRow}>
          <Stars rating={pro.ratingAvg} count={pro.ratingCount} size={12} />
          <Text style={styles.price}>{money(pro.hourlyRate)}/h</Text>
        </View>
        <View style={styles.cityRow}>
          <Ionicons name="location-outline" size={13} color={colors.textTertiary} />
          <Text style={styles.city} numberOfLines={1}>
            {pro.city || t('Ville non renseignée')}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  pressed: { opacity: 0.85 },
  body: { flex: 1, justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text, flexShrink: 1 },
  trade: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  price: { fontSize: 12, fontWeight: '700', color: colors.primary },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 5 },
  city: { fontSize: 12, color: colors.textTertiary, flex: 1 },
  distance: { fontSize: 11, color: colors.textTertiary, fontWeight: '600' },
  horizontal: {
    width: 150,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    alignItems: 'flex-start',
    marginRight: spacing.md,
    ...shadow.card,
  },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 6 },
  ratingText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
});
