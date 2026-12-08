'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import type { LandingCopy, LocaleCode } from '@/lib/i18n';

interface LandingNavbarProps {
  copy: LandingCopy['nav'];
  locale: LocaleCode;
  onToggleLocale: () => void;
}

export function LandingNavbar({ copy, locale, onToggleLocale }: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[#DCE7E7] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-[1440px] items-center gap-6 px-5 py-4 sm:px-10 lg:px-20">
        <Link href="/" className="shrink-0" aria-label="Wellnest home">
          <BrandLogo variant="light" />
        </Link>

        <nav className="hidden flex-1 items-center gap-7 text-[13px] text-[#526471] md:flex" aria-label="Primary navigation">
          <a href="#how-it-works" className="transition-colors hover:text-[#0F4C5C]">
            {copy.howItWorks}
          </a>
          <a href="#clinical-safety" className="transition-colors hover:text-[#0F4C5C]">
            {copy.clinicalSafety}
          </a>
          <a href="#hospitals" className="transition-colors hover:text-[#0F4C5C]">
            {copy.hospitals}
          </a>
        </nav>

        <div className="ml-auto hidden items-center gap-3 md:flex">
          <button
            type="button"
            onClick={onToggleLocale}
            aria-label="Toggle language between English and Hindi"
            className="font-heading rounded-md px-2.5 py-2 text-[12px] font-semibold text-[#0F4C5C] transition-colors hover:bg-[#EFF7F5]"
          >
            {locale === 'en' ? 'EN / HI' : 'HI / EN'}
          </button>

          <Link
            href="/login"
            className="font-heading inline-flex min-h-[44px] items-center justify-center rounded-[9px] border border-[#DCE7E7] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#0F4C5C] transition-colors hover:bg-[#EFF7F5]"
          >
            {copy.patientLogin}
          </Link>

          <Link
            href="/login?mode=staff"
            className="font-heading inline-flex min-h-[44px] items-center justify-center rounded-[9px] bg-[#0F4C5C] px-4 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#0B3A47]"
          >
            {copy.clinicianConsole}
          </Link>
        </div>

        <button
          type="button"
          className="ml-auto inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#DCE7E7] text-[#0F4C5C] md:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="space-y-3 border-t border-[#DCE7E7] bg-white px-5 py-4 md:hidden">
          <div className="flex flex-col gap-2 text-sm text-[#526471]">
            <a href="#how-it-works" onClick={() => setMobileOpen(false)} className="py-1.5">
              {copy.howItWorks}
            </a>
            <a href="#clinical-safety" onClick={() => setMobileOpen(false)} className="py-1.5">
              {copy.clinicalSafety}
            </a>
            <a href="#hospitals" onClick={() => setMobileOpen(false)} className="py-1.5">
              {copy.hospitals}
            </a>
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={onToggleLocale}
              className="w-fit rounded-md border border-[#DCE7E7] px-3 py-1.5 text-xs font-semibold text-[#0F4C5C]"
            >
              {locale === 'en' ? 'Switch to हिन्दी' : 'Switch to English'}
            </button>
            <Link
              href="/login"
              className="font-heading inline-flex min-h-[44px] items-center justify-center rounded-[9px] border border-[#DCE7E7] bg-white px-4 text-sm font-semibold text-[#0F4C5C]"
            >
              {copy.patientLogin}
            </Link>
            <Link
              href="/login?mode=staff"
              className="font-heading inline-flex min-h-[44px] items-center justify-center rounded-[9px] bg-[#0F4C5C] px-4 text-sm font-semibold text-white"
            >
              {copy.clinicianConsole}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
