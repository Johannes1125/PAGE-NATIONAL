import { DashboardService } from './dashboard.service';
import type { PrismaService } from '../prisma/prisma.service';

function setup() {
  const findMany = jest.fn().mockResolvedValue([]);
  const count = jest.fn().mockResolvedValue(0);
  const prisma = {
    user_activities: {
      findMany,
      count,
      groupBy: jest.fn().mockResolvedValue([]),
    },
    posts: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    users: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    membershipApplication: { groupBy: jest.fn().mockResolvedValue([]) },
  };
  return {
    service: new DashboardService(prisma as unknown as PrismaService),
    findMany,
    count,
    prisma,
  };
}

describe('Admin activity', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('filters the database by a Manila calendar day before limiting results', async () => {
    const { service, findMany } = setup();
    const row = {
      id: 2n,
      action: 'Edited a post',
      created_at: new Date('2026-12-19T16:01:00Z'),
    };
    findMany.mockResolvedValueOnce([row, { ...row, id: 1n }]);
    const result = await service.activity('2026-12-20', 1);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          created_at: {
            gte: new Date('2026-12-19T16:00:00Z'),
            lt: new Date('2026-12-20T16:00:00Z'),
          },
        },
        take: 2,
      }),
    );
    expect(result.truncated).toBe(true);
    expect(result.recentActivities).toHaveLength(1);
    expect(result.recentActivities[0].rawDate).toBe(
      row.created_at.toISOString(),
    );
  });

  it('rejects nonexistent dates and preserves unknown event times', async () => {
    const { service, findMany } = setup();
    await expect(service.activity('2026-02-30')).rejects.toThrow(
      'valid calendar date',
    );
    expect(findMany).not.toHaveBeenCalled();
    findMany.mockResolvedValueOnce([{ id: 1n, created_at: null }]);
    expect((await service.activity()).recentActivities[0]).toMatchObject({
      rawDate: null,
      timestamp: 'Not recorded',
    });
  });

  it('uses calendar buckets around midnight and counts only successful logins', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-31T16:10:00Z'));
    const { service, findMany, count, prisma } = setup();
    const rows = [
      { created_at: new Date('2026-12-31T15:59:59Z') },
      { created_at: new Date('2026-12-31T16:00:00Z') },
    ];
    prisma.users.findMany.mockResolvedValueOnce(rows);
    findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(rows);
    count.mockResolvedValueOnce(0).mockResolvedValueOnce(12);
    const result = await service.adminMetrics();
    expect(count).toHaveBeenCalledWith({
      where: { action: 'Logged in successfully.' },
    });
    expect(result.userActivityAnalytics).toMatchObject({
      activeSessions: 0,
      totalSessions: 0,
    });
    expect(result.userActivityAnalytics.heatMapData[5][23]).toBe(1);
    expect(result.userActivityAnalytics.heatMapData[6][0]).toBe(1);
    expect(result.userGrowthAnalytics.periodTrends.yearly.slice(-2)).toEqual([
      { year: '2026', count: 1 },
      { year: '2027', count: 1 },
    ]);
    expect(result.systemAnalytics.securityScore).toBe(75);
  });
});
