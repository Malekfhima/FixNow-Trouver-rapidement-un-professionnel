import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { api, imageUrl, uploadImage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useAsync } from '@/lib/hooks';
import { getSocket } from '@/lib/socket';
import { colors, radius, spacing } from '@/lib/theme';
import { errorMessage, formatRelative } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import type { Chat, Message } from '@/lib/types';
import { AuthGate } from '@/components/AuthGate';
import { Avatar, EmptyState, ErrorBanner, Loading } from '@/components/ui';

export default function ChatScreen() {
  return (
    <AuthGate>
      <ChatContent />
    </AuthGate>
  );
}

function ChatContent() {
  const { t } = useI18n();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const goBack = useGoBack('/(tabs)/chats');
  const { user } = useAuth();

  const { data, loading, error } = useAsync<{ chat: Chat; messages: Message[] }>(async () => {
    const [chat, messages] = await Promise.all([
      api.get<{ chat: Chat }>(`/chats/${id}`),
      api.get<{ items: Message[] }>(`/chats/${id}/messages?limit=50`),
    ]);
    return { chat: chat.chat, messages: messages.items };
  }, [id]);

  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    if (data) setMessages(data.messages);
  }, [data]);

  useEffect(() => {
    api.post(`/chats/${id}/read`).catch(() => {});
  }, [id]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const handler = (message: Message) => {
      if (message.chatId !== id) return;
      setMessages((current) =>
        current.some((item) => item.id === message.id) ? current : [...current, message],
      );
    };
    socket.on('message', handler);
    return () => {
      socket.off('message', handler);
    };
  }, [id]);

  const append = (message: Message) => {
    setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
  };

  const send = async (imageUrlValue?: string) => {
    const value = text.trim();
    if (!value && !imageUrlValue) return;
    setSendError(null);
    setSending(true);
    try {
      const result = await api.post<{ message: Message }>(`/chats/${id}/messages`, {
        text: value || undefined,
        imageUrl: imageUrlValue,
      });
      append(result.message);
      setText('');
    } catch (err) {
      setSendError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const pickImage = async () => {
    setSendError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setSendError(t('Autorisez l’accès aux photos pour envoyer une image.'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    setUploading(true);
    try {
      const url = await uploadImage(result.assets[0].uri);
      await send(url);
    } catch (err) {
      setSendError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const chat = data?.chat;
  const other = chat ? (chat.client?.id === user?.id ? chat.professional : chat.client) : null;
  const title = other?.name ?? name ?? t('Conversation');
  const inverted = [...messages].reverse();

  const renderMessage = useCallback(
    ({ item }: { item: Message }) => {
      const mine = item.senderId === user?.id;
      return (
        <View style={[styles.messageRow, mine ? styles.messageRowMine : styles.messageRowOther]}>
          {!mine ? <Avatar uri={other?.avatarUrl} name={other?.name} size={28} /> : null}
          <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
            {item.imageUrl ? (
              <Image source={{ uri: imageUrl(item.imageUrl) }} style={styles.messageImage} />
            ) : null}
            {item.text ? (
              <Text style={[styles.messageText, mine && styles.messageTextMine]}>{item.text}</Text>
            ) : null}
            <Text style={[styles.messageTime, mine && styles.messageTimeMine]}>
              {formatRelative(item.createdAt)}
            </Text>
          </View>
        </View>
      );
    },
    [other?.avatarUrl, other?.name, user?.id],
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Pressable>
        <Avatar uri={other?.avatarUrl} name={other?.name ?? name} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.subtitle}>
            {other?.role === 'pro' ? t('Professionnel') : t('Client')}
          </Text>
        </View>
      </View>

      {loading && messages.length === 0 ? (
        <Loading label={t('Chargement de la conversation…')} />
      ) : (
        <FlatList
          ref={listRef}
          data={inverted}
          inverted
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={{ transform: [{ scaleY: -1 }] }}>
              <EmptyState
                icon="chatbubbles-outline"
                title={t('Démarrez la conversation')}
                message={t('Présentez votre besoin ou posez vos questions au professionnel.')}
              />
            </View>
          }
        />
      )}

      <View style={styles.composerArea}>
        <ErrorBanner message={sendError ?? error} />
        <View style={styles.composer}>
          <Pressable onPress={pickImage} style={styles.attach} disabled={uploading || sending}>
            {uploading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="image-outline" size={21} color={colors.textSecondary} />
            )}
          </Pressable>
          <TextInput
            style={styles.composerInput}
            placeholder={t('Votre message…')}
            placeholderTextColor={colors.textTertiary}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={() => send()}
            style={[styles.send, (!text.trim() || sending) && styles.sendDisabled]}
            disabled={!text.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color={colors.textInverse} />
            ) : (
              <Ionicons name="send" size={17} color={colors.textInverse} />
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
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
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  back: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 10, color: colors.textTertiary },
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginBottom: spacing.sm },
  messageRowMine: { justifyContent: 'flex-end' },
  messageRowOther: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '78%', borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: 8 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleOther: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderBottomLeftRadius: 4,
  },
  messageText: { fontSize: 14, color: colors.text, lineHeight: 19 },
  messageTextMine: { color: colors.textInverse },
  messageTime: { fontSize: 9, color: colors.textTertiary, marginTop: 3, alignSelf: 'flex-end' },
  messageTimeMine: { color: 'rgba(255,255,255,0.7)' },
  messageImage: { width: 190, height: 140, borderRadius: radius.md, marginBottom: 4 },
  composerArea: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.borderLight },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingBottom: spacing.md },
  attach: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  composerInput: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    maxHeight: 110,
    fontSize: 14,
    color: colors.text,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
});
