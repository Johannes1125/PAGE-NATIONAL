import type { PrismaService } from '../prisma/prisma.service';
import { applicationStats } from './application-queue';

describe('Membership application overview', () => {
  it('excludes drafts and counts submitted and under-review applications as pending', async () => {
    const groupBy = jest.fn().mockResolvedValue([
      { status: 'draft', _count: { _all: 61 } },
      { status: 'submitted', _count: { _all: 3 } },
      { status: 'under_review', _count: { _all: 1 } },
      { status: 'approved', _count: { _all: 1 } },
      { status: 'rejected', _count: { _all: 2 } },
    ]);
    const stats = await applicationStats({
      membershipApplication: { groupBy },
    } as unknown as PrismaService);
    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: { not: 'draft' } } }),
    );
    expect(stats).toMatchObject({
      total: 7,
      pending: 4,
      approved: 1,
      rejected: 2,
    });
    expect(Date.parse(stats.refreshedAt)).toBeGreaterThan(0);
  });
});
