import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager, Platform } from 'react-native';
import { getStoredLanguage, storeLanguage } from '../storage';
import { setFormatLocale } from '../format';
import {
  LANGUAGES,
  isRTLLanguage,
  setCurrentLanguage,
  translate,
  type Language,
} from './core';

type I18nContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (source: string, vars?: Record<string, string | number>) => string;
  isRTL: boolean;
  ready: boolean;
};

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

function isLanguage(value: string | null): value is Language {
  return value === 'fr' || value === 'en' || value === 'ar';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('fr');
  const [ready, setReady] = useState(false);

  const applyLanguage = useCallback((next: Language, persist = true) => {
    setCurrentLanguage(next);
    setFormatLocale(next);
    setLanguageState(next);

    const rtl = isRTLLanguage(next);
    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
        document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      }
    } else {
      // Sur mobile, le sens s'applique réellement au prochain démarrage.
      I18nManager.allowRTL(true);
      if (I18nManager.isRTL !== rtl) I18nManager.forceRTL(rtl);
    }

    if (persist) void storeLanguage(next);
  }, []);

  useEffect(() => {
    (async () => {
      const stored = await getStoredLanguage();
      if (isLanguage(stored)) applyLanguage(stored, false);
      setReady(true);
    })();
  }, [applyLanguage]);

  const setLanguage = useCallback(
    (next: Language) => applyLanguage(next, true),
    [applyLanguage],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      t: (source, vars) => translate(source, vars, language),
      isRTL: isRTLLanguage(language),
      ready,
    }),
    [language, setLanguage, ready],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n doit être utilisé dans <I18nProvider>.');
  return context;
}

export { LANGUAGES };
export type { Language };
