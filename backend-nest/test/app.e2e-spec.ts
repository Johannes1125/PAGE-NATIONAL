import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureHttp } from '../src/configure-http';
import { PrismaService } from '../src/prisma/prisma.service';
import { httpTestModule, mockStorage } from './http-fixtures';

describe('PAGE National HTTP API', () => {
  let app: INestApplication<App>;
  const storage = mockStorage();

  const prisma = {
    users: { findFirst: jest.fn() },
    chapter: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn<Promise<number>, [unknown]>().mockResolvedValue(0),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    convention: { findUnique: jest.fn(), delete: jest.fn() },
    user_activities: { create: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  beforeAll(async () => {
    const moduleFixture = await httpTestModule(storage)
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    configureHttp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns field errors for an invalid login request', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/login')
      .send({ email: 'invalid', password: 'short' })
      .expect(422);

    expect(response.body).toEqual({
      success: false,
      message: 'Validation error',
      errors: {
        email: ['email must be a valid email address'],
        password: ['password must be longer than or equal to 6 characters'],
      },
    });
  });

  it('requires a token to read the current user', () =>
    request(app.getHttpServer()).get('/api/me').expect(401));

  it('restricts the public directory to Published Chapters before pagination', async () => {
    await request(app.getHttpServer())
      .get('/api/chapters?status=draft&sort=officers-desc&page=2&limit=5')
      .expect(200);

    expect(prisma.chapter.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.chapter.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'published' },
        orderBy: [{ officers: { _count: 'desc' } }, { id: 'asc' }],
        take: 5,
        skip: 5,
      }),
    );
    expect(prisma.chapter.count).toHaveBeenCalledWith({
      where: { status: 'published' },
    });
  });

  it('counts only Published Chapters for members', async () => {
    prisma.users.findFirst.mockResolvedValueOnce({ role: 'member' });
    await request(app.getHttpServer())
      .get('/api/chapters/stats')
      .set('Authorization', 'Bearer member')
      .expect(200);

    expect(prisma.chapter.count).toHaveBeenCalledTimes(4);
    for (const [args] of prisma.chapter.count.mock.calls) {
      expect(args).toMatchObject({ where: { status: 'published' } });
    }
  });

  it('restricts direct public links by both slug and ID', async () => {
    await request(app.getHttpServer()).get('/api/chapters/ncr').expect(404);
    expect(prisma.chapter.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'published', OR: [{ id: 'ncr' }, { slug: 'ncr' }] },
      }),
    );
  });

  it('allows admins to read a Draft Chapter only outside the public view', async () => {
    prisma.users.findFirst
      .mockResolvedValueOnce({ role: 'admin' })
      .mockResolvedValueOnce({ role: 'admin' });
    prisma.chapter.findFirst.mockResolvedValueOnce({
      id: 'ncr',
      status: 'draft',
    });
    await request(app.getHttpServer())
      .get('/api/chapters/ncr')
      .set('Authorization', 'Bearer admin')
      .expect(200);
    expect(prisma.chapter.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ id: 'ncr' }, { slug: 'ncr' }] },
      }),
    );

    await request(app.getHttpServer())
      .get('/api/chapters/ncr?status=published')
      .set('Authorization', 'Bearer admin')
      .expect(404);
    expect(prisma.chapter.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { status: 'published', OR: [{ id: 'ncr' }, { slug: 'ncr' }] },
      }),
    );
  });

  it('routes convention image cleanup through the injected storage provider', async () => {
    const id = 'e0766cbc-7cd8-4778-b2d5-3014c59db34a';
    prisma.users.findFirst.mockResolvedValueOnce({ id: 1n, role: 'admin' });
    prisma.convention.findUnique.mockResolvedValueOnce({
      id,
      attachments: [
        {
          file_type: 'image',
          file_url:
            'https://res.cloudinary.com/example/image/upload/v1/conventions/test.jpg',
        },
      ],
    });
    storage.cloudinary.delete.mockResolvedValueOnce(true);

    await request(app.getHttpServer())
      .delete(`/api/conventions/${id}`)
      .set('Authorization', 'Bearer admin')
      .expect(200);

    expect(prisma.convention.delete).toHaveBeenCalledWith({ where: { id } });
    expect(storage.cloudinary.delete).toHaveBeenCalledTimes(1);
    expect(storage.cloudinary.delete).toHaveBeenCalledWith('conventions/test');
  });
});
