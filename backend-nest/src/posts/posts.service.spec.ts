import { PostsService } from './posts.service';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { CloudinaryService } from '../cloudinary/cloudinary.service';

const admin = { id: 1n, name: 'Admin', role: 'admin' };
const request = {
  title: 'Post under review',
  category: 'article',
  content_html: '<h2>Heading</h2><p>Body</p>',
  status: 'published',
};
const file = {
  originalname: 'featured.png',
  mimetype: 'image/png',
} as Express.Multer.File;
const document = {
  originalname: 'supporting.docx',
  mimetype:
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as Express.Multer.File;
const imageAsset = {
  url: 'https://example.test/featured.png',
  publicId: 'featured',
  resourceType: 'image',
};
const documentAsset = {
  url: 'https://example.test/supporting.docx',
  publicId: 'supporting.docx',
  resourceType: 'raw',
};

function setup() {
  const prisma = {
    posts: {
      create: jest.fn(({ data }: Prisma.postsCreateArgs) =>
        Promise.resolve({
          ...data,
          id: 2n,
          post_attachments: data.post_attachments?.create ?? [],
        }),
      ),
      update: jest.fn(({ data }: Prisma.postsUpdateArgs) => {
        const attachments = data.post_attachments?.create;
        return Promise.resolve({
          ...request,
          ...data,
          id: 2n,
          post_attachments: Array.isArray(attachments)
            ? attachments
            : [attachments].filter(Boolean),
        });
      }),
      findUnique: jest
        .fn<Promise<unknown>, [Prisma.postsFindUniqueArgs]>()
        .mockResolvedValue({
          id: 2n,
          ...request,
          created_at: null,
          updated_at: null,
          post_attachments: [],
        }),
      findMany: jest
        .fn<Promise<unknown[]>, [Prisma.postsFindManyArgs]>()
        .mockResolvedValue([]),
    },
    user_activities: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (callback: (transaction: typeof prisma) => unknown) => callback(prisma),
  );
  const storage = {
    uploadAsset: jest.fn().mockResolvedValue(null),
    delete: jest.fn().mockResolvedValue(true),
  };
  const service = new PostsService(
    prisma as unknown as PrismaService,
    storage as unknown as CloudinaryService,
  );
  return { service, prisma, storage };
}

describe('PostsService', () => {
  it('persists image alt text and requests it for public news', async () => {
    const { service, prisma, storage } = setup();
    storage.uploadAsset.mockResolvedValueOnce(imageAsset);
    const { post } = await service.store(
      { ...request, featured_image_alt: '  PAGE officers at the convention  ' },
      admin,
      { featured_image: [file] },
      '',
    );
    expect(post.featured_image_alt).toBe('PAGE officers at the convention');
    await service.indexPublic();
    expect(
      prisma.posts.findMany.mock.calls[0][0].select?.featured_image_alt,
    ).toBe(true);
  });

  it('rejects oversized post images before uploading any files', async () => {
    const { service, storage } = setup();
    const oversized = { ...file, size: 10 * 1024 * 1024 + 1 };
    await expect(
      service.store(request, admin, { featured_image: [oversized] }, ''),
    ).rejects.toThrow('10 MB');
    expect(storage.uploadAsset).not.toHaveBeenCalled();
  });

  it('does not publish or record success when a featured image upload fails', async () => {
    const { service, prisma } = setup();
    await expect(
      service.store(request, admin, { featured_image: [file] }, ''),
    ).rejects.toThrow('featured image');
    expect(prisma.posts.create).not.toHaveBeenCalled();
    expect(prisma.user_activities.create).not.toHaveBeenCalled();
  });

  it.each(['pending', 'published'])(
    'requires a featured image for new admin %s posts',
    async (status) => {
      const { service, prisma, storage } = setup();
      await expect(
        service.store({ ...request, status }, admin, {}, ''),
      ).rejects.toThrow('featured image');
      expect(storage.uploadAsset).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('removes an uploaded image when the supporting file upload fails', async () => {
    const { service, prisma, storage } = setup();
    storage.uploadAsset.mockResolvedValueOnce(imageAsset);
    await expect(
      service.store(
        request,
        admin,
        { featured_image: [file], supporting_file: [document] },
        '',
      ),
    ).rejects.toThrow('supporting file');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(storage.delete).toHaveBeenCalledWith(imageAsset.publicId, 'image');
  });

  it('cleans up every upload with its resource type when a database write fails', async () => {
    const { service, prisma, storage } = setup();
    storage.uploadAsset
      .mockResolvedValueOnce(imageAsset)
      .mockResolvedValueOnce(documentAsset);
    prisma.user_activities.create.mockRejectedValue(
      new Error('Audit insert failed'),
    );
    await expect(
      service.store(
        request,
        admin,
        { featured_image: [file], supporting_file: [document] },
        '',
      ),
    ).rejects.toThrow('Couldn’t save the post');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(storage.delete).toHaveBeenCalledWith(imageAsset.publicId, 'image');
    expect(storage.delete).toHaveBeenCalledWith(documentAsset.publicId, 'raw');
  });

  it('commits formatted content, attachments and dates for a new published post', async () => {
    const { service, prisma, storage } = setup();
    storage.uploadAsset
      .mockResolvedValueOnce(imageAsset)
      .mockResolvedValueOnce(documentAsset);
    const { post } = await service.store(
      request,
      admin,
      { featured_image: [file], supporting_file: [document] },
      '',
    );
    expect(post.content_html).toBe(request.content_html);
    expect(post.created_at).toBeInstanceOf(Date);
    expect(post.created_at).toEqual(post.updated_at);
    expect(post.created_at).toEqual(post.published_at);
    expect(post.attachments).toMatchObject([
      {
        file_name: file.originalname,
        file_path: imageAsset.url,
        file_type: 'featured_image',
        created_at: post.created_at,
      },
      {
        file_name: document.originalname,
        file_path: documentAsset.url,
        file_type: 'supporting',
        created_at: post.created_at,
      },
    ]);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('stores a planned date on a draft without publishing it', async () => {
    const { service } = setup();
    const scheduledDate = '2099-12-20T06:00:00.000Z';
    const { post } = await service.store(
      { ...request, status: 'draft', scheduled_at: scheduledDate },
      admin,
      {},
      '',
    );
    expect(post.status).toBe('draft');
    expect(post.scheduled_at).toEqual(new Date(scheduledDate));
    expect(post.published_at).toBeNull();
  });

  it('keeps organization submissions in review if they request publication', async () => {
    const { service } = setup();
    const { post } = await service.store(
      request,
      { ...admin, role: 'organization' },
      {},
      '',
    );
    expect(post.status).toBe('pending');
    expect(post.published_at).toBeNull();
  });

  it('orders recent submissions newest first with unknown dates last and ties broken by ID', async () => {
    const { service, prisma } = setup();
    await service.index();
    expect(prisma.posts.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { created_at: { sort: 'desc', nulls: 'last' } },
          { id: 'desc' },
        ],
      }),
    );
  });

  it('requires publication for public list and detail and excludes proof of payment', async () => {
    const { service, prisma } = setup();
    prisma.posts.findUnique.mockResolvedValueOnce(null);
    await service.indexPublic();
    await expect(service.showPublic(2n)).rejects.toThrow('Post not found');
    const listQuery: unknown = prisma.posts.findMany.mock.calls[0][0];
    const detailQuery: unknown = prisma.posts.findUnique.mock.calls[0][0];
    expect(listQuery).toMatchObject({
      where: { status: 'published' },
      orderBy: [
        { published_at: { sort: 'desc', nulls: 'last' } },
        { created_at: { sort: 'desc', nulls: 'last' } },
        { id: 'desc' },
      ],
    });
    expect(detailQuery).toMatchObject({
      where: { id: 2n, status: 'published' },
      select: {
        post_attachments: {
          where: { file_type: { in: ['featured_image', 'supporting'] } },
        },
      },
    });
  });

  it.each(['create', 'edit', 'approve'])(
    'blocks an empty rich-text body on %s of a public post',
    async (action) => {
      const { service, prisma, storage } = setup();
      const empty = { ...request, content_html: '<p>&nbsp;<br></p>' };
      storage.uploadAsset.mockResolvedValueOnce(imageAsset);
      if (action === 'approve') {
        prisma.posts.findUnique.mockResolvedValueOnce({
          ...empty,
          id: 2n,
          status: 'pending',
        });
      }
      const result =
        action === 'create'
          ? service.store(empty, admin, { featured_image: [file] }, '')
          : action === 'edit'
            ? service.update(2n, empty, admin, '')
            : service.approve(2n, admin, '');
      await expect(result).rejects.toThrow('post body');
      expect(storage.uploadAsset).not.toHaveBeenCalled();
      expect(prisma.posts.create).not.toHaveBeenCalled();
      expect(prisma.posts.update).not.toHaveBeenCalled();
    },
  );

  it.each(['author', 'attachment'])(
    'requires another review if the %s changed',
    async (field) => {
      const { service, prisma } = setup();
      const pending = {
        ...request,
        id: 2n,
        status: 'pending',
        author: 'PAGE',
        post_attachments: [
          {
            id: 1n,
            file_type: 'featured_image',
            file_name: 'photo',
            file_path: imageAsset.url,
          },
        ],
      };
      prisma.posts.findMany.mockResolvedValueOnce([pending]);
      const { posts } = await service.index('pending');
      expect(posts[0].reviewVersion).toBeDefined();
      prisma.posts.findUnique.mockResolvedValueOnce({
        ...pending,
        ...(field === 'author'
          ? { author: 'New author' }
          : { post_attachments: [] }),
      });
      await expect(
        service.approve(2n, admin, '', posts[0].reviewVersion),
      ).rejects.toThrow('post changed');
      expect(prisma.posts.update).not.toHaveBeenCalled();
    },
  );

  it('accepts an unchanged preview and checks the returned attachments before logging success', async () => {
    const { service, prisma } = setup();
    const pending = {
      ...request,
      id: 2n,
      status: 'pending',
      post_attachments: [],
    };
    prisma.posts.findMany.mockResolvedValueOnce([pending]);
    prisma.posts.findUnique.mockResolvedValue(pending);
    const { posts } = await service.index('pending');
    const version = posts[0].reviewVersion;
    const result = await service.approve(2n, admin, '', version);
    expect(result.post.status).toBe('published');
    prisma.posts.update.mockResolvedValueOnce({
      ...pending,
      status: 'published',
      post_attachments: [
        {
          id: 1n,
          file_path: imageAsset.url,
          file_type: 'featured_image',
          file_name: 'photo',
        },
      ],
    });
    await expect(service.approve(2n, admin, '', version)).rejects.toThrow(
      'post changed',
    );
    expect(prisma.user_activities.create).toHaveBeenCalledTimes(1);
  });

  it('publishes a pending post through approval', async () => {
    const { service, prisma } = setup();
    prisma.posts.findUnique.mockResolvedValueOnce({
      id: 2n,
      status: 'pending',
      content_html: request.content_html,
    });
    const { post } = await service.approve(2n, admin, '');
    expect(post.status).toBe('published');
    expect(post.published_at).toBeInstanceOf(Date);
    expect(prisma.posts.update.mock.calls[0][0].where).toEqual({
      id: 2n,
      status: 'pending',
      content_html: request.content_html,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('keeps a rejected post private and saves trimmed feedback', async () => {
    const { service, prisma } = setup();
    prisma.posts.findUnique.mockResolvedValueOnce({
      id: 2n,
      status: 'pending',
    });
    const { post } = await service.reject(
      2n,
      '  Add more detail.  ',
      admin,
      '',
    );
    expect(post).toMatchObject({
      status: 'rejected',
      published_at: null,
      feedback: 'Add more detail.',
    });
  });

  it('keeps an existing legacy publication date untouched on a content-only edit', async () => {
    const { service, prisma } = setup();
    const { title, category, content_html } = request;
    await service.update(2n, { title, category, content_html }, admin, '');
    const update = prisma.posts.update.mock.calls[0][0];
    expect(update.where).toEqual({ id: 2n, status: 'published' });
    expect(update.data.status).toBeUndefined();
    expect(update.data.published_at).toBeUndefined();
    expect(update.data).not.toHaveProperty('post_attachments');
  });

  it('saves an empty draft with a title change using an ordinary edit', async () => {
    const { service, prisma, storage } = setup();
    prisma.posts.findUnique.mockResolvedValueOnce({ status: 'draft' });
    await service.update(
      2n,
      { title: 'Updated draft', category: 'article', content_html: '' },
      admin,
      '',
    );
    expect(prisma.posts.update.mock.calls[0][0]).toMatchObject({
      where: { id: 2n, status: 'draft' },
      data: { title: 'Updated draft', content_html: '', status: undefined },
    });
    expect(storage.uploadAsset).not.toHaveBeenCalled();
  });

  it('attaches a featured image while keeping an empty post in draft', async () => {
    const { service, prisma, storage } = setup();
    prisma.posts.findUnique.mockResolvedValue({
      status: 'draft',
      post_attachments: [{ id: 5n, file_path: ' ' }],
    });
    storage.uploadAsset.mockResolvedValueOnce(imageAsset);
    const { post } = await service.update(
      2n,
      { title: request.title, category: request.category, content_html: '' },
      admin,
      '',
      file,
    );
    expect(post.attachments).toMatchObject([
      {
        file_name: file.originalname,
        file_path: imageAsset.url,
        file_type: 'featured_image',
      },
    ]);
    expect(storage.uploadAsset).toHaveBeenCalledWith(file, 'posts/featured');
    expect(storage.delete).not.toHaveBeenCalled();
    expect(prisma.posts.update.mock.calls[0][0].data).toMatchObject({
      content_html: '',
      status: undefined,
      published_at: undefined,
      post_attachments: { deleteMany: { id: { in: [5n] } } },
    });
  });

  it('preserves an existing featured image without starting another upload', async () => {
    const { service, prisma, storage } = setup();
    prisma.posts.findUnique.mockResolvedValue({
      status: 'draft',
      post_attachments: [{ id: 5n, file_path: imageAsset.url }],
    });
    const { title, category, content_html } = request;
    await expect(
      service.update(2n, { title, category, content_html }, admin, '', file),
    ).rejects.toThrow('a draft without one');
    expect(storage.uploadAsset).not.toHaveBeenCalled();
    expect(prisma.posts.update).not.toHaveBeenCalled();
  });

  it('removes an uploaded draft image when the audit write fails', async () => {
    const { service, prisma, storage } = setup();
    prisma.posts.findUnique.mockResolvedValue({
      status: 'draft',
      post_attachments: [],
    });
    storage.uploadAsset.mockResolvedValueOnce(imageAsset);
    prisma.user_activities.create.mockRejectedValueOnce(
      new Error('Audit insert failed'),
    );
    const { title, category, content_html } = request;
    await expect(
      service.update(2n, { title, category, content_html }, admin, '', file),
    ).rejects.toThrow('Couldn’t update the post');
    expect(storage.delete).toHaveBeenCalledWith(
      imageAsset.publicId,
      imageAsset.resourceType,
    );
  });

  it('cleans up the uploaded image when another draft edit adds one first', async () => {
    const { service, prisma, storage } = setup();
    prisma.posts.findUnique
      .mockResolvedValueOnce({ status: 'draft', post_attachments: [] })
      .mockResolvedValueOnce({
        status: 'draft',
        post_attachments: [{ file_path: imageAsset.url }],
      });
    storage.uploadAsset.mockResolvedValueOnce(imageAsset);
    const { title, category, content_html } = request;
    await expect(
      service.update(2n, { title, category, content_html }, admin, '', file),
    ).rejects.toThrow('a draft without one');
    expect(prisma.posts.update).not.toHaveBeenCalled();
    expect(storage.delete).toHaveBeenCalledWith(
      imageAsset.publicId,
      imageAsset.resourceType,
    );
  });

  it('allows an admin to publish a dated draft manually', async () => {
    const { service, prisma } = setup();
    prisma.posts.findUnique.mockResolvedValueOnce({
      id: 2n,
      status: 'draft',
      content_html: request.content_html,
      published_at: null,
      post_attachments: [
        { file_type: 'featured_image', file_path: imageAsset.url },
      ],
    });
    const { post } = await service.publish(2n, admin, '');
    expect(post.status).toBe('published');
    expect(post.published_at).toBeInstanceOf(Date);
    const update = prisma.posts.update.mock.calls[0][0];
    expect(update.where).toEqual({
      id: 2n,
      status: 'draft',
      content_html: request.content_html,
    });
    expect(update.data).not.toHaveProperty('scheduled_at');
    expect(update.data).not.toHaveProperty('content_html');
  });

  it('retains a draft without a featured image when publication is attempted', async () => {
    const { service, prisma } = setup();
    prisma.posts.findUnique.mockResolvedValueOnce({
      id: 2n,
      status: 'draft',
      content_html: request.content_html,
      post_attachments: [],
    });
    await expect(service.publish(2n, admin, '')).rejects.toThrow(
      'featured image',
    );
    expect(prisma.posts.update).not.toHaveBeenCalled();
  });

  it.each([
    '',
    '<p><br></p>',
    '<p>&nbsp;&#160;\u200b</p>',
    '<!-- Draft --><style>body { color: red; }</style>',
  ])(
    'keeps a draft private when its body is empty (%j)',
    async (content_html) => {
      const { service, prisma } = setup();
      prisma.posts.findUnique.mockResolvedValueOnce({
        id: 2n,
        status: 'draft',
        content_html,
        post_attachments: [
          { file_type: 'featured_image', file_path: imageAsset.url },
        ],
      });
      await expect(service.publish(2n, admin, '')).rejects.toThrow('post body');
      expect(prisma.posts.update).not.toHaveBeenCalled();
      expect(prisma.user_activities.create).not.toHaveBeenCalled();
    },
  );

  it('keeps the publication date and audit history when a published draft is retried', async () => {
    const { service, prisma } = setup();
    prisma.posts.findUnique.mockResolvedValueOnce({
      id: 2n,
      status: 'published',
    });
    await expect(service.publish(2n, admin, '')).rejects.toThrow('Only drafts');
    expect(prisma.posts.update).not.toHaveBeenCalled();
    expect(prisma.user_activities.create).not.toHaveBeenCalled();
  });

  it.each(['pending', 'draft'])(
    'uses the explicit action to publish a %s post',
    async (status) => {
      const { service, prisma } = setup();
      prisma.posts.findUnique.mockResolvedValueOnce({
        id: 2n,
        status,
      });
      await expect(service.update(2n, request, admin, '')).rejects.toThrow(
        'Use Publish for a draft or Approve for a post under review',
      );
      expect(prisma.posts.update).not.toHaveBeenCalled();
    },
  );
});
