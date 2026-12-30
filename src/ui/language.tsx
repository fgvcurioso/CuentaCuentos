import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loadSettings, saveSettings } from '../shelf/storage';
import { strings, type Strings } from './strings';

export const LANGUAGES = ['en', 'es', 'fr'] as const;
export type Language = (typeof LANGUAGES)[number];

const isLanguage = (code: unknown): code is Language => LANGUAGES.includes(code as Language);

function deviceLanguage(): Language {
  const code = Intl.DateTimeFormat().resolvedOptions().locale.split('-')[0];
  return isLanguage(code) ? code : 'en';
}

interface Choice { language: Language; choose: (language: Language) => void; t: Strings }

const LanguageContext = createContext<Choice | null>(null);

/** One language for the menus and the stories, remembered on the device. */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language | null>(null);
  useEffect(() => {
    let mounted = true;
    void loadSettings().catch(() => ({ language: undefined })).then(s => {
      if (mounted) setLanguage(isLanguage(s.language) ? s.language : deviceLanguage());
    });
    return () => { mounted = false; };
  }, []);
  const choose = useCallback((next: Language) => {
    setLanguage(next);
    saveSettings({ language: next }).catch(e => console.warn('Could not remember the language', e));
  }, []);
  const value = useMemo(() => (language ? { language, choose, t: strings[language] } : null), [language, choose]);
  return value ? <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider> : null;
}

export function useLanguage(): Choice {
  const choice = useContext(LanguageContext);
  if (!choice) throw new Error('Used outside LanguageProvider');
  return choice;
}
