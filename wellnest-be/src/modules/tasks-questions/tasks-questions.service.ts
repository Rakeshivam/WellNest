import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, isNotNull, isNull, or } from 'drizzle-orm';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { DatabaseService } from '../../database/database.service';
import {
  careEpisodes,
  carePlans,
  carePlanVersions,
  careTeams,
  caregiverGrants,
  patientLinks,
  questions,
  staffUsers,
  tasks,
  users,
} from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { CareEpisodesService } from '../care-episodes/care-episodes.service';
import { NotificationsService } from '../notifications/notifications.service';
import type {
  QuestionInternalNoteDto,
  QuestionRespondDto,
  QuestionRouteDto,
  QuestionSubmissionDto,
  TaskCreateDto,
} from './tasks-questions.dto';

@Injectable()
export class TasksQuestionsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly careEpisodes: CareEpisodesService,
    private readonly audit: AuditLedgerService,
    private readonly notifications: NotificationsService,
  ) {}

  async listEpisodeTasksAndQuestions(actor: AuthenticatedActor, episodeId: string) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId, 'VIEW_TASKS');

    return this.database.runInTenantTransaction(
      { facilityId: resolved.facility.id, actorId: actor.id },
      async (tx) => {
        const taskRows = await tx
          .select()
          .from(tasks)
          .where(eq(tasks.episodeId, episodeId))
          .orderBy(asc(tasks.createdAt));

        const questionRows = await tx
          .select()
          .from(questions)
          .where(eq(questions.episodeId, episodeId))
          .orderBy(desc(questions.createdAt));

        return {
          tasks: taskRows.map((t) => ({
            id: t.id,
            title: t.title,
            description: t.description,
            ownerType: t.ownerType,
            status: t.status,
            dueAt: t.dueAt ? t.dueAt.toISOString() : null,
            completedAt: t.completedAt ? t.completedAt.toISOString() : null,
            createdAt: t.createdAt.toISOString(),
          })),
          questions: questionRows.map((q) => ({
            id: q.id,
            category: q.category,
            messageText: q.messageText,
            status: q.status,
            responseText: q.responseText,
            responseDueAt: q.responseDueAt.toISOString(),
            respondedAt: q.respondedAt ? q.respondedAt.toISOString() : null,
            createdAt: q.createdAt.toISOString(),
          })),
        };
      },
    );
  }

  private async getCandidateFacilitiesForUser(userId: string): Promise<string[]> {
    const facilityIds = new Set<string>();
    const owned = await this.database.db
      .select({ facilityId: patientLinks.facilityId })
      .from(patientLinks)
      .where(eq(patientLinks.userId, userId));
    for (const row of owned) facilityIds.add(row.facilityId);

    const [userRow] = await this.database.db
      .select({ email: users.email, phone: users.phone })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (userRow) {
      const conds = [eq(caregiverGrants.caregiverUserId, userId)];
      if (userRow.email) conds.push(eq(caregiverGrants.caregiverContact, userRow.email.toLowerCase()));
      if (userRow.phone) conds.push(eq(caregiverGrants.caregiverContact, userRow.phone.toLowerCase()));
      const grants = await this.database.db
        .select({ facilityId: caregiverGrants.facilityId })
        .from(caregiverGrants)
        .where(and(isNull(caregiverGrants.revokedAt), or(...conds)));
      for (const g of grants) {
        if (g.facilityId) facilityIds.add(g.facilityId);
      }
    }

    return Array.from(facilityIds);
  }

  async completeTaskAsPatientOrCaregiver(
    actor: AuthenticatedActor,
    taskId: string,
    requestId: string,
  ) {
    const candidateFacilities = await this.getCandidateFacilitiesForUser(actor.id);

    let matchedFacilityId: string | null = null;
    let matchedTask: typeof tasks.$inferSelect | null = null;

    for (const facilityId of candidateFacilities) {
      const found = await this.database.runInTenantTransaction(
        { facilityId, actorId: actor.id },
        async (tx) => {
          const [row] = await tx.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
          return row ?? null;
        },
      );
      if (found) {
        matchedFacilityId = facilityId;
        matchedTask = found;
        break;
      }
    }

    if (!matchedTask || !matchedFacilityId) {
      throw new NotFoundException('Task not found.');
    }

    const resolved = await this.careEpisodes.resolveEpisodeAccess(
      actor,
      matchedTask.episodeId,
      'COMPLETE_PATIENT_TASKS',
    );

    if (matchedTask.ownerType === 'STAFF') {
      throw new ForbiddenException('Staff-owned tasks must be verified by the care team.');
    }

    const now = new Date();
    const updated = await this.database.runInTenantTransaction(
      { facilityId: resolved.facility.id, actorId: actor.id },
      async (tx) => {
        const [saved] = await tx
          .update(tasks)
          .set({
            status: 'PATIENT_COMPLETED',
            completionActorId: actor.id,
            completedAt: now,
          })
          .where(eq(tasks.id, taskId))
          .returning();
        return saved!;
      },
    );

    await this.audit.record({
      facilityId: resolved.facility.id,
      actorId: actor.id,
      actorRole: resolved.accessMode,
      resourceType: 'TASK',
      resourceId: updated.id,
      action: 'PATIENT_COMPLETE_TASK',
      requestId,
    });

    return {
      id: updated.id,
      status: updated.status,
      completedAt: updated.completedAt!.toISOString(),
    };
  }

  async createTaskAsStaff(
    actor: AuthenticatedActor,
    episodeId: string,
    dto: TaskCreateDto,
    requestId: string,
  ) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId);
    const facilityId = resolved.facility.id;

    const created = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [plan] = await tx
          .select()
          .from(carePlans)
          .where(eq(carePlans.episodeId, episodeId))
          .limit(1);
        if (!plan) {
          throw new BadRequestException(
            'Save or publish a care plan draft before attaching episode tasks.',
          );
        }

        const [latestVersion] = await tx
          .select()
          .from(carePlanVersions)
          .where(
            and(eq(carePlanVersions.planId, plan.id), isNotNull(carePlanVersions.publishedAt)),
          )
          .orderBy(desc(carePlanVersions.versionNumber))
          .limit(1);

        const fallbackVersion =
          latestVersion ??
          (
            await tx
              .select()
              .from(carePlanVersions)
              .where(eq(carePlanVersions.planId, plan.id))
              .orderBy(desc(carePlanVersions.versionNumber))
              .limit(1)
          )[0];

        if (!fallbackVersion) {
          throw new BadRequestException('A care plan version is required to attach tasks.');
        }

        const [inserted] = await tx
          .insert(tasks)
          .values({
            facilityId,
            episodeId,
            planVersionId: fallbackVersion.id,
            title: dto.title.trim(),
            description: dto.description?.trim() || null,
            ownerType: dto.ownerType,
            status: 'PENDING',
            dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
          })
          .returning();

        return inserted!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'STAFF',
      resourceType: 'TASK',
      resourceId: created.id,
      action: 'CREATE_TASK',
      requestId,
    });

    return {
      id: created.id,
      title: created.title,
      ownerType: created.ownerType,
      status: created.status,
      dueAt: created.dueAt ? created.dueAt.toISOString() : null,
    };
  }

  async verifyTaskAsStaff(actor: AuthenticatedActor, taskId: string, requestId: string) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;
    const now = new Date();

    const updated = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [taskRow] = await tx
          .select()
          .from(tasks)
          .where(and(eq(tasks.id, taskId), eq(tasks.facilityId, facilityId)))
          .limit(1);

        if (!taskRow) {
          throw new NotFoundException('Task not found.');
        }

        const [saved] = await tx
          .update(tasks)
          .set({
            status: 'STAFF_VERIFIED',
            completionActorId: actor.id,
            completedAt: now,
          })
          .where(eq(tasks.id, taskId))
          .returning();
        return saved!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'TASK',
      resourceId: updated.id,
      action: 'STAFF_VERIFY_TASK',
      requestId,
    });

    return {
      id: updated.id,
      status: updated.status,
      completedAt: updated.completedAt!.toISOString(),
    };
  }

  async submitQuestion(
    actor: AuthenticatedActor,
    episodeId: string,
    dto: QuestionSubmissionDto,
    requestId: string,
  ) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(
      actor,
      episodeId,
      'SUBMIT_QUESTIONS',
    );
    const facilityId = resolved.facility.id;

    const queueId =
      dto.category === 'MEDICATION_CONCERN' ? 'PHARMACY_MED_SAFETY' : 'CARE_TRANSITION_SLA';
    const responseDueAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const created = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [row] = await tx
          .insert(questions)
          .values({
            facilityId,
            episodeId,
            submittedBy: actor.id,
            category: dto.category,
            messageText: dto.message.trim(),
            emergencyNoticeAcknowledged: dto.emergencyNoticeAcknowledged,
            queueId,
            status: 'OPEN',
            responseDueAt,
          })
          .returning();
        return row!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: resolved.accessMode,
      resourceType: 'PATIENT_QUESTION',
      resourceId: created.id,
      action: 'SUBMIT_QUESTION',
      requestId,
    });

    return {
      id: created.id,
      category: created.category,
      status: created.status,
      responseDueAt: created.responseDueAt.toISOString(),
      createdAt: created.createdAt.toISOString(),
    };
  }

  async listFacilityQuestions(actor: AuthenticatedActor) {
    if (!actor.facilityId) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;

    const teams = await this.database.db
      .select({ id: careTeams.id, name: careTeams.name })
      .from(careTeams)
      .where(eq(careTeams.facilityId, facilityId));
    const teamMap = new Map(teams.map((t) => [t.id, t.name]));

    const staff = await this.database.db
      .select({ id: staffUsers.id, displayName: staffUsers.displayName, role: staffUsers.role })
      .from(staffUsers)
      .where(eq(staffUsers.facilityId, facilityId));
    const staffMap = new Map(staff.map((s) => [s.id, s]));

    return this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const rows = await tx
          .select({
            question: questions,
            episode: careEpisodes,
            patientLink: patientLinks,
          })
          .from(questions)
          .innerJoin(careEpisodes, eq(questions.episodeId, careEpisodes.id))
          .innerJoin(patientLinks, eq(careEpisodes.patientLinkId, patientLinks.id))
          .where(eq(questions.facilityId, facilityId))
          .orderBy(asc(questions.responseDueAt));

        return {
          questions: rows.map((r) => {
            const owner = r.question.assignedStaffId
              ? staffMap.get(r.question.assignedStaffId)
              : undefined;
            const responder = r.question.respondedBy
              ? staffMap.get(r.question.respondedBy)
              : undefined;
            const isPatient = r.patientLink.userId === r.question.submittedBy;

            return {
              id: r.question.id,
              episodeId: r.question.episodeId,
              externalPatientRef: r.patientLink.externalPatientRef,
              identityVerificationState: r.patientLink.verificationState,
              encounterRef: r.episode.encounterRef,
              pathway: r.episode.pathway,
              category: r.question.category,
              messageText: r.question.messageText,
              queueId: r.question.queueId,
              priority: r.question.priority,
              status: r.question.status,
              submittedByRole: isPatient ? 'PATIENT' : 'CAREGIVER',
              assignedTeamId: r.question.assignedTeamId,
              assignedTeamName: r.question.assignedTeamId
                ? (teamMap.get(r.question.assignedTeamId) ?? null)
                : null,
              assignedStaffId: r.question.assignedStaffId,
              assignedStaffName: owner?.displayName ?? null,
              assignedStaffRole: owner?.role ?? null,
              internalNotes: r.question.internalNotes ?? [],
              responseText: r.question.responseText,
              respondedByName: responder?.displayName ?? null,
              responseDueAt: r.question.responseDueAt.toISOString(),
              respondedAt: r.question.respondedAt ? r.question.respondedAt.toISOString() : null,
              createdAt: r.question.createdAt.toISOString(),
            };
          }),
        };
      },
    );
  }

  async routeQuestion(
    actor: AuthenticatedActor,
    questionId: string,
    dto: QuestionRouteDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;

    const [actingStaff] = await this.database.db
      .select({ displayName: staffUsers.displayName })
      .from(staffUsers)
      .where(and(eq(staffUsers.id, actor.id), eq(staffUsers.facilityId, facilityId)))
      .limit(1);

    const updated = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(questions)
          .where(and(eq(questions.id, questionId), eq(questions.facilityId, facilityId)))
          .limit(1);

        if (!existing) {
          throw new NotFoundException('Question not found.');
        }

        if (dto.assignedTeamId) {
          const [team] = await tx
            .select({ id: careTeams.id })
            .from(careTeams)
            .where(and(eq(careTeams.id, dto.assignedTeamId), eq(careTeams.facilityId, facilityId)))
            .limit(1);
          if (!team) {
            throw new BadRequestException('Selected care team does not belong to this facility.');
          }
        }

        let targetStaffName = 'Assigned clinician';
        if (dto.assignedStaffId) {
          const [staff] = await tx
            .select({ id: staffUsers.id, displayName: staffUsers.displayName })
            .from(staffUsers)
            .where(
              and(eq(staffUsers.id, dto.assignedStaffId), eq(staffUsers.facilityId, facilityId)),
            )
            .limit(1);
          if (!staff) {
            throw new BadRequestException('Selected staff member does not belong to this facility.');
          }
          targetStaffName = staff.displayName;
        }

        const existingNotes = existing.internalNotes ?? [];
        const noteText =
          dto.note?.trim() ||
          (dto.escalate
            ? `Escalated to ${targetStaffName}`
            : dto.assignedStaffId
              ? `Assigned ownership to ${targetStaffName}`
              : null);

        const nextNotes = noteText
          ? [
              ...existingNotes,
              {
                actorName: actingStaff?.displayName ?? 'Clinical Staff',
                note: noteText,
                createdAt: new Date().toISOString(),
              },
            ]
          : existingNotes;

        const [saved] = await tx
          .update(questions)
          .set({
            assignedTeamId:
              dto.assignedTeamId !== undefined ? dto.assignedTeamId : existing.assignedTeamId,
            assignedStaffId:
              dto.assignedStaffId !== undefined ? dto.assignedStaffId : existing.assignedStaffId,
            priority: dto.priority ?? (dto.escalate ? 'HIGH' : existing.priority),
            status: dto.escalate ? 'ESCALATED' : 'ASSIGNED',
            internalNotes: nextNotes,
          })
          .where(eq(questions.id, questionId))
          .returning();

        return saved!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'PATIENT_QUESTION',
      resourceId: updated.id,
      action: dto.escalate ? 'ESCALATE_QUESTION' : 'ASSIGN_QUESTION',
      requestId,
      metadata: {
        episodeId: updated.episodeId,
        assignedStaffId: updated.assignedStaffId,
        assignedTeamId: updated.assignedTeamId,
      },
    });

    return {
      id: updated.id,
      status: updated.status,
      priority: updated.priority,
      assignedTeamId: updated.assignedTeamId,
      assignedStaffId: updated.assignedStaffId,
      internalNotes: updated.internalNotes ?? [],
    };
  }

  async addQuestionInternalNote(
    actor: AuthenticatedActor,
    questionId: string,
    dto: QuestionInternalNoteDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;

    const [actingStaff] = await this.database.db
      .select({ displayName: staffUsers.displayName })
      .from(staffUsers)
      .where(and(eq(staffUsers.id, actor.id), eq(staffUsers.facilityId, facilityId)))
      .limit(1);

    const updated = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(questions)
          .where(and(eq(questions.id, questionId), eq(questions.facilityId, facilityId)))
          .limit(1);

        if (!existing) {
          throw new NotFoundException('Question not found.');
        }

        const nextNotes = [
          ...(existing.internalNotes ?? []),
          {
            actorName: actingStaff?.displayName ?? 'Clinical Staff',
            note: dto.note.trim(),
            createdAt: new Date().toISOString(),
          },
        ];

        const [saved] = await tx
          .update(questions)
          .set({ internalNotes: nextNotes })
          .where(eq(questions.id, questionId))
          .returning();

        return saved!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'PATIENT_QUESTION',
      resourceId: updated.id,
      action: 'ADD_QUESTION_INTERNAL_NOTE',
      requestId,
      metadata: { episodeId: updated.episodeId },
    });

    return {
      id: updated.id,
      internalNotes: updated.internalNotes ?? [],
    };
  }

  async respondToQuestion(
    actor: AuthenticatedActor,
    questionId: string,
    dto: QuestionRespondDto,
    requestId: string,
  ) {
    if (!actor.facilityId || !actor.staffRole) {
      throw new ForbiddenException('Staff facility context required.');
    }
    const facilityId = actor.facilityId;
    const now = new Date();

    const updated = await this.database.runInTenantTransaction(
      { facilityId, actorId: actor.id },
      async (tx) => {
        const [q] = await tx
          .select()
          .from(questions)
          .where(and(eq(questions.id, questionId), eq(questions.facilityId, facilityId)))
          .limit(1);

        if (!q) {
          throw new NotFoundException('Question not found.');
        }

        const [saved] = await tx
          .update(questions)
          .set({
            status: dto.closeQuestion ? 'RESPONDED' : 'ASSIGNED',
            responseText: dto.responseText.trim(),
            respondedBy: actor.id,
            respondedAt: now,
          })
          .where(eq(questions.id, questionId))
          .returning();
        return saved!;
      },
    );

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole,
      resourceType: 'PATIENT_QUESTION',
      resourceId: updated.id,
      action: 'RESPOND_QUESTION',
      requestId,
    });

    await this.notifications.scheduleSafeReminder({
      templateKey: 'QUESTION_ANSWERED',
      referenceId: updated.episodeId,
      facilityId,
      recipientUserId: updated.submittedBy,
    });

    return {
      id: updated.id,
      status: updated.status,
      respondedAt: updated.respondedAt!.toISOString(),
    };
  }
}
