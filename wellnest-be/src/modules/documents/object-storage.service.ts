import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { sha256Hex } from '../../common/security/crypto.util';
import { loadEnv } from '../../config/env';

const EICAR_SIGNATURE =
  'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

export function sanitizeStorageKey(key: string): string {
  const normalized = key.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..') || normalized.includes('\0')) {
    throw new BadRequestException('Invalid object storage key.');
  }
  return normalized;
}

/**
 * Dual-mode object storage adapter using AWS S3/MinIO when `S3_BUCKET` is
 * configured and falling back to an atomic local workspace directory for dev/tests.
 */
@Injectable()
export class ObjectStorageService {
  private s3Client: S3Client | null = null;

  private getS3Client(): { client: S3Client; bucket: string } | null {
    const env = loadEnv();
    if (!env.S3_BUCKET) return null;
    if (!this.s3Client) {
      this.s3Client = new S3Client({
        region: env.S3_REGION,
        ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
        ...(env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
          ? {
              credentials: {
                accessKeyId: env.S3_ACCESS_KEY_ID,
                secretAccessKey: env.S3_SECRET_ACCESS_KEY,
              },
            }
          : {}),
      });
    }
    return { client: this.s3Client, bucket: env.S3_BUCKET };
  }

  private resolveLocalPath(safeKey: string): string {
    const env = loadEnv();
    const baseDir = path.resolve(process.cwd(), env.LOCAL_STORAGE_DIR);
    const fullPath = path.resolve(baseDir, safeKey);
    if (!fullPath.startsWith(baseDir + path.sep) && fullPath !== baseDir) {
      throw new BadRequestException('Invalid object storage path.');
    }
    return fullPath;
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    const safeKey = sanitizeStorageKey(key);
    const s3 = this.getS3Client();
    if (s3) {
      await s3.client.send(
        new PutObjectCommand({
          Bucket: s3.bucket,
          Key: safeKey,
          Body: body,
          ContentType: contentType,
          ServerSideEncryption: 'AES256',
        }),
      );
      return;
    }

    const filePath = this.resolveLocalPath(safeKey);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, body);
  }

  async getObject(key: string): Promise<Buffer> {
    const safeKey = sanitizeStorageKey(key);
    const s3 = this.getS3Client();
    if (s3) {
      const response = await s3.client.send(
        new GetObjectCommand({ Bucket: s3.bucket, Key: safeKey }),
      );
      const chunks: Uint8Array[] = [];
      const stream = response.Body as AsyncIterable<Uint8Array> | undefined;
      if (!stream) return Buffer.alloc(0);
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    }

    const filePath = this.resolveLocalPath(safeKey);
    return readFile(filePath);
  }

  async getPresignedReadUrl(key: string, expiresSeconds = 300): Promise<string | null> {
    const safeKey = sanitizeStorageKey(key);
    const s3 = this.getS3Client();
    if (!s3) return null;
    return getSignedUrl(
      s3.client,
      new GetObjectCommand({ Bucket: s3.bucket, Key: safeKey }),
      { expiresIn: expiresSeconds },
    );
  }

  async scanBuffer(params: {
    readonly buffer: Buffer;
    readonly declaredMimeType: string;
    readonly expectedChecksum: string;
  }): Promise<'CLEAN' | 'QUARANTINED'> {
    if (sha256Hex(params.buffer) !== params.expectedChecksum) {
      return 'QUARANTINED';
    }

    const asAscii = params.buffer.toString('utf8', 0, Math.min(params.buffer.length, 4096));
    if (asAscii.includes(EICAR_SIGNATURE)) {
      return 'QUARANTINED';
    }

    if (params.declaredMimeType === 'application/pdf') {
      const header = params.buffer.subarray(0, 5).toString('ascii');
      if (header !== '%PDF-') {
        return 'QUARANTINED';
      }
    } else if (params.declaredMimeType === 'text/plain' && params.buffer.includes(0)) {
      return 'QUARANTINED';
    }

    const env = loadEnv();
    if (env.CLAMAV_HOST) {
      const clamRes = await this.scanViaClamAvDaemon(
        env.CLAMAV_HOST,
        env.CLAMAV_PORT,
        params.buffer,
      );
      if (clamRes === 'INFECTED') {
        return 'QUARANTINED';
      }
    }

    return 'CLEAN';
  }

  private scanViaClamAvDaemon(
    host: string,
    port: number,
    payload: Buffer,
  ): Promise<'OK' | 'INFECTED' | 'UNAVAILABLE'> {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let responseText = '';
      socket.setTimeout(4000);
      socket.on('connect', () => {
        socket.write('zINSTREAM\0');
        const sizeBuf = Buffer.alloc(4);
        sizeBuf.writeUInt32BE(payload.length, 0);
        socket.write(sizeBuf);
        socket.write(payload);
        const endBuf = Buffer.alloc(4);
        endBuf.writeUInt32BE(0, 0);
        socket.write(endBuf);
      });
      socket.on('data', (chunk) => {
        responseText += chunk.toString('utf8');
      });
      socket.on('end', () => {
        resolve(responseText.includes('FOUND') ? 'INFECTED' : 'OK');
      });
      socket.on('timeout', () => {
        socket.destroy();
        resolve('UNAVAILABLE');
      });
      socket.on('error', () => {
        socket.destroy();
        resolve('UNAVAILABLE');
      });
      socket.connect(port, host);
    });
  }
}
