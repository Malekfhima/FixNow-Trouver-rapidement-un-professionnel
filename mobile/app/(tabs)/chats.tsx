import React, { useCallback, useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/hooks';
import { getSocket } from '@/lib/socket';
import { colors, radius, shadow, spacing } from '@/lib/theme';
import { formatRelative } from '@/lib/format';
import type { Chat } from '@/lib/types';
import { Avatar, EmptyState, ErrorBanner, Loading } from '@/components/ui';

export default function ChatsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const firstFocus = useRef(true);

  const { data, loading, refreshing, error, refresh } = useAsync<{ items: Chat[] }>(
    () => api.get<{ items: Chat[] }>('/chats'),
    [],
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

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const handler = () => refresh();
    socket.on('message', handler);
    socket.on('chat:updated', handler);
    return () => {
      socket.off('message', handler);
      socket.off('chat:updated', handler);
    };
  }, [refresh]);

  const conversations = data?.items ?? [];
  const totalUnread = conversations.reduce(
    (sum, chat) => sum + (user ? (chat.unread?.[user.id] ?? 0) : 0),
    0,
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Messages</Text>
          <Text style={styles.subtitle}>
            {conversations.length} conversation{conversations.length > 1 ? 's' : ''}
            {totalUnread > 0 ? ` · ${totalUnread} non lu${totalUnread > 1 ? 's' : ''}` : ''}
          </Text>
        </View>
      </View>

      <ErrorBanner message={error} />

      {loading && !data ? (
        <Loading label="Chargement des messages…" />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={refresh}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const other = item.client?.id === user?.id ? item.professional : item.client;
            const unread = user ? (item.unread?.[user.id] ?? 0) : 0;
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id, name: other?.name ?? '' } })}
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
              >
                <Avatar uri={other?.avatarUrl} name={other?.name} size={50} />
                <View style={styles.rowBody}>
                  <View style={styles.rowTop}>
                    <Text style={styles.name} numberOfLines={1}>
                      {other?.name ?? 'Conversation'}
                    </Text>
                    <Text style={styles.time}>{formatRelative(item.lastMessageAt)}</Text>
                  </View>
                  <View style={styles.rowBottom}>
                    <Text style={[styles.preview, unread > 0 && styles.previewUnread]} numberOfLines={1}>
                      {item.lastMessage || 'Nouvelle conversation'}
                    </Text>
                    {unread > 0 ? (
                      <View style={styles.unread}>
                        <Text style={styles.unreadText}>{unread > 9 ? '9+' : unread}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="chatbubbles-outline"
              title="Pas encore de conversation"
              message="Contactez un professionnel depuis sa fiche pour démarrer un échange."
              actionLabel="Parcourir les professionnels"
              onAction={() => router.push('/(tabs)/search')}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.md },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  list: { padding: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.xxxl, flexGrow: 1 },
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
    ...shadow.card,
  },
  rowBody: { flex: 1 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  name: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
  time: { fontSize: 10, color: colors.textTertiary },
  rowBottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 3 },
  preview: { flex: 1, fontSize: 12, color: colors.textTertiary },
  previewUnread: { color: colors.text, fontWeight: '600' },
  unread: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  unreadText: { color: colors.textInverse, fontSize: 9, fontWeight: '700' },
});
