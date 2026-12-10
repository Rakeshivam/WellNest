import { useCallback, useMemo } from 'react';
import { useMobileAuth } from '@/components/providers/MobileAuthProvider';
import { MOBILE_CATALOG, type MobileLanguage } from './i18nCatalog';

export * from './i18nCatalog';

export function useMobileI18n() {
  const { privacyPrefs, updatePrivacyPrefs } = useMobileAuth();
  const lang: MobileLanguage = privacyPrefs.preferredLanguage === 'hi' ? 'hi' : 'en';
  const copy = useMemo(() => MOBILE_CATALOG[lang], [lang]);

  const setLanguage = useCallback(
    async (nextLang: MobileLanguage) => {
      await updatePrivacyPrefs({ preferredLanguage: nextLang });
    },
    [updatePrivacyPrefs],
  );

  const toggleLanguage = useCallback(async () => {
    await updatePrivacyPrefs({ preferredLanguage: lang === 'en' ? 'hi' : 'en' });
  }, [lang, updatePrivacyPrefs]);

  return {
    lang,
    isHindi: lang === 'hi',
    copy,
    setLanguage,
    toggleLanguage,
  };
}
