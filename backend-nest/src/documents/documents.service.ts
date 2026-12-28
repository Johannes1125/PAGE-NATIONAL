import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { LibraryDocument, Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  DocumentMetadataDto,
  DraftDocumentMetadataDto,
  MAX_LIBRARY_PDF_BYTES,
  PublishDocumentDto,
} from './documents.dto';

const publicFields = {
  id: true,
  title: true,
  author: true,
  type: true,
  year: true,
  fileSize: true,
  publishedAt: true,
} satisfies Prisma.LibraryDocumentSelect;

const draftFields = {
  id: true,
  fileName: true,
  fileSize: true,
  title: true,
  author: true,
  type: true,
  year: true,
} satisfies Prisma.LibraryDocumentSelect;

function validatePdf(
  file: Express.Multer.File | undefined,
): asserts file is Express.Multer.File {
  if (
    !file ||
    !/\.pdf$/i.test(file.originalname) ||
    file.mimetype !== 'application/pdf'
  ) {
    throw new BadRequestException('Choose a PDF file.');
  }
  if (file.buffer.length > MAX_LIBRARY_PDF_BYTES) {
    throw new BadRequestException('The PDF exceeds the 50 MB limit.');
  }
  const header = file.buffer.subarray(0, 9).toString('latin1');
  const trailer = file.buffer.subarray(-1024).toString('latin1');
  if (
    !/^%PDF-[12]\.\d[\r\n]/.test(header) ||
    !trailer.trimEnd().endsWith('%%EOF')
  ) {
    throw new BadRequestException('The file is not a valid PDF.');
  }
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: SupabaseService,
  ) {}

  listPublic() {
    return this.prisma.libraryDocument.findMany({
      where: { status: 'PUBLISHED' },
      select: publicFields,
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
    });
  }

  listAdmin() {
    return this.prisma.libraryDocument.findMany({
      where: { status: { in: ['PUBLISHED', 'ARCHIVED'] } },
      select: {
        ...publicFields,
        status: true,
        createdAt: true,
        archivedAt: true,
        archivedBy: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
  }

  listDrafts(userId: bigint) {
    return this.prisma.libraryDocument.findMany({
      where: { status: 'DRAFT', uploadedBy: userId },
      select: draftFields,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async counts() {
    const counts = await this.prisma.libraryDocument.groupBy({
      by: ['status'],
      where: { status: { in: ['PUBLISHED', 'ARCHIVED'] } },
      _count: { _all: true },
    });
    return {
      libraryCount:
        counts.find(({ status }) => status === 'PUBLISHED')?._count._all ?? 0,
      archiveCount:
        counts.find(({ status }) => status === 'ARCHIVED')?._count._all ?? 0,
    };
  }

  async upload(
    id: string,
    file: Express.Multer.File | undefined,
    userId: bigint,
  ) {
    validatePdf(file);
    try {
      const pdf = await PDFDocument.load(file.buffer, {
        updateMetadata: false,
      });
      if (!pdf.getPageCount()) throw new Error('No pages');
    } catch {
      throw new BadRequestException(
        'Choose a readable, unencrypted PDF with at least one page.',
      );
    }
    const contentHash = createHash('sha256').update(file.buffer).digest('hex');
    const current = await this.findUpload(id, userId, contentHash);
    if (current) return current;

    const storagePath = `${id}/${randomUUID()}.pdf`;
    const fileName = file.originalname.slice(0, 255);
    try {
      await this.storage.uploadLibraryPdf(storagePath, file.buffer);
      return await this.prisma.$transaction(async (tx) => {
        // Never hold a database lock during the external transfer. Serialize
        // only the final insert and removal, including across API instances.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
        const cancelled = await tx.libraryUploadCancellation.findUnique({
          where: { uploadedBy_uploadId: { uploadedBy: userId, uploadId: id } },
        });
        if (cancelled) throw new ConflictException('This upload was removed.');
        return tx.libraryDocument.create({
          data: {
            id,
            fileName,
            fileSize: file.buffer.length,
            contentHash,
            storagePath,
            uploadedBy: userId,
          },
          select: draftFields,
        });
      });
    } catch (error) {
      // A retried request can win the insert, or the insert may have committed before its response was lost.
      const saved = await this.prisma.libraryDocument
        .findUnique({ where: { id } })
        .catch(() => undefined);
      if (saved !== undefined && saved?.storagePath !== storagePath)
        await this.removeFile(storagePath);
      if (saved) return this.assertSameUpload(saved, userId, contentHash);
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof ConflictException
      )
        throw error;
      this.logger.error('Could not save the uploaded library PDF.', error);
      throw new ServiceUnavailableException(
        'Could not save the uploaded PDF. Please retry.',
      );
    }
  }

  private async findUpload(id: string, userId: bigint, contentHash: string) {
    const current = await this.prisma.libraryDocument.findUnique({
      where: { id },
    });
    return current && this.assertSameUpload(current, userId, contentHash);
  }

  private assertSameUpload(
    document: LibraryDocument,
    userId: bigint,
    contentHash: string,
  ) {
    if (
      document.uploadedBy !== userId ||
      document.contentHash !== contentHash ||
      document.status !== 'DRAFT'
    ) {
      throw new ConflictException('This upload ID is already in use.');
    }
    const { id, fileName, fileSize, title, author, type, year } = document;
    return { id, fileName, fileSize, title, author, type, year };
  }

  async editDraft(id: string, input: DraftDocumentMetadataDto, userId: bigint) {
    const { count } = await this.prisma.libraryDocument.updateMany({
      where: { id, uploadedBy: userId, status: 'DRAFT' },
      data: {
        title: input.title,
        author: input.author,
        type: input.type,
        year: input.year,
      },
    });
    if (!count) throw new NotFoundException('Draft document not found.');
  }

  async removeDraft(id: string, userId: bigint) {
    const where = { id, status: 'DRAFT' as const, uploadedBy: userId };
    const path = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
      // A day covers the five-minute request timeout and delayed retries.
      await tx.libraryUploadCancellation.deleteMany({
        where: { cancelledAt: { lt: new Date(Date.now() - 86_400_000) } },
      });
      const key = { uploadedBy: userId, uploadId: id };
      await tx.libraryUploadCancellation.upsert({
        where: { uploadedBy_uploadId: key },
        create: key,
        update: { cancelledAt: new Date() },
      });
      const draft = await tx.libraryDocument.findFirst({
        where,
        select: { storagePath: true },
      });
      if (!draft) return;
      const { count } = await tx.libraryDocument.deleteMany({ where });
      if (count > 0) return draft.storagePath;
    });
    if (path) await this.removeFile(path);
  }

  private async removeFile(path: string) {
    try {
      await this.storage.removeLibraryPdf(path);
    } catch (error) {
      this.logger.warn(
        `Could not remove unused library PDF at ${path}.`,
        error,
      );
    }
  }

  async publish(documents: PublishDocumentDto[], userId: bigint) {
    if (documents.some((document) => !document?.id)) {
      throw new BadRequestException('Every publication needs a document ID.');
    }
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // Acquire locks in the same order for overlapping publish requests.
      for (const { id, title, author, type, year } of [...documents].sort(
        (a, b) => a.id.localeCompare(b.id),
      )) {
        const metadata = { title, author, type, year: year ?? null };
        const { count } = await tx.libraryDocument.updateMany({
          where: { id, uploadedBy: userId, status: 'DRAFT' },
          data: { ...metadata, status: 'PUBLISHED', publishedAt: now },
        });
        if (count) continue;
        // A repeated request can arrive after the original publication response was lost.
        const published = await tx.libraryDocument.findFirst({
          where: { id, uploadedBy: userId, status: 'PUBLISHED', ...metadata },
          select: { id: true },
        });
        if (!published) {
          throw new ConflictException(
            'A file is no longer available in this upload queue. Refresh the queue and retry.',
          );
        }
      }
    });
    return { count: documents.length };
  }

  async edit(id: string, { title, author, type, year }: DocumentMetadataDto) {
    const { count } = await this.prisma.libraryDocument.updateMany({
      where: { id, status: { in: ['PUBLISHED', 'ARCHIVED'] } },
      data: { title, author, type, year: year ?? null },
    });
    if (!count) throw new NotFoundException('Document not found.');
  }

  archive(ids: string[], adminName: string) {
    return this.prisma.libraryDocument.updateMany({
      where: { id: { in: ids }, status: 'PUBLISHED' },
      data: {
        status: 'ARCHIVED',
        archivedAt: new Date(),
        archivedBy: adminName,
      },
    });
  }

  restore(ids: string[]) {
    return this.prisma.libraryDocument.updateMany({
      where: { id: { in: ids }, status: 'ARCHIVED' },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        archivedAt: null,
        archivedBy: null,
      },
    });
  }

  async readPdf(id: string) {
    const where = { id, status: 'PUBLISHED' as const };
    const record = await this.prisma.libraryDocument.findFirst({
      where,
      select: { storagePath: true },
    });
    if (!record) throw new NotFoundException('Document not found.');
    const file = await this.storage.readLibraryPdf(record.storagePath);
    const selected = await this.prisma.libraryDocument.findFirst({
      where,
      select: { id: true },
    });
    if (!selected) throw new NotFoundException('Document not found.');
    return file;
  }
}
