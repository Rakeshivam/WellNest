'use client';

import { useState } from 'react';
import { Check, Copy, KeyRound, X } from 'lucide-react';

export interface ProvisionedCredentialPayload {
  readonly facilitySlug: string;
  readonly email: string;
  readonly displayName?: string;
  readonly role?: string;
  readonly mfaSecret: string;
  readonly otpauthUrl: string;
}

export function ProvisionedCredentialsBanner({
  credential,
  onDismiss,
}: {
  readonly credential: ProvisionedCredentialPayload;
  readonly onDismiss: () => void;
}) {
  const [copiedField, setCopiedField] = useState<'secret' | 'uri' | null>(null);

  async function copyText(value: string, field: 'secret' | 'uri') {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  }

  return (
    <div className="rounded-[9px] border border-[#99d4cb] bg-[#f0fdfa] p-5 text-[#0f172a]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#0f766e]" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-[11px] font-semibold tracking-[0.05em] text-[#0f766e]">
              ONE-TIME MFA CREDENTIALS GENERATED
            </p>
            <h3 className="font-heading text-base font-semibold text-[#0f172a]">
              {credential.displayName ?? credential.email} ({credential.role ?? 'STAFF'})
            </h3>
            <p className="text-xs text-[#475569]">
              Save or add this Base32 TOTP setup key into Google Authenticator / 1Password before
              dismissing. Existing secrets are never displayed again.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-1 text-[#64748b] hover:text-[#0f172a]"
          aria-label="Close credential notice"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[6px] border border-[#ccfbf1] bg-white p-3">
          <p className="text-[10px] font-semibold text-[#64748b]">FACILITY SLUG</p>
          <p className="mt-1 font-mono text-xs font-semibold text-[#0f172a]">
            {credential.facilitySlug}
          </p>
        </div>

        <div className="rounded-[6px] border border-[#ccfbf1] bg-white p-3">
          <p className="text-[10px] font-semibold text-[#64748b]">LOGIN EMAIL</p>
          <p className="mt-1 font-mono text-xs font-semibold text-[#0f172a]">{credential.email}</p>
        </div>

        <div className="rounded-[6px] border border-[#ccfbf1] bg-white p-3">
          <p className="text-[10px] font-semibold text-[#64748b]">BASE32 TOTP SECRET</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <code className="truncate font-mono text-xs font-semibold text-[#0f766e]">
              {credential.mfaSecret}
            </code>
            <button
              type="button"
              onClick={() => void copyText(credential.mfaSecret, 'secret')}
              className="inline-flex items-center gap-1 rounded border border-[#e2e8f0] px-2 py-0.5 text-[10px] font-medium text-[#334155] hover:bg-[#f8fafc]"
            >
              {copiedField === 'secret' ? (
                <Check className="h-3 w-3 text-[#0f766e]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copiedField === 'secret' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#ccfbf1] bg-white px-3 py-2">
        <p className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#475569]">
          {credential.otpauthUrl}
        </p>
        <button
          type="button"
          onClick={() => void copyText(credential.otpauthUrl, 'uri')}
          className="inline-flex shrink-0 items-center gap-1 rounded border border-[#e2e8f0] px-2.5 py-1 text-[10px] font-semibold text-[#0f766e] hover:bg-[#f0fdfa]"
        >
          {copiedField === 'uri' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copiedField === 'uri' ? 'Copied URI' : 'Copy otpauth:// URI'}</span>
        </button>
      </div>
    </div>
  );
}
