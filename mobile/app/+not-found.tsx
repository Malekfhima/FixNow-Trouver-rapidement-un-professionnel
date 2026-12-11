import React from 'react';
import { useRouter } from 'expo-router';
import { useI18n } from '@/lib/i18n';
import { EmptyState, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <Screen>
      <EmptyState
        icon="compass-outline"
        title={t('Page introuvable')}
        message={t('Cette page n’existe pas ou a été déplacée.')}
        actionLabel={t('Retour à l’accueil')}
        onAction={() => router.replace('/(tabs)')}
      />
    </Screen>
  );
}
