import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ServiceRequest } from '@/lib/types';
import { colors, radius, shadow, spacing } from '@/lib/theme';
import { formatRelative, money, statusColors } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { Avatar } from './ui';

export function RequestCard({
  request,
  viewerRole,
}: {
  request: ServiceRequest;
  viewerRole: 'client' | 'pro' | 'admin';
}) {
  const router = useRouter();
  const { t } = useI18n();
  const counterpart = viewerRole === 'pro' ? request.client : request.professional;
  const meta = statusColors(request.status);

  return (
    <Pressable
      onPress={() => router.push(`/orders/${request.id}`)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.header}>
        <Avatar uri={counterpart?.avatarUrl} name={counterpart?.name} size={40} />
        <View style={styles.headerText}>
          <Text style={styles.name} numberOfLines={1}>
            {counterpart?.name ?? t('Utilisateur supprimé')}
          </Text>
          <Text style={styles.category} numberOfLines={1}>
            {request.category?.name ?? t('Service')} · {formatRelative(request.createdAt)}
          </Text>
        </View>
        <View style={[styles.status, { backgroundColor: meta.bg }]}>
          <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
        </View>
      </View>

      <Text style={styles.description} numberOfLines={2}>
        {request.description}
      </Text>

      <View style={styles.footer}>
        <View style={styles.footerItem}>
          <Ionicons name="location-outline" size={13} color={colors.textTertiary} />
          <Text style={styles.footerText} numberOfLines={1}>
            {request.address}
          </Text>
        </View>
        <Text style={styles.amount}>
          {request.quotePrice != null ? money(request.quotePrice) : request.budget != null ? `Budget ${money(request.budget)}` : '—'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  pressed: { opacity: 0.88 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1 },
  name: { fontSize: 14, fontWeight: '700', color: colors.text },
  category: { fontSize: 11, color: colors.textTertiary, marginTop: 2 },
  status: { borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 4 },
  statusText: { fontSize: 10, fontWeight: '700' },
  description: { fontSize: 13, color: colors.textSecondary, lineHeight: 19, marginTop: spacing.md },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 3, flex: 1 },
  footerText: { fontSize: 11, color: colors.textTertiary, flex: 1 },
  amount: { fontSize: 12, fontWeight: '700', color: colors.primary },
});
