import { describe, expect, it, vi } from 'vitest';
import { QuestionSlaService } from '../question-sla.service';

describe('QuestionSlaService', () => {
  it('escalates overdue questions inside tenant transactions and records audit + safe notice', async () => {
    const overdueRow = {
      id: 'q-1',
      facilityId: 'fac-1',
      episodeId: 'ep-1',
      submittedBy: 'user-1',
      status: 'OPEN',
      priority: 'NORMAL',
      responseDueAt: new Date('2026-12-09T00:00:00Z'),
      internalNotes: [],
    };

    const setSpy = vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    });

    const mockDb = {
      db: {
        select: vi.fn().mockReturnValue({
          from: vi.fn().mockResolvedValue([{ id: 'fac-1', configuration: {} }]),
        }),
      },
      runInTenantTransaction: vi.fn().mockImplementation(async (_ctx, fn) => {
        const mockTx = {
          select: vi.fn().mockReturnValue({
            from: vi.fn().mockReturnValue({
              where: vi.fn().mockResolvedValue([overdueRow]),
            }),
          }),
          update: vi.fn().mockReturnValue({ set: setSpy }),
        };
        return fn(mockTx);
      }),
    };

    const mockAudit = { record: vi.fn().mockResolvedValue(undefined) };
    const mockNotifications = { scheduleSafeReminder: vi.fn().mockResolvedValue(undefined) };

    const service = new QuestionSlaService(
      mockDb as never,
      mockAudit as never,
      mockNotifications as never,
    );

    const summary = await service.escalateOverdueQuestions(new Date('2026-12-10T00:00:00Z'));

    expect(summary.facilitiesChecked).toBe(1);
    expect(summary.escalatedCount).toBe(1);
    expect(setSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'ESCALATED',
        priority: 'HIGH',
      }),
    );
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'AUTO_ESCALATE_QUESTION_SLA',
        actorRole: 'SYSTEM',
        resourceId: 'q-1',
      }),
    );
    expect(mockNotifications.scheduleSafeReminder).toHaveBeenCalledWith(
      expect.objectContaining({
        referenceId: 'ep-1',
        facilityId: 'fac-1',
        recipientUserId: 'user-1',
      }),
    );
  });
});
