import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { and, desc, eq, gt, isNull, or } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { normalizeOtpIdentifier, type ActorKind, type StaffRole } from '@wellnest/validation';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import {
  generateNumericOtp,
  generateOpaqueToken,
  sha256Hex,
  signAccessJwt,
  verifyPassword,
  verifyTotpCode,
} from '../../common/security/crypto.util';
import { loadEnv } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import {
  facilities,
  otpChallenges,
  staffUsers,
  userSessions,
  users,
} from '../../database/schema';
import { RedisService } from '../../redis/redis.service';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { MailTransportService } from '../notifications/mail-transport.service';
import type { OtpRequestDto, OtpVerifyDto, RefreshTokenDto, StaffLoginDto } from './identity-auth.dto';

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const REFRESH_TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class IdentityAuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService,
    private readonly audit: AuditLedgerService,
    private readonly mailTransport: MailTransportService,
  ) {}

  async requestOtp(dto: OtpRequestDto) {
    const normalized = normalizeOtpIdentifier(dto.identifier, dto.channel);
    const rateKey = `wellnest:otp_rate:${sha256Hex(normalized)}`;
    const count = await this.redis.client.incr(rateKey).catch(() => 1);
    if (count === 1) {
      await this.redis.client.expire(rateKey, 600).catch(() => undefined);
    }
    if (count > 8) {
      throw new HttpException(
        'Too many OTP requests. Please wait before trying again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const otp = generateNumericOtp(6);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await this.database.db.insert(otpChallenges).values({
      identifier: normalized,
      channel: dto.channel,
      purpose: 'AUTH',
      codeHash: sha256Hex(otp),
      expiresAt,
    });

    if (dto.channel === 'EMAIL' && normalized.includes('@')) {
      await this.mailTransport.sendOtpEmail({
        toEmail: normalized,
        code: otp,
        expiresMinutes: 10,
      });
    }

    const env = loadEnv();
    return {
      sent: true,
      channel: dto.channel,
      expiresInSeconds: 600,
      ...(env.NODE_ENV === 'development' || env.NODE_ENV === 'test'
        ? { devOtpPreview: otp }
        : {}),
    };
  }

  async verifyOtp(dto: OtpVerifyDto) {
    const normalized = normalizeOtpIdentifier(dto.identifier);
    const now = new Date();

    const challenges = await this.database.db
      .select()
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.identifier, normalized),
          isNull(otpChallenges.consumedAt),
          gt(otpChallenges.expiresAt, now),
        ),
      )
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);

    const challenge = challenges[0];
    if (!challenge) {
      throw new UnauthorizedException('Invalid or expired OTP.');
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      throw new ForbiddenException('Maximum OTP attempts exceeded. Request a new code.');
    }

    if (sha256Hex(dto.otp) !== challenge.codeHash) {
      await this.database.db
        .update(otpChallenges)
        .set({ attempts: challenge.attempts + 1 })
        .where(eq(otpChallenges.id, challenge.id));
      throw new UnauthorizedException('Invalid OTP code.');
    }

    await this.database.db
      .update(otpChallenges)
      .set({ consumedAt: now })
      .where(eq(otpChallenges.id, challenge.id));

    const isEmail = normalized.includes('@');
    const existingUsers = await this.database.db
      .select()
      .from(users)
      .where(or(eq(users.email, normalized), eq(users.phone, normalized)))
      .limit(1);

    let user = existingUsers[0];
    let isNewAccount = false;

    if (!user) {
      const displayName = dto.fullName?.trim() || (isEmail ? normalized.split('@')[0]! : 'Wellnest Member');
      const [created] = await this.database.db
        .insert(users)
        .values({
          fullName: displayName,
          email: isEmail ? normalized : null,
          phone: isEmail ? null : normalized,
        })
        .returning();
      user = created!;
      isNewAccount = true;
    }

    const tokens = await this.issueSessionTokens({
      subjectId: user.id,
      kind: 'PERSONAL_USER',
      deviceLabel: dto.deviceLabel,
    });

    return {
      ...tokens,
      isNewAccount,
      actor: {
        id: user.id,
        kind: 'PERSONAL_USER' as const,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
      },
    };
  }

  async staffLogin(dto: StaffLoginDto, requestId: string) {
    const facilityRows = await this.database.db
      .select()
      .from(facilities)
      .where(eq(facilities.slug, dto.facilitySlug.trim().toLowerCase()))
      .limit(1);

    const facility = facilityRows[0];
    if (!facility) {
      throw new UnauthorizedException('Invalid facility or staff credentials.');
    }
    if (facility.configuration?.suspended === true) {
      throw new UnauthorizedException('Facility access is currently suspended by platform administration.');
    }

    const staffRows = await this.database.db
      .select()
      .from(staffUsers)
      .where(
        and(
          eq(staffUsers.facilityId, facility.id),
          eq(staffUsers.email, dto.email.trim().toLowerCase()),
        ),
      )
      .limit(1);

    const staff = staffRows[0];
    if (!staff || !staff.passwordHash || !staff.mfaSecret || staff.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid facility or staff credentials.');
    }

    if (!verifyPassword(dto.password, staff.passwordHash)) {
      throw new UnauthorizedException('Invalid facility or staff credentials.');
    }

    if (!verifyTotpCode(staff.mfaSecret, dto.totpCode)) {
      throw new UnauthorizedException('Invalid MFA authenticator code.');
    }

    const tokens = await this.issueSessionTokens({
      subjectId: staff.id,
      kind: 'STAFF',
      facilityId: facility.id,
      staffRole: staff.role as StaffRole,
      mfaVerified: true,
      deviceLabel: dto.deviceLabel,
    });

    await this.audit.record({
      facilityId: facility.id,
      actorId: staff.id,
      actorRole: staff.role,
      resourceType: 'STAFF_SESSION',
      resourceId: staff.id,
      action: 'STAFF_MFA_LOGIN',
      requestId,
      metadata: { deviceLabel: dto.deviceLabel },
    });

    return {
      ...tokens,
      actor: {
        id: staff.id,
        kind: 'STAFF' as const,
        fullName: staff.displayName,
        staffRole: staff.role,
        facilityId: facility.id,
        facilityName: facility.name,
        mfaVerified: true,
      },
    };
  }

  async refreshSession(dto: RefreshTokenDto) {
    const tokenHash = sha256Hex(dto.refreshToken);
    const sessions = await this.database.db
      .select()
      .from(userSessions)
      .where(eq(userSessions.refreshTokenHash, tokenHash))
      .limit(1);

    const session = sessions[0];
    if (!session) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const now = new Date();
    if (session.revokedAt) {
      // Refresh token reuse detected -> revoke entire token family
      await this.database.db
        .update(userSessions)
        .set({ revokedAt: now })
        .where(eq(userSessions.tokenFamilyId, session.tokenFamilyId));
      await this.redis.client
        .set(`wellnest:revoked_sid:${session.id}`, '1', 'EX', ACCESS_TOKEN_TTL_SECONDS)
        .catch(() => undefined);
      throw new UnauthorizedException('Session compromised or revoked. Please sign in again.');
    }

    if (session.expiresAt.getTime() <= now.getTime()) {
      throw new UnauthorizedException('Refresh token expired.');
    }

    await this.database.db
      .update(userSessions)
      .set({ revokedAt: now })
      .where(eq(userSessions.id, session.id));

    let staffRole: StaffRole | undefined;
    if (session.subjectKind === 'STAFF') {
      const [staff] = await this.database.db
        .select()
        .from(staffUsers)
        .where(eq(staffUsers.id, session.subjectId))
        .limit(1);
      if (!staff || staff.status !== 'ACTIVE') {
        throw new UnauthorizedException('Staff account inactive.');
      }
      staffRole = staff.role as StaffRole;
    }

    return this.issueSessionTokens({
      subjectId: session.subjectId,
      kind: session.subjectKind as ActorKind,
      facilityId: session.facilityId ?? undefined,
      staffRole,
      mfaVerified: session.subjectKind === 'STAFF',
      deviceLabel: session.deviceLabel,
      tokenFamilyId: session.tokenFamilyId,
    });
  }

  async logout(actor: AuthenticatedActor) {
    if (!actor.sessionId) {
      throw new BadRequestException('No active session identifier.');
    }
    const now = new Date();
    await this.database.db
      .update(userSessions)
      .set({ revokedAt: now })
      .where(eq(userSessions.id, actor.sessionId));
    await this.redis.client
      .set(`wellnest:revoked_sid:${actor.sessionId}`, '1', 'EX', ACCESS_TOKEN_TTL_SECONDS)
      .catch(() => undefined);

    return { loggedOut: true };
  }

  async getMe(actor: AuthenticatedActor) {
    if (actor.kind === 'STAFF') {
      const [staff] = await this.database.db
        .select()
        .from(staffUsers)
        .where(eq(staffUsers.id, actor.id))
        .limit(1);
      const [facility] = actor.facilityId
        ? await this.database.db
            .select()
            .from(facilities)
            .where(eq(facilities.id, actor.facilityId))
            .limit(1)
        : [];
      return {
        id: actor.id,
        kind: actor.kind,
        fullName: staff?.displayName ?? 'Staff Member',
        staffRole: staff?.role ?? actor.staffRole,
        facilityId: actor.facilityId ?? null,
        facilityName: facility?.name ?? null,
        mfaVerified: Boolean(actor.mfaVerified),
      };
    }

    const [user] = await this.database.db
      .select()
      .from(users)
      .where(eq(users.id, actor.id))
      .limit(1);

    return {
      id: actor.id,
      kind: actor.kind,
      fullName: user?.fullName ?? 'Wellnest Member',
      email: user?.email ?? null,
      phone: user?.phone ?? null,
      facilityId: null,
      facilityName: null,
      mfaVerified: false,
    };
  }

  private async issueSessionTokens(params: {
    subjectId: string;
    kind: ActorKind;
    facilityId?: string;
    staffRole?: StaffRole;
    mfaVerified?: boolean;
    deviceLabel: string;
    tokenFamilyId?: string;
  }) {
    const env = loadEnv();
    const rawRefreshToken = generateOpaqueToken(36);
    const tokenFamilyId = params.tokenFamilyId ?? randomUUID();

    const [session] = await this.database.db
      .insert(userSessions)
      .values({
        subjectId: params.subjectId,
        subjectKind: params.kind,
        facilityId: params.facilityId ?? null,
        tokenFamilyId,
        refreshTokenHash: sha256Hex(rawRefreshToken),
        deviceLabel: params.deviceLabel,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      })
      .returning();

    const accessToken = signAccessJwt(
      {
        sub: params.subjectId,
        sid: session!.id,
        kind: params.kind,
        facilityId: params.facilityId,
        staffRole: params.staffRole,
        mfaVerified: params.mfaVerified,
      },
      env.JWT_ACCESS_SECRET,
      ACCESS_TOKEN_TTL_SECONDS,
    );

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresInSeconds: ACCESS_TOKEN_TTL_SECONDS,
    };
  }
}
