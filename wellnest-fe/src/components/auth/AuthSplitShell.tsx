import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/ui/BrandLogo';

interface AuthSplitShellProps {
  eyebrow: string;
  headlineLine1: string;
  headlineLine2: string;
  subtitle: string;
  highlights: readonly string[];
  topAction: { label: string; href?: string; onClick?: () => void };
  footerExtraLink?: { label: string; href: string };
  backToLanding?: boolean;
  children: ReactNode;
}

/**
 * Reusable editorial split-screen layout from Figma `auth_wellnest` (`01` through `05`).
 */
export function AuthSplitShell({
  eyebrow,
  headlineLine1,
  headlineLine2,
  subtitle,
  highlights,
  topAction,
  footerExtraLink,
  backToLanding = false,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] lg:flex-row">
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#0F4C5C] px-6 py-6 text-white lg:w-[44%] lg:max-w-[596px] lg:shrink-0 lg:px-14 lg:py-12">
        <Image
          src="/images/auth-editorial.png"
          alt="Clinician discussing discharge instructions with a recovering patient"
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 596px"
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(8, 32, 40, 0.82) 0%, rgba(8, 32, 40, 0.22) 24%, rgba(8, 32, 40, 0.16) 44%, rgba(8, 32, 40, 0.78) 68%, rgba(8, 32, 40, 0.99) 100%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link href="/" aria-label="Wellnest home">
            <BrandLogo variant="dark" lowercase size="md" />
          </Link>
          {backToLanding && (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E2EFEF] hover:text-white lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </Link>
          )}
        </div>

        <div className="relative z-10 mt-6 space-y-4 lg:mt-0">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#A8F0D6]">{eyebrow}</p>
          <div className="hidden space-y-4 lg:block">
            <h1 className="font-heading text-[44px] font-bold leading-[1.1] tracking-tight text-white xl:text-[50px]">
              {headlineLine1}
              <br />
              {headlineLine2}
            </h1>
            <p className="max-w-[460px] text-[15px] leading-relaxed text-[#E2EFEF]">{subtitle}</p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {highlights.map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white backdrop-blur-xs"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#A8F0D6]" aria-hidden="true" />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </aside>

      <main className="flex flex-1 flex-col justify-between bg-white px-4 py-5 sm:px-8 lg:px-11 lg:py-7">
        <div className="flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 font-semibold text-[#475569]">
            {backToLanding && (
              <Link
                href="/"
                className="hidden items-center gap-1.5 rounded-[7px] border border-[#DCE5E9] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F4C5C] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] lg:inline-flex"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to home
              </Link>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Secure access</span>
            </span>
          </div>

          {topAction.href ? (
            <Link
              href={topAction.href}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
            >
              <span>{topAction.label}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={topAction.onClick}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F766E] hover:underline"
            >
              <span>{topAction.label}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="my-auto flex w-full items-center justify-center py-6">
          <div className="w-full max-w-[508px] rounded-[22px] border border-[#DDE5EB] bg-white p-6 shadow-[0px_12px_36px_-12px_rgba(15,23,42,0.06)] sm:p-7">
            {children}
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#475569]">
          <div className="flex items-center gap-4 font-semibold">
            <Link href="/#clinical-safety" className="hover:text-[#0F4C5C]">
              Privacy
            </Link>
            <Link href="/#how-it-works" className="hover:text-[#0F4C5C]">
              Help center
            </Link>
          </div>
          {footerExtraLink ? (
            <Link
              href={footerExtraLink.href}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E] hover:underline"
            >
              <span>{footerExtraLink.label}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : (
            <span>© Wellnest</span>
          )}
        </footer>
      </main>
    </div>
  );
}
