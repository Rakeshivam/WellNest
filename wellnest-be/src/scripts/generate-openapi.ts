import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { DatabaseService } from '../database/database.service';
import { RedisService } from '../redis/redis.service';
import { AppModule } from '../app.module';

/**
 * Generates packages/contracts/openapi.json cleanly without requiring live
 * PostgreSQL or Redis instances during CI contract verification.
 */
async function emitOpenApiSpec() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DatabaseService)
    .useValue({ ping: async () => true, onModuleDestroy: async () => {} })
    .overrideProvider(RedisService)
    .useValue({ ping: async () => true, client: {}, onModuleDestroy: async () => {} })
    .compile();

  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
    prefix: 'v',
  });
  await app.init();

  const config = new DocumentBuilder()
    .setTitle('Wellnest Clinical Transition API')
    .setDescription('Patient-controlled care transitions, discharge plans, and caregiver coordination.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = cleanupOpenApiDoc(SwaggerModule.createDocument(app, config));
  const outPath = resolve(__dirname, '../../../packages/contracts/openapi.json');
  writeFileSync(outPath, JSON.stringify(document, null, 2) + '\n', 'utf8');

  await app.close();
  console.log(`Emitted OpenAPI spec to ${outPath}`);
}

void emitOpenApiSpec();
