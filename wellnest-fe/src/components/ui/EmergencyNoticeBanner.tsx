import { PhoneCall } from 'lucide-react';

export interface EmergencyNoticeBannerProps {
  facilityEmergencyNumber?: string;
}

/**
 * Always-visible urgent safety notice preventing reliance on asynchronous app
 * replies during medical emergencies.
 */
export function EmergencyNoticeBanner({
  facilityEmergencyNumber = '108',
}: EmergencyNoticeBannerProps) {
  return (
    <aside
      role="alert"
      className="flex flex-col gap-2 rounded-xl border-l-4 border-red-600 bg-red-50 p-4 text-red-950 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <p className="text-sm font-bold">Urgent medical symptoms? Do not wait for an app reply.</p>
        <p className="text-sm text-red-900">
          For chest pain, severe bleeding, trouble breathing, or worsening red-flag symptoms, call
          emergency services or your care team immediately.
        </p>
      </div>
      <a
        href={`tel:${facilityEmergencyNumber}`}
        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
      >
        <PhoneCall className="h-4 w-4" aria-hidden="true" />
        <span>Call {facilityEmergencyNumber}</span>
      </a>
    </aside>
  );
}
