import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { generateTotpCode, hashPassword, sha256Hex } from '../common/security/crypto.util';
import { loadEnv } from '../config/env';
import * as schema from './schema';

const DEV_FACILITY_SLUG = 'wellnest-pilot';
const DEV_CLINICIAN_EMAIL = 'dr.rao@wellnest.local';
const DEV_CLINICIAN_PASSWORD = 'WellnestDoc#2026';
const DEV_CLINICIAN_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const DEV_INVITE_CODE = 'WN-PILOT-1001';
const DEV_INVITE_DOB = '1988-04-12';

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

  const existingStaff = await db
    .select()
    .from(schema.staffUsers)
    .where(eq(schema.staffUsers.identityProviderId, 'dev-dr-rao'))
    .limit(1);

  if (existingStaff.length === 0) {
    await db.insert(schema.staffUsers).values({
      facilityId,
      identityProviderId: 'dev-dr-rao',
      email: DEV_CLINICIAN_EMAIL,
      displayName: 'Dr. Ananya Rao (MS, General Surgery)',
      role: 'CLINICIAN',
      passwordHash: hashPassword(DEV_CLINICIAN_PASSWORD),
      mfaSecret: DEV_CLINICIAN_TOTP_SECRET,
      mfaEnforced: true,
      status: 'ACTIVE',
    });
  }

  const existingTeams = await db
    .select()
    .from(schema.careTeams)
    .where(eq(schema.careTeams.facilityId, facilityId))
    .limit(1);

  let teamId = existingTeams[0]?.id;
  if (!teamId) {
    const [team] = await db
      .insert(schema.careTeams)
      .values({
        facilityId,
        name: 'Surgical Transition Team A',
        pathway: 'adult-elective-surgery',
        escalationEmail: 'surgical-desk@wellnest.local',
      })
      .returning();
    teamId = team!.id;
  }

  const inviteHash = sha256Hex(DEV_INVITE_CODE);
  const existingInvite = await db
    .select()
    .from(schema.invitationTokens)
    .where(eq(schema.invitationTokens.tokenHash, inviteHash))
    .limit(1);

  if (existingInvite.length === 0) {
    const [patientLink] = await db
      .insert(schema.patientLinks)
      .values({
        facilityId,
        externalPatientRef: 'SYNTH-PAT-1001',
        verificationState: 'UNVERIFIED',
      })
      .returning();

    const [episode] = await db
      .insert(schema.careEpisodes)
      .values({
        facilityId,
        patientLinkId: patientLink!.id,
        encounterRef: 'ENC-2026-1001',
        pathway: 'adult-elective-surgery',
        responsibleTeamId: teamId,
        status: 'READY_FOR_DISCHARGE',
      })
      .returning();

    await db.insert(schema.invitationTokens).values({
      facilityId,
      episodeId: episode!.id,
      targetRole: 'PATIENT',
      tokenHash: inviteHash,
      verificationHash: sha256Hex(DEV_INVITE_DOB),
      pathway: 'Adult Elective Surgery Discharge',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
  }

  await pool.end();

  console.log('\nWellnest Dev Seed Ready:');
  console.log(`  Facility Slug  : ${DEV_FACILITY_SLUG}`);
  console.log(`  Clinician Login: ${DEV_CLINICIAN_EMAIL} / ${DEV_CLINICIAN_PASSWORD}`);
  console.log(`  MFA Secret     : ${DEV_CLINICIAN_TOTP_SECRET} (Current TOTP: ${generateTotpCode(DEV_CLINICIAN_TOTP_SECRET)})`);
  console.log(`  Clinic Invite  : ${DEV_INVITE_CODE} (DOB Verify: ${DEV_INVITE_DOB})\n`);
}

void seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
