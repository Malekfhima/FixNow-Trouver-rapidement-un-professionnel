import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LANGUAGES, useI18n } from '@/lib/i18n';
import { Chip } from './ui';

/** Sélecteur de langue (FR / EN / AR), utilisable avant et après connexion. */
export function LanguageSwitcher({ align = 'flex-start' }: { align?: 'flex-start' | 'center' }) {
  const { language, setLanguage } = useI18n();

  return (
    <View style={[styles.row, { justifyContent: align }]}>
      {LANGUAGES.map((entry) => (
        <Chip
          key={entry.code}
          label={entry.code === 'ar' ? 'العربية' : entry.code.toUpperCase()}
          active={language === entry.code}
          onPress={() => setLanguage(entry.code)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
});
