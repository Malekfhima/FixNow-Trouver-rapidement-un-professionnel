import { colors, statusMeta } from './theme';
import { translate as t, type Language } from './i18n/core';
import { ApiError } from './api';

const LOCALES: Record<Language, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  ar: 'ar-MA',
};

let locale = LOCALES.fr;

/** Appelé par le fournisseur i18n à chaque changement de langue. */
export function setFormatLocale(language: Language) {
  locale = LOCALES[language] ?? LOCALES.fr;
}

const DAY_KEYS: Record<string, string> = {
  lun: 'Lun',
  mar: 'Mar',
  mer: 'Mer',
  jeu: 'Jeu',
  ven: 'Ven',
  sam: 'Sam',
  dim: 'Dim',
};

export function formatDate(value?: string | null, withTime = false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

export function formatRelative(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  if (Number.isNaN(diff)) return '';
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return t('à l’instant');
  if (minutes < 60) return t('il y a {count} min', { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t('il y a {count} h', { count: hours });
  const days = Math.round(hours / 24);
  if (days < 7) return t('il y a {count} j', { count: days });
  return formatDate(value);
}

export function money(value?: number | null): string {
  if (value == null) return '—';
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)} €`;
}

export function initials(name?: string | null): string {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function statusColors(status?: string | null) {
  const meta = statusMeta[status ?? ''];
  if (!meta) return { label: status ?? '—', color: colors.textSecondary, bg: colors.surfaceAlt };
  return { ...meta, label: t(meta.label) };
}

export function availabilityLabel(days: string[]): string {
  if (!days?.length) return t('Non renseignées');
  return days.map((day) => t(DAY_KEYS[day] ?? day)).join(', ');
}

export const WEEK_DAYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] as const;

/** Libellé localisé d'un jour de la semaine. */
export function dayLabel(day: string): string {
  return t(DAY_KEYS[day] ?? day);
}

const CODE_MESSAGES: Record<string, string> = {
  network: 'Impossible de joindre le serveur. Vérifiez votre connexion et l’adresse de l’API.',
  'rate-limited': 'Trop de tentatives. Réessayez dans quelques minutes.',
  'route-not-found': 'Ressource introuvable.',
  'upload-failed': 'L’envoi de l’image a échoué. Réessayez.',
};

/** Message lisible à partir d'une erreur quelconque. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const byCode = error.code ? CODE_MESSAGES[error.code] : undefined;
    if (byCode) return t(byCode);
    if (error.status === 401) return t('Session expirée, reconnectez-vous.');
    if (error.status === 403) return t('Vous n’avez pas les droits pour cette action.');
    return error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return t('Une erreur est survenue. Veuillez réessayer.');
}
