import React from 'react';
import { useRouter } from 'expo-router';
import { EmptyState, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <Screen>
      <EmptyState
        icon="compass-outline"
        title="Page introuvable"
        message="Cette page n’existe pas ou a été déplacée."
        actionLabel="Retour à l’accueil"
        onAction={() => router.replace('/(tabs)')}
      />
    </Screen>
  );
}
