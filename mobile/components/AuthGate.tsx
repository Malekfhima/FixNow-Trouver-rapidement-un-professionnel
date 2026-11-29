import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { Loading } from './ui';

/** Protège un écran : redirige vers la connexion si l'utilisateur n'est pas authentifié. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading label="Chargement…" />;
  if (!user) return <Redirect href="/(auth)/login" />;
  return <>{children}</>;
}
