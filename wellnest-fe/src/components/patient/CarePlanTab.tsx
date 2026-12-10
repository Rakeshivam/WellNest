'use client';

import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Download, FileText, Phone } from 'lucide-react';
import { ProvenanceBanner } from '@/components/patient/ProvenanceBanner';
import { downloadAuthenticatedFile } from '@/lib/api-client';
import { useEpisodeCarePlanQuery } from '@/lib/patient-portal-queries';

const CATEGORY_META: Record<string, { title: string; subtitle: string; summaryLine: string }> = {
  WOUND_CARE: {
    title: 'Wound Care',
    subtitle: 'Incision care, bathing, and dressing protection',
    summaryLine: 'Keep your incisions clean and dry',
  },
  ACTIVITY: {
    title: 'Activity',
    subtitle: 'Walking, lifting and returning to your routine',
    summaryLine: 'Gradual movement without abdominal strain',
  },
  DIET: {
    title: 'Diet',
    subtitle: 'Food, fluids and easing back into meals',
    summaryLine: 'Light hydration and gentle meals',
  },
  GENERAL: {
    title: 'General Recovery Guidance',
    subtitle: 'Daily home recovery instructions',
    summaryLine: 'Hospital care transition guidance',
  },
  REASON_FOR_VISIT: {
    title: 'Reason for Visit',
    subtitle: 'Procedure and discharge summary overview',
    summaryLine: 'Discharge context',
  },
};

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function CarePlanTab({ selectedEpisodeId }: { selectedEpisodeId: string | null }) {
  const carePlanQuery = useEpisodeCarePlanQuery(selectedEpisodeId);
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    WOUND_CARE: true,
  });
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  if (!selectedEpisodeId) {
    return (
      <div className="rounded-[12px] border border-[#DCE5E9] bg-white p-7 text-sm text-[#526570]">
        Link a hospital discharge invite code to view clinician-confirmed discharge instructions
        and red-flag warning signs.
      </div>
    );
  }

  if (carePlanQuery.isLoading) {
    return <p className="text-sm text-[#526570]">Loading confirmed care plan...</p>;
  }

  const plan = carePlanQuery.data;
  const current = plan?.currentVersion;

  if (!plan?.hasPublishedPlan || !current) {
    return (
      <div className="rounded-[12px] border border-[#E8C78B] bg-[#FFF6E6] p-6 text-sm text-[#885217]">
        Your clinician has not published a confirmed care plan version yet. Unverified drafts are
        kept private in the clinical workspace until signed off.
      </div>
    );
  }

  const grouped = new Map<string, typeof plan.instructions>();
  for (const item of plan.instructions) {
    const existing = grouped.get(item.category) ?? [];
    existing.push(item);
    grouped.set(item.category, existing);
  }

  const orderedCategories = ['WOUND_CARE', 'ACTIVITY', 'DIET', 'GENERAL', 'REASON_FOR_VISIT'].filter(
    (c) => grouped.has(c),
  );

  function toggleCategory(cat: string) {
    setOpenCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-[12px] font-semibold tracking-wider text-[#0F766E]">
          YOUR CLINICIAN’S INSTRUCTIONS
        </p>
        <h1 className="font-heading text-[32px] font-bold text-[#0F4C5C]">Your care plan</h1>
        <p className="text-[16px] text-[#526570]">
          Clear steps for home. Know what to do and when to call.
        </p>
      </div>

      <div className="space-y-4 rounded-[12px] border border-[#DCE5E9] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-[20px] font-bold text-[#0F4C5C]">
            {current.reasonForVisitApproved} · v{current.versionNumber}
          </h2>
          <div className="sm:w-[220px]">
            <ProvenanceBanner kind="CONFIRMED" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[#526570]">
          <div className="flex items-center gap-2">
            <FileText className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span>
              Released by {current.authorName} · {plan.episode.facilityName} ·{' '}
              {formatDate(current.publishedAt)}
            </span>
          </div>
          <button
            type="button"
            disabled={pdfDownloading}
            onClick={async () => {
              if (!selectedEpisodeId) return;
              setPdfDownloading(true);
              setPdfError(null);
              try {
                await downloadAuthenticatedFile({
                  path: `/v1/episodes/${selectedEpisodeId}/care-plan/pdf`,
                  fallbackFileName: `wellnest-care-plan-v${current.versionNumber}.pdf`,
                });
              } catch (err) {
                setPdfError(err instanceof Error ? err.message : 'PDF download failed.');
              } finally {
                setPdfDownloading(false);
              }
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border border-[#0F766E] bg-[#EDF7F5] px-3.5 py-2 text-[13px] font-semibold text-[#0F4C5C] hover:bg-[#D9F2E5] disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{pdfDownloading ? 'Preparing PDF...' : `Download PDF (v${current.versionNumber})`}</span>
          </button>
        </div>
        {pdfError && (
          <p role="alert" className="text-xs font-medium text-[#9F2940]">
            {pdfError}
          </p>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {orderedCategories.map((cat) => {
            const meta = CATEGORY_META[cat] ?? {
              title: cat,
              subtitle: 'Discharge guidance',
              summaryLine: cat,
            };
            const items = grouped.get(cat) ?? [];
            const isOpen = Boolean(openCategories[cat]);

            return (
              <section
                key={cat}
                className="rounded-[12px] border border-[#DCE5E9] bg-white p-5 sm:p-6"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleCategory(cat)}
                  className="flex w-full cursor-pointer items-center gap-3 text-left"
                >
                  {isOpen ? (
                    <>
                      <FileText className="h-5 w-5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
                      <span className="flex-1 text-[21px] font-semibold text-[#0F4C5C]">
                        {meta.title}
                      </span>
                      <ChevronUp className="h-5 w-5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <div className="flex-1">
                        <p className="font-heading text-[20px] font-bold text-[#0F4C5C]">
                          {meta.title}
                        </p>
                        <p className="text-[15px] text-[#526570]">{meta.subtitle}</p>
                      </div>
                      <ChevronDown className="h-5 w-5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
                    </>
                  )}
                </button>

                {isOpen && (
                  <div className="mt-5 space-y-4">
                    <p className="text-[17px] font-semibold text-[#18343D]">{meta.summaryLine}</p>
                    <p className="text-[12px] font-semibold text-[#526570]">
                      Clinician’s exact instructions
                    </p>
                    <div className="space-y-3">
                      {items.map((entry) => (
                        <div key={entry.id} className="space-y-3">
                          <div className="rounded-[8px] bg-[#F8FAFC] p-4">
                            <p className="text-[17px] leading-relaxed text-[#18343D]">
                              &ldquo;{entry.approvedText}&rdquo;
                            </p>
                          </div>
                          <ProvenanceBanner kind="CONFIRMED" />
                          <div className="flex items-center gap-2 text-[13px] text-[#526570]">
                            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {entry.sourceRef} · Plan v{current.versionNumber}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            );
          })}

          {plan.currentAcknowledgement ? (
            <ProvenanceBanner
              kind="RECEIPT"
              label={`You Acknowledged Receipt · v${current.versionNumber} on ${formatDate(plan.currentAcknowledgement.acknowledgedAt)}`}
            />
          ) : plan.previousAcknowledgement ? (
            <ProvenanceBanner
              kind="RECEIPT"
              label={`You Acknowledged Receipt · v${plan.previousAcknowledgement.versionNumber} on ${formatDate(plan.previousAcknowledgement.acknowledgedAt)}. Version ${current.versionNumber} still needs your acknowledgement.`}
            />
          ) : null}
        </div>

        <aside className="space-y-4 rounded-[12px] border border-[#E6ACB6] bg-[#FFF5F6] p-6 lg:col-span-5">
          <div className="flex items-center gap-3 text-[#9F2940]">
            <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h2 className="text-[22px] font-semibold">Red-Flag Warning Signs</h2>
          </div>

          <p className="text-[17px] font-semibold text-[#9F2940]">
            Do not wait for a portal reply.
          </p>
          <p className="text-[12px] font-semibold text-[#9F2940]">Clinician’s exact instructions</p>

          <div className="space-y-4">
            {plan.warningSigns.map((sign, index) => (
              <div key={sign.id} className="space-y-3">
                {index > 0 && <div className="h-px w-full bg-[#DCE5E9]" />}
                <p className="text-[16px] leading-relaxed text-[#18343D]">
                  &ldquo;{sign.approvedText}&rdquo;
                </p>
                <a
                  href={`tel:${sign.contactRoute}`}
                  className={
                    index === 0
                      ? 'flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-[8px] bg-[#9F2940] px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-[#842034]'
                      : 'flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-[8px] border border-[#71868F] bg-white px-4 py-2.5 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#F8FAFC]'
                  }
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {sign.actionText} · {sign.contactRoute}
                  </span>
                </a>
              </div>
            ))}
          </div>

          <p className="text-[13px] text-[#526570]">
            After hours: {plan.episode.afterHoursRoute}. If symptoms are severe, call emergency
            services ({plan.episode.emergencyPhone}).
          </p>

          <div className="flex items-start gap-2 text-[13px] text-[#526570]">
            <FileText className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {current.authorName} · Plan v{current.versionNumber} · {formatDate(current.publishedAt)}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
