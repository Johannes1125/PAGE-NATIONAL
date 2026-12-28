import { ok } from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { CloudinaryService } from '../src/cloudinary/cloudinary.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import { SupabaseService } from '../src/supabase/supabase.service';

export function mockStorage() {
  return {
    cloudinary: {
      upload: jest
        .fn<Promise<string | null>, [Express.Multer.File, string?]>()
        .mockResolvedValue(null),
      uploadWithPublicId: jest
        .fn<
          Promise<{ imageUrl: string; imagePublicId: string } | null>,
          [Express.Multer.File, string?]
        >()
        .mockResolvedValue(null),
      delete: jest.fn<Promise<boolean>, [string]>().mockResolvedValue(false),
    },
    supabase: {
      upload: jest
        .fn<Promise<string | null>, [Express.Multer.File, string?, string?]>()
        .mockResolvedValue(null),
    },
  };
}

export function httpTestModule(storage = mockStorage()) {
  return Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CloudinaryService)
    .useValue(storage.cloudinary)
    .overrideProvider(SupabaseService)
    .useValue(storage.supabase);
}

export async function createTestUser(
  prisma: PrismaService,
  role: 'admin' | 'member',
) {
  const token = randomUUID();
  const user = await prisma.users.create({
    data: {
      name: `E2E ${role}`,
      email: `e2e-${role}-${token}@example.com`,
      password: 'unused-test-password',
      role,
      status: 'active',
      api_token_hashed: createHash('sha256').update(token).digest('hex'),
    },
    select: { id: true },
  });
  return { id: user.id, authorization: `Bearer ${token}` };
}

export function record(value: unknown): Record<string, unknown> {
  ok(value && typeof value === 'object' && !Array.isArray(value));
  return { ...value };
}

type HttpResponse = { body: unknown };

export function responseData(response: HttpResponse) {
  return record(record(response.body).data);
}

export function responseId(response: HttpResponse) {
  const { id } = responseData(response);
  ok(typeof id === 'string' && id.length > 0);
  return id;
}

export function responseItems(response: HttpResponse) {
  const { data } = record(response.body);
  ok(Array.isArray(data));
  return data.map(record);
}
