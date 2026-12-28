import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';

const directoryFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  university: true,
  position: true,
  created_at: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  private diffForHumans(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHr / 24);

    if (diffSec < 60) return 'just now';
    if (diffMin < 60) return `${diffMin} minute${diffMin > 1 ? 's' : ''} ago`;
    if (diffHr < 24) return `${diffHr} hour${diffHr > 1 ? 's' : ''} ago`;
    if (diffDays < 30) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;

    return date.toLocaleDateString();
  }

  async index(adminId: bigint) {
    const users = await this.prisma.users.findMany({
      select: directoryFields,
      orderBy: [
        { created_at: { sort: 'desc', nulls: 'last' } },
        { id: 'desc' },
      ],
    });

    return {
      success: true,
      users: users.map((user) => ({
        ...user,
        isCurrentUser: user.id === adminId,
      })),
    };
  }

  async update(
    id: bigint,
    dto: UpdateUserDto,
    admin: { id: bigint },
    ipAddress: string,
  ) {
    const { role, status, university, position, expectedRole, expectedStatus } =
      dto;
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.users.findUnique({
        where: { id },
        select: directoryFields,
      });
      if (!user) throw new NotFoundException('User not found.');

      if (
        (expectedRole && expectedRole !== user.role) ||
        (expectedStatus && expectedStatus !== user.status)
      ) {
        throw new ConflictException(
          'Account changed. Refresh the directory and review it again.',
        );
      }
      const changes: string[] = [];
      if (role && role !== user.role)
        changes.push(`role from '${user.role}' to '${role}'`);
      if (status && status !== user.status)
        changes.push(`status from '${user.status}' to '${status}'`);
      if (admin.id === id && changes.length) {
        throw new ForbiddenException(
          'Another administrator must change your own access.',
        );
      }

      const now = new Date();
      const result = await tx.users.updateMany({
        where: { id, role: user.role, status: user.status },
        data: {
          role,
          status,
          university,
          position,
          updated_at: now,
          ...(status === 'inactive' && { api_token_hashed: null }),
        },
      });
      if (!result.count) {
        throw new ConflictException(
          'Account changed. Refresh the directory and review it again.',
        );
      }
      if (changes.length) {
        const name = Array.from(user.name).slice(0, 100).join('');
        await tx.user_activities.create({
          data: {
            user_id: admin.id,
            action: `Modified user #${id} (${name}) attributes: ${changes.join(', ')}.`,
            ip_address: ipAddress,
            created_at: now,
          },
        });
      }
      const updated = await tx.users.findUniqueOrThrow({
        where: { id },
        select: directoryFields,
      });
      return {
        success: true,
        user: updated,
        message: 'User account updated successfully.',
      };
    });
  }

  async deactivate(id: bigint, admin: { id: bigint }, ipAddress: string) {
    const { user } = await this.update(
      id,
      { status: 'inactive' },
      admin,
      ipAddress,
    );
    return {
      success: true,
      message: `User ${user.name} has been deactivated successfully.`,
    };
  }

  async activities(id: bigint) {
    const user = await this.prisma.users.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const activitiesRaw = await this.prisma.user_activities.findMany({
      // Older events identify the target in the action and the actor in user_id.
      where: {
        OR: [
          { user_id: id },
          { action: { startsWith: `Modified user #${id} (` } },
          { action: { startsWith: `Deactivated user account #${id} (` } },
        ],
      },
      include: { users: { select: { name: true } } },
      orderBy: [
        { created_at: { sort: 'desc', nulls: 'last' } },
        { id: 'desc' },
      ],
    });

    const activities = activitiesRaw.map((act) => ({
      id: act.id,
      action: act.action,
      ipAddress: act.ip_address,
      actor: act.users.name,
      timestamp: act.created_at?.toISOString() ?? null,
      timeDiff: act.created_at
        ? this.diffForHumans(act.created_at)
        : 'some time ago',
    }));

    return {
      success: true,
      userName: user.name,
      activities,
    };
  }
}
