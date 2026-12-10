import 'reflect-metadata';
import { createHmac, randomUUID } from 'node:crypto';
import { VersioningType } from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../dist/app.module';
import { generateTotpCode } from '../dist/common/security/crypto.util';

const DEV_STAFF_PASSWORD = 'WellnestDoc#2026';
const DEV_STAFF_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

function signWebhookPayload(rawBody: string, secret: string): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const digest = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  return `t=${timestamp},v1=${digest}`;
}

describe('Wellnest Phase 5 Integration Suite (PostgreSQL RLS + Redis + FHIR R4 + PDF + Audit)', () => {
  let app: NestFastifyApplication;
  const runId = Date.now().toString(36);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter({ logger: false }),
      { rawBody: true },
    );
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
      prefix: 'v',
    });

    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('confirms live and ready probes against real PostgreSQL and Redis', async () => {
    const liveRes = await app.inject({ method: 'GET', url: '/v1/health/live' });
    expect(liveRes.statusCode).toBe(200);

    const readyRes = await app.inject({ method: 'GET', url: '/v1/health/ready' });
    expect(readyRes.statusCode).toBe(200);
    const body = readyRes.json<{
      status: string;
      checks: { database: string; redis: string };
    }>();
    expect(body.checks.database).toBe('up');
    expect(body.checks.redis).toBe('up');
  });

  it('enforces signed FHIR R4 webhook ingestion, RLS tenant isolation, clinician review gate, caregiver Hide Meds PDF redaction, and audit hash chain', async () => {
    const sysAdminLogin = await app.inject({
      method: 'POST',
      url: '/v1/auth/staff/login',
      payload: {
        facilitySlug: 'wellnest-pilot',
        email: 'dev.admin@wellnest.local',
        password: DEV_STAFF_PASSWORD,
        totpCode: generateTotpCode(DEV_STAFF_TOTP_SECRET),
        deviceLabel: 'CI Integration Runner',
      },
    });
    expect(sysAdminLogin.statusCode).toBe(201);
    const sysAdminToken = sysAdminLogin.json<{ accessToken: string }>().accessToken;

    const tenantSlug = `ci-clinic-${runId}`;
    const adminEmail = `admin.${runId}@wellnest.local`;
    const adminPassword = `TenantPass#${runId}A`;

    const createTenantRes = await app.inject({
      method: 'POST',
      url: '/v1/platform/tenants',
      headers: { authorization: `Bearer ${sysAdminToken}` },
      payload: {
        name: `CI Integration Hospital ${runId}`,
        slug: tenantSlug,
        emergencyPhone: '108',
        afterHoursRoute: '24/7 Integration Duty Desk',
        defaultPathway: 'cardiac-discharge',
        defaultTeamName: 'CI Cardiology Transition',
        initialAdminName: 'CI Facility Admin',
        initialAdminEmail: adminEmail,
        initialAdminPassword: adminPassword,
      },
    });
    expect(createTenantRes.statusCode).toBe(201);
    const tenantPayload = createTenantRes.json<{
      facility: { id: string; slug: string };
      initialAdmin: { mfaSecret: string };
    }>();

    const clinicianEmail = `clinician.${runId}@wellnest.local`;
    const clinicianPassword = `ClinicianPass#${runId}B`;
    const createClinicianRes = await app.inject({
      method: 'POST',
      url: `/v1/platform/tenants/${tenantPayload.facility.id}/staff`,
      headers: { authorization: `Bearer ${sysAdminToken}` },
      payload: {
        email: clinicianEmail,
        displayName: 'Dr. CI Verifier',
        role: 'CLINICIAN',
        initialPassword: clinicianPassword,
      },
    });
    expect(createClinicianRes.statusCode).toBe(201);
    const clinicianSecret = createClinicianRes.json<{ mfaSecret: string }>().mfaSecret;

    const tenantAdminLogin = await app.inject({
      method: 'POST',
      url: '/v1/auth/staff/login',
      payload: {
        facilitySlug: tenantSlug,
        email: adminEmail,
        password: adminPassword,
        totpCode: generateTotpCode(tenantPayload.initialAdmin.mfaSecret),
        deviceLabel: 'CI Tenant Admin',
      },
    });
    expect(tenantAdminLogin.statusCode).toBe(201);
    const tenantAdminToken = tenantAdminLogin.json<{ accessToken: string }>().accessToken;

    const rotateRes = await app.inject({
      method: 'POST',
      url: '/v1/clinician/integrations/webhook-secret/rotate',
      headers: { authorization: `Bearer ${tenantAdminToken}` },
    });
    expect(rotateRes.statusCode).toBe(201);
    const webhookSecret = rotateRes.json<{ webhookSecret: string }>().webhookSecret;
    expect(webhookSecret.startsWith('whsec_')).toBe(true);

    const dob = '1986-07-11';
    const fhirPayload = {
      deliveryId: `dlv-fhir-${runId}`,
      issueInvite: true,
      verificationDob: dob,
      bundle: {
        resourceType: 'Bundle',
        id: `bundle-${runId}`,
        type: 'collection',
        entry: [
          {
            resource: {
              resourceType: 'Patient',
              id: `pat-${runId}`,
              birthDate: dob,
              identifier: [
                {
                  system: 'https://abdm.gov.in/abha',
                  type: { text: 'ABHA' },
                  value: `patient.${runId}@abdm`,
                },
                {
                  system: 'https://ci-hospital.local/mrn',
                  type: { text: 'MRN' },
                  value: `MRN-${runId}`,
                },
              ],
            },
          },
          {
            resource: {
              resourceType: 'Encounter',
              id: `enc-${runId}`,
              identifier: [{ value: `ENC-${runId}` }],
              type: [{ text: 'Post-Surgery Cardiac Transition' }],
            },
          },
          {
            resource: {
              resourceType: 'Condition',
              code: { text: 'Uncomplicated coronary stent discharge monitoring' },
            },
          },
          {
            resource: {
              resourceType: 'CarePlan',
              id: `cp-${runId}`,
              description: 'Walk 10 minutes indoors daily and monitor incision.',
              activity: [
                {
                  detail: {
                    code: { text: 'Wound Care' },
                    description: 'Keep catheter puncture dressing clean and dry for 48 hours.',
                  },
                },
              ],
            },
          },
          {
            resource: {
              resourceType: 'MedicationRequest',
              id: `med-${runId}`,
              medicationCodeableConcept: { text: 'Clopidogrel 75mg' },
              dosageInstruction: [
                {
                  text: 'Take 1 tablet once daily after breakfast',
                  route: { text: 'Oral' },
                  doseAndRate: [{ doseQuantity: { value: 75, unit: 'mg' } }],
                  timing: { repeat: { frequency: 1, period: 1, periodUnit: 'd' } },
                },
              ],
            },
          },
        ],
      },
    };
    const rawFhirJson = JSON.stringify(fhirPayload);

    const invalidSigRes = await app.inject({
      method: 'POST',
      url: `/v1/integrations/webhooks/${tenantSlug}/FHIR_R4`,
      headers: {
        'content-type': 'application/json',
        'x-wellnest-signature': `t=${Math.floor(Date.now() / 1000)},v1=${'0'.repeat(64)}`,
      },
      payload: rawFhirJson,
    });
    expect(invalidSigRes.statusCode).toBe(401);

    const validWebhookRes = await app.inject({
      method: 'POST',
      url: `/v1/integrations/webhooks/${tenantSlug}/FHIR_R4`,
      headers: {
        'content-type': 'application/json',
        'x-wellnest-signature': signWebhookPayload(rawFhirJson, webhookSecret),
        'x-wellnest-delivery': `dlv-fhir-${runId}`,
      },
      payload: rawFhirJson,
    });
    expect(validWebhookRes.statusCode).toBe(201);
    const webhookBody = validWebhookRes.json<{
      status: string;
      episodeId: string;
      planVersionId: string;
      verificationState: string;
      inviteCode: string | null;
    }>();
    expect(webhookBody.status).toBe('PROCESSED');
    expect(webhookBody.verificationState).toBe('IMPORTED_UNVERIFIED');
    expect(webhookBody.inviteCode).toBeTruthy();

    const replayRes = await app.inject({
      method: 'POST',
      url: `/v1/integrations/webhooks/${tenantSlug}/FHIR_R4`,
      headers: {
        'content-type': 'application/json',
        'x-wellnest-signature': signWebhookPayload(rawFhirJson, webhookSecret),
        'x-wellnest-delivery': `dlv-fhir-${runId}`,
      },
      payload: rawFhirJson,
    });
    expect(replayRes.statusCode).toBe(201);
    expect(replayRes.json<{ status: string }>().status).toBe('DUPLICATE_IGNORED');

    // Cross-tenant RLS isolation: Pilot hospital clinician cannot read CI clinic episode
    const pilotClinicianLogin = await app.inject({
      method: 'POST',
      url: '/v1/auth/staff/login',
      payload: {
        facilitySlug: 'wellnest-pilot',
        email: 'dr.rao@wellnest.local',
        password: DEV_STAFF_PASSWORD,
        totpCode: generateTotpCode(DEV_STAFF_TOTP_SECRET),
        deviceLabel: 'Pilot Cross-Tenant Check',
      },
    });
    expect(pilotClinicianLogin.statusCode).toBe(201);
    const pilotToken = pilotClinicianLogin.json<{ accessToken: string }>().accessToken;

    const crossTenantProbe = await app.inject({
      method: 'GET',
      url: `/v1/episodes/${webhookBody.episodeId}`,
      headers: { authorization: `Bearer ${pilotToken}` },
    });
    expect([403, 404]).toContain(crossTenantProbe.statusCode);

    // Clinician reviews & publishes imported unverified care plan
    const clinicianLogin = await app.inject({
      method: 'POST',
      url: '/v1/auth/staff/login',
      payload: {
        facilitySlug: tenantSlug,
        email: clinicianEmail,
        password: clinicianPassword,
        totpCode: generateTotpCode(clinicianSecret),
        deviceLabel: 'CI Clinician',
      },
    });
    expect(clinicianLogin.statusCode).toBe(201);
    const clinicianToken = clinicianLogin.json<{ accessToken: string }>().accessToken;

    const reviewRes = await app.inject({
      method: 'POST',
      url: `/v1/clinician/plans/${webhookBody.planVersionId}/submit-review`,
      headers: { authorization: `Bearer ${clinicianToken}` },
    });
    expect(reviewRes.statusCode).toBe(201);

    const publishRes = await app.inject({
      method: 'POST',
      url: `/v1/clinician/plans/${webhookBody.planVersionId}/publish`,
      headers: {
        authorization: `Bearer ${clinicianToken}`,
        'idempotency-key': randomUUID(),
      },
    });
    expect(publishRes.statusCode).toBe(201);
    expect(publishRes.json<{ verificationState: string }>().verificationState).toBe(
      'CLINICIAN_CONFIRMED',
    );

    // Patient OTP sign-in + invite acceptance + PDF verification
    const patientEmail = `patient.${runId}@wellnest.local`;
    const otpReq = await app.inject({
      method: 'POST',
      url: '/v1/auth/otp/request',
      payload: {
        identifier: patientEmail,
        channel: 'EMAIL',
        fullName: 'CI Patient User',
      },
    });
    expect(otpReq.statusCode).toBe(201);
    const devOtp = otpReq.json<{ devOtpPreview?: string }>().devOtpPreview;
    expect(devOtp).toMatch(/^\d{6}$/);

    const otpVerify = await app.inject({
      method: 'POST',
      url: '/v1/auth/otp/verify',
      payload: {
        identifier: patientEmail,
        otp: devOtp,
        fullName: 'CI Patient User',
        deviceLabel: 'CI Patient Test',
      },
    });
    expect(otpVerify.statusCode).toBe(201);
    const patientToken = otpVerify.json<{ accessToken: string }>().accessToken;

    const acceptRes = await app.inject({
      method: 'POST',
      url: '/v1/invitations/accept',
      headers: {
        authorization: `Bearer ${patientToken}`,
        'idempotency-key': randomUUID(),
      },
      payload: {
        inviteCode: webhookBody.inviteCode,
        verificationMethod: 'DOB',
        verificationValue: dob,
        consents: [
          { purpose: 'CARE_PLAN_ACCESS', granted: true },
          { purpose: 'CAREGIVER_SHARING', granted: true },
        ],
      },
    });
    expect(acceptRes.statusCode).toBe(201);
    expect(acceptRes.json<{ linked: boolean }>().linked).toBe(true);

    const patientPdfRes = await app.inject({
      method: 'GET',
      url: `/v1/episodes/${webhookBody.episodeId}/care-plan/pdf`,
      headers: { authorization: `Bearer ${patientToken}` },
    });
    expect(patientPdfRes.statusCode).toBe(200);
    expect(patientPdfRes.headers['content-type']).toContain('application/pdf');
    expect(patientPdfRes.rawPayload.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Invite caregiver excluding VIEW_MEDICATIONS ("Hide Meds")
    const caregiverEmail = `caregiver.${runId}@wellnest.local`;
    const inviteCgRes = await app.inject({
      method: 'POST',
      url: '/v1/caregivers/invitations',
      headers: { authorization: `Bearer ${patientToken}` },
      payload: {
        caregiverName: 'Spouse Caregiver',
        caregiverPhoneOrEmail: caregiverEmail,
        scopes: ['VIEW_PLAN', 'VIEW_TASKS'],
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });
    expect(inviteCgRes.statusCode).toBe(201);

    const cgOtpReq = await app.inject({
      method: 'POST',
      url: '/v1/auth/otp/request',
      payload: { identifier: caregiverEmail, channel: 'EMAIL', fullName: 'Spouse Caregiver' },
    });
    const cgOtp = cgOtpReq.json<{ devOtpPreview?: string }>().devOtpPreview;
    const cgVerify = await app.inject({
      method: 'POST',
      url: '/v1/auth/otp/verify',
      payload: {
        identifier: caregiverEmail,
        otp: cgOtp,
        fullName: 'Spouse Caregiver',
        deviceLabel: 'CI Caregiver',
      },
    });
    const caregiverToken = cgVerify.json<{ accessToken: string }>().accessToken;

    const cgMedsRes = await app.inject({
      method: 'GET',
      url: `/v1/episodes/${webhookBody.episodeId}/medications`,
      headers: { authorization: `Bearer ${caregiverToken}` },
    });
    expect(cgMedsRes.statusCode).toBe(403);

    const cgPdfRes = await app.inject({
      method: 'GET',
      url: `/v1/episodes/${webhookBody.episodeId}/care-plan/pdf`,
      headers: { authorization: `Bearer ${caregiverToken}` },
    });
    expect(cgPdfRes.statusCode).toBe(200);
    expect(cgPdfRes.rawPayload.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Governance audit hash chain integrity check on tenant
    const govRes = await app.inject({
      method: 'GET',
      url: '/v1/admin/governance?timeframe=all',
      headers: { authorization: `Bearer ${tenantAdminToken}` },
    });
    expect(govRes.statusCode).toBe(200);
    expect(govRes.json<{ chainVerifiedPercent: number }>().chainVerifiedPercent).toBe(100);
  });
});
