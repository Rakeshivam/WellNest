import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePolicy } from '../../common/decorators/policy.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { DocumentRegisterDto } from './documents.dto';
import { DocumentsService } from './documents.service';

@ApiTags('Documents')
@ApiBearerAuth()
@Controller()
export class DocumentsController {
  constructor(private readonly docsService: DocumentsService) {}

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Get('episodes/:id/documents')
  @ApiOperation({ summary: 'List sanitized discharge documents attached to a care episode' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['documents'],
      properties: {
        documents: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'title', 'mimeType', 'sha256Checksum', 'clamavStatus', 'createdAt'],
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              mimeType: { type: 'string' },
              sha256Checksum: { type: 'string' },
              clamavStatus: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  })
  listDocuments(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.docsService.listEpisodeDocuments(actor, id);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Get('episodes/:id/documents/:docId')
  @ApiOperation({ summary: 'Retrieve verified discharge packet content for clinician/patient review' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: [
        'id',
        'title',
        'mimeType',
        'sha256Checksum',
        'clamavStatus',
        'contentText',
        'createdAt',
      ],
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        mimeType: { type: 'string' },
        sha256Checksum: { type: 'string' },
        clamavStatus: { type: 'string' },
        contentText: { type: 'string' },
        createdAt: { type: 'string' },
      },
    },
  })
  getDocument(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Param('docId') docId: string,
    @RequestId() requestId: string,
  ) {
    return this.docsService.getDocumentContent(actor, id, docId, requestId);
  }

  @RequirePolicy({ allowedActorKinds: ['PERSONAL_USER', 'PATIENT', 'CAREGIVER', 'STAFF'] })
  @Get('episodes/:id/documents/:docId/download')
  @ApiOperation({ summary: 'Download scanned discharge document bytes from object storage' })
  @ApiProduces('application/pdf', 'text/plain')
  @ApiOkResponse({
    schema: {
      type: 'string',
      format: 'binary',
    },
  })
  @Header('Cache-Control', 'no-store')
  async downloadDocument(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Param('docId') docId: string,
    @RequestId() requestId: string,
  ): Promise<StreamableFile> {
    const file = await this.docsService.downloadEpisodeDocument(actor, id, docId, requestId);
    return new StreamableFile(file.buffer, {
      type: file.mimeType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @RequirePolicy({
    allowedActorKinds: ['STAFF'],
    allowedStaffRoles: ['COORDINATOR', 'NURSE', 'PHARMACIST', 'CLINICIAN'],
  })
  @Post('clinician/episodes/:id/documents')
  @ApiOperation({ summary: 'Attach a verified discharge summary document for split-screen plan authoring' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'title', 'sha256Checksum', 'clamavStatus', 'createdAt'],
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        sha256Checksum: { type: 'string' },
        clamavStatus: { type: 'string' },
        createdAt: { type: 'string' },
      },
    },
  })
  registerDocument(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: DocumentRegisterDto,
    @RequestId() requestId: string,
  ) {
    return this.docsService.registerEpisodeDocument(actor, id, dto, requestId);
  }
}
