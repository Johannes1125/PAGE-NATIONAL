import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ChaptersService } from './chapters.service';
import { CreateChapterDto } from './dto/create-chapter.dto';
import { UpdateChapterDto } from './dto/update-chapter.dto';
import type { PrismaService } from '../prisma/prisma.service';
import type { SupabaseService } from '../supabase/supabase.service';

const publicationTimestamp: unknown = expect.any(Date);
const imageList: unknown = expect.any(Array);
const admin = { id: 1n };
const ip = '127.0.0.1';
const publicationDate = new Date('2025-01-01T00:00:00Z');
const chapterContent: CreateChapterDto = {
  title: 'Metro Manila Chapter',
  short_description: 'Regional Chapter',
  island_group: 'Luzon',
  region: 'NCR',
  overview: 'Regional Chapter overview',
  images: [
    { file_url: 'https://example.com/cover.png', file_name: 'cover.png' },
  ],
  documents: [
    {
      file_url: 'https://example.com/charter.pdf',
      file_name: 'charter.pdf',
      file_type: 'pdf',
    },
  ],
  officers: [],
};

function setup(status = 'draft', published_at: Date | null = null) {
  const existing = {
    ...chapterContent,
    id: 'chapter',
    slug: 'metro-manila-chapter',
    status,
    published_at,
  };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: existing.id }]),
    chapter: {
      create: jest.fn(({ data }: { data: object }) =>
        Promise.resolve({ ...existing, ...data }),
      ),
      findUnique: jest.fn(({ where }: { where: { id?: string } }) =>
        Promise.resolve(where.id ? existing : null),
      ),
      update: jest.fn(({ data }: { data: object }) =>
        Promise.resolve({ ...existing, ...data }),
      ),
    },
    chapterImage: { deleteMany: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx),
    ),
    user_activities: { create: jest.fn() },
  };
  const service = new ChaptersService(
    prisma as unknown as PrismaService,
    {} as SupabaseService,
  );
  return { service, tx, prisma };
}

describe('Regional Chapter publication', () => {
  it('accepts explicit publication intent on create and edit', () => {
    expect(
      validateSync(
        plainToInstance(CreateChapterDto, { ...chapterContent, publish: true }),
      ),
    ).toHaveLength(0);
    expect(
      validateSync(plainToInstance(UpdateChapterDto, { publish: true })),
    ).toHaveLength(0);
    expect(
      validateSync(plainToInstance(UpdateChapterDto, { publish: 'false' })).map(
        (error) => error.property,
      ),
    ).toContain('publish');
  });

  it('creates a Published Chapter with content and its Chapter Publication Date in one transaction', async () => {
    const { service, tx, prisma } = setup();
    await service.create({ ...chapterContent, publish: true }, admin, ip);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.chapter.create.mock.calls[0][0].data).toMatchObject({
      status: 'published',
      published_at: publicationTimestamp,
      images: { create: imageList },
    });
  });

  it('creates a Draft Chapter when no publication is requested', async () => {
    const { service, tx } = setup();
    await service.create(chapterContent, admin, ip);
    expect(tx.chapter.create.mock.calls[0][0].data).toMatchObject({
      status: 'draft',
      published_at: null,
    });
  });

  it.each(['draft', 'archived'])(
    'publishes a %s Chapter in the same write as its content',
    async (status) => {
      const { service, tx, prisma } = setup(status);
      await service.update(
        'chapter',
        { overview: 'Updated', images: chapterContent.images, publish: true },
        admin,
        ip,
      );
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        tx.chapter.findUnique.mock.invocationCallOrder[0],
      );
      expect(tx.chapterImage.deleteMany).toHaveBeenCalledWith({
        where: { chapter_id: 'chapter' },
      });
      expect(tx.chapter.update).toHaveBeenCalledTimes(1);
      expect(tx.chapter.update.mock.calls[0][0].data).toMatchObject({
        overview: 'Updated',
        status: 'published',
        published_at: publicationTimestamp,
        images: { create: imageList },
      });
    },
  );

  it.each(['draft', 'archived', 'published'])(
    'leaves the Chapter status and publication date alone during a %s content save',
    async (status) => {
      const { service, tx } = setup(
        status,
        status === 'published' ? publicationDate : null,
      );
      await service.update('chapter', { overview: 'Updated' }, admin, ip);
      const [args] = tx.chapter.update.mock.calls[0];
      expect(args.data).not.toHaveProperty('status');
      expect(args.data).not.toHaveProperty('published_at');
    },
  );

  it('retains the existing Chapter Publication Date when Save & Publish is repeated', async () => {
    const { service, tx } = setup('published', publicationDate);
    await service.update('chapter', { publish: true }, admin, ip);
    expect(tx.chapter.update.mock.calls[0][0].data).not.toHaveProperty(
      'published_at',
    );
  });

  it('reports failed content and publication together without recording success', async () => {
    const { service, tx, prisma } = setup();
    tx.chapter.update.mockRejectedValueOnce(new Error('write failed'));
    await expect(
      service.update(
        'chapter',
        { overview: 'Updated', publish: true },
        admin,
        ip,
      ),
    ).rejects.toThrow('write failed');
    expect(tx.chapter.update).toHaveBeenCalledTimes(1);
    expect(prisma.user_activities.create).not.toHaveBeenCalled();
  });

  it('still unpublishes through the existing status action and clears the date', async () => {
    const { service, tx } = setup('published', publicationDate);
    await service.updateStatus('chapter', { status: 'draft' }, admin, ip);
    expect(tx.chapter.update).toHaveBeenCalledWith({
      where: { id: 'chapter' },
      data: { status: 'draft', updated_by: admin.id, published_at: null },
    });
  });
});
