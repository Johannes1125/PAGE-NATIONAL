import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export const applicationQueue = { status: { not: 'draft' } } as const;

export const awaitingReview = {
  status: { in: ['submitted', 'under_review'] },
} satisfies Prisma.MembershipApplicationWhereInput;

export async function applicationStats(prisma: PrismaService) {
  const groups = await prisma.membershipApplication.groupBy({
    by: ['status'],
    where: applicationQueue,
    _count: { _all: true },
  });
  const counts = { pending: 0, approved: 0, rejected: 0, total: 0 };
  for (const { status, _count } of groups) {
    if (status === 'draft') continue;
    const key =
      status === 'submitted' || status === 'under_review' ? 'pending' : status;
    counts[key] += _count._all;
    counts.total += _count._all;
  }
  return { ...counts, refreshedAt: new Date().toISOString() };
}
