import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureHttp } from '../src/configure-http';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestUser, httpTestModule } from './http-fixtures';

const numericCount: unknown = expect.any(Number);
const publicationDate: unknown = expect.any(Date);
const validationMessages: unknown = expect.any(Array);

function validChapterPayload(title = `E2E Chapter ${randomUUID()}`) {
  return {
    title,
    short_description: 'E2E test chapter',
    island_group: 'Luzon',
    region: 'NCR',
    overview: 'E2E chapter overview',
    images: [
      {
        file_url: 'https://example.com/test-image.jpg',
        file_name: 'test-image.jpg',
      },
    ],
    documents: [
      {
        file_url: 'https://example.com/test-doc.pdf',
        file_name: 'test-doc.pdf',
        file_type: 'application/pdf',
      },
    ],
    officers: [
      { name: 'Test Officer', category_type: 'President', year_joined: 2024 },
    ],
  };
}

describe('Chapters (e2e)', () => {
  const directory = '/api/chapters';
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    const fixture = await httpTestModule().compile();
    app = fixture.createNestApplication();
    configureHttp(app);
    await app.init();
    prisma = fixture.get(PrismaService);
    admin = await createTestUser(prisma, 'admin');
  });

  afterAll(async () => {
    try {
      if (admin) {
        await prisma.chapter.deleteMany({ where: { created_by: admin.id } });
        await prisma.users.delete({ where: { id: admin.id } });
      }
    } finally {
      await app?.close();
    }
  });

  function seedChapter(
    status: 'draft' | 'published' | 'archived' = 'draft',
    title = `E2E Chapter ${randomUUID()}`,
    islandGroup = 'Luzon',
  ) {
    return prisma.chapter.create({
      data: {
        title,
        slug: `e2e-${randomUUID()}`,
        short_description: 'E2E test chapter',
        island_group: islandGroup,
        region: islandGroup === 'Luzon' ? 'NCR' : 'Central Visayas',
        overview: 'E2E chapter overview',
        status,
        published_at: status === 'published' ? new Date('2025-06-01') : null,
        created_by: admin.id,
      },
    });
  }

  it('filters Published Chapters by island group before pagination', async () => {
    const title = `E2E directory ${randomUUID()}`;
    const published = await seedChapter('published', title);
    await seedChapter('published', title, 'Visayas');
    await seedChapter('draft', title);
    await seedChapter('archived', title);

    const response = await request(app.getHttpServer())
      .get(directory)
      .query({
        search: title,
        island_group: 'Luzon',
        status: 'draft',
        limit: 1,
      })
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: [{ id: published.id, island_group: 'Luzon', status: 'published' }],
      meta: { total: 1, page: 1, totalPages: 1 },
    });
  });

  it('returns total and island group counts for Published Chapters', async () => {
    const response = await request(app.getHttpServer())
      .get(`${directory}/stats`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        total: numericCount,
        luzon: numericCount,
        visayas: numericCount,
        mindanao: numericCount,
      },
    });
  });

  it.each([
    ['post', ''],
    ['patch', '/nonexistent-id'],
    ['patch', '/nonexistent-id/status'],
    ['delete', '/nonexistent-id'],
  ] as const)('requires a token for %s /chapters%s', async (method, path) => {
    await request(app.getHttpServer())
      [method](`${directory}${path}`)
      .expect(401);
  });

  it('persists a Draft Chapter and its nested records', async () => {
    const payload = validChapterPayload();
    const response = await request(app.getHttpServer())
      .post(directory)
      .set('Authorization', admin.authorization)
      .send(payload)
      .expect(201);

    const chapter = await prisma.chapter.findFirstOrThrow({
      where: { title: payload.title, created_by: admin.id },
      include: { images: true, documents: true, officers: true },
    });
    expect(response.body).toMatchObject({
      success: true,
      data: {
        id: chapter.id,
        title: payload.title,
        status: 'draft',
        slug: chapter.slug,
      },
    });
    expect(chapter).toMatchObject({
      status: 'draft',
      published_at: null,
      images: payload.images,
      documents: payload.documents,
      officers: payload.officers,
    });
    await request(app.getHttpServer())
      .get(`${directory}/${chapter.slug}`)
      .expect(404);
  });

  it.each([
    ['Luzon', 'Davao Region', 'does not belong to island group'],
    ['Mars', 'NCR', 'Invalid island_group'],
  ])(
    'rejects invalid chapter geography (%s, %s)',
    async (islandGroup, region, message) => {
      const payload = {
        ...validChapterPayload(),
        island_group: islandGroup,
        region,
      };
      const response = await request(app.getHttpServer())
        .post(directory)
        .set('Authorization', admin.authorization)
        .send(payload)
        .expect(400);

      expect(response.body).toMatchObject({ success: false });
      expect(response.body).toHaveProperty(
        'message',
        expect.stringContaining(message),
      );
      await expect(
        prisma.chapter.count({ where: { title: payload.title } }),
      ).resolves.toBe(0);
    },
  );

  it('persists Publish Chapter and Unpublish Chapter transitions and updates public links', async () => {
    const { id, slug } = await seedChapter();
    await request(app.getHttpServer()).get(`${directory}/${slug}`).expect(404);

    await request(app.getHttpServer())
      .patch(`${directory}/${id}/status`)
      .set('Authorization', admin.authorization)
      .send({ status: 'published' })
      .expect(200);
    await expect(
      prisma.chapter.findUnique({ where: { id } }),
    ).resolves.toMatchObject({
      status: 'published',
      published_at: publicationDate,
    });
    await request(app.getHttpServer()).get(`${directory}/${slug}`).expect(200);
    await request(app.getHttpServer()).get(`${directory}/${id}`).expect(200);

    await request(app.getHttpServer())
      .patch(`${directory}/${id}/status`)
      .set('Authorization', admin.authorization)
      .send({ status: 'draft' })
      .expect(200);
    await expect(
      prisma.chapter.findUnique({ where: { id } }),
    ).resolves.toMatchObject({
      status: 'draft',
      published_at: null,
    });
    await request(app.getHttpServer()).get(`${directory}/${slug}`).expect(404);
    await request(app.getHttpServer()).get(`${directory}/${id}`).expect(404);
  });

  it('rejects an invalid status and preserves the Chapter Publication Date', async () => {
    const chapter = await seedChapter('published');
    const response = await request(app.getHttpServer())
      .patch(`${directory}/${chapter.id}/status`)
      .set('Authorization', admin.authorization)
      .send({ status: 'superPublished' })
      .expect(422);

    expect(response.body).toMatchObject({
      errors: { status: validationMessages },
    });
    await expect(
      prisma.chapter.findUnique({ where: { id: chapter.id } }),
    ).resolves.toEqual(chapter);
  });

  it('updates a Published Chapter and preserves its Chapter Publication Date', async () => {
    const chapter = await seedChapter('published');
    const title = `Edited ${chapter.title}`;
    const response = await request(app.getHttpServer())
      .patch(`${directory}/${chapter.id}`)
      .set('Authorization', admin.authorization)
      .send({ title })
      .expect(200);

    expect(response.body).toMatchObject({
      data: { title, region: chapter.region },
    });
    await expect(
      prisma.chapter.findUnique({ where: { id: chapter.id } }),
    ).resolves.toMatchObject({
      title,
      region: chapter.region,
      status: 'published',
      published_at: chapter.published_at,
    });
  });

  it('preserves a Draft Chapter when Save & Publish rejects the content', async () => {
    const chapter = await seedChapter();
    await request(app.getHttpServer())
      .patch(`${directory}/${chapter.id}`)
      .set('Authorization', admin.authorization)
      .send({ title: 'Rejected title', island_group: 'Visayas', publish: true })
      .expect(400);

    await expect(
      prisma.chapter.findUnique({ where: { id: chapter.id } }),
    ).resolves.toEqual(chapter);
    await request(app.getHttpServer())
      .get(`${directory}/${chapter.slug}`)
      .expect(404);
  });

  it('persists edits and Publish Chapter in one Save & Publish request', async () => {
    const chapter = await seedChapter('archived');
    const title = `Published ${chapter.title}`;
    const response = await request(app.getHttpServer())
      .patch(`${directory}/${chapter.id}`)
      .set('Authorization', admin.authorization)
      .send({ title, publish: true })
      .expect(200);

    expect(response.body).toMatchObject({
      data: { title, status: 'published' },
    });
    await expect(
      prisma.chapter.findUnique({ where: { id: chapter.id } }),
    ).resolves.toMatchObject({
      title,
      status: 'published',
      published_at: publicationDate,
    });
    await request(app.getHttpServer())
      .get(`${directory}/${chapter.id}`)
      .expect(200);
  });

  it('deletes a chapter from PostgreSQL', async () => {
    const { id } = await seedChapter();
    await request(app.getHttpServer())
      .delete(`${directory}/${id}`)
      .set('Authorization', admin.authorization)
      .expect(200, /"success":true/);

    await expect(
      prisma.chapter.findUnique({ where: { id } }),
    ).resolves.toBeNull();
  });
});
