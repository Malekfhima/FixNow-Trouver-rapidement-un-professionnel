import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/hooks';
import { colors, radius, spacing } from '@/lib/theme';
import { formatRelative } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import type { AppNotification } from '@/lib/types';
import { AuthGate } from '@/components/AuthGate';
import { Button, EmptyState, ErrorBanner, Loading } from '@/components/ui';

const ICONS: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  newRequest: 'document-text-outline',
  requestAccepted: 'checkmark-circle-outline',
  requestDeclined: 'close-circle-outline',
  quoteReceived: 'pricetag-outline',
  quoteAccepted: 'checkmark-done-outline',
  requestStarted: 'play-outline',
  requestCompleted: 'flag-outline',
  requestCancelled: 'ban-outline',
  newMessage: 'chatbubble-outline',
  reviewReceived: 'star-outline',
  proApproved: 'shield-checkmark-outline',
  proRejected: 'shield-outline',
};

export default function NotificationsScreen() {
  return (
    <AuthGate>
      <NotificationsContent />
    </AuthGate>
  );
}

function NotificationsContent() {
  const { t } = useI18n();
  const router = useRouter();
  const goBack = useGoBack('/(tabs)');
  const { data, loading, refreshing, error, refresh } = useAsync<{
    items: AppNotification[];
    unreadCount: number;
  }>(() => api.get<{ items: AppNotification[]; unreadCount: number }>('/notifications?limit=50'), []);

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      refresh();
    } catch {
      // Le rafraîchissement suivant rétablira l'état.
    }
  };

  const open = async (notification: AppNotification) => {
    if (!notification.read) {
      try {
        await api.patch(`/notifications/${notification.id}/read`);
      } catch {
        // On navigue quand même.
      }
      refresh();
    }

    if (!notification.relatedId) return;
    if (notification.type === 'newMessage') {
      router.push({ pathname: '/chat/[id]', params: { id: notification.relatedId } });
    } else if (['proApproved', 'proRejected'].includes(notification.type)) {
      router.push('/pro/edit');
    } else {
      router.push(`/orders/${notification.relatedId}`);
    }
  };

  const notifications = data?.items ?? [];
  const unread = data?.unreadCount ?? 0;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('Notifications')}</Text>
          <Text style={styles.subtitle}>
            {unread > 0
              ? t(unread > 1 ? '{count} non lues' : '{count} non lue', { count: unread })
              : t('Tout est à jour')}
          </Text>
        </View>
        {unread > 0 ? (
          <Button title={t('Tout lire')} size="sm" variant="ghost" fullWidth={false} onPress={markAll} />
        ) : null}
      </View>

      <ErrorBanner message={error} />

      {loading && !data ? (
        <Loading />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={refresh}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="notifications-off-outline"
              title={t('Aucune notification')}
              message={t('Vous serez averti ici des demandes, devis, messages et avis.')}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => open(item)}
              style={({ pressed }) => [styles.row, !item.read && styles.rowUnread, pressed && { opacity: 0.8 }]}
            >
              <View style={[styles.icon, !item.read && styles.iconUnread]}>
                <Ionicons
                  name={ICONS[item.type] ?? 'notifications-outline'}
                  size={19}
                  color={item.read ? colors.textTertiary : colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.rowTop}>
                  <Text style={[styles.rowTitle, !item.read && styles.rowTitleUnread]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.time}>{formatRelative(item.createdAt)}</Text>
                </View>
                <Text style={styles.body} numberOfLines={2}>
                  {item.body}
                </Text>
              </View>
              {!item.read ? <View style={styles.dot} /> : null}
            </Pressable>
          )}
        />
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
  back: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 11, color: colors.textTertiary },
  list: { padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxxl, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowUnread: { borderColor: colors.primarySoft, backgroundColor: '#F5F8FF' },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconUnread: { backgroundColor: colors.primarySoft },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  rowTitle: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  rowTitleUnread: { color: colors.text, fontWeight: '700' },
  time: { fontSize: 9, color: colors.textTertiary },
  body: { fontSize: 11, color: colors.textSecondary, lineHeight: 16, marginTop: 2 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
});
