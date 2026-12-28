import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { PDFDocument } from 'pdf-lib';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  AdminDocumentsController,
  DocumentsController,
} from './documents.controller';
import { DocumentsService } from './documents.service';
import { RolesGuard } from '../auth/roles.guard';
import { TokenAuthGuard } from '../auth/token-auth.guard';

describe('DocumentsService', () => {
  const id = 'f6aebf59-e1af-4cac-b177-bf2017598c19';
  const user = 17n;
  const pdf = {
    originalname: 'paper.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.alloc(0),
  } as Express.Multer.File;
  const metadata = {
    id,
    title: 'Graduate research',
    author: 'PAGE National',
    type: 'RESEARCH_PAPER' as const,
    year: 2026,
  };
  const data = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
    groupBy: jest.fn(),
  };
  const transaction = jest.fn();
  const storage = {
    uploadLibraryPdf: jest.fn(),
    readLibraryPdf: jest.fn(),
    removeLibraryPdf: jest.fn(),
  };
  const service = new DocumentsService(
    {
      libraryDocument: data,
      $transaction: transaction,
    } as unknown as PrismaService,
    storage as unknown as SupabaseService,
  );

  beforeAll(async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    pdf.buffer = Buffer.from(await doc.save());
  });

  beforeEach(() => {
    jest.resetAllMocks();
    transaction.mockImplementation((run: (client: object) => unknown) =>
      run({
        libraryDocument: data,
        libraryUploadCancellation: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
        $executeRaw: jest.fn(),
      }),
    );
  });

  it('requires administrator auth for mutations and leaves publication reads public', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AdminDocumentsController),
    ).toEqual([TokenAuthGuard, RolesGuard]);
    expect(Reflect.getMetadata('roles', AdminDocumentsController)).toEqual([
      'admin',
    ]);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, DocumentsController),
    ).toBeUndefined();
  });

  it('rejects renamed files before writing to storage', async () => {
    await expect(
      service.upload(
        id,
        { ...pdf, buffer: Buffer.from('%PDF-1.7\n%%EOF\n') },
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.upload(
        id,
        { ...pdf, buffer: Buffer.from('<html>fake</html>') },
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.uploadLibraryPdf).not.toHaveBeenCalled();
    expect(data.create).not.toHaveBeenCalled();
  });

  it('stores a PDF once when a client retries the same upload ID', async () => {
    data.findUnique.mockResolvedValueOnce(null);
    data.create.mockImplementation(
      ({ data: record }: { data: { fileName: string } }) => {
        data.findUnique.mockResolvedValue({ ...record, status: 'DRAFT' });
        return { id, fileName: record.fileName };
      },
    );
    await service.upload(id, pdf, user);
    await expect(service.upload(id, pdf, user)).resolves.toMatchObject({
      id,
      fileName: 'paper.pdf',
    });
    expect(storage.uploadLibraryPdf).toHaveBeenCalledTimes(1);
    expect(data.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          id,
          uploadedBy: user,
          fileSize: pdf.buffer.length,
        }) as unknown,
      }),
    );
  });

  it('publishes metadata and status together and accepts an identical retry', async () => {
    data.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    data.findFirst.mockResolvedValue({ id });
    await expect(service.publish([metadata], user)).resolves.toEqual({
      count: 1,
    });
    await expect(service.publish([metadata], user)).resolves.toEqual({
      count: 1,
    });
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(data.updateMany).toHaveBeenCalledWith({
      where: { id, uploadedBy: user, status: 'DRAFT' },
      data: {
        title: metadata.title,
        author: metadata.author,
        type: metadata.type,
        year: metadata.year,
        status: 'PUBLISHED',
        publishedAt: expect.any(Date) as unknown,
      },
    });
  });

  it('rejects the batch transaction when any upload is missing', async () => {
    data.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    data.findFirst.mockResolvedValue(null);
    const other = { ...metadata, id: 'f6aebf59-e1af-4cac-b177-bf2017598c20' };
    await expect(
      service.publish([metadata, other], user),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(data.updateMany).toHaveBeenCalledTimes(2);
  });

  it('saves draft metadata for its uploading administrator without publishing', async () => {
    data.updateMany.mockResolvedValue({ count: 1 });
    await service.editDraft(
      id,
      { title: metadata.title, author: metadata.author },
      user,
    );
    expect(data.updateMany).toHaveBeenCalledWith({
      where: { id, uploadedBy: user, status: 'DRAFT' },
      data: { title: metadata.title, author: metadata.author },
    });
    await service.listDrafts(user);
    expect(data.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'DRAFT', uploadedBy: user },
        select: expect.objectContaining({
          title: true,
          author: true,
          type: true,
          year: true,
        }) as unknown,
      }),
    );
  });

  it('queries only published records and hides a PDF archived during the storage read', async () => {
    await service.listPublic();
    expect(data.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'PUBLISHED' } }),
    );
    data.findFirst
      .mockResolvedValueOnce({ storagePath: 'private.pdf' })
      .mockResolvedValueOnce(null);
    storage.readLibraryPdf.mockResolvedValue(new Blob([pdf.buffer.toString()]));
    await expect(service.readPdf(id)).rejects.toBeInstanceOf(NotFoundException);
    expect(data.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id, status: 'PUBLISHED' } }),
    );
  });

  it('archives and restores only the expected states and reports persisted totals', async () => {
    await service.archive([id], 'Admin');
    await service.restore([id]);
    expect(data.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: { in: [id] }, status: 'PUBLISHED' },
      data: {
        status: 'ARCHIVED',
        archivedAt: expect.any(Date) as unknown,
        archivedBy: 'Admin',
      },
    });
    expect(data.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: { in: [id] }, status: 'ARCHIVED' },
      data: {
        status: 'PUBLISHED',
        publishedAt: expect.any(Date) as unknown,
        archivedAt: null,
        archivedBy: null,
      },
    });
    data.groupBy.mockResolvedValue([
      { status: 'ARCHIVED', _count: { _all: 2 } },
    ]);
    await expect(service.counts()).resolves.toEqual({
      libraryCount: 0,
      archiveCount: 2,
    });
  });
});
