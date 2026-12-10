import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../../../common/security/crypto.util';
import { ObjectStorageService, sanitizeStorageKey } from '../object-storage.service';

describe('ObjectStorageService', () => {
  const tempRoot = mkdtempSync(path.join(tmpdir(), 'wellnest-storage-test-'));

  afterEach(() => {
    rmSync(tempRoot, { recursive: true, force: true });
  });

  it('rejects directory traversal storage keys and detects corrupt or EICAR payloads', async () => {
    expect(() => sanitizeStorageKey('../etc/passwd')).toThrow('Invalid object storage key');
    expect(() => sanitizeStorageKey('a\0b.pdf')).toThrow('Invalid object storage key');

    process.env.LOCAL_STORAGE_DIR = tempRoot;
    const storage = new ObjectStorageService();

    const validPdf = Buffer.from('%PDF-1.7\nWellnest Test Summary', 'ascii');
    const validKey = 'facilities/f1/episodes/ep1/test.pdf';
    await storage.putObject(validKey, validPdf, 'application/pdf');
    const readBack = await storage.getObject(validKey);
    expect(readBack.equals(validPdf)).toBe(true);

    expect(
      await storage.scanBuffer({
        buffer: validPdf,
        declaredMimeType: 'application/pdf',
        expectedChecksum: sha256Hex(validPdf),
      }),
    ).toBe('CLEAN');

    const badMagic = Buffer.from('MZ-not-a-pdf', 'ascii');
    expect(
      await storage.scanBuffer({
        buffer: badMagic,
        declaredMimeType: 'application/pdf',
        expectedChecksum: sha256Hex(badMagic),
      }),
    ).toBe('QUARANTINED');

    const eicar = Buffer.from(
      'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
      'ascii',
    );
    expect(
      await storage.scanBuffer({
        buffer: eicar,
        declaredMimeType: 'text/plain',
        expectedChecksum: sha256Hex(eicar),
      }),
    ).toBe('QUARANTINED');
  });
});
