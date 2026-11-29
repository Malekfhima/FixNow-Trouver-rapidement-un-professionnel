import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { confirmAction, notify } from '@/lib/dialogs';
import { colors, radius, shadow, spacing } from '@/lib/theme';
import { Avatar, Badge, Card, Divider } from '@/components/ui';

const ROLE_LABEL: Record<string, string> = {
  client: 'Client',
  pro: 'Professionnel',
  admin: 'Administrateur',
};

export default function ProfileScreen() {
  const { user, logout, professionalStatus } = useAuth();
  const router = useRouter();

  const confirmLogout = () =>
    confirmAction(
      'Déconnexion',
      'Voulez-vous vraiment vous déconnecter ?',
      'Se déconnecter',
      () => {
        void logout();
      },
      { destructive: true },
    );

  const items = [
    {
      icon: 'notifications-outline' as const,
      label: 'Notifications',
      hint: 'Demandes, devis et messages',
      onPress: () => router.push('/notifications'),
    },
    {
      icon: 'person-outline' as const,
      label: 'Mes informations',
      hint: 'Nom, téléphone, ville, photo',
      onPress: () => router.push('/profile/edit'),
    },
    ...(user?.role === 'pro'
      ? [
          {
            icon: 'construct-outline' as const,
            label: 'Mon profil professionnel',
            hint: 'Métiers, tarif, zone, photos',
            onPress: () => router.push('/pro/edit'),
          },
        ]
      : []),
    ...(user?.role === 'admin'
      ? [
          {
            icon: 'shield-checkmark-outline' as const,
            label: 'Espace administrateur',
            hint: 'Validation, modération, statistiques',
            onPress: () => router.push('/admin'),
          },
        ]
      : []),
    {
      icon: 'help-circle-outline' as const,
      label: 'Aide & à propos',
      hint: 'FixNow 1.0.0',
      onPress: () =>
        notify(
          'FixNow',
          'Marketplace locale de services à domicile.\n\nConsultez le README du dépôt pour la documentation complète.',
        ),
    },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Profil</Text>

      <Card style={styles.card}>
        <View style={styles.identity}>
          <Avatar uri={user?.avatarUrl} name={user?.name} size={68} />
          <View style={styles.identityText}>
            <Text style={styles.name}>{user?.name}</Text>
            <Text style={styles.email}>{user?.email}</Text>
            <View style={styles.badges}>
              <Badge status={user?.role === 'admin' ? 'approved' : 'pending'} label={ROLE_LABEL[user?.role ?? 'client']} />
              {user?.role === 'pro' && professionalStatus ? (
                <Badge status={professionalStatus} />
              ) : null}
            </View>
          </View>
        </View>

        {user?.role === 'pro' && professionalStatus === 'pending' ? (
          <Pressable onPress={() => router.push('/pro/edit')} style={styles.notice}>
            <Ionicons name="time-outline" size={17} color="#B45309" />
            <Text style={styles.noticeText}>
              Votre profil est en attente de validation. Complétez-le pour mettre toutes les chances de votre côté.
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#B45309" />
          </Pressable>
        ) : null}

        <Divider />
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={15} color={colors.textTertiary} />
            <Text style={styles.metaText}>{user?.city || 'Ville non renseignée'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="call-outline" size={15} color={colors.textTertiary} />
            <Text style={styles.metaText}>{user?.phone || 'Téléphone non renseigné'}</Text>
          </View>
        </View>
      </Card>

      <Card style={styles.menu}>
        {items.map((item, index) => (
          <Pressable
            key={item.label}
            onPress={item.onPress}
            style={({ pressed }) => [styles.menuItem, index > 0 && styles.menuBorder, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.menuIcon}>
              <Ionicons name={item.icon} size={19} color={colors.primary} />
            </View>
            <View style={styles.menuBody}>
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Text style={styles.menuHint}>{item.hint}</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.textTertiary} />
          </Pressable>
        ))}
      </Card>

      <Pressable onPress={confirmLogout} style={styles.logout}>
        <Ionicons name="log-out-outline" size={19} color={colors.danger} />
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </Pressable>

      <Text style={styles.version}>FixNow · version 1.0.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, marginTop: spacing.sm, marginBottom: spacing.lg },
  card: { ...shadow.card },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  identityText: { flex: 1 },
  name: { fontSize: 18, fontWeight: '800', color: colors.text },
  email: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  badges: { flexDirection: 'row', gap: 6, marginTop: spacing.sm, flexWrap: 'wrap' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  noticeText: { flex: 1, fontSize: 11, color: '#92400E', lineHeight: 16 },
  metaRow: { gap: spacing.sm },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaText: { fontSize: 12, color: colors.textSecondary },
  menu: { marginTop: spacing.lg, padding: 0, overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  menuBorder: { borderTopWidth: 1, borderTopColor: colors.borderLight },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBody: { flex: 1 },
  menuLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  menuHint: { fontSize: 11, color: colors.textTertiary, marginTop: 1 },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    height: 48,
    marginTop: spacing.xl,
  },
  logoutText: { fontSize: 14, fontWeight: '700', color: colors.danger },
  version: { textAlign: 'center', fontSize: 10, color: colors.textTertiary, marginTop: spacing.xl },
});
