import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { TokenAuthGuard } from '../auth/token-auth.guard';
import {
  DocumentMetadataDto,
  DocumentSelectionDto,
  DraftDocumentMetadataDto,
  MAX_LIBRARY_PDF_BYTES,
  PublishDocumentsDto,
} from './documents.dto';
import { DocumentsService } from './documents.service';

type AdminRequest = Request & { user: { id: bigint; name: string } };
const documentId = new ParseUUIDPipe({ version: '4' });

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listPublic() {
    return this.documents.listPublic();
  }

  @Get(':id/pdf')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async pdf(@Param('id', documentId) id: string) {
    const file = await this.documents.readPdf(id);
    return new StreamableFile(Buffer.from(await file.arrayBuffer()), {
      type: 'application/pdf',
      disposition: 'inline',
      length: file.size,
    });
  }
}

@Controller('documents')
@UseGuards(TokenAuthGuard, RolesGuard)
@Roles('admin')
export class AdminDocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get('admin')
  @Header('Cache-Control', 'no-store')
  listAdmin() {
    return this.documents.listAdmin();
  }

  @Get('drafts')
  @Header('Cache-Control', 'no-store')
  drafts(@Req() request: AdminRequest) {
    return this.documents.listDrafts(request.user.id);
  }

  @Get('counts')
  @Header('Cache-Control', 'no-store')
  counts() {
    return this.documents.counts();
  }

  @Post('uploads/:id')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_LIBRARY_PDF_BYTES + 1, files: 1, fields: 0 },
    }),
  )
  upload(
    @Param('id', documentId) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() request: AdminRequest,
  ) {
    return this.documents.upload(id.toLowerCase(), file, request.user.id);
  }

  @Delete('drafts/:id')
  @HttpCode(204)
  removeDraft(
    @Param('id', documentId) id: string,
    @Req() request: AdminRequest,
  ) {
    return this.documents.removeDraft(id.toLowerCase(), request.user.id);
  }

  @Patch('drafts/:id')
  @HttpCode(204)
  editDraft(
    @Param('id', documentId) id: string,
    @Body() input: DraftDocumentMetadataDto,
    @Req() request: AdminRequest,
  ) {
    return this.documents.editDraft(id, input, request.user.id);
  }

  @Post('publish')
  publish(@Body() input: PublishDocumentsDto, @Req() request: AdminRequest) {
    return this.documents.publish(input.documents, request.user.id);
  }

  @Patch('metadata/:id')
  @HttpCode(204)
  edit(
    @Param('id', documentId) id: string,
    @Body() input: DocumentMetadataDto,
  ) {
    return this.documents.edit(id, input);
  }

  @Post('archive')
  archive(@Body() input: DocumentSelectionDto, @Req() request: AdminRequest) {
    return this.documents.archive(input.ids, request.user.name);
  }

  @Post('restore')
  restore(@Body() input: DocumentSelectionDto) {
    return this.documents.restore(input.ids);
  }
}
