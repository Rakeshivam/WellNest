import { ClipboardList, ShieldCheck, Users } from 'lucide-react';
import type { LandingCopy } from '@/lib/i18n';

const STEP_ICONS = [ClipboardList, Users, ShieldCheck] as const;

export function JourneySection({ copy }: { copy: LandingCopy['journey'] }) {
  return (
    <section id="how-it-works" className="bg-white">
      <div className="mx-auto max-w-[1440px] space-y-8 px-5 py-20 sm:px-10 lg:px-20">
        <div className="space-y-4">
          <p className="font-heading text-[11px] font-semibold tracking-wider text-[#0F766E]">
            {copy.eyebrow}
          </p>
          <h2 className="font-heading max-w-[850px] text-3xl font-semibold leading-[1.2] text-[#0F4C5C] sm:text-[42px]">
            {copy.headline}
          </h2>
          <p className="max-w-[670px] text-[16px] text-[#526471]">{copy.subtitle}</p>
        </div>

        <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#DDEAE6]">
          <div className="animate-wellnest-timeline h-full bg-[#0F766E]" />
        </div>

        <div className="grid gap-9 md:grid-cols-3">
          {copy.steps.map((step, idx) => {
            const Icon = STEP_ICONS[idx] ?? ClipboardList;
            return (
              <div key={step.num} className="space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="rounded-[12px] bg-[#EFF7F5] p-3 text-[#0F766E]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <span className="font-heading text-[12px] font-semibold text-[#0F766E]">
                    {step.num}
                  </span>
                </div>
                <h3 className="font-heading text-[22px] font-semibold leading-snug text-[#0F4C5C]">
                  {step.title}
                </h3>
                <p className="text-[14px] leading-relaxed text-[#526471]">{step.desc}</p>
                <p className="font-heading text-[12px] font-semibold text-[#0F766E]">
                  {step.linkText}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
