import { Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { personalRoutineItems, personalRoutineLogs } from '../../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import type {
  PersonalRoutineCreateDto,
  PersonalRoutineLogDto,
  PersonalRoutineUpdateDto,
} from './personal-routine.dto';

@Injectable()
export class PersonalRoutineService {
  constructor(
    private readonly database: DatabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  async listForUser(userId: string) {
    return this.database.runInUserTransaction(userId, async (tx) => {
      const items = await tx
        .select()
        .from(personalRoutineItems)
        .where(eq(personalRoutineItems.ownerUserId, userId))
        .orderBy(desc(personalRoutineItems.createdAt));

      const logs = await tx
        .select()
        .from(personalRoutineLogs)
        .where(eq(personalRoutineLogs.ownerUserId, userId))
        .orderBy(desc(personalRoutineLogs.actedAt))
        .limit(100);

      return {
        items: items.map((item) => ({
          id: item.id,
          kind: item.kind,
          title: item.title,
          doseOrDetail: item.doseOrDetail,
          mealTiming: item.mealTiming,
          sourceOrigin: item.sourceOrigin,
          reminderTimes: item.reminderTimes,
          daysOfWeek: item.daysOfWeek,
          timezone: item.timezone,
          hideDetailsOnLockScreen: item.hideDetailsOnLockScreen,
          active: item.active,
          createdAt: item.createdAt.toISOString(),
        })),
        recentLogs: logs.map((log) => ({
          id: log.id,
          itemId: log.itemId,
          status: log.status,
          scheduledFor: log.scheduledFor.toISOString(),
          actedAt: log.actedAt.toISOString(),
        })),
      };
    });
  }

  async createForUser(userId: string, dto: PersonalRoutineCreateDto) {
    const created = await this.database.runInUserTransaction(userId, async (tx) => {
      const [row] = await tx
        .insert(personalRoutineItems)
        .values({
          ownerUserId: userId,
          kind: dto.kind,
          title: dto.title,
          doseOrDetail: dto.doseOrDetail ?? null,
          mealTiming: dto.mealTiming,
          sourceOrigin: 'SELF_ENTERED',
          reminderTimes: dto.reminderTimes,
          daysOfWeek: dto.daysOfWeek,
          timezone: dto.timezone,
          hideDetailsOnLockScreen: dto.hideDetailsOnLockScreen,
        })
        .returning();
      return row!;
    });

    await this.notifications.scheduleSafeReminder({
      templateKey: 'TASK_REMINDER',
      referenceId: created.id,
      recipientUserId: userId,
    });

    return {
      id: created.id,
      kind: created.kind,
      title: created.title,
      doseOrDetail: created.doseOrDetail,
      mealTiming: created.mealTiming,
      sourceOrigin: created.sourceOrigin,
      reminderTimes: created.reminderTimes,
      daysOfWeek: created.daysOfWeek,
      timezone: created.timezone,
      hideDetailsOnLockScreen: created.hideDetailsOnLockScreen,
      active: created.active,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async updateForUser(userId: string, itemId: string, dto: PersonalRoutineUpdateDto) {
    return this.database.runInUserTransaction(userId, async (tx) => {
      const [existing] = await tx
        .select()
        .from(personalRoutineItems)
        .where(
          and(
            eq(personalRoutineItems.id, itemId),
            eq(personalRoutineItems.ownerUserId, userId),
          ),
        )
        .limit(1);

      if (!existing) {
        throw new NotFoundException('Personal routine item not found.');
      }

      const [updated] = await tx
        .update(personalRoutineItems)
        .set({
          ...(dto.kind ? { kind: dto.kind } : {}),
          ...(dto.title ? { title: dto.title } : {}),
          ...(dto.doseOrDetail !== undefined ? { doseOrDetail: dto.doseOrDetail } : {}),
          ...(dto.mealTiming ? { mealTiming: dto.mealTiming } : {}),
          ...(dto.reminderTimes ? { reminderTimes: dto.reminderTimes } : {}),
          ...(dto.daysOfWeek ? { daysOfWeek: dto.daysOfWeek } : {}),
          ...(dto.timezone ? { timezone: dto.timezone } : {}),
          ...(dto.hideDetailsOnLockScreen !== undefined
            ? { hideDetailsOnLockScreen: dto.hideDetailsOnLockScreen }
            : {}),
          ...(dto.active !== undefined ? { active: dto.active } : {}),
          updatedAt: new Date(),
        })
        .where(eq(personalRoutineItems.id, itemId))
        .returning();

      return {
        id: updated!.id,
        active: updated!.active,
        title: updated!.title,
        reminderTimes: updated!.reminderTimes,
      };
    });
  }

  async deleteForUser(userId: string, itemId: string) {
    return this.database.runInUserTransaction(userId, async (tx) => {
      const [deleted] = await tx
        .delete(personalRoutineItems)
        .where(
          and(
            eq(personalRoutineItems.id, itemId),
            eq(personalRoutineItems.ownerUserId, userId),
          ),
        )
        .returning();

      if (!deleted) {
        throw new NotFoundException('Personal routine item not found.');
      }

      return { deleted: true, id: itemId };
    });
  }

  async logAction(userId: string, itemId: string, dto: PersonalRoutineLogDto) {
    return this.database.runInUserTransaction(userId, async (tx) => {
      const [item] = await tx
        .select()
        .from(personalRoutineItems)
        .where(
          and(
            eq(personalRoutineItems.id, itemId),
            eq(personalRoutineItems.ownerUserId, userId),
          ),
        )
        .limit(1);

      if (!item) {
        throw new NotFoundException('Personal routine item not found.');
      }

      const [log] = await tx
        .insert(personalRoutineLogs)
        .values({
          itemId,
          ownerUserId: userId,
          scheduledFor: new Date(dto.scheduledForIso),
          status: dto.status,
        })
        .returning();

      return {
        id: log!.id,
        itemId: log!.itemId,
        status: log!.status,
        scheduledFor: log!.scheduledFor.toISOString(),
        actedAt: log!.actedAt.toISOString(),
      };
    });
  }
}
