/** Design tokens FixNow (repris du design system Flutter d'origine). */
export const colors = {
  primary: '#2F6BFF',
  primaryDark: '#1A4FD9',
  primaryLight: '#6B9AFF',
  primarySoft: '#DDE6FF',
  accent: '#FF6B3D',
  accentSoft: '#FFF0E8',

  background: '#F7F8FB',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F2F5',
  border: '#E2E5EA',
  borderLight: '#EEF0F4',

  text: '#1A1D26',
  textSecondary: '#5F6577',
  textTertiary: '#8B90A0',
  textInverse: '#FFFFFF',

  success: '#22C55E',
  successSoft: '#DCFCE7',
  warning: '#F59E0B',
  warningSoft: '#FEF3C7',
  danger: '#EF4444',
  dangerSoft: '#FEE2E2',
  info: '#3B82F6',
  infoSoft: '#DBEAFE',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 999,
} as const;

export const shadow = {
  card: {
    shadowColor: '#1A1D26',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  floating: {
    shadowColor: '#1A1D26',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const;

export const statusMeta: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'En attente', color: '#B45309', bg: colors.warningSoft },
  accepted: { label: 'Acceptée', color: '#15803D', bg: colors.successSoft },
  declined: { label: 'Refusée', color: '#B91C1C', bg: colors.dangerSoft },
  quoted: { label: 'Devis reçu', color: '#1D4ED8', bg: colors.infoSoft },
  inProgress: { label: 'En cours', color: '#7C3AED', bg: '#EDE9FE' },
  completed: { label: 'Terminée', color: '#15803D', bg: colors.successSoft },
  cancelled: { label: 'Annulée', color: '#4B5563', bg: colors.surfaceAlt },
  approved: { label: 'Validé', color: '#15803D', bg: colors.successSoft },
  rejected: { label: 'Refusé', color: '#B91C1C', bg: colors.dangerSoft },
  open: { label: 'Ouvert', color: '#B45309', bg: colors.warningSoft },
  resolved: { label: 'Résolu', color: '#15803D', bg: colors.successSoft },
  dismissed: { label: 'Ignoré', color: '#4B5563', bg: colors.surfaceAlt },
};
