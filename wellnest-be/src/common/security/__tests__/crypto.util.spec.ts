import { describe, expect, it } from 'vitest';
import {
  generateBase32Secret,
  generateTotpCode,
  hashPassword,
  signAccessJwt,
  verifyAccessJwt,
  verifyPassword,
  verifyTotpCode,
} from '../crypto.util';

describe('crypto security primitives', () => {
  it('hashes and verifies staff passwords with scrypt', () => {
    const hash = hashPassword('WellnestStaff#2026');
    expect(verifyPassword('WellnestStaff#2026', hash)).toBe(true);
    expect(verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('validates RFC 6238 TOTP MFA codes within 30s window', () => {
    const secret = 'JBSWY3DPEHPK3PXP';
    const ts = 1_796_700_000_000;
    const code = generateTotpCode(secret, ts);
    expect(code).toHaveLength(6);
    expect(verifyTotpCode(secret, code, ts + 10_000)).toBe(true);
    expect(verifyTotpCode(secret, '000000', ts)).toBe(false);
  });

  it('signs and verifies HS256 JWT tokens and rejects tampering or expiry', () => {
    const secret = 'test-jwt-secret-at-least-32-characters-long';
    const now = 1_796_700_000_000;
    const token = signAccessJwt(
      {
        sub: 'user-1',
        sid: 'sess-1',
        kind: 'PERSONAL_USER',
      },
      secret,
      900,
      now,
    );

    const decoded = verifyAccessJwt(token, secret, now + 10_000);
    expect(decoded?.sub).toBe('user-1');
    expect(decoded?.sid).toBe('sess-1');

    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifyAccessJwt(tampered, secret, now + 10_000)).toBeNull();
    expect(verifyAccessJwt(token, secret, now + 901_000)).toBeNull();
  });

  it('generates valid Base32 TOTP secrets compatible with RFC 6238 verification', () => {
    const secret = generateBase32Secret(20);
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    const code = generateTotpCode(secret);
    expect(verifyTotpCode(secret, code)).toBe(true);
  });
});
