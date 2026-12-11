import { en } from './en';
import { ar } from './ar';

export type Language = 'fr' | 'en' | 'ar';

export const LANGUAGES: { code: Language; label: string; native: string }[] = [
  { code: 'fr', label: 'Français', native: 'Français' },
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
];

const dictionaries: Record<Exclude<Language, 'fr'>, Record<string, string>> = { en, ar };

let currentLanguage: Language = 'fr';

export function setCurrentLanguage(language: Language) {
  currentLanguage = language;
}

export function getLanguage(): Language {
  return currentLanguage;
}

export function isRTLLanguage(language: Language = currentLanguage) {
  return language === 'ar';
}

/** Remplace {clef} par sa valeur ; laisse le texte tel quel si absente. */
function interpolate(template: string, vars?: Record<string, string | number>) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    vars[key] === undefined ? match : String(vars[key]),
  );
}

/**
 * Traduit une chaîne à partir du texte français source.
 * Une traduction manquante retombe sur le français : l'app reste utilisable.
 */
export function translate(
  source: string,
  vars?: Record<string, string | number>,
  language: Language = currentLanguage,
): string {
  const template = language === 'fr' ? source : (dictionaries[language][source] ?? source);
  return interpolate(template, vars);
}

/** Alias court utilisable hors composant React. */
export const t = translate;

/** Pluriel simple : `p(n, 'un', 'plusieurs')`. */
export function p(
  count: number,
  one: string,
  many: string,
  vars?: Record<string, string | number>,
): string {
  return translate(count > 1 ? many : one, { count, ...vars });
}
