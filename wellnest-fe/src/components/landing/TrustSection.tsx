import Image from 'next/image';
import Link from 'next/link';
import { BrandLogo } from '@/components/ui/BrandLogo';
import type { LandingCopy } from '@/lib/i18n';

const STANDARDS = [
  { title: 'FHIR R4', sub: 'Interoperability' },
  { title: 'ABDM', sub: 'India ecosystem' },
  { title: 'DPDP-aligned', sub: 'Privacy by design' },
  { title: 'HIPAA-aligned', sub: 'Safeguards by design' },
] as const;

export function TrustSection({ copy }: { copy: LandingCopy['trust'] }) {
  return (
    <section id="clinical-safety" className="bg-white">
      <div className="mx-auto max-w-[1440px] space-y-6 px-5 py-16 sm:px-10 lg:px-20">
        <div className="space-y-3">
          <p className="font-heading text-[11px] font-semibold tracking-wider text-[#0F766E]">
            {copy.eyebrow}
          </p>
          <h2 className="font-heading text-3xl font-semibold leading-[1.2] text-[#0F4C5C] sm:text-[40px]">
            {copy.headline}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STANDARDS.map((item) => (
            <div key={item.title} className="space-y-1 rounded-[10px] bg-[#F2F7F6] p-4">
              <p className="font-heading text-[18px] font-semibold text-[#0F4C5C]">{item.title}</p>
              <p className="text-[11px] text-[#526471]">{item.sub}</p>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-[#526471]">{copy.disclaimer}</p>

        <div className="flex flex-col gap-4 rounded-[12px] bg-[#EFF7F5] p-6 lg:flex-row lg:items-center">
          <div className="font-heading shrink-0 text-[17px] font-semibold leading-snug text-[#0F4C5C] lg:w-[264px]">
            <p>{copy.boundaryTitleLine1}</p>
            <p>{copy.boundaryTitleLine2}</p>
          </div>
          <p className="text-[13px] leading-relaxed text-[#526471]">{copy.boundaryBody}</p>
        </div>
      </div>
    </section>
  );
}

export function PilotCtaSection({ copy }: { copy: LandingCopy['pilot'] }) {
  return (
    <section id="hospitals" className="bg-[#F3F7F7]">
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-10 lg:px-20">
        <div className="grid items-center gap-10 rounded-[24px] bg-[#0F4C5C] p-8 sm:p-12 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <p className="font-heading text-[10px] font-semibold tracking-wider text-[#CCFBF1]">
              {copy.eyebrow}
            </p>
            <h2 className="font-heading text-3xl font-semibold leading-[1.2] text-white sm:text-[42px]">
              {copy.headlineLine1}
              <br />
              {copy.headlineLine2}
            </h2>
            <p className="max-w-[520px] text-[14px] leading-relaxed text-[#D0E6E7]">
              {copy.body}
            </p>
            <div>
              <Link
                href="/pilot-request"
                className="font-heading inline-flex min-h-[46px] items-center justify-center rounded-[8px] bg-[#CCFBF1] px-5 py-3 text-[14px] font-semibold text-[#0F4C5C] transition-colors hover:bg-[#A8F0D6]"
              >
                {copy.cta}
              </Link>
            </div>
            <p className="text-[11px] text-[#C0DCD9]">{copy.meta}</p>
          </div>

          <div className="relative h-[260px] w-full overflow-hidden rounded-[16px] sm:h-[326px] lg:col-span-5">
            <Image
              src="/images/pilot-clinician.png"
              alt="Hospital clinician reviewing a patient discharge care plan on tablet"
              fill
              sizes="(max-width: 1024px) 100vw, 460px"
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter({
  copy,
  onSelectLocale,
}: {
  copy: LandingCopy['footer'];
  onSelectLocale: (locale: 'en' | 'hi') => void;
}) {
  return (
    <footer className="bg-white">
      <div className="mx-auto max-w-[1440px] space-y-8 px-5 pb-7 pt-14 sm:px-10 lg:px-20">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <BrandLogo variant="light" />
            <p className="text-[14px] text-[#526471]">
              {copy.tagline1}
              <br />
              {copy.tagline2}
            </p>
            <p className="font-heading text-[11px] font-semibold text-[#0F766E]">
              {copy.subline}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-8 text-[12px] md:col-span-7">
            <div className="space-y-2.5">
              <p className="font-heading font-semibold text-[#0F4C5C]">Platform</p>
              <a href="#how-it-works" className="block text-[#526471] hover:text-[#0F4C5C]">
                How It Works
              </a>
              <a href="#clinical-safety" className="block text-[#526471] hover:text-[#0F4C5C]">
                Clinical Safety
              </a>
              <Link href="/login" className="block text-[#526471] hover:text-[#0F4C5C]">
                For Caregivers
              </Link>
            </div>
            <div className="space-y-2.5">
              <p className="font-heading font-semibold text-[#0F4C5C]">Partners</p>
              <a href="#hospitals" className="block text-[#526471] hover:text-[#0F4C5C]">
                Hospitals
              </a>
              <Link href="/pilot-request" className="block text-[#526471] hover:text-[#0F4C5C]">
                Pilot Program
              </Link>
              <Link href="/login?mode=staff" className="block text-[#526471] hover:text-[#0F4C5C]">
                Clinician Login
              </Link>
            </div>
            <div className="space-y-2.5">
              <p className="font-heading font-semibold text-[#0F4C5C]">Resources</p>
              <a href="#clinical-safety" className="block text-[#526471] hover:text-[#0F4C5C]">
                Privacy
              </a>
              <Link href="/invite" className="block text-[#526471] hover:text-[#0F4C5C]">
                Accept Clinic Invite
              </Link>
              <Link href="/patient" className="block text-[#526471] hover:text-[#0F4C5C]">
                Patient Portal
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DEE8E7] pt-6 text-[11px] text-[#526471]">
          <p>{copy.copyright}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectLocale('en')}
              className="hover:text-[#0F4C5C]"
            >
              English
            </button>
            <span>/</span>
            <button
              type="button"
              onClick={() => onSelectLocale('hi')}
              className="hover:text-[#0F4C5C]"
            >
              हिन्दी
            </button>
            <span>·</span>
            <span>Designed around you.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
