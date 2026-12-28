import type { Prisma } from '@prisma/client';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

const admin = { id: 1n };
const account = { id: 2n, name: 'Maria', role: 'member', status: 'active' };

function setup() {
  const tx = {
    users: {
      findUnique: jest.fn().mockResolvedValue(account),
      findUniqueOrThrow: jest.fn().mockResolvedValue(account),
      updateMany: jest
        .fn<Promise<{ count: number }>, [Prisma.usersUpdateManyArgs]>()
        .mockResolvedValue({ count: 1 }),
    },
    user_activities: {
      create: jest.fn<void, [Prisma.user_activitiesCreateArgs]>(),
    },
  };
  const prisma = {
    $transaction: (work: (client: typeof tx) => unknown) => work(tx),
    users: tx.users,
    user_activities: { findMany: jest.fn() },
  };
  const service = new UsersService(prisma as unknown as PrismaService);
  return { service, tx, prisma };
}

describe('User access decisions', () => {
  it('revokes the token and records the target and actor in the same transaction', async () => {
    const { service, tx } = setup();
    await service.deactivate(account.id, admin, '127.0.0.1');
    expect(tx.users.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: account.id, status: 'active', role: 'member' },
      data: { status: 'inactive', api_token_hashed: null },
    });
    const entry = tx.user_activities.create.mock.calls[0][0].data;
    expect(entry.created_at).toBeInstanceOf(Date);
    expect(entry).toMatchObject({
      user_id: admin.id,
      action:
        "Modified user #2 (Maria) attributes: status from 'active' to 'inactive'.",
    });
  });

  it('allows reactivation without restoring a previous token or changing the role', async () => {
    const { service, tx } = setup();
    tx.users.findUnique.mockResolvedValue({ ...account, status: 'inactive' });
    await service.update(
      account.id,
      { status: 'active', expectedStatus: 'inactive' },
      admin,
      '',
    );
    const { where, data } = tx.users.updateMany.mock.calls[0][0];
    expect(where).toEqual({
      id: account.id,
      status: 'inactive',
      role: 'member',
    });
    expect(data.status).toBe('active');
    expect(data.role).toBeUndefined();
    expect(data).not.toHaveProperty('api_token_hashed');
    expect(tx.user_activities.create).toHaveBeenCalledTimes(1);
  });

  it('prevents self-lockout and rejects stale role and status confirmations', async () => {
    const { service, tx } = setup();
    await expect(service.deactivate(admin.id, admin, '')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.update(
        account.id,
        { expectedRole: 'admin', role: 'reviewer' },
        admin,
        '',
      ),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.update(
        account.id,
        { expectedStatus: 'inactive', status: 'active' },
        admin,
        '',
      ),
    ).rejects.toThrow(ConflictException);
    expect(tx.users.updateMany).not.toHaveBeenCalled();
    tx.users.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.update(account.id, { role: 'admin' }, admin, ''),
    ).rejects.toThrow(ConflictException);
    expect(tx.user_activities.create).not.toHaveBeenCalled();
  });

  it('includes changes by other admins in the target account history with absolute dates', async () => {
    const { service, prisma } = setup();
    const timestamp = '2026-12-20T19:30:00.000Z';
    prisma.user_activities.findMany.mockResolvedValue([
      {
        id: 1n,
        users: { name: 'Admin' },
        created_at: new Date(timestamp),
        action: 'Modified user #2 (Maria)',
      },
      {
        id: 2n,
        users: { name: 'Maria' },
        created_at: null,
        action: 'Logged in',
      },
    ]);
    const result = await service.activities(account.id);
    expect(prisma.user_activities.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { user_id: 2n },
            { action: { startsWith: 'Modified user #2 (' } },
            { action: { startsWith: 'Deactivated user account #2 (' } },
          ],
        },
      }),
    );
    expect(result.activities[0]).toMatchObject({ actor: 'Admin', timestamp });
    expect(result.activities[1].timestamp).toBeNull();
  });
});
