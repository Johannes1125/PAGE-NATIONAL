import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { TokenAuthGuard } from '../auth/token-auth.guard';
import { configureHttp } from '../configure-http';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';

describe('PUT /api/posts/:id', () => {
  const actor = { id: 1n, name: 'Admin', role: 'admin' };
  const edit = { title: 'Draft title', category: 'article', content_html: '' };
  const update = jest.fn().mockResolvedValue({ success: true });
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PostsController],
      providers: [{ provide: PostsService, useValue: { update } }],
    })
      .overrideGuard(TokenAuthGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: typeof actor }>().user =
            actor;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication<INestApplication<App>>();
    configureHttp(app);
    await app.init();
  });

  beforeEach(() => {
    update.mockClear();
  });
  afterAll(() => app.close());

  it('passes empty content to the service for JSON edits', async () => {
    await request(app.getHttpServer())
      .put('/api/posts/2')
      .send(edit)
      .expect(200);
    expect(update).toHaveBeenCalledWith(
      2n,
      edit,
      actor,
      expect.any(String),
      undefined,
    );
  });

  it('passes an uploaded featured image and empty content in the same multipart edit', async () => {
    await request(app.getHttpServer())
      .put('/api/posts/2')
      .field(edit)
      .attach('featured_image', Buffer.from('test image'), {
        filename: 'featured.png',
        contentType: 'image/png',
      })
      .expect(200);
    expect(update).toHaveBeenCalledWith(
      2n,
      edit,
      actor,
      expect.any(String),
      expect.objectContaining({
        originalname: 'featured.png',
        mimetype: 'image/png',
      }),
    );
  });
});
