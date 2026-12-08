'use client';

import { useState } from 'react';
import { FeaturesBentoSection } from '@/components/landing/FeaturesBentoSection';
import { HeroSection } from '@/components/landing/HeroSection';
import { JourneySection } from '@/components/landing/JourneySection';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { LandingFooter, PilotCtaSection, TrustSection } from '@/components/landing/TrustSection';
import { LANDING_COPY, type LocaleCode } from '@/lib/i18n';

export default function LandingPage() {
  const [locale, setLocale] = useState<LocaleCode>('en');
  const copy = LANDING_COPY[locale];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <LandingNavbar
        copy={copy.nav}
        locale={locale}
        onToggleLocale={() => setLocale((prev) => (prev === 'en' ? 'hi' : 'en'))}
      />
      <main>
        <HeroSection copy={copy.hero} />
        <JourneySection copy={copy.journey} />
        <FeaturesBentoSection copy={copy.features} />
        <TrustSection copy={copy.trust} />
        <PilotCtaSection copy={copy.pilot} />
      </main>
      <LandingFooter copy={copy.footer} onSelectLocale={setLocale} />
    </div>
  );
}
