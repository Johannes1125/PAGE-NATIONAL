import {
  record,
  responseData,
  responseId,
  responseItems,
} from './http-fixtures';
import { INestApplication } from '@nestjs/common';
import assert from 'node:assert/strict';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureHttp } from '../src/configure-http';
import { createTestUser, httpTestModule, mockStorage } from './http-fixtures';

describe('Conventions (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const storage = mockStorage();

  let adminUser: Awaited<ReturnType<typeof createTestUser>>;
  let memberUser: Awaited<ReturnType<typeof createTestUser>>;

  let createdConventionId: string | undefined;
  let createdScheduleId: string;
  let createdSpeakerId: string;

  const validPayload = {
    convention_number: '56th Convention',
    title: 'E2E Annual Convention',
    description: 'A test convention for integration testing.',
    location: 'Cebu Convention Center',
    start_date: '2026-11-18T00:00:00.000Z',
    end_date: '2026-11-20T00:00:00.000Z',
    attachments: [
      {
        file_url:
          'https://res.cloudinary.com/example/image/upload/v1/conventions/test.jpg',
        file_name: 'test.jpg',
        file_type: 'image',
      },
    ],
  };

  const validSchedulePayload = {
    schedule_date: '2026-11-19T00:00:00.000Z',
    title: 'Opening Plenary',
    event_type: 'Plenary',
    start_time: '09:00',
    end_time: '12:00',
    location: 'Main Hall',
  };

  const validSpeakerPayload = {
    name: 'Dr. Jane Doe',
    role_position: 'Keynote Speaker',
    institution: 'University of Example',
    presentation_topic: 'Future of Graduate Education',
  };

  beforeAll(async () => {
    const moduleFixture = await httpTestModule(storage).compile();
    app = moduleFixture.createNestApplication();
    configureHttp(app);
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    adminUser = await createTestUser(prisma, 'admin');
    memberUser = await createTestUser(prisma, 'member');
  });

  afterAll(async () => {
    try {
      if (adminUser) {
        await prisma.convention.deleteMany({
          where: { created_by: adminUser.id },
        });
        await prisma.users.delete({ where: { id: adminUser.id } });
      }
      if (memberUser) {
        await prisma.users.delete({ where: { id: memberUser.id } });
      }
    } finally {
      await app?.close();
    }
  });

  describe('Authentication and Authorization', () => {
    it('should return 401 when no token is provided', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/conventions')
        .send(validPayload);
      expect(res.status).toBe(401);
    });

    it('should return 403 when a non-admin role (member) makes a request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/conventions')
        .set('Authorization', memberUser.authorization)
        .send(validPayload);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /conventions', () => {
    it('should return 422 if required payload fields are missing', async () => {
      const invalidPayload = { title: 'Test Title' };
      const res = await request(app.getHttpServer())
        .post('/api/conventions')
        .set('Authorization', adminUser.authorization)
        .send(invalidPayload);

      expect(res.status).toBe(422);
      expect(record(res.body).success).toBe(false);
      expect(record(res.body).message).toBeDefined();
    });

    it('should create a convention with default status = draft and attachments', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/conventions')
        .set('Authorization', adminUser.authorization)
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(record(res.body).success).toBe(true);
      expect(record(res.body).data).toHaveProperty('id');
      expect(responseData(res).title).toBe(validPayload.title);
      expect(responseData(res).status).toBe('draft');
      expect(responseData(res).published_at).toBeNull();
      expect(responseData(res).attachments).toHaveLength(1);

      createdConventionId = responseId(res);

      const logs = await prisma.user_activities.findFirst({
        where: { user_id: adminUser.id, action: 'convention_created' },
      });
      expect(logs).toBeTruthy();
    });
  });

  describe('GET /conventions', () => {
    it('should list all conventions', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/conventions')
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(Array.isArray(record(res.body).data)).toBe(true);
      expect(responseItems(res).length).toBeGreaterThan(0);
    });

    it('should filter conventions by status query parameter', async () => {
      assert(createdConventionId);
      const published = await prisma.convention.create({
        data: {
          convention_number: 'E2E Published Convention',
          title: 'E2E Published Convention',
          description: validPayload.description,
          location: validPayload.location,
          start_date: new Date(validPayload.start_date),
          end_date: new Date(validPayload.end_date),
          status: 'published',
          published_at: new Date(),
          created_by: adminUser.id,
        },
      });
      const res = await request(app.getHttpServer())
        .get('/api/conventions?status=published')
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(record(res.body).data).toContainEqual(
        expect.objectContaining({ id: published.id, status: 'published' }),
      );
      expect(record(res.body).data).not.toContainEqual(
        expect.objectContaining({ id: createdConventionId }),
      );
    });
  });

  describe('GET /conventions/:id', () => {
    it('should return a convention by ID', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/conventions/${createdConventionId}`)
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).id).toBe(createdConventionId);
    });

    it('should return 404 for an invalid UUID or missing convention', async () => {
      const missingId = '00000000-0000-0000-0000-000000000000';
      const res = await request(app.getHttpServer())
        .get(`/api/conventions/${missingId}`)
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(404);
    });
  });

  describe('GET /conventions/:id/full', () => {
    it('should return convention with nested schedules, speakers, and attachments', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/conventions/${createdConventionId}/full`)
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).id).toBe(createdConventionId);
      expect(Array.isArray(responseData(res).schedules)).toBe(true);
      expect(Array.isArray(responseData(res).speakers)).toBe(true);
      expect(Array.isArray(responseData(res).attachments)).toBe(true);
    });
  });

  describe('PATCH /conventions/:id', () => {
    it('should update partial fields of a convention', async () => {
      const updatePayload = { title: 'Updated E2E Convention Title' };
      const res = await request(app.getHttpServer())
        .patch(`/api/conventions/${createdConventionId}`)
        .set('Authorization', adminUser.authorization)
        .send(updatePayload);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).title).toBe(updatePayload.title);

      const logs = await prisma.user_activities.findFirst({
        where: { user_id: adminUser.id, action: 'convention_updated' },
      });
      expect(logs).toBeTruthy();
    });
  });

  describe('POST /conventions/:id/schedules', () => {
    it('should add a schedule within the convention date range', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/conventions/${createdConventionId}/schedules`)
        .set('Authorization', adminUser.authorization)
        .send(validSchedulePayload);

      expect(res.status).toBe(201);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).title).toBe(validSchedulePayload.title);

      createdScheduleId = responseId(res);

      const logs = await prisma.user_activities.findFirst({
        where: { user_id: adminUser.id, action: 'convention_schedule_added' },
      });
      expect(logs).toBeTruthy();
    });

    it('should return 400 when schedule date is outside convention range', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/conventions/${createdConventionId}/schedules`)
        .set('Authorization', adminUser.authorization)
        .send({
          ...validSchedulePayload,
          schedule_date: '2026-12-01T00:00:00.000Z',
        });

      expect(res.status).toBe(400);
      expect(record(res.body).success).toBe(false);
      expect(record(res.body).message).toContain(
        'Schedule date must fall within',
      );
    });
  });

  describe('PATCH /conventions/:id/schedules/:scheduleId', () => {
    it('should update a schedule', async () => {
      const res = await request(app.getHttpServer())
        .patch(
          `/api/conventions/${createdConventionId}/schedules/${createdScheduleId}`,
        )
        .set('Authorization', adminUser.authorization)
        .send({ title: 'Updated Plenary Session' });

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).title).toBe('Updated Plenary Session');
    });
  });

  describe('POST /conventions/:id/speakers', () => {
    it('should add a speaker', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/conventions/${createdConventionId}/speakers`)
        .set('Authorization', adminUser.authorization)
        .send(validSpeakerPayload);

      expect(res.status).toBe(201);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).name).toBe(validSpeakerPayload.name);

      createdSpeakerId = responseId(res);

      const logs = await prisma.user_activities.findFirst({
        where: { user_id: adminUser.id, action: 'convention_speaker_added' },
      });
      expect(logs).toBeTruthy();
    });
  });

  describe('PATCH /conventions/:id/speakers/:speakerId', () => {
    it('should update a speaker', async () => {
      const res = await request(app.getHttpServer())
        .patch(
          `/api/conventions/${createdConventionId}/speakers/${createdSpeakerId}`,
        )
        .set('Authorization', adminUser.authorization)
        .send({ name: 'Dr. John Smith' });

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).name).toBe('Dr. John Smith');
    });
  });

  describe('POST /conventions/:id/attachments', () => {
    it('should return 400 when no file is provided', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/conventions/${createdConventionId}/attachments`)
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /conventions/:id/publish', () => {
    it('should set status to published and update published_at', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/conventions/${createdConventionId}/publish`)
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).status).toBe('published');
      expect(responseData(res).published_at).not.toBeNull();
      const edited = await request(app.getHttpServer())
        .patch(`/api/conventions/${createdConventionId}`)
        .set('Authorization', adminUser.authorization)
        .send({ title: 'Edited while published' })
        .expect(200);
      expect(responseData(edited).status).toBe('published');
      expect(responseData(edited).published_at).toBe(
        responseData(res).published_at,
      );

      const logs = await prisma.user_activities.findFirst({
        where: { user_id: adminUser.id, action: 'convention_published' },
      });
      expect(logs).toBeTruthy();
    });
  });

  describe('PATCH /conventions/:id/unpublish', () => {
    it('should revert status to draft and clear published_at', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/conventions/${createdConventionId}/unpublish`)
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
      expect(responseData(res).status).toBe('draft');
      expect(responseData(res).published_at).toBeNull();

      const logs = await prisma.user_activities.findFirst({
        where: { user_id: adminUser.id, action: 'convention_unpublished' },
      });
      expect(logs).toBeTruthy();
    });
  });

  it.each([
    ['cover.jpg', storage.cloudinary.upload],
    ['program.pdf', storage.supabase.upload],
  ] as const)(
    'preserves attachments when storage fails for %s',
    async (fileName, upload) => {
      assert(createdConventionId);
      const attachments = () =>
        prisma.conventionAttachment.findMany({
          where: { convention_id: createdConventionId },
          orderBy: { id: 'asc' },
        });
      const before = await attachments();
      upload.mockClear();

      await request(app.getHttpServer())
        .post(`/api/conventions/${createdConventionId}/attachments`)
        .set('Authorization', adminUser.authorization)
        .attach('file', Buffer.from('mock attachment content'), fileName)
        .expect(400, { success: false, message: 'File upload failed.' });

      expect(upload).toHaveBeenCalledTimes(1);
      await expect(attachments()).resolves.toEqual(before);
    },
  );

  describe('DELETE /conventions/:id/speakers/:speakerId', () => {
    it('should remove a speaker', async () => {
      const res = await request(app.getHttpServer())
        .delete(
          `/api/conventions/${createdConventionId}/speakers/${createdSpeakerId}`,
        )
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
    });
  });

  describe('DELETE /conventions/:id/schedules/:scheduleId', () => {
    it('should remove a schedule', async () => {
      const res = await request(app.getHttpServer())
        .delete(
          `/api/conventions/${createdConventionId}/schedules/${createdScheduleId}`,
        )
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);
    });
  });

  describe('DELETE /conventions/:id', () => {
    it('should remove the convention record and cascade-delete children', async () => {
      storage.cloudinary.delete.mockResolvedValueOnce(true);
      const res = await request(app.getHttpServer())
        .delete(`/api/conventions/${createdConventionId}`)
        .set('Authorization', adminUser.authorization);

      expect(res.status).toBe(200);
      expect(record(res.body).success).toBe(true);

      const checkConvention = await prisma.convention.findUnique({
        where: { id: createdConventionId! },
      });
      expect(checkConvention).toBeNull();

      const checkAttachments = await prisma.conventionAttachment.findMany({
        where: { convention_id: createdConventionId! },
      });
      expect(checkAttachments).toHaveLength(0);
      expect(storage.cloudinary.delete).toHaveBeenCalledTimes(1);
      expect(storage.cloudinary.delete).toHaveBeenCalledWith(
        'conventions/test',
      );

      const logs = await prisma.user_activities.findFirst({
        where: { user_id: adminUser.id, action: 'convention_deleted' },
      });
      expect(logs).toBeTruthy();

      createdConventionId = undefined;
    });
  });
});
