import { and, eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { generateTotpCode, hashPassword, sha256Hex } from '../common/security/crypto.util';
import { loadEnv } from '../config/env';
import { computeAuditEventHash } from '../modules/audit-ledger/audit-hash';
import * as schema from './schema';

const DEV_FACILITY_SLUG = 'wellnest-pilot';
const DEV_CLINICIAN_EMAIL = 'dr.rao@wellnest.local';
const DEV_PHARMACIST_EMAIL = 'priya.shah@wellnest.local';
const DEV_ADMIN_EMAIL = 'olivia.chen@wellnest.local';
const DEV_PLATFORM_ADMIN_EMAIL = 'dev.admin@wellnest.local';
const DEV_STAFF_PASSWORD = 'WellnestDoc#2026';
const DEV_STAFF_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const DEV_INVITE_CODE = 'WN-PILOT-1001';
const DEV_INVITE_DOB = '1988-04-12';
const DEV_INVITE_CODE_2 = 'WN-PILOT-1002';
const DEV_INVITE_DOB_2 = '1958-03-14';

async function ensureStaffUser(
  db: ReturnType<typeof drizzle<typeof schema>>,
  params: {
    facilityId: string;
    identityProviderId: string;
    email: string;
    displayName: string;
    role: string;
  },
): Promise<string> {
  const existing = await db
    .select()
    .from(schema.staffUsers)
    .where(eq(schema.staffUsers.identityProviderId, params.identityProviderId))
    .limit(1);

  if (existing[0]) {
    return existing[0].id;
  }

  const [created] = await db
    .insert(schema.staffUsers)
    .values({
      facilityId: params.facilityId,
      identityProviderId: params.identityProviderId,
      email: params.email,
      displayName: params.displayName,
      role: params.role,
      passwordHash: hashPassword(DEV_STAFF_PASSWORD),
      mfaSecret: DEV_STAFF_TOTP_SECRET,
      mfaEnforced: true,
      status: 'ACTIVE',
    })
    .returning();

  return created!.id;
}

async function ensureCareTeam(
  db: ReturnType<typeof drizzle<typeof schema>>,
  params: { facilityId: string; name: string; pathway: string; escalationEmail: string },
): Promise<string> {
  const existing = await db
    .select()
    .from(schema.careTeams)
    .where(
      and(
        eq(schema.careTeams.facilityId, params.facilityId),
        eq(schema.careTeams.name, params.name),
      ),
    )
    .limit(1);

  if (existing[0]) {
    return existing[0].id;
  }

  const [created] = await db.insert(schema.careTeams).values(params).returning();
  return created!.id;
}

async function seed() {
  const env = loadEnv();
  if (env.NODE_ENV === 'production') {
    throw new Error('Development seed script must never run in production.');
  }

  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  const existingFacility = await db
    .select()
    .from(schema.facilities)
    .where(eq(schema.facilities.slug, DEV_FACILITY_SLUG))
    .limit(1);

  let facilityId = existingFacility[0]?.id;
  if (!facilityId) {
    const [inserted] = await db
      .insert(schema.facilities)
      .values({
        name: 'Wellnest Pilot General Hospital',
        slug: DEV_FACILITY_SLUG,
        emergencyPhone: '108',
        afterHoursRoute: 'Surgical Discharge Duty Desk (+91-80-4000-1080)',
        configuration: { pilotPathway: 'adult-elective-surgery' },
      })
      .returning();
    facilityId = inserted!.id;
  }

  const clinicianId = await ensureStaffUser(db, {
    facilityId,
    identityProviderId: 'dev-dr-rao',
    email: DEV_CLINICIAN_EMAIL,
    displayName: 'Dr. Ananya Rao (MS, General Surgery)',
    role: 'CLINICIAN',
  });

  const pharmacistId = await ensureStaffUser(db, {
    facilityId,
    identityProviderId: 'dev-priya-shah',
    email: DEV_PHARMACIST_EMAIL,
    displayName: 'Priya Shah, PharmD',
    role: 'PHARMACIST',
  });

  await ensureStaffUser(db, {
    facilityId,
    identityProviderId: 'dev-olivia-chen',
    email: DEV_ADMIN_EMAIL,
    displayName: 'Olivia Chen · Admin',
    role: 'FACILITY_ADMIN',
  });

  await ensureStaffUser(db, {
    facilityId,
    identityProviderId: 'dev-platform-root',
    email: DEV_PLATFORM_ADMIN_EMAIL,
    displayName: 'Rakesh · Platform Developer',
    role: 'SYSTEM_ADMIN',
  });

  const surgicalTeamId = await ensureCareTeam(db, {
    facilityId,
    name: 'Surgical Transition Team A',
    pathway: 'adult-elective-surgery',
    escalationEmail: 'surgical-desk@wellnest.local',
  });

  const cardioTeamId = await ensureCareTeam(db, {
    facilityId,
    name: 'Cardiology Discharge Team',
    pathway: 'cardiology-discharge',
    escalationEmail: 'cardiology-desk@wellnest.local',
  });

  await ensureCareTeam(db, {
    facilityId,
    name: 'Clinical Pharmacy Safety',
    pathway: 'medication-reconciliation',
    escalationEmail: 'pharmacy-safety@wellnest.local',
  });

  // Episode 1: Published v2 plan + verified identity
  const inviteHash1 = sha256Hex(DEV_INVITE_CODE);
  const existingInvite1 = await db
    .select()
    .from(schema.invitationTokens)
    .where(eq(schema.invitationTokens.tokenHash, inviteHash1))
    .limit(1);

  let seedEpisodeId1 = existingInvite1[0]?.episodeId;

  if (!seedEpisodeId1) {
    const [patientLink] = await db
      .insert(schema.patientLinks)
      .values({
        facilityId,
        externalPatientRef: 'SYNTH-PAT-1001',
        verificationState: 'VERIFIED',
      })
      .returning();

    const [episode] = await db
      .insert(schema.careEpisodes)
      .values({
        facilityId,
        patientLinkId: patientLink!.id,
        encounterRef: 'ENC-2026-1001',
        pathway: 'adult-elective-surgery',
        responsibleTeamId: surgicalTeamId,
        assignedStaffId: clinicianId,
        status: 'DISCHARGED_ACTIVE',
      })
      .returning();

    await db.insert(schema.invitationTokens).values({
      facilityId,
      episodeId: episode!.id,
      targetRole: 'PATIENT',
      tokenHash: inviteHash1,
      verificationHash: sha256Hex(DEV_INVITE_DOB),
      pathway: 'Adult Elective Surgery Discharge',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    seedEpisodeId1 = episode!.id;
  }

  const existingPlans1 = await db
    .select({ id: schema.carePlans.id })
    .from(schema.carePlans)
    .where(eq(schema.carePlans.episodeId, seedEpisodeId1))
    .limit(1);

  if (existingPlans1.length === 0) {
    const [plan] = await db
      .insert(schema.carePlans)
      .values({
        facilityId,
        episodeId: seedEpisodeId1,
      })
      .returning();

    const v1PublishedAt = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [v1] = await db
      .insert(schema.carePlanVersions)
      .values({
        facilityId,
        planId: plan!.id,
        versionNumber: 1,
        reasonForVisitApproved: 'Recovering from gallbladder surgery',
        sourceRef: 'Discharge Summary v1 · General Surgery',
        language: 'en',
        verificationState: 'CLINICIAN_CONFIRMED',
        authorId: clinicianId,
        reviewerId: clinicianId,
        changeSummary: 'Initial post-operative discharge instructions published.',
        publishedAt: v1PublishedAt,
      })
      .returning();

    await db.insert(schema.instructions).values([
      {
        facilityId,
        planVersionId: v1!.id,
        category: 'WOUND_CARE',
        approvedText: 'Keep surgical dressings dry for the first 24 hours.',
        sourceRef: 'Discharge Summary Page 1 · R02',
        verificationState: 'CLINICIAN_CONFIRMED',
        verifiedBy: clinicianId,
        verifiedAt: v1PublishedAt,
        displayOrder: 1,
      },
    ]);

    const v2PublishedAt = new Date();
    const [v2] = await db
      .insert(schema.carePlanVersions)
      .values({
        facilityId,
        planId: plan!.id,
        versionNumber: 2,
        supersedesVersionId: v1!.id,
        reasonForVisitApproved: 'Recovering from gallbladder surgery',
        sourceRef: 'Discharge Summary v2 · Northside Surgical Desk',
        language: 'en',
        verificationState: 'CLINICIAN_CONFIRMED',
        authorId: clinicianId,
        reviewerId: clinicianId,
        changeSummary: 'Wound care instructions were clarified. Your follow-up visit is now confirmed.',
        publishedAt: v2PublishedAt,
      })
      .returning();

    await db
      .update(schema.carePlans)
      .set({ currentVersionId: v2!.id })
      .where(eq(schema.carePlans.id, plan!.id));

    await db.insert(schema.instructions).values([
      {
        facilityId,
        planVersionId: v2!.id,
        category: 'WOUND_CARE',
        approvedText:
          'Keep the dressing dry for 48 hours after surgery. After 48 hours, you may shower. Gently pat the area dry. Do not soak the incisions until your follow-up visit.',
        sourceRef: 'p2 · R04',
        verificationState: 'CLINICIAN_CONFIRMED',
        verifiedBy: clinicianId,
        verifiedAt: v2PublishedAt,
        displayOrder: 1,
      },
      {
        facilityId,
        planVersionId: v2!.id,
        category: 'ACTIVITY',
        approvedText:
          'Take short gentle walks indoors twice daily. Avoid lifting anything heavier than 5 kg for 2 weeks.',
        sourceRef: 'p2 · R05',
        verificationState: 'CLINICIAN_CONFIRMED',
        verifiedBy: clinicianId,
        verifiedAt: v2PublishedAt,
        displayOrder: 2,
      },
      {
        facilityId,
        planVersionId: v2!.id,
        category: 'DIET',
        approvedText:
          'Start with clear liquids and light soft meals. Ease back into solid foods and avoid greasy or fried meals for 10 days.',
        sourceRef: 'p2 · R06',
        verificationState: 'CLINICIAN_CONFIRMED',
        verifiedBy: clinicianId,
        verifiedAt: v2PublishedAt,
        displayOrder: 3,
      },
    ]);

    await db.insert(schema.warningSigns).values([
      {
        facilityId,
        planVersionId: v2!.id,
        approvedText:
          'For chest pain, difficulty breathing, heavy bleeding or fainting, call emergency services now.',
        actionText: 'Call emergency services immediately',
        contactRoute: '108',
        displayOrder: 1,
      },
      {
        facilityId,
        planVersionId: v2!.id,
        approvedText:
          'For fever of 38°C or higher, increasing wound redness or drainage, or pain that is getting worse, call the clinic the same day.',
        actionText: 'Call Surgical Discharge Duty Desk',
        contactRoute: '+91-80-4000-1080',
        displayOrder: 2,
      },
    ]);

    await db.insert(schema.followUps).values([
      {
        facilityId,
        planVersionId: v2!.id,
        providerRef: 'Dr. Ananya Rao · Post-surgery review',
        locationText: 'Surgical Outpatient Clinic, Suite 204',
        appointmentAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        bookingStatus: 'CONFIRMED',
        contactInstructions: 'Call +91-80-4000-1080 to reschedule.',
        sourceRef: 'p3 · R02',
      },
    ]);

    await db.insert(schema.medicationStatements).values([
      {
        facilityId,
        planVersionId: v2!.id,
        listBucket: 'RECONCILED',
        reconciliationAction: 'NEW',
        rawSourceText:
          'Take 1 tablet (500 mg) by mouth every 6 hours as needed for pain. Do not take more than 4 tablets in 24 hours.',
        structuredFields: {
          name: 'Acetaminophen',
          strength: '500 mg tablet',
          dose: '1 tablet (500 mg)',
          route: 'By mouth',
          frequency: 'Every 6 hours as needed',
          duration: 'With or without food',
        },
        verificationState: 'VERIFIED',
        verifierId: clinicianId,
        verifierRole: 'CLINICIAN',
        verifiedAt: v2PublishedAt,
      },
      {
        facilityId,
        planVersionId: v2!.id,
        listBucket: 'HOME',
        reconciliationAction: null,
        rawSourceText: 'Ibuprofen — patient reported.',
        structuredFields: { name: 'Ibuprofen' },
        verificationState: 'UNVERIFIED',
      },
    ]);

    await db.insert(schema.tasks).values([
      {
        facilityId,
        episodeId: seedEpisodeId1,
        planVersionId: v2!.id,
        title: 'Inspect incision dressing is clean and dry',
        description: 'Confirm edges are intact before showering after 48 hours.',
        ownerType: 'PATIENT',
        status: 'PENDING',
        dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      {
        facilityId,
        episodeId: seedEpisodeId1,
        planVersionId: v2!.id,
        title: 'Check evening body temperature',
        description: 'Call clinic same day if 38°C or higher.',
        ownerType: 'PATIENT',
        status: 'PENDING',
        dueAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
    ]);

    await db.insert(schema.documentAssets).values({
      facilityId,
      episodeId: seedEpisodeId1,
      title: 'Laparoscopic Cholecystectomy Discharge Summary.pdf',
      mimeType: 'text/plain',
      contentText:
        'DISCHARGE SUMMARY — ENC-2026-1001\n[p2 · R04] ACTIVITY & WOUND CARE: Keep incisions clean & dry for 48h. Shower gently afterward; avoid soaking.\n[p2 · R05] RETURN PRECAUTIONS: Call 108 for chest pain or dyspnea. Call Surgical Desk +91-80-4000-1080 for fever >= 38C.\n[p2 · R06] MEDICATIONS: Acetaminophen 500mg q6h PRN pain.\n[p3 · R02] FOLLOW-UP: Dr. Ananya Rao · Surgical Outpatient Suite 204.',
      s3Key: `facilities/${facilityId}/episodes/${seedEpisodeId1}/seed-summary.txt`,
      sha256Checksum: sha256Hex('seed-discharge-summary-1001'),
      clamavStatus: 'CLEAN',
      uploadedBy: clinicianId,
    });
  }

  // Episode 2: Unverified Identity + Draft v2 + Open Dose Conflict / Omission + SLA Question
  const inviteHash2 = sha256Hex(DEV_INVITE_CODE_2);
  const existingInvite2 = await db
    .select()
    .from(schema.invitationTokens)
    .where(eq(schema.invitationTokens.tokenHash, inviteHash2))
    .limit(1);

  let seedEpisodeId2 = existingInvite2[0]?.episodeId;

  if (!seedEpisodeId2) {
    const [patientLink2] = await db
      .insert(schema.patientLinks)
      .values({
        facilityId,
        externalPatientRef: 'WN-048291',
        verificationState: 'UNVERIFIED',
      })
      .returning();

    const [episode2] = await db
      .insert(schema.careEpisodes)
      .values({
        facilityId,
        patientLinkId: patientLink2!.id,
        encounterRef: 'ENC-240871',
        pathway: 'Home · Cardiology',
        responsibleTeamId: cardioTeamId,
        assignedStaffId: pharmacistId,
        status: 'READY_FOR_DISCHARGE',
      })
      .returning();

    await db.insert(schema.invitationTokens).values({
      facilityId,
      episodeId: episode2!.id,
      targetRole: 'PATIENT',
      tokenHash: inviteHash2,
      verificationHash: sha256Hex(DEV_INVITE_DOB_2),
      pathway: 'Home · Cardiology',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    seedEpisodeId2 = episode2!.id;
  }

  const existingPlans2 = await db
    .select({ id: schema.carePlans.id })
    .from(schema.carePlans)
    .where(eq(schema.carePlans.episodeId, seedEpisodeId2))
    .limit(1);

  if (existingPlans2.length === 0) {
    const [plan2] = await db
      .insert(schema.carePlans)
      .values({
        facilityId,
        episodeId: seedEpisodeId2,
      })
      .returning();

    const v1At = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const [ep2v1] = await db
      .insert(schema.carePlanVersions)
      .values({
        facilityId,
        planId: plan2!.id,
        versionNumber: 1,
        reasonForVisitApproved: 'Monitor weight and contact your care team as directed.',
        sourceRef: 'Discharge_summary.pdf · p2',
        language: 'en',
        verificationState: 'STAFF_REVIEWED',
        authorId: clinicianId,
        changeSummary: 'Initial imported cardiology discharge draft.',
        publishedAt: v1At,
      })
      .returning();

    await db.insert(schema.instructions).values([
      {
        facilityId,
        planVersionId: ep2v1!.id,
        category: 'ACTIVITY',
        approvedText: 'Monitor weight and contact your care team as directed.',
        sourceRef: 'p2 · R04',
        verificationState: 'STAFF_REVIEWED',
        verifiedBy: clinicianId,
        verifiedAt: v1At,
        displayOrder: 1,
      },
    ]);

    const [ep2v2] = await db
      .insert(schema.carePlanVersions)
      .values({
        facilityId,
        planId: plan2!.id,
        versionNumber: 2,
        supersedesVersionId: ep2v1!.id,
        reasonForVisitApproved: 'Acute decompensated heart failure — home recovery plan',
        sourceRef: 'Discharge_summary.pdf · p2 · R04',
        language: 'en',
        verificationState: 'STAFF_REVIEWED',
        authorId: clinicianId,
        changeSummary: '2 instruction edits · 1 follow-up added',
        publishedAt: null,
      })
      .returning();

    await db.insert(schema.instructions).values([
      {
        facilityId,
        planVersionId: ep2v2!.id,
        category: 'ACTIVITY',
        approvedText:
          'Weigh yourself every morning, before breakfast. Call your heart team if you gain more than 2 lb in a day or 5 lb in a week.',
        sourceRef: 'p2 · R04',
        verificationState: 'STAFF_REVIEWED',
        verifiedBy: clinicianId,
        verifiedAt: new Date(),
        displayOrder: 1,
      },
    ]);

    await db.insert(schema.warningSigns).values([
      {
        facilityId,
        planVersionId: ep2v2!.id,
        approvedText:
          'Call emergency services for chest pain, severe trouble breathing while resting, fainting, or new confusion.',
        actionText: 'Call 108 / Emergency Care',
        contactRoute: '108',
        displayOrder: 1,
      },
    ]);

    await db.insert(schema.followUps).values([
      {
        facilityId,
        planVersionId: ep2v2!.id,
        providerRef: 'Cardiology · Dr. Ananya Rao',
        locationText: 'Wellnest Heart Clinic',
        appointmentAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        bookingStatus: 'CONFIRMED',
        contactInstructions: 'Confirm transport 24h before appointment.',
        sourceRef: 'p3 · R02',
      },
    ]);

    const [homeFuro] = await db
      .insert(schema.medicationStatements)
      .values({
        facilityId,
        planVersionId: ep2v2!.id,
        listBucket: 'HOME',
        rawSourceText: 'Home list · Furosemide 20 mg PO daily',
        structuredFields: {
          name: 'Furosemide',
          dose: '20 mg',
          route: 'oral',
          frequency: 'every morning',
        },
        verificationState: 'DISCREPANCY_FLAGGED',
      })
      .returning();

    const [dischFuro] = await db
      .insert(schema.medicationStatements)
      .values({
        facilityId,
        planVersionId: ep2v2!.id,
        listBucket: 'DISCHARGE',
        rawSourceText: 'PDF p2 · R06 · Furosemide 40 mg PO every morning',
        structuredFields: {
          name: 'Furosemide',
          dose: '40 mg',
          route: 'oral',
          frequency: 'every morning',
        },
        verificationState: 'DISCREPANCY_FLAGGED',
      })
      .returning();

    const [homeLisinopril] = await db
      .insert(schema.medicationStatements)
      .values({
        facilityId,
        planVersionId: ep2v2!.id,
        listBucket: 'HOME',
        rawSourceText: 'Dispense history · Lisinopril 10 mg PO once daily',
        structuredFields: {
          name: 'Lisinopril',
          dose: '10 mg',
          route: 'oral',
          frequency: 'once daily',
        },
        verificationState: 'DISCREPANCY_FLAGGED',
      })
      .returning();

    await db.insert(schema.medicationStatements).values([
      {
        facilityId,
        planVersionId: ep2v2!.id,
        listBucket: 'HOME',
        rawSourceText: 'Home list · Metoprolol succinate 25 mg once daily',
        structuredFields: {
          name: 'Metoprolol succinate',
          dose: '25 mg',
          route: 'oral',
          frequency: 'once daily',
        },
        verificationState: 'VERIFIED',
        verifierId: pharmacistId,
        verifierRole: 'PHARMACIST',
        verifiedAt: new Date(),
      },
      {
        facilityId,
        planVersionId: ep2v2!.id,
        listBucket: 'DISCHARGE',
        rawSourceText: 'PDF p2 · R07 · Metoprolol succinate 25 mg once daily',
        structuredFields: {
          name: 'Metoprolol succinate',
          dose: '25 mg',
          route: 'oral',
          frequency: 'once daily',
        },
        verificationState: 'VERIFIED',
        verifierId: pharmacistId,
        verifierRole: 'PHARMACIST',
        verifiedAt: new Date(),
      },
      {
        facilityId,
        planVersionId: ep2v2!.id,
        listBucket: 'RECONCILED',
        reconciliationAction: 'CONTINUE',
        rawSourceText: 'Confirmed Metoprolol succinate 25 mg PO once daily',
        structuredFields: {
          name: 'Metoprolol succinate',
          dose: '25 mg',
          route: 'oral',
          frequency: 'once daily',
        },
        verificationState: 'VERIFIED',
        verifierId: pharmacistId,
        verifierRole: 'PHARMACIST',
        verifiedAt: new Date(),
      },
    ]);

    await db.insert(schema.medicationDiscrepancies).values([
      {
        facilityId,
        planVersionId: ep2v2!.id,
        homeStatementId: homeFuro!.id,
        dischargeStatementId: dischFuro!.id,
        discrepancyType: 'DOSE_MISMATCH',
        resolutionState: 'OPEN',
      },
      {
        facilityId,
        planVersionId: ep2v2!.id,
        homeStatementId: homeLisinopril!.id,
        dischargeStatementId: null,
        discrepancyType: 'OMITTED_HOME_MEDICATION',
        resolutionState: 'OPEN',
      },
    ]);

    await db.insert(schema.questions).values([
      {
        facilityId,
        episodeId: seedEpisodeId2,
        submittedBy: clinicianId,
        category: 'MEDICATION_CONCERN',
        priority: 'HIGH',
        assignedTeamId: cardioTeamId,
        assignedStaffId: pharmacistId,
        messageText:
          'My discharge paper says 40 mg of furosemide, but the bottle I have at home says 20 mg. Which dose should I take tomorrow?',
        emergencyNoticeAcknowledged: true,
        queueId: 'PHARMACY_MED_SAFETY',
        status: 'ASSIGNED',
        internalNotes: [
          {
            actorName: 'Priya Shah, PharmD',
            note: 'Accepted for dose verification against p2 · R06 discharge summary.',
            createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
          },
        ],
        responseDueAt: new Date(Date.now() + 14 * 60 * 1000),
      },
      {
        facilityId,
        episodeId: seedEpisodeId1,
        submittedBy: clinicianId,
        category: 'APPOINTMENT_SCHEDULING',
        priority: 'NORMAL',
        assignedTeamId: null,
        assignedStaffId: null,
        messageText: 'Can a family caregiver join the post-surgery review visit?',
        emergencyNoticeAcknowledged: true,
        queueId: 'CARE_TRANSITION_SLA',
        status: 'OPEN',
        internalNotes: [],
        responseDueAt: new Date(Date.now() + 90 * 60 * 1000),
      },
    ]);

    await db.insert(schema.documentAssets).values({
      facilityId,
      episodeId: seedEpisodeId2,
      title: 'Discharge_summary.pdf',
      mimeType: 'application/pdf',
      contentText:
        'NORTHSTAR / WELLNEST DISCHARGE SUMMARY — ENC-240871\n[p2 · R04] ACTIVITY & SELF-MONITORING: Daily weights each morning. Call cardiology for weight gain >2 lb in 24 hr or >5 lb in one week.\n[p2 · R05] RETURN PRECAUTIONS: Seek emergency care for chest pain, severe dyspnea at rest, fainting, or new confusion.\n[p2 · R06] DISCHARGE MEDICATIONS: Furosemide 40 mg PO daily. Prior home list records 20 mg daily. Verify intended dose before release.\n[p2 · R07] Metoprolol succinate 25 mg daily continued.\n[p3 · R02] FOLLOW-UP: Cardiology clinic in 7 days.',
      s3Key: `facilities/${facilityId}/episodes/${seedEpisodeId2}/discharge-summary.pdf`,
      sha256Checksum: sha256Hex('seed-discharge-summary-240871'),
      clamavStatus: 'CLEAN',
      uploadedBy: clinicianId,
    });
  }

  // Seed initial Break-Glass emergency session + valid chained audit ledger events if empty
  const existingBg = await db
    .select({ id: schema.breakGlassAccesses.id })
    .from(schema.breakGlassAccesses)
    .where(eq(schema.breakGlassAccesses.facilityId, facilityId))
    .limit(1);

  if (existingBg.length === 0) {
    await db.insert(schema.breakGlassAccesses).values({
      facilityId,
      adminUserId: clinicianId,
      episodeId: seedEpisodeId2,
      reasonCode: 'EMERGENCY_CARE',
      justification:
        'Emergency care: urgent review of discharge record during acute fluid overload check.',
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });
  }

  const existingAudit = await db
    .select({ id: schema.auditEvents.id })
    .from(schema.auditEvents)
    .where(eq(schema.auditEvents.facilityId, facilityId))
    .limit(1);

  if (existingAudit.length === 0) {
    const seedAuditEntries = [
      {
        actorId: clinicianId,
        actorRole: 'CLINICIAN',
        resourceType: 'DOCUMENT_ASSET',
        resourceId: seedEpisodeId2,
        action: 'UPLOAD_DISCHARGE_DOCUMENT',
        metadata: { encounterRef: 'ENC-240871', title: 'Discharge_summary.pdf' },
      },
      {
        actorId: clinicianId,
        actorRole: 'CLINICIAN',
        resourceType: 'PATIENT_LINK',
        resourceId: seedEpisodeId1,
        action: 'CONFIRM_PATIENT_IDENTITY_GATE',
        metadata: { encounterRef: 'ENC-2026-1001', matched: 'MRN + DOB' },
      },
      {
        actorId: pharmacistId,
        actorRole: 'PHARMACIST',
        resourceType: 'PATIENT_QUESTION',
        resourceId: seedEpisodeId2,
        action: 'ASSIGN_QUESTION',
        metadata: { encounterRef: 'ENC-240871', queue: 'PHARMACY_MED_SAFETY' },
      },
      {
        actorId: clinicianId,
        actorRole: 'CLINICIAN',
        resourceType: 'BREAK_GLASS_ACCESS',
        resourceId: seedEpisodeId2,
        action: 'BREAK_GLASS_GRANTED',
        metadata: {
          episodeId: seedEpisodeId2,
          encounterRef: 'ENC-240871',
          reasonCode: 'EMERGENCY_CARE',
        },
      },
    ];

    let prevHash = '0'.repeat(64);
    for (let i = 0; i < seedAuditEntries.length; i++) {
      const entry = seedAuditEntries[i]!;
      const occurredAt = new Date(Date.now() - (seedAuditEntries.length - i) * 60 * 1000);
      const requestId = `seed-audit-${i + 1}`;
      const eventHash = computeAuditEventHash(
        {
          prevHash,
          facilityId,
          actorId: entry.actorId,
          actorRole: entry.actorRole,
          resourceType: entry.resourceType,
          resourceId: entry.resourceId,
          action: entry.action,
          requestId,
          occurredAtIso: occurredAt.toISOString(),
        },
        env.AUDIT_HMAC_SECRET,
      );

      await db.insert(schema.auditEvents).values({
        facilityId,
        actorId: entry.actorId,
        actorRole: entry.actorRole,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        action: entry.action,
        requestId,
        metadata: entry.metadata,
        prevHash,
        eventHash,
        occurredAt,
      });

      prevHash = eventHash;
    }
  }

  await pool.end();

  console.log('\nWellnest Dev Seed Ready:');
  console.log(`  Facility Slug  : ${DEV_FACILITY_SLUG}`);
  console.log(`  Clinician Login: ${DEV_CLINICIAN_EMAIL} / ${DEV_STAFF_PASSWORD}`);
  console.log(`  Pharmacist Login: ${DEV_PHARMACIST_EMAIL} / ${DEV_STAFF_PASSWORD}`);
  console.log(`  Admin Login    : ${DEV_ADMIN_EMAIL} / ${DEV_STAFF_PASSWORD}`);
  console.log(`  Platform Dev   : ${DEV_PLATFORM_ADMIN_EMAIL} / ${DEV_STAFF_PASSWORD}`);
  console.log(
    `  MFA Secret     : ${DEV_STAFF_TOTP_SECRET} (Current TOTP: ${generateTotpCode(DEV_STAFF_TOTP_SECRET)})`,
  );
  console.log(`  Clinic Invite 1: ${DEV_INVITE_CODE} (DOB Verify: ${DEV_INVITE_DOB})`);
  console.log(`  Clinic Invite 2: ${DEV_INVITE_CODE_2} (DOB Verify: ${DEV_INVITE_DOB_2})\n`);
}

void seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
