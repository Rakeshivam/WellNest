import { Bell, Clock, Lock, Pill, ShieldCheck, Users } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { LandingCopy } from '@/lib/i18n';

export function FeaturesBentoSection({ copy }: { copy: LandingCopy['features'] }) {
  return (
    <section className="bg-[#F3F7F7]">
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

        <div className="grid gap-5 lg:grid-cols-12">
          <article className="flex flex-col justify-between gap-4 rounded-[20px] border border-[#E0E9E8] bg-white p-7 lg:col-span-7">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#0F766E]">
                <Pill className="h-5 w-5" aria-hidden="true" />
                <span className="font-heading text-[10px] font-semibold tracking-wider">
                  {copy.reconciledEyebrow}
                </span>
              </div>
              <h3 className="font-heading text-[26px] font-semibold text-[#0F4C5C]">
                {copy.reconciledTitle}
              </h3>
              <p className="text-[13px] text-[#526471]">{copy.reconciledDesc}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {copy.buckets.map((bucket) => (
                <div
                  key={bucket.title}
                  className={cn(
                    'space-y-2 rounded-[10px] p-4',
                    bucket.highlighted ? 'bg-[#E0F6EE]' : 'bg-[#F5F8F8]',
                  )}
                >
                  <p className="font-heading text-[12px] font-semibold text-[#0F4C5C]">
                    {bucket.title}
                  </p>
                  {bucket.highlighted ? (
                    <ShieldCheck className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
                  ) : (
                    <Pill className="h-5 w-5 text-[#0F4C5C]" aria-hidden="true" />
                  )}
                  <p className="font-heading text-[12px] font-semibold text-[#0F4C5C]">
                    {bucket.count}
                  </p>
                  <p className="text-[10px] text-[#526471]">{bucket.caption}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-[20px] border border-[#E0E9E8] bg-white p-7 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#0F766E]">
                <Users className="h-5 w-5" aria-hidden="true" />
                <span className="font-heading text-[10px] font-semibold tracking-wider">
                  {copy.caregiverEyebrow}
                </span>
              </div>
              <h3 className="font-heading text-[26px] font-semibold text-[#0F4C5C]">
                {copy.caregiverTitle}
              </h3>
              <p className="text-[13px] text-[#526471]">{copy.caregiverDesc}</p>
            </div>

            <div className="space-y-2 rounded-[12px] bg-[#F5F8F8] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-heading text-[12px] font-semibold text-[#0F4C5C]">
                  {copy.caregiverSampleName}
                </p>
                <span className="font-heading rounded-[6px] bg-[#CCFBF1] px-2 py-1 text-[10px] font-semibold text-[#0F766E]">
                  ACTIVE
                </span>
              </div>
              <p className="text-[12px] text-[#526471]">{copy.caregiverSampleScope}</p>
              <div className="flex items-center gap-1.5 text-[10px] text-[#0F766E]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.caregiverSampleExpiry}</span>
              </div>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-[20px] border border-[#E0E9E8] bg-white p-7 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#0F766E]">
                <Lock className="h-5 w-5" aria-hidden="true" />
                <span className="font-heading text-[10px] font-semibold tracking-wider">
                  {copy.historyEyebrow}
                </span>
              </div>
              <h3 className="font-heading text-[26px] font-semibold text-[#0F4C5C]">
                {copy.historyTitle}
              </h3>
              <p className="text-[13px] text-[#526471]">{copy.historyDesc}</p>
            </div>

            <div className="space-y-3 rounded-[12px] bg-[#F5F8F8] p-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-heading flex items-center gap-2 font-semibold text-[#0F4C5C]">
                  <Lock className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  Plan v2.0
                </span>
                <span className="text-[10px] text-[#526471]">Today, 9:41 AM</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-heading flex items-center gap-2 font-semibold text-[#0F4C5C]">
                  <Lock className="h-3.5 w-3.5 text-[#526471]" aria-hidden="true" />
                  Plan v1.0
                </span>
                <span className="text-[10px] text-[#526471]">21 Oct, 4:15 PM</span>
              </div>
              <span className="font-heading inline-flex rounded-[6px] bg-[#CCFBF1] px-2 py-1 text-[10px] font-semibold text-[#0F766E]">
                SIGNED · DR. RAO
              </span>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-[20px] border border-[#E0E9E8] bg-white p-7 lg:col-span-7">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#0F766E]">
                <Bell className="h-5 w-5" aria-hidden="true" />
                <span className="font-heading text-[10px] font-semibold tracking-wider">
                  {copy.privacyEyebrow}
                </span>
              </div>
              <h3 className="font-heading text-[26px] font-semibold text-[#0F4C5C]">
                {copy.privacyTitle}
              </h3>
              <p className="text-[13px] text-[#526471]">{copy.privacyDesc}</p>
            </div>

            <div className="rounded-[14px] bg-[#E8F3F0] p-4">
              <div className="flex items-start gap-3 rounded-[12px] bg-white p-3.5">
                <Bell className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-[11px] font-semibold text-[#0F4C5C]">
                      Wellnest
                    </span>
                    <span className="text-[10px] text-[#526471]">now</span>
                  </div>
                  <p className="text-[12px] text-[#0F172A]">{copy.privacyPushTitle}</p>
                  <p className="text-[10px] text-[#526471]">{copy.privacyPushSub}</p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
