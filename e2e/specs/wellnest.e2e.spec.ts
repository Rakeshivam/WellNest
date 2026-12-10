import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';

const API_BASE_URL = process.env.E2E_API_URL ?? 'http://localhost:4000';
const DEV_STAFF_PASSWORD = 'WellnestDoc#2026';
const DEV_STAFF_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

function generateTotpCode(base32Secret: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = base32Secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  const counter = Math.floor(Date.now() / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac('sha1', Buffer.from(bytes)).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const code =
    (((hmac[offset]! & 0x7f) << 24) |
      ((hmac[offset + 1]! & 0xff) << 16) |
      ((hmac[offset + 2]! & 0xff) << 8) |
      (hmac[offset + 3]! & 0xff)) %
    1_000_000;

  return String(code).padStart(6, '0');
}

async function resolveOtpFromMailpit(recipientEmail: string): Promise<string | null> {
  const mailpitUrl = process.env.MAILPIT_API_URL ?? 'http://127.0.0.1:8025/api/v1/messages';
  try {
    const listRes = await fetch(mailpitUrl);
    if (!listRes.ok) return null;
    const listJson = (await listRes.json()) as {
      messages?: Array<{ ID: string; To?: Array<{ Address?: string }> }>;
    };
    const match = (listJson.messages ?? []).find((m) =>
      (m.To ?? []).some((to) => to.Address?.toLowerCase() === recipientEmail.toLowerCase()),
    );
    if (!match) return null;
    const msgRes = await fetch(`http://127.0.0.1:8025/api/v1/message/${match.ID}`);
    if (!msgRes.ok) return null;
    const msgJson = (await msgRes.json()) as { Text?: string; HTML?: string };
    const body = `${msgJson.Text ?? ''} ${msgJson.HTML ?? ''}`;
    const codeMatch = body.match(/\b(\d{6})\b/);
    return codeMatch?.[1] ?? null;
  } catch {
    return null;
  }
}

test.describe('Wellnest End-to-End Platform Workflows', () => {
  const runId = Date.now().toString(36);

  test('landing page navigates to pilot request and persists hospital submission', async ({ page }) => {
    await page.goto('/');
    const partnerLink = page.getByRole('link', { name: 'Partner with Wellnest' });
    await expect(partnerLink).toBeVisible();
    await partnerLink.click();

    await page.waitForURL('**/pilot-request');
    await expect(page.getByRole('heading', { name: 'Request a hospital pilot' })).toBeVisible();

    await page.getByPlaceholder('Enter your hospital name').fill(`E2E Medical Center ${runId}`);
    await page.getByPlaceholder('Enter full name').fill('Dr. E2E Safety Lead');
    await page.getByPlaceholder('name@hospital.org').fill(`lead.${runId}@hospital.org`);
    await page.getByRole('button', { name: 'Submit pilot request' }).click();

    await expect(page.getByRole('heading', { name: 'Pilot request received' })).toBeVisible();
  });

  test('patient self-signup via OTP creates and persists personal medicine routines', async ({ page }) => {
    const patientEmail = `e2e.patient.${runId}@wellnest.local`;
    await page.goto('/login');

    await page.getByPlaceholder('Enter your phone number or email').fill(patientEmail);
    await page.getByPlaceholder('e.g. Alex Morgan').fill('Aarav Mehta');
    await page.getByRole('button', { name: 'Send One-Time Code' }).click();

    await expect(page.getByRole('heading', { name: 'Enter your six-digit code' })).toBeVisible();

    let otpCode: string | null = null;
    const devPreviewEl = page.locator('text=Local Dev OTP Preview:').locator('strong');
    if ((await devPreviewEl.count()) > 0) {
      otpCode = (await devPreviewEl.textContent())?.trim() ?? null;
    }
    if (!otpCode) {
      otpCode = await resolveOtpFromMailpit(patientEmail);
    }
    expect(otpCode).toMatch(/^\d{6}$/);

    await page.getByPlaceholder('••••••').fill(otpCode!);
    await page.getByRole('button', { name: 'Verify & Sign In' }).click();

    await page.waitForURL('**/patient');
    await expect(page.getByRole('heading', { name: /Good morning, Aarav/i })).toBeVisible();

    await page.getByRole('button', { name: /Open Personal Checklist/i }).click();
    await page.getByRole('button', { name: 'Add personal routine' }).click();

    const routineTitle = `Vitamin D3 ${runId}`;
    await page.getByPlaceholder('e.g. Evening walk or Metformin 500mg').fill(routineTitle);
    await page
      .getByLabel('I understand this is my personal tracker and not a clinician-confirmed prescription.')
      .check();
    await page.getByRole('button', { name: 'Save Personal Routine' }).click();

    await expect(page.getByText(routineTitle)).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: /Tasks & follow-ups/i }).click();
    await expect(page.getByText(routineTitle)).toBeVisible();
  });

  test('clinician MFA login opens discharge queue and displays imported FHIR R4 staging draft', async ({
    page,
    request,
  }) => {
    await page.goto('/login?mode=staff');
    await page.getByPlaceholder('dr.rao@wellnest.local').fill('dr.rao@wellnest.local');
    await page.getByPlaceholder('••••••••••••').fill(DEV_STAFF_PASSWORD);
    await page.getByRole('button', { name: 'Continue with staff email' }).click();

    await expect(page.getByRole('heading', { name: 'Verify with your authenticator' })).toBeVisible();
    await page.getByPlaceholder('••••••').fill(generateTotpCode(DEV_STAFF_TOTP_SECRET));
    await page.getByRole('button', { name: 'Verify MFA & Open Console' }).click();

    await page.waitForURL('**/clinician');
    await expect(page.getByRole('heading', { name: 'Discharge work queue' })).toBeVisible();

    // Also authenticate via API to submit an ABDM/FHIR R4 bundle and verify it appears in UI queue
    const loginRes = await request.post(`${API_BASE_URL}/v1/auth/staff/login`, {
      data: {
        facilitySlug: 'wellnest-pilot',
        email: 'dr.rao@wellnest.local',
        password: DEV_STAFF_PASSWORD,
        totpCode: generateTotpCode(DEV_STAFF_TOTP_SECRET),
        deviceLabel: 'Playwright FHIR Import Check',
      },
    });
    expect(loginRes.ok()).toBe(true);
    const { accessToken } = (await loginRes.json()) as { accessToken: string };

    const encounterRef = `ENC-E2E-${runId}`;
    const fhirImportRes = await request.post(`${API_BASE_URL}/v1/clinician/integrations/fhir/import`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      data: {
        sourceSystem: 'ABDM_HIP',
        deliveryId: `e2e-abdm-${runId}`,
        bundle: {
          resourceType: 'Bundle',
          id: `e2e-bundle-${runId}`,
          type: 'collection',
          entry: [
            {
              resource: {
                resourceType: 'Patient',
                identifier: [{ type: { text: 'MRN' }, value: `MRN-E2E-${runId}` }],
              },
            },
            {
              resource: {
                resourceType: 'Encounter',
                identifier: [{ value: encounterRef }],
                type: [{ text: 'E2E ABDM Orthopedic Recovery' }],
              },
            },
            {
              resource: {
                resourceType: 'CarePlan',
                description: 'Keep knee elevation cushion elevated during rest.',
              },
            },
          ],
        },
      },
    });
    expect(fhirImportRes.ok()).toBe(true);

    await page.reload();
    await expect(page.getByText(encounterRef)).toBeVisible();
  });

  test('admin route renders Super Admin login directly and opens multi-tenant console after MFA', async ({
    page,
  }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Super Admin sign-in' })).toBeVisible();

    await page.getByPlaceholder('dev.admin@wellnest.local').fill('dev.admin@wellnest.local');
    await page.getByPlaceholder('••••••••••••').fill(DEV_STAFF_PASSWORD);
    await page.getByRole('button', { name: 'Continue with staff email' }).click();

    await page.getByPlaceholder('••••••').fill(generateTotpCode(DEV_STAFF_TOTP_SECRET));
    await page.getByRole('button', { name: 'Verify MFA & Open Admin Console' }).click();

    await expect(page.getByText('Wellnest Pilot General Hospital').first()).toBeVisible();
    await page.goto('/platform');
    await page.waitForURL('**/admin');
  });
});
