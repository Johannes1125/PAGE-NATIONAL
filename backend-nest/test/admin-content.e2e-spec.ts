import { record } from './http-fixtures';
import type { INestApplication } from '@nestjs/common';
import { ok } from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureHttp } from '../src/configure-http';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestUser, httpTestModule, mockStorage } from './http-fixtures';

describe('Admin content persistence', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  let admin: Awaited<ReturnType<typeof createTestUser>>;
  let other: typeof admin;
  const objects = new Map<string, Buffer>();
  const storage = mockStorage();
  let pdf: Buffer;
  const image = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    'base64',
  );
  const uploadAsset = jest.fn((file: Express.Multer.File) => {
    if (file.originalname.startsWith('fail')) return Promise.resolve(null);
    const publicId = randomUUID();
    objects.set(publicId, file.buffer);
    return Promise.resolve({
      publicId,
      url: 'https://storage.example/' + publicId,
      resourceType: file.mimetype.startsWith('image/') ? 'image' : 'raw',
    });
  });
  const uploadLibraryPdf = jest.fn(
    (key: string, data: Buffer): Promise<void> => {
      objects.set(key, data);
      return Promise.resolve();
    },
  );
  beforeAll(async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    pdf = Buffer.from(await doc.save());
    storage.cloudinary.delete.mockImplementation((id) =>
      Promise.resolve(objects.delete(id)),
    );
    const module = await httpTestModule({
      cloudinary: Object.assign(storage.cloudinary, { uploadAsset }),
      supabase: Object.assign(storage.supabase, {
        uploadLibraryPdf,
        readLibraryPdf(key: string) {
          const data = objects.get(key);
          if (!data) throw new Error('Unknown file');
          return new Blob([new Uint8Array(data)]);
        },
        removeLibraryPdf: (key: string) => objects.delete(key),
      }),
    }).compile();
    app = module.createNestApplication();
    configureHttp(app);
    await app.init();
    db = app.get(PrismaService);
    admin = await createTestUser(db, 'admin');
    other = await createTestUser(db, 'admin');
  });

  afterAll(async () => {
    try {
      if (admin) {
        await db.libraryDocument.deleteMany({
          where: { uploadedBy: admin.id },
        });
        await db.users.deleteMany({
          where: { id: { in: other ? [admin.id, other.id] : [admin.id] } },
        });
      }
    } finally {
      await app.close();
    }
  });

  const http = () => request(app.getHttpServer());
  const get = (path: string) =>
    http()
      .get('/api/' + path)
      .set('Authorization', other.authorization);
  const post = (path: string) =>
    http()
      .post('/api/' + path)
      .set('Authorization', admin.authorization);

  it('publishes structured CBL content and excludes archived articles from the public snapshot', async () => {
    const where = { section_key: 'cbl_information' };
    const initial = await db.about_page_sections.findUnique({ where });
    const ids: string[] = [];
    try {
      for (const title of ['First article', 'Second article']) {
        const response = await post('about-page/cbl/articles')
          .send({
            article_number: randomUUID(),
            article_name: title,
            article_description: 'First paragraph.',
          })
          .expect(201);
        const { id } = record(record(response.body).data);
        ok(typeof id === 'string');
        ids.push(id);
      }
      await post('about-page/cbl/publish').send({}).expect(201);
      const snapshot = async () => {
        const res = await http()
          .get('/api/public/about-page/sections/cbl_information')
          .expect(200);
        const { content } = record(record(res.body).data);
        ok(typeof content === 'string');
        const { articles } = record(JSON.parse(content));
        ok(Array.isArray(articles));
        return articles.map((article: unknown) => record(article).id);
      };
      expect(await snapshot()).toEqual(expect.arrayContaining(ids));
      await Promise.all(
        ids.map((id) =>
          http()
            .patch('/api/about-page/cbl/articles/' + id + '/archive')
            .set('Authorization', admin.authorization)
            .send({})
            .expect(200),
        ),
      );
      const after = await snapshot();
      for (const id of ids) expect(after).not.toContain(id);
    } finally {
      await db.cbl_articles.deleteMany({ where: { id: { in: ids } } });
      if (initial)
        await db.about_page_sections.update({ where, data: initial });
      else await db.about_page_sections.deleteMany({ where });
    }
  });

  it('keeps other authors’ drafts out of non-admin lists', async () => {
    const member = await createTestUser(db, 'member');
    try {
      const fields = {
        category: 'article',
        content_html: '<p>Post</p>',
        status: 'draft',
      };
      const title = randomUUID();
      await post('posts')
        .send({ ...fields, title: randomUUID() })
        .expect(201);
      await http()
        .post('/api/posts')
        .set('Authorization', member.authorization)
        .send({ ...fields, title })
        .expect(201);
      const response = await http()
        .get('/api/posts')
        .set('Authorization', member.authorization)
        .expect(200);
      expect(response.body).toMatchObject({ posts: [{ title }] });
    } finally {
      await db.users.delete({ where: { id: member.id } });
    }
  });

  it('persists a PDF batch, metadata, counts and public access across admin sessions', async () => {
    const ids = [randomUUID(), randomUUID()];
    const before = await db.libraryDocument.count({
      where: { status: 'PUBLISHED' },
    });
    const archived = await db.libraryDocument.count({
      where: { status: 'ARCHIVED' },
    });
    for (const id of ids) {
      await post('documents/uploads/' + id)
        .attach('file', pdf, 'paper.pdf')
        .expect(201);
      await http()
        .get('/api/documents/' + id + '/pdf')
        .expect(404);
    }
    await post('documents/publish')
      .send({ documents: [[]] })
      .expect(422);
    expect(
      await db.libraryDocument.count({
        where: { id: { in: ids }, status: 'DRAFT' },
      }),
    ).toBe(2);
    const metadata = {
      title: 'Proceedings',
      type: 'REPORT',
      author: 'PAGE',
      year: 2026,
    };
    await post('documents/publish')
      .send({ documents: ids.map((id) => ({ ...metadata, id })) })
      .expect(201);
    await get('documents/counts').expect(200, {
      libraryCount: before + 2,
      archiveCount: archived,
    });
    const path = '/api/documents/' + ids[0] + '/pdf';
    await http()
      .patch('/api/documents/metadata/' + ids[0])
      .set('Authorization', other.authorization)
      .send({ ...metadata, title: 'Revised' })
      .expect(204);
    const list = await http().get('/api/documents').expect(200);
    expect(list.body).toContainEqual(
      expect.objectContaining({ id: ids[0], title: 'Revised' }),
    );
    await post('documents/archive').send({ ids }).expect(201);
    await get('documents/counts').expect(200, {
      libraryCount: before,
      archiveCount: archived + 2,
    });
    await http().get(path).expect(404);
    await post('documents/restore').send({ ids }).expect(201);
    await get('documents/counts').expect(200, {
      libraryCount: before + 2,
      archiveCount: archived,
    });
    expect((await http().get(path).expect(200)).body).toEqual(pdf);
  });

  it('keeps a cancelled upload out of drafts even when storage finishes late', async () => {
    const id = randomUUID();
    let release!: () => void;
    let started!: (key: string) => void;
    const ready = new Promise<string>((resolve) => {
      started = resolve;
    });
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    uploadLibraryPdf.mockImplementationOnce(async (key, data) => {
      started(key);
      await pending;
      objects.set(key, data);
    });
    const upload = post('documents/uploads/' + id)
      .attach('file', pdf, 'pending.pdf')
      .then((response) => response.status);
    const key = await ready;
    try {
      await http()
        .delete('/api/documents/drafts/' + id)
        .set('Authorization', admin.authorization)
        .expect(204);
    } finally {
      release();
    }
    expect(await upload).toBe(409);
    expect(await db.libraryDocument.findUnique({ where: { id } })).toBeNull();
    expect(objects.has(key)).toBe(false);
  });

  it('does not queue invalid PDFs or failed storage writes', async () => {
    const id = randomUUID();
    const path = 'documents/uploads/' + id;
    await post(path)
      .attach('file', Buffer.from('invalid'), 'fake.pdf')
      .expect(400);
    uploadLibraryPdf.mockImplementationOnce(() => {
      throw new Error('Storage offline');
    });
    await post(path).attach('file', pdf, 'real.pdf').expect(503);
    expect(await db.libraryDocument.findUnique({ where: { id } })).toBeNull();
  });

  it('reloads four chronological replies and the stored attachment after a failed send', async () => {
    const conversation = randomUUID();
    const send = () =>
      post('messages')
        .field('conversation_id', conversation)
        .field('receiver_id', String(other.id));
    for (const text of ['one', 'two', 'three'])
      await send().field('text', text).expect(201);
    await send().attach('attachment', pdf, 'fail.pdf').expect(503);
    await send()
      .field('text', 'four')
      .attach('attachment', pdf, 'paper.pdf')
      .expect(201);
    await get('messages').expect(200);
    const result = await get('messages/' + conversation).expect(200);
    expect(result.body).toMatchObject({
      messages: [
        { text: 'one' },
        { text: 'two' },
        { text: 'three' },
        { text: 'four', attachments: [{ fileName: 'paper.pdf' }] },
      ],
    });
    const saved = await db.messages.findMany({
      where: { conversation_id: conversation },
      include: { message_attachments: true },
      orderBy: { id: 'asc' },
    });
    expect(saved.every((row) => row.created_at)).toBe(true);
    expect(
      objects.get(
        new URL(saved[3].message_attachments[0].file_path).pathname.slice(1),
      ),
    ).toEqual(pdf);
  });

  it('keeps News, pending reviews and the directory consistent after failed and stale decisions', async () => {
    const prefix = randomUUID();
    const create = (status: string, title: string) =>
      db.posts.create({
        data: {
          user_id: admin.id,
          author: 'Test author',
          title: prefix + title,
          category: 'article',
          content_html: '<p>Full submission</p>',
          status,
          published_at: status === 'published' ? new Date() : null,
        },
      });
    await create('draft', 'draft');
    const live = await create('published', 'live');
    const first = await create('pending', 'first');
    const second = await create('pending', 'second');
    const list = async (path: string, signedIn = true) => {
      const res = signedIn ? get(path) : http().get('/api/' + path);
      const { posts } = record((await res.expect(200)).body);
      ok(Array.isArray(posts));
      return posts
        .map(record)
        .filter((row) => String(row.title).startsWith(prefix));
    };
    const queue = () => list('posts?status=pending');
    const directory = () => list('posts');
    const news = (signedIn: boolean) => list('public/posts', signedIn);
    const initial = await queue();
    expect(initial.map((row) => row.id)).toEqual([
      Number(second.id),
      Number(first.id),
    ]);
    const [decline, approve] = initial.map(({ reviewVersion }) => {
      ok(typeof reviewVersion === 'string' && reviewVersion.length > 0);
      return { reviewVersion };
    });
    for (const signedIn of [false, true]) {
      expect((await news(signedIn)).map((row) => row.id)).toEqual([
        Number(live.id),
      ]);
    }
    const rejectPath = 'posts/' + second.id + '/reject';
    await post(rejectPath)
      .send({ ...decline, feedback: ' ' })
      .expect(400);
    expect(await queue()).toEqual(initial);
    await post('posts/' + first.id + '/approve')
      .send(approve)
      .expect(200);
    const feedback = 'Please add sources.';
    await post(rejectPath)
      .send({ ...decline, feedback })
      .expect(200);
    await http()
      .post('/api/posts/' + second.id + '/approve')
      .set('Authorization', other.authorization)
      .send(decline)
      .expect(409);
    await post('posts/' + first.id + '/reject')
      .send({ ...approve, feedback })
      .expect(409);
    expect(await queue()).toEqual([]);
    const saved = await directory();
    expect(saved).toHaveLength(4);
    expect(saved).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: Number(first.id), status: 'published' }),
        expect.objectContaining({
          id: Number(second.id),
          status: 'rejected',
          feedback,
        }),
      ]),
    );
    for (const id of [first.id, second.id]) {
      const activities = await db.user_activities.findMany({
        where: { user_id: admin.id, action: { contains: 'post #' + id + ':' } },
      });
      expect(activities).toHaveLength(1);
    }
    for (const row of saved) {
      const title = String(row.title) + ' edited';
      await http()
        .put('/api/posts/' + String(row.id))
        .set('Authorization', admin.authorization)
        .send({ title, category: 'article', content_html: '<p>Updated</p>' })
        .expect(200);
      const expected = {
        title,
        status: row.status,
        published_at: row.published_at,
      };
      expect(
        (await directory()).find((item) => item.id === row.id),
      ).toMatchObject(expected);
      const path = 'public/posts/' + String(row.id);
      if (row.status === 'published') {
        const res = await get(path).expect(200);
        expect(record(res.body).post).toMatchObject(expected);
      } else {
        await get(path).expect(404);
        await http()
          .get('/api/' + path)
          .expect(404);
      }
    }
    for (const signedIn of [false, true]) {
      expect((await news(signedIn)).map((row) => row.id).sort()).toEqual(
        [Number(live.id), Number(first.id)].sort(),
      );
    }
  });

  it('rolls back partial uploads and persists review, manual publication and content edits', async () => {
    const title = randomUUID();
    const fields = { title, category: 'article', content_html: '<p>Body</p>' };
    const create = (status: string) =>
      post('posts')
        .field(fields)
        .field('status', status)
        .attach('featured_image', image, 'image.png');
    await create('published')
      .attach('supporting_file', pdf, 'fail.pdf')
      .expect(503);
    expect(await db.posts.count({ where: { title } })).toBe(0);
    expect(storage.cloudinary.delete).toHaveBeenCalled();
    const latest = () =>
      db.posts.findFirstOrThrow({ where: { title }, orderBy: { id: 'desc' } });
    await create('draft')
      .field('scheduled_at', '2030-12-01T00:00:00Z')
      .expect(201);
    const draft = await latest();
    expect(draft.created_at).toBeInstanceOf(Date);
    expect(draft.published_at).toBeNull();
    expect(draft.scheduled_at).toBeInstanceOf(Date);
    await post('posts/' + draft.id + '/publish')
      .send({})
      .expect(200);
    await create('pending').expect(201);
    const rejected = await latest();
    await post('posts/' + rejected.id + '/reject')
      .send({ feedback: 'Please revise' })
      .expect(200);
    expect(await latest()).toMatchObject({
      status: 'rejected',
      feedback: 'Please revise',
    });
    await create('pending')
      .attach('supporting_file', pdf, 'support.pdf')
      .expect(201);
    const id = (await latest()).id;
    const path = '/api/public/posts/' + id;
    await http().get(path).expect(404);
    const queue = await get('posts?status=pending').expect(200);
    const { posts } = record(queue.body);
    ok(Array.isArray(posts));
    const version = posts
      .map(record)
      .find((entry) => entry.id === Number(id))?.reviewVersion;
    ok(typeof version === 'string' && version.length > 0);
    await http()
      .put('/api/posts/' + id)
      .set('Authorization', admin.authorization)
      .send({ ...fields, excerpt: 'Updated after review began' })
      .expect(200);
    await post('posts/' + id + '/approve')
      .send({ reviewVersion: version })
      .expect(409);
    await post('posts/' + id + '/approve')
      .send({})
      .expect(200);
    const published = await latest();
    await http()
      .put('/api/posts/' + id)
      .set('Authorization', other.authorization)
      .send({ ...fields, category: 'research' })
      .expect(200);
    expect(await latest()).toMatchObject({
      status: 'published',
      published_at: published.published_at,
      category: 'research',
    });
    const result = await http().get(path).expect(200);
    expect(record(record(result.body).post).attachments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ file_type: 'featured_image' }),
        expect.objectContaining({ file_type: 'supporting' }),
      ]),
    );
    await http()
      .delete('/api/posts/' + id)
      .set('Authorization', admin.authorization)
      .expect(200);
    await http().get(path).expect(404);
    await create('published').expect(201);
    const immediate = await latest();
    expect(immediate.status).toBe('published');
    expect(immediate.published_at).toBeInstanceOf(Date);
  });
});
