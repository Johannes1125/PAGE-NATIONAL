import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureHttp } from '../configure-http';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';

const publication = {
  id: 'f6aebf59-e1af-4cac-b177-bf2017598c00',
  title: 'Graduate research',
  author: 'PAGE National',
  type: 'RESEARCH_PAPER',
  year: 2026,
  publishedAt: '2026-12-20T00:00:00.000Z',
};

type Fixture = typeof publication & {
  status: 'PUBLISHED' | 'ARCHIVED' | 'DRAFT';
  fileSize: number;
  storagePath: string;
};
type Query = {
  where?: Partial<Pick<Fixture, 'id' | 'status'>>;
  select?: Partial<Record<keyof Fixture, boolean>>;
};

const archived: Fixture = {
  ...publication,
  id: 'f6aebf59-e1af-4cac-b177-bf2017598c01',
  title: 'Archived research',
  status: 'ARCHIVED',
  fileSize: 100,
  storagePath: 'archives/private.pdf',
};
const draft: Fixture = {
  ...archived,
  id: 'f6aebf59-e1af-4cac-b177-bf2017598c02',
  title: 'Draft research',
  status: 'DRAFT',
  storagePath: 'drafts/private.pdf',
};

describe('Public Document Library HTTP API', () => {
  let app: INestApplication<App>;
  let pdf: Uint8Array<ArrayBuffer>;
  let fixtures: Fixture[];
  const storage = { readLibraryPdf: jest.fn() };

  function selectDocuments({ where, select }: Query) {
    return fixtures
      .filter((record) =>
        Object.entries(where ?? {}).every(
          ([field, value]) => record[field as keyof Fixture] === value,
        ),
      )
      .map((record) =>
        select
          ? Object.fromEntries(
              Object.entries(record).filter(
                ([field]) => select[field as keyof Fixture],
              ),
            )
          : record,
      );
  }

  beforeAll(async () => {
    const document = await PDFDocument.create();
    document.addPage();
    pdf = Uint8Array.from(await document.save());

    const module = await Test.createTestingModule({
      controllers: [DocumentsController],
      providers: [
        DocumentsService,
        {
          provide: PrismaService,
          useValue: {
            libraryDocument: {
              findMany: (query: Query) =>
                Promise.resolve(selectDocuments(query)),
              findFirst: (query: Query) =>
                Promise.resolve(selectDocuments(query)[0] ?? null),
            },
          },
        },
        { provide: SupabaseService, useValue: storage },
      ],
    }).compile();
    app = module.createNestApplication();
    configureHttp(app);
    await app.init();
  });

  beforeEach(() => {
    fixtures = [
      {
        ...publication,
        status: 'PUBLISHED',
        fileSize: pdf.length,
        storagePath: 'published/private.pdf',
      },
      archived,
      draft,
    ];
    storage.readLibraryPdf.mockReset().mockResolvedValue(new Blob([pdf]));
  });

  afterAll(async () => {
    await app?.close();
  });

  it('lists only public metadata and returns an empty success when every record is unpublished', async () => {
    const http = request(app.getHttpServer());
    await http
      .get('/api/documents')
      .expect(200, [{ ...publication, fileSize: pdf.length }])
      .expect('Cache-Control', 'no-store');

    fixtures = [archived, draft];
    await http.get('/api/documents').expect(200, []);
  });

  it('opens the published PDF inline and never reads archived or draft files', async () => {
    const http = request(app.getHttpServer());
    const response = await http
      .get(`/api/documents/${publication.id}/pdf`)
      .expect(200)
      .expect('Content-Type', 'application/pdf')
      .expect('Content-Disposition', 'inline')
      .expect('Cache-Control', 'no-store');
    expect(response.body).toEqual(Buffer.from(pdf));

    await http.get(`/api/documents/${archived.id}/pdf`).expect(404);
    await http.get(`/api/documents/${draft.id}/pdf`).expect(404);
    expect(storage.readLibraryPdf.mock.calls).toEqual([
      ['published/private.pdf'],
    ]);
  });
});
