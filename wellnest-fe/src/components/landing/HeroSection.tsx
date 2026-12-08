import Image from 'next/image';
import Link from 'next/link';
import { Check, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { LandingCopy } from '@/lib/i18n';

export function HeroSection({ copy }: { copy: LandingCopy['hero'] }) {
  return (
    <section className="bg-[#EFF7F5]">
      <div className="mx-auto max-w-[1440px] space-y-12 px-5 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <span className="font-heading inline-flex items-center rounded-full bg-[#CCFBF1] px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#0F766E]">
              {copy.eyebrow}
            </span>

            <h1 className="font-heading text-4xl font-semibold leading-[1.14] tracking-tight text-[#0F4C5C] sm:text-5xl xl:text-[58px]">
              {copy.headline}
            </h1>

            <p className="max-w-[505px] text-[17px] leading-[1.55] text-[#526471]">
              {copy.subtitle}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/login"
                className="font-heading inline-flex min-h-[46px] items-center justify-center rounded-[9px] bg-[#0F4C5C] px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-[#0B3A47]"
              >
                {copy.primaryCta} &nbsp;&rarr;
              </Link>
              <Link
                href="/pilot-request"
                className="font-heading inline-flex min-h-[46px] items-center justify-center rounded-[9px] border border-[#DCE7E7] bg-white px-5 py-3 text-[14px] font-semibold text-[#0F4C5C] transition-colors hover:bg-[#F8FAFC]"
              >
                {copy.secondaryCta}
              </Link>
            </div>

            <div className="flex items-center gap-2 text-[12px] text-[#526471]">
              <ShieldCheck className="h-[18px] w-[18px] shrink-0 text-[#0F766E]" aria-hidden="true" />
              <span>{copy.assurance}</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[656px] pb-14 lg:col-span-6 lg:pb-6">
            <div className="relative ml-auto h-[340px] w-full overflow-hidden rounded-[96px] sm:h-[440px] sm:w-[86%] sm:rounded-[155px]">
              <Image
                src="/images/hero-recovery.png"
                alt="Family caregiver reviewing recovery instructions alongside patient"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 560px"
                className="object-cover"
              />
            </div>

            <div className="relative z-10 -mt-20 w-[290px] rounded-[16px] bg-white p-5 shadow-[0px_16px_40px_0px_rgba(15,77,92,0.12)] sm:absolute sm:left-0 sm:top-[245px] sm:mt-0 sm:w-[314px]">
              <div className="flex items-center justify-between gap-2">
                <p className="font-heading text-[14px] font-semibold text-[#0F4C5C]">
                  {copy.cardTitle}
                </p>
                <span className="font-heading rounded-full bg-[#CCFBF1] px-2 py-1 text-[11px] font-semibold text-[#0F766E]">
                  {copy.cardDay}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#526471]">{copy.cardSub}</p>

              <div className="animate-wellnest-pulse mt-3 inline-flex rounded-full bg-[#CCFBF1] px-2.5 py-1">
                <span className="font-heading text-[11px] font-semibold text-[#0F766E]">
                  {copy.cardBadge}
                </span>
              </div>

              <div className="mt-3 space-y-2 text-[12px] text-[#0F172A]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                  <span>{copy.taskOne}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                  <span>{copy.taskTwo}</span>
                </div>
              </div>

              <div className="mt-3 h-[5px] w-full overflow-hidden rounded-[9px] bg-[#E6EFED]">
                <div className="animate-wellnest-progress h-full rounded-[9px] bg-[#0F766E]" />
              </div>
              <p className="mt-2 text-[10px] text-[#526471]">{copy.progressLabel}</p>
            </div>

            <div className="mt-3 inline-flex items-center gap-2.5 rounded-[12px] bg-white p-3.5 shadow-[0px_16px_40px_0px_rgba(15,77,92,0.12)] sm:absolute sm:bottom-10 sm:right-6 sm:mt-0">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF7F5] text-[#0F766E]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-heading text-[12px] font-semibold text-[#0F4C5C]">
                  {copy.medSafetyTitle}
                </p>
                <p className="text-[10px] text-[#526471]">{copy.medSafetySub}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-9 gap-y-3 border-t border-[#D0E2DE] pt-6 text-[12px] text-[#526471]">
          {copy.principles.map((text) => (
            <div key={text} className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
              <span>{text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
