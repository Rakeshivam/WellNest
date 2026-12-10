import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import {
  generateBase32Secret,
  generateOpaqueToken,
  hashPassword,
} from '../../common/security/crypto.util';
import { loadEnv } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import {
  auditEvents,
  careEpisodes,
  careTeams,
  documentAssets,
  facilities,
  hospitalPilotRequests,
  integrationEvents,
  notificationDeliveries,
  patientLinks,
  questions,
  staffUsers,
  users,
} from '../../database/schema';
import { RedisService } from '../../redis/redis.service';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import type {
  CreateTenantCareTeamDto,
  CreateTenantFacilityDto,
  CreateTenantStaffDto,
  ProvisionPilotTenantDto,
  UpdateTenantFacilityDto,
  UpdateTenantStaffDto,
} from './platform-admin.dto';

function buildOtpAuthUrl(email: string, mfaSecret: string, facilitySlug: string): string {
  const issuer = encodeURIComponent(`Wellnest (${facilitySlug})`);
  const label = encodeURIComponent(`Wellnest:${email}`);
  return `otpauth://totp/${label}?secret=${mfaSecret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

@Injectable()
export class PlatformAdminService {
  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService,
    private readonly audit: AuditLedgerService,
  ) {}

  private assertSystemAdmin(actor: AuthenticatedActor): void {
    if (actor.kind !== 'STAFF' || actor.staffRole !== 'SYSTEM_ADMIN') {
      throw new ForbiddenException('Platform SYSTEM_ADMIN privileges are required.');
    }
  }

  async getPlatformOverview(actor: AuthenticatedActor) {
    this.assertSystemAdmin(actor);

    let dbStatus = 'up';
    try {
      await this.database.db.execute(sql`SELECT 1`);
    } catch {
      dbStatus = 'down';
    }

    let redisStatus = 'up';
    try {
      await Promise.race([
        this.redis.client.ping(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1200)),
      ]);
    } catch {
      redisStatus = 'degraded';
    }

    const allFacilities = await this.database.db
      .select()
      .from(facilities)
      .orderBy(asc(facilities.createdAt));

    const allStaff = await this.database.db
      .select({ id: staffUsers.id, facilityId: staffUsers.facilityId, status: staffUsers.status })
      .from(staffUsers);

    const allTeams = await this.database.db
      .select({ id: careTeams.id, facilityId: careTeams.facilityId })
      .from(careTeams);

    const personalUsersCount = (await this.database.db.select({ id: users.id }).from(users)).length;
    const patientLinksCount = (
      await this.database.db.select({ id: patientLinks.id }).from(patientLinks)
    ).length;

    const pilotRows = await this.database.db
      .select()
      .from(hospitalPilotRequests)
      .orderBy(desc(hospitalPilotRequests.createdAt));

    let totalAuditEvents = 0;
    let totalDocuments = 0;
    let totalNotifications = 0;
    let totalIntegrationEvents = 0;

    const tenants = [];
    for (const facility of allFacilities) {
      const counts = await this.database.runInTenantTransaction(
        { facilityId: facility.id, actorId: actor.id },
        async (tx) => {
          const epRows = await tx
            .select({ id: careEpisodes.id })
            .from(careEpisodes)
            .where(eq(careEpisodes.facilityId, facility.id));
          const qRows = await tx
            .select({ status: questions.status })
            .from(questions)
            .where(eq(questions.facilityId, facility.id));
          const auditCountRow = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(auditEvents)
            .where(eq(auditEvents.facilityId, facility.id));
          const docCountRow = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(documentAssets)
            .where(eq(documentAssets.facilityId, facility.id));
          const notifCountRow = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(notificationDeliveries)
            .where(eq(notificationDeliveries.facilityId, facility.id));
          const intCountRow = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(integrationEvents)
            .where(eq(integrationEvents.facilityId, facility.id));

          return {
            episodeCount: epRows.length,
            openQuestionsCount: qRows.filter(
              (q) => q.status === 'OPEN' || q.status === 'ASSIGNED' || q.status === 'ESCALATED',
            ).length,
            auditEventsCount: Number(auditCountRow[0]?.count ?? 0),
            docCount: Number(docCountRow[0]?.count ?? 0),
            notifCount: Number(notifCountRow[0]?.count ?? 0),
            integrationCount: Number(intCountRow[0]?.count ?? 0),
          };
        },
      );

      totalAuditEvents += counts.auditEventsCount;
      totalDocuments += counts.docCount;
      totalNotifications += counts.notifCount;
      totalIntegrationEvents += counts.integrationCount;

      const facilityStaff = allStaff.filter((s) => s.facilityId === facility.id);
      const facilityTeams = allTeams.filter((t) => t.facilityId === facility.id);

      tenants.push({
        id: facility.id,
        name: facility.name,
        slug: facility.slug,
        emergencyPhone: facility.emergencyPhone,
        afterHoursRoute: facility.afterHoursRoute,
        suspended: facility.configuration?.suspended === true,
        pilotPathway:
          typeof facility.configuration?.pilotPathway === 'string'
            ? facility.configuration.pilotPathway
            : 'general-transition',
        staffCount: facilityStaff.length,
        activeStaffCount: facilityStaff.filter((s) => s.status === 'ACTIVE').length,
        careTeamCount: facilityTeams.length,
        episodeCount: counts.episodeCount,
        openQuestionsCount: counts.openQuestionsCount,
        auditEventsCount: counts.auditEventsCount,
        createdAt: facility.createdAt.toISOString(),
      });
    }

    const env = loadEnv();
    return {
      telemetry: {
        totalFacilities: allFacilities.length,
        totalStaffUsers: allStaff.length,
        totalPersonalUsers: personalUsersCount,
        totalPatientLinks: patientLinksCount,
        pendingPilotRequests: pilotRows.filter((p) => p.status === 'NEW').length,
        databaseStatus: dbStatus,
        redisStatus,
        totalAuditEvents,
        totalDocuments,
        totalNotifications,
        totalIntegrationEvents,
        smtpEndpoint: `${env.SMTP_HOST}:${env.SMTP_PORT}`,
        objectStorageMode: env.S3_BUCKET ? `S3 (${env.S3_BUCKET})` : 'Local Encrypted Store',
      },
      tenants,
      pilotRequests: pilotRows.map((p) => ({
        id: p.id,
        hospitalName: p.hospitalName,
        pathway: p.pathway,
        safetyLeadName: p.safetyLeadName,
        safetyLeadWorkEmail: p.safetyLeadWorkEmail,
        status: p.status,
        createdAt: p.createdAt.toISOString(),
      })),
    };
  }

  async createTenantFacility(
    actor: AuthenticatedActor,
    dto: CreateTenantFacilityDto,
    requestId: string,
  ) {
    this.assertSystemAdmin(actor);

    const normalizedSlug = dto.slug.trim().toLowerCase();
    const existing = await this.database.db
      .select({ id: facilities.id })
      .from(facilities)
      .where(eq(facilities.slug, normalizedSlug))
      .limit(1);

    if (existing.length > 0) {
      throw new BadRequestException(`Facility slug "${normalizedSlug}" is already in use.`);
    }

    const [facility] = await this.database.db
      .insert(facilities)
      .values({
        name: dto.name.trim(),
        slug: normalizedSlug,
        emergencyPhone: dto.emergencyPhone.trim(),
        afterHoursRoute: dto.afterHoursRoute.trim(),
        configuration: { pilotPathway: dto.defaultPathway.trim(), suspended: false },
      })
      .returning();

    const [defaultTeam] = await this.database.db
      .insert(careTeams)
      .values({
        facilityId: facility!.id,
        name: dto.defaultTeamName.trim(),
        pathway: dto.defaultPathway.trim(),
      })
      .returning();

    let initialAdmin: {
      staffId: string;
      email: string;
      displayName: string;
      role: string;
      mfaSecret: string;
      otpauthUrl: string;
    } | null = null;

    if (dto.initialAdminEmail && dto.initialAdminPassword && dto.initialAdminName) {
      const emailNormalized = dto.initialAdminEmail.trim().toLowerCase();
      const mfaSecret = generateBase32Secret(20);
      const [createdAdmin] = await this.database.db
        .insert(staffUsers)
        .values({
          facilityId: facility!.id,
          identityProviderId: `staff-${generateOpaqueToken(8)}`,
          email: emailNormalized,
          displayName: dto.initialAdminName.trim(),
          role: 'FACILITY_ADMIN',
          passwordHash: hashPassword(dto.initialAdminPassword),
          mfaSecret,
          mfaEnforced: true,
          status: 'ACTIVE',
        })
        .returning();

      initialAdmin = {
        staffId: createdAdmin!.id,
        email: emailNormalized,
        displayName: createdAdmin!.displayName,
        role: createdAdmin!.role,
        mfaSecret,
        otpauthUrl: buildOtpAuthUrl(emailNormalized, mfaSecret, facility!.slug),
      };
    }

    await this.audit.record({
      facilityId: facility!.id,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'SYSTEM_ADMIN',
      resourceType: 'FACILITY_TENANT',
      resourceId: facility!.id,
      action: 'PLATFORM_PROVISION_TENANT',
      requestId,
      metadata: {
        slug: facility!.slug,
        defaultTeamId: defaultTeam!.id,
        provisionedInitialAdmin: Boolean(initialAdmin),
      },
    });

    if (actor.facilityId && actor.facilityId !== facility!.id) {
      await this.audit.record({
        facilityId: actor.facilityId,
        actorId: actor.id,
        actorRole: actor.staffRole ?? 'SYSTEM_ADMIN',
        resourceType: 'FACILITY_TENANT',
        resourceId: facility!.id,
        action: 'PLATFORM_CREATE_TENANT',
        requestId,
        metadata: { targetSlug: facility!.slug, targetName: facility!.name },
      });
    }

    return {
      facility: {
        id: facility!.id,
        name: facility!.name,
        slug: facility!.slug,
        emergencyPhone: facility!.emergencyPhone,
        afterHoursRoute: facility!.afterHoursRoute,
      },
      defaultTeamId: defaultTeam!.id,
      initialAdmin,
    };
  }

  async updateTenantFacility(
    actor: AuthenticatedActor,
    facilityId: string,
    dto: UpdateTenantFacilityDto,
    requestId: string,
  ) {
    this.assertSystemAdmin(actor);

    const [existing] = await this.database.db
      .select()
      .from(facilities)
      .where(eq(facilities.id, facilityId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Hospital facility tenant not found.');
    }

    const nextConfig: Record<string, unknown> = {
      ...existing.configuration,
      ...(dto.suspended !== undefined ? { suspended: dto.suspended } : {}),
      ...(dto.pilotPathway !== undefined ? { pilotPathway: dto.pilotPathway.trim() } : {}),
    };

    const [updated] = await this.database.db
      .update(facilities)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.emergencyPhone !== undefined ? { emergencyPhone: dto.emergencyPhone.trim() } : {}),
        ...(dto.afterHoursRoute !== undefined ? { afterHoursRoute: dto.afterHoursRoute.trim() } : {}),
        configuration: nextConfig,
        updatedAt: new Date(),
      })
      .where(eq(facilities.id, facilityId))
      .returning();

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'SYSTEM_ADMIN',
      resourceType: 'FACILITY_TENANT',
      resourceId: facilityId,
      action: 'PLATFORM_UPDATE_TENANT',
      requestId,
      metadata: { suspended: nextConfig.suspended },
    });

    return {
      id: updated!.id,
      name: updated!.name,
      slug: updated!.slug,
      emergencyPhone: updated!.emergencyPhone,
      afterHoursRoute: updated!.afterHoursRoute,
      suspended: updated!.configuration?.suspended === true,
    };
  }

  async getTenantDetails(actor: AuthenticatedActor, facilityId: string) {
    this.assertSystemAdmin(actor);

    const [facility] = await this.database.db
      .select()
      .from(facilities)
      .where(eq(facilities.id, facilityId))
      .limit(1);

    if (!facility) {
      throw new NotFoundException('Facility tenant not found.');
    }

    const teams = await this.database.db
      .select()
      .from(careTeams)
      .where(eq(careTeams.facilityId, facilityId))
      .orderBy(asc(careTeams.name));

    const staff = await this.database.db
      .select({
        id: staffUsers.id,
        displayName: staffUsers.displayName,
        email: staffUsers.email,
        role: staffUsers.role,
        status: staffUsers.status,
        mfaEnforced: staffUsers.mfaEnforced,
        createdAt: staffUsers.createdAt,
      })
      .from(staffUsers)
      .where(eq(staffUsers.facilityId, facilityId))
      .orderBy(asc(staffUsers.createdAt));

    return {
      facility: {
        id: facility.id,
        name: facility.name,
        slug: facility.slug,
        emergencyPhone: facility.emergencyPhone,
        afterHoursRoute: facility.afterHoursRoute,
        suspended: facility.configuration?.suspended === true,
      },
      careTeams: teams.map((t) => ({
        id: t.id,
        name: t.name,
        pathway: t.pathway,
        escalationEmail: t.escalationEmail,
        createdAt: t.createdAt.toISOString(),
      })),
      staffMembers: staff.map((s) => ({
        id: s.id,
        displayName: s.displayName,
        email: s.email,
        role: s.role,
        status: s.status,
        mfaEnforced: s.mfaEnforced,
        createdAt: s.createdAt.toISOString(),
      })),
    };
  }

  async createCareTeam(
    actor: AuthenticatedActor,
    facilityId: string,
    dto: CreateTenantCareTeamDto,
    requestId: string,
  ) {
    this.assertSystemAdmin(actor);

    const [facility] = await this.database.db
      .select({ id: facilities.id })
      .from(facilities)
      .where(eq(facilities.id, facilityId))
      .limit(1);
    if (!facility) {
      throw new NotFoundException('Facility tenant not found.');
    }

    const [team] = await this.database.db
      .insert(careTeams)
      .values({
        facilityId,
        name: dto.name.trim(),
        pathway: dto.pathway.trim(),
        escalationEmail: dto.escalationEmail?.trim().toLowerCase() ?? null,
      })
      .returning();

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'SYSTEM_ADMIN',
      resourceType: 'CARE_TEAM',
      resourceId: team!.id,
      action: 'PLATFORM_CREATE_CARE_TEAM',
      requestId,
      metadata: { name: team!.name },
    });

    return {
      id: team!.id,
      name: team!.name,
      pathway: team!.pathway,
      escalationEmail: team!.escalationEmail,
      createdAt: team!.createdAt.toISOString(),
    };
  }

  async createStaffAccount(
    actor: AuthenticatedActor,
    facilityId: string,
    dto: CreateTenantStaffDto,
    requestId: string,
  ) {
    this.assertSystemAdmin(actor);

    const [facility] = await this.database.db
      .select({ id: facilities.id, slug: facilities.slug })
      .from(facilities)
      .where(eq(facilities.id, facilityId))
      .limit(1);
    if (!facility) {
      throw new NotFoundException('Facility tenant not found.');
    }

    const emailNormalized = dto.email.trim().toLowerCase();
    const duplicate = await this.database.db
      .select({ id: staffUsers.id })
      .from(staffUsers)
      .where(and(eq(staffUsers.facilityId, facilityId), eq(staffUsers.email, emailNormalized)))
      .limit(1);

    if (duplicate.length > 0) {
      throw new BadRequestException(`Staff account with email ${emailNormalized} already exists in this tenant.`);
    }

    const mfaSecret = generateBase32Secret(20);
    const [created] = await this.database.db
      .insert(staffUsers)
      .values({
        facilityId,
        identityProviderId: `staff-${generateOpaqueToken(8)}`,
        email: emailNormalized,
        displayName: dto.displayName.trim(),
        role: dto.role,
        passwordHash: hashPassword(dto.initialPassword),
        mfaSecret,
        mfaEnforced: true,
        status: 'ACTIVE',
      })
      .returning();

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'SYSTEM_ADMIN',
      resourceType: 'STAFF_USER',
      resourceId: created!.id,
      action: 'PLATFORM_PROVISION_STAFF',
      requestId,
      metadata: { role: created!.role },
    });

    return {
      staffId: created!.id,
      facilitySlug: facility.slug,
      email: emailNormalized,
      displayName: created!.displayName,
      role: created!.role,
      mfaSecret,
      otpauthUrl: buildOtpAuthUrl(emailNormalized, mfaSecret, facility.slug),
    };
  }

  async updateStaffAccount(
    actor: AuthenticatedActor,
    facilityId: string,
    staffId: string,
    dto: UpdateTenantStaffDto,
    requestId: string,
  ) {
    this.assertSystemAdmin(actor);

    if (staffId === actor.id && dto.status === 'SUSPENDED') {
      throw new BadRequestException('Platform admin cannot suspend their own active session account.');
    }

    const [existing] = await this.database.db
      .select()
      .from(staffUsers)
      .where(and(eq(staffUsers.id, staffId), eq(staffUsers.facilityId, facilityId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Staff user not found in selected tenant.');
    }

    const [updated] = await this.database.db
      .update(staffUsers)
      .set({
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
      })
      .where(eq(staffUsers.id, staffId))
      .returning();

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'SYSTEM_ADMIN',
      resourceType: 'STAFF_USER',
      resourceId: staffId,
      action: 'PLATFORM_UPDATE_STAFF_ACCESS',
      requestId,
      metadata: { status: updated!.status, role: updated!.role },
    });

    return {
      id: updated!.id,
      status: updated!.status,
      role: updated!.role,
    };
  }

  async rotateStaffMfaSecret(
    actor: AuthenticatedActor,
    facilityId: string,
    staffId: string,
    requestId: string,
  ) {
    this.assertSystemAdmin(actor);

    const [facility] = await this.database.db
      .select({ slug: facilities.slug })
      .from(facilities)
      .where(eq(facilities.id, facilityId))
      .limit(1);
    const [existing] = await this.database.db
      .select()
      .from(staffUsers)
      .where(and(eq(staffUsers.id, staffId), eq(staffUsers.facilityId, facilityId)))
      .limit(1);

    if (!facility || !existing) {
      throw new NotFoundException('Staff user or tenant not found.');
    }

    const nextSecret = generateBase32Secret(20);
    await this.database.db
      .update(staffUsers)
      .set({ mfaSecret: nextSecret })
      .where(eq(staffUsers.id, staffId));

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'SYSTEM_ADMIN',
      resourceType: 'STAFF_USER',
      resourceId: staffId,
      action: 'PLATFORM_ROTATE_STAFF_MFA',
      requestId,
    });

    const emailLabel = existing.email ?? existing.identityProviderId;
    return {
      staffId: existing.id,
      facilitySlug: facility.slug,
      email: existing.email ?? '',
      mfaSecret: nextSecret,
      otpauthUrl: buildOtpAuthUrl(emailLabel, nextSecret, facility.slug),
    };
  }

  async provisionPilotRequest(
    actor: AuthenticatedActor,
    pilotId: string,
    dto: ProvisionPilotTenantDto,
    requestId: string,
  ) {
    this.assertSystemAdmin(actor);

    const [pilot] = await this.database.db
      .select()
      .from(hospitalPilotRequests)
      .where(eq(hospitalPilotRequests.id, pilotId))
      .limit(1);

    if (!pilot) {
      throw new NotFoundException('Pilot inquiry not found.');
    }
    if (pilot.status === 'PROVISIONED') {
      throw new BadRequestException('This pilot inquiry has already been provisioned into a tenant.');
    }

    const created = await this.createTenantFacility(
      actor,
      {
        name: pilot.hospitalName,
        slug: dto.slug,
        emergencyPhone: dto.emergencyPhone,
        afterHoursRoute: dto.afterHoursRoute,
        defaultPathway: pilot.pathway,
        defaultTeamName: `${pilot.pathway} Care Team`,
        initialAdminName: pilot.safetyLeadName,
        initialAdminEmail: pilot.safetyLeadWorkEmail,
        initialAdminPassword: dto.initialAdminPassword,
      },
      requestId,
    );

    await this.database.db
      .update(hospitalPilotRequests)
      .set({ status: 'PROVISIONED' })
      .where(eq(hospitalPilotRequests.id, pilotId));

    return {
      pilotRequestId: pilot.id,
      status: 'PROVISIONED',
      ...created,
    };
  }

  async archivePilotRequest(actor: AuthenticatedActor, pilotId: string) {
    this.assertSystemAdmin(actor);

    const [pilot] = await this.database.db
      .select()
      .from(hospitalPilotRequests)
      .where(eq(hospitalPilotRequests.id, pilotId))
      .limit(1);

    if (!pilot) {
      throw new NotFoundException('Pilot inquiry not found.');
    }

    await this.database.db
      .update(hospitalPilotRequests)
      .set({ status: 'ARCHIVED' })
      .where(eq(hospitalPilotRequests.id, pilotId));

    return { id: pilotId, status: 'ARCHIVED' };
  }
}
