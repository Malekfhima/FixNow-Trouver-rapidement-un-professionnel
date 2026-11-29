import { useRouter } from 'expo-router';

type Router = ReturnType<typeof useRouter>;
type Href = Parameters<Router['replace']>[0];

/**
 * Retour sûr : sur Web (ou après rechargement / accès direct), il n'existe
 * parfois aucun écran précédent. `router.back()` déclenche alors l'erreur
 * « GO_BACK was not handled by any navigator » ; on redirige vers `fallback`.
 */
export function useGoBack(fallback: Href = '/(tabs)') {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(fallback);
  };
}
