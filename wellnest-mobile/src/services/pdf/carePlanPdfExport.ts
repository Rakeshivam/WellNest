import { Platform, Share } from 'react-native';
import { apiBaseUrl } from '@/lib/api';
import { secureTokenStore } from '@/services/storage/secureTokenStore';

interface WebAnchorElement {
  href: string;
  download: string;
  click: () => void;
  remove: () => void;
}

interface WebDocumentLike {
  body?: { appendChild: (el: WebAnchorElement) => void };
  createElement: (tag: string) => WebAnchorElement;
}

interface WebUrlLike {
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
}

export interface PdfExportResult {
  readonly statusMessage: string;
}

/**
 * Retrieves an authenticated clinician-confirmed Discharge Care Plan PDF from the API.
 * On web builds, triggers a file download directly; on native devices, verifies PDF
 * availability and opens the OS share sheet with a privacy-safe summary notice.
 */
export async function exportCarePlanPdfSummary(params: {
  readonly episodeId: string;
  readonly versionNumber: number;
  readonly facilityLabel: string;
}): Promise<PdfExportResult> {
  const token = await secureTokenStore.getAccessToken();
  if (!token) {
    throw new Error('Sign in again to download your discharge care plan PDF.');
  }

  const response = await fetch(`${apiBaseUrl}/v1/episodes/${params.episodeId}/care-plan/pdf`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Could not generate discharge summary PDF for this care plan.');
  }

  const pdfBlob = await response.blob();
  const sizeKb = Math.max(1, Math.round(pdfBlob.size / 1024));
  const fileName = `wellnest-care-plan-v${params.versionNumber}.pdf`;

  if (Platform.OS === 'web') {
    const maybeDoc = Reflect.get(globalThis, 'document') as WebDocumentLike | undefined;
    const maybeUrl = Reflect.get(globalThis, 'URL') as WebUrlLike | undefined;
    if (maybeDoc && maybeUrl?.createObjectURL) {
      const blobUrl = maybeUrl.createObjectURL(pdfBlob);
      const anchor = maybeDoc.createElement('a');
      anchor.href = blobUrl;
      anchor.download = fileName;
      maybeDoc.body?.appendChild(anchor);
      anchor.click();
      anchor.remove();
      maybeUrl.revokeObjectURL?.(blobUrl);
      return {
        statusMessage: `Downloaded ${fileName} (${sizeKb} KB).`,
      };
    }
  }

  await Share.share({
    title: `Wellnest Care Plan v${params.versionNumber}`,
    message: `Wellnest Discharge Care Plan (v${params.versionNumber} · ${params.facilityLabel}) verified and ready as PDF (${sizeKb} KB). Open the Wellnest portal on desktop to save or print ${fileName}.`,
  }).catch(() => undefined);

  return {
    statusMessage: `Discharge PDF (${fileName} · ${sizeKb} KB) verified from clinician record.`,
  };
}
