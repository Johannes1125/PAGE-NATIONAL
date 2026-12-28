import { NotificationsService } from './notifications.service';
import type { PrismaService } from '../prisma/prisma.service';

it('limits application alerts to the pending queue and places undated posts and accounts last', async () => {
  const empty = { findMany: jest.fn().mockResolvedValue([]) };
  const submittedAt = new Date('2026-12-20T00:00:00Z');
  const prisma = {
    posts: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: 1n, title: 'Pending post', created_at: null },
        ]),
    },
    users: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 2n, role: 'member', created_at: null }]),
    },
    membershipApplication: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'app', status: 'submitted', submittedAt }]),
    },
    messages: empty,
    article_submissions: empty,
    user_activities: empty,
    notification: empty,
  };
  const service = new NotificationsService(prisma as unknown as PrismaService);
  const feed = await service.getNotifications();
  expect(prisma.membershipApplication.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { status: { in: ['submitted', 'under_review'] } },
    }),
  );
  expect(feed).toMatchObject([
    {
      id: 'membership_application:app',
      source: 'applications',
      createdAt: submittedAt.toISOString(),
    },
    { id: 'post_pending:1', createdAt: null },
    { id: 'new_registration:2', createdAt: null },
  ]);
});
