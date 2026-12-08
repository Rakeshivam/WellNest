import { AlertTriangle, Phone } from 'lucide-react';

export interface EmergencyNoticeBannerProps {
  facilityEmergencyNumber?: string;
}

/**
 * Persistent top safety banner aligned with Figma `wellnest_patient_web` (`78:3` / `78:15`).
 * Prevents patients from relying on asynchronous portal messages during medical emergencies.
 */
export function EmergencyNoticeBanner({
  facilityEmergencyNumber = '108',
}: EmergencyNoticeBannerProps) {
  return (
    <aside
      role="alert"
      className="border-b border-[#E6ACB6] bg-[#FFF5F6] px-4 py-3.5 text-[#9F2940] sm:px-8 lg:px-16"
    >
      <div className="mx-auto flex max-w-[1248px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9F2940]" aria-hidden="true" />
          <p className="text-[15px] font-semibold leading-snug text-[#9F2940]">
            Experiencing chest pain, bleeding, or urgent symptoms? Do not wait for an app reply
          </p>
        </div>

        <a
          href={`tel:${facilityEmergencyNumber}`}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[8px] border border-[#9F2940] bg-[#9F2940] px-4 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#842034]"
        >
          <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Call Emergency / Clinic ({facilityEmergencyNumber})</span>
        </a>
      </div>
    </aside>
  );
}
