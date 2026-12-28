import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import * as crypto from 'crypto';

@Injectable()
export class OptionalTokenAuthGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user: { id: bigint; role: string } | null }>();
    const authorization = request.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
      request.user = null;
      return true;
    }

    const token = authorization.substring(7);
    const tokenHashed = crypto.createHash('sha256').update(token).digest('hex');

    try {
      const user = await this.prisma.users.findFirst({
        select: { id: true, role: true },
        where: {
          api_token_hashed: tokenHashed,
          status: 'active',
        },
      });
      request.user = user;
    } catch {
      request.user = null;
    }

    return true;
  }
}
