import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { Public, RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { OtpRequestDto, OtpVerifyDto, RefreshTokenDto, StaffLoginDto } from './identity-auth.dto';
import { IdentityAuthService } from './identity-auth.service';

@ApiTags('Auth')
@Controller('auth')
export class IdentityAuthController {
  constructor(private readonly authService: IdentityAuthService) {}

  @Public()
  @Post('otp/request')
  @ApiOperation({ summary: 'Request passwordless OTP for self-signup or login' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['sent', 'channel', 'expiresInSeconds'],
      properties: {
        sent: { type: 'boolean' },
        channel: { type: 'string', enum: ['SMS', 'EMAIL'] },
        expiresInSeconds: { type: 'number' },
        devOtpPreview: { type: 'string' },
      },
    },
  })
  requestOtp(@Body() dto: OtpRequestDto) {
    return this.authService.requestOtp(dto);
  }

  @Public()
  @Post('otp/verify')
  @ApiOperation({ summary: 'Verify OTP and sign in or create a personal Wellnest account' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['accessToken', 'refreshToken', 'expiresInSeconds', 'isNewAccount', 'actor'],
      properties: {
        accessToken: { type: 'string' },
        refreshToken: { type: 'string' },
        expiresInSeconds: { type: 'number' },
        isNewAccount: { type: 'boolean' },
        actor: {
          type: 'object',
          required: ['id', 'kind', 'fullName'],
          properties: {
            id: { type: 'string' },
            kind: { type: 'string' },
            fullName: { type: 'string' },
            email: { type: 'string', nullable: true },
            phone: { type: 'string', nullable: true },
          },
        },
      },
    },
  })
  verifyOtp(@Body() dto: OtpVerifyDto) {
    return this.authService.verifyOtp(dto);
  }

  @Public()
  @Post('staff/login')
  @ApiOperation({ summary: 'Authenticate hospital staff with mandatory TOTP MFA verification' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['accessToken', 'refreshToken', 'expiresInSeconds', 'actor'],
      properties: {
        accessToken: { type: 'string' },
        refreshToken: { type: 'string' },
        expiresInSeconds: { type: 'number' },
        actor: {
          type: 'object',
          required: ['id', 'kind', 'fullName', 'staffRole', 'facilityId', 'facilityName', 'mfaVerified'],
          properties: {
            id: { type: 'string' },
            kind: { type: 'string' },
            fullName: { type: 'string' },
            staffRole: { type: 'string' },
            facilityId: { type: 'string' },
            facilityName: { type: 'string' },
            mfaVerified: { type: 'boolean' },
          },
        },
      },
    },
  })
  staffLogin(@Body() dto: StaffLoginDto, @RequestId() requestId: string) {
    return this.authService.staffLogin(dto, requestId);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Rotate refresh token with reuse-detection' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['accessToken', 'refreshToken', 'expiresInSeconds'],
      properties: {
        accessToken: { type: 'string' },
        refreshToken: { type: 'string' },
        expiresInSeconds: { type: 'number' },
      },
    },
  })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshSession(dto);
  }

  @ApiBearerAuth()
  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Post('logout')
  @ApiOperation({ summary: 'Revoke current access & refresh session immediately' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['loggedOut'],
      properties: { loggedOut: { type: 'boolean' } },
    },
  })
  logout(@CurrentActor() actor: AuthenticatedActor) {
    return this.authService.logout(actor);
  }

  @ApiBearerAuth()
  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Get('me')
  @ApiOperation({ summary: 'Get authenticated Wellnest user or staff profile' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'kind', 'fullName', 'mfaVerified'],
      properties: {
        id: { type: 'string' },
        kind: { type: 'string' },
        fullName: { type: 'string' },
        email: { type: 'string', nullable: true },
        phone: { type: 'string', nullable: true },
        staffRole: { type: 'string', nullable: true },
        facilityId: { type: 'string', nullable: true },
        facilityName: { type: 'string', nullable: true },
        mfaVerified: { type: 'boolean' },
      },
    },
  })
  me(@CurrentActor() actor: AuthenticatedActor) {
    return this.authService.getMe(actor);
  }
}
