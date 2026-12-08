'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { formatUtcDateShort, type PlanVersionDiffRow } from './console-types';

interface VersionDiffModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly patientRef: string;
  readonly encounterRef: string;
  readonly prevVersionNumber: number | null;
  readonly prevTimestampIso: string | null;
  readonly nextVersionNumber: number;
  readonly nextTimestampIso: string;
  readonly rows: readonly PlanVersionDiffRow[];
  readonly openDiscrepancies: number;
  readonly canPublish: boolean;
  readonly isBusy: boolean;
  readonly onPublish: () => void;
}

export function VersionDiffModal({
  open,
  onClose,
  patientRef,
  encounterRef,
  prevVersionNumber,
  prevTimestampIso,
  nextVersionNumber,
  nextTimestampIso,
  rows,
  openDiscrepancies,
  canPublish,
  isBusy,
  onPublish,
}: VersionDiffModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="version-diff-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[rgba(15,23,42,0.48)] p-4"
    >
      <div className="flex w-full max-w-[856px] flex-col gap-5 rounded-[8px] border border-[#e2e8f0] bg-white p-7 shadow-[0px_20px_60px_0px_rgba(5,10,23,0.25)]">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="version-diff-title"
              className="font-heading text-[23px] font-semibold leading-snug text-[#0f172a]"
            >
              Review version changes
            </h2>
            <p className="text-[12px] text-[#64748b]">
              {`${patientRef} · ${encounterRef} · ${rows.length} ${rows.length === 1 ? 'change' : 'changes'} since ${
                prevVersionNumber ? `saved draft v${prevVersionNumber}` : 'initial draft'
              }`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] bg-[#f8fafc] p-1.5 text-[#64748b] hover:text-[#0f172a]"
            aria-label="Close version diff"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-[6px] bg-[#f1f5f9] p-3">
            <p className="text-[11px] font-semibold text-[#475569]">
              {prevVersionNumber ? `SAVED VERSION v${prevVersionNumber}` : 'BASELINE VERSION'}
            </p>
            <p className="mt-1 font-mono text-[10px] text-[#64748b]">
              {prevTimestampIso ? `${formatUtcDateShort(prevTimestampIso)} UTC` : 'No previous snapshot'}
            </p>
          </div>

          <div className="rounded-[6px] bg-[#ccfbf1] p-3">
            <p className="text-[11px] font-semibold text-[#0f766e]">
              {`PROPOSED SNAPSHOT v${nextVersionNumber}`}
            </p>
            <p className="mt-1 font-mono text-[10px] text-[#64748b]">
              {`${formatUtcDateShort(nextTimestampIso)} UTC`}
            </p>
          </div>
        </div>

        <div className="max-h-[45vh] space-y-4 overflow-y-auto pr-1">
          {rows.length === 0 ? (
            <p className="rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs text-[#64748b]">
              No text changes detected relative to the previous saved version.
            </p>
          ) : (
            rows.map((row) => (
              <div key={row.key} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#0f172a]">{row.title}</p>
                  <span className="text-[10px] font-medium text-[#0f766e]">
                    {`↗ PDF ${row.sourceRef}`}
                  </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-[8px] border border-[#fee2e2] bg-[#fff7f7] p-3 text-[12px] leading-relaxed text-[#9f1239]">
                    {`−  ${row.beforeText}`}
                  </div>
                  <div className="rounded-[8px] border border-[#ccfbf1] bg-[#f0fdfa] p-3 text-[12px] leading-relaxed text-[#0f766e]">
                    {`+  ${row.afterText}`}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-1.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3">
          <p className="text-[12px] font-semibold text-[#0f172a]">
            A published snapshot is immutable.
          </p>
          <p className="text-[11px] leading-relaxed text-[#64748b]">
            The final snapshot records the author, clinician approver, pharmacist verifier, source
            document hash and every linked OCR region. Later edits create a new version.
          </p>
        </div>

        {openDiscrepancies > 0 && (
          <div className="rounded-[6px] bg-[#fffbeb] p-3 text-[11px] font-medium text-[#92400e]">
            {`!  ${openDiscrepancies} medication discrepancies unresolved · Clinical and pharmacist sign-off required`}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
          >
            Return to editor
          </button>
          <button
            type="button"
            disabled={!canPublish || openDiscrepancies > 0 || isBusy}
            onClick={onPublish}
            className={`rounded-[6px] px-3.5 py-2.5 text-[12px] font-semibold ${
              canPublish && openDiscrepancies === 0
                ? 'bg-[#0f766e] text-white hover:bg-[#0d625b]'
                : 'cursor-not-allowed bg-[#e2e8f0] text-[#64748b]'
            }`}
          >
            {isBusy ? 'Publishing...' : `Publish Snapshot v${nextVersionNumber}`}
          </button>
        </div>
      </div>
    </div>
  );
}
