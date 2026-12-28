import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  CloudinaryService,
  type CloudinaryAsset,
} from '../cloudinary/cloudinary.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { hasPostBodyText } from './post-body';

export type PostActor = { id: bigint; name: string; role: string };

// Post timestamps have second precision, so they cannot identify same-second edits.
function reviewVersion(
  post: Prisma.postsGetPayload<{ include: { post_attachments: true } }>,
) {
  return createHash('sha256')
    .update(
      JSON.stringify([
        post.author,
        post.post_attachments
          .map((file) => [
            String(file.id),
            file.file_type,
            file.file_name,
            file.file_path,
          ])
          .sort(([a], [b]) => a.localeCompare(b)),
        post.title,
        post.category,
        post.content_html,
        post.excerpt,
        post.assigned_members,
        post.featured_image_alt,
      ]),
    )
    .digest('hex');
}

function validateFeaturedImage(
  file: Express.Multer.File | undefined,
  actor: PostActor,
) {
  if (!file) return;
  if (!file.mimetype.startsWith('image/')) {
    throw new BadRequestException(
      'Choose an image file for the featured image.',
    );
  }
  if (
    actor.role === 'admin' &&
    (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype) ||
      file.size === 0 ||
      file.size > 10 * 1024 * 1024)
  ) {
    throw new BadRequestException(
      'Choose a JPG, PNG or WebP image up to 10 MB.',
    );
  }
}

const attachmentFields = {
  featured_image: {
    type: 'featured_image',
    folder: 'posts/featured',
    label: 'featured image',
  },
  proof_of_payment: {
    type: 'proof_of_payment',
    folder: 'posts/payments',
    label: 'proof of payment',
  },
  supporting_file: {
    type: 'supporting',
    folder: 'posts/supporting',
    label: 'supporting file',
  },
};
export type PostFiles = Partial<
  Record<keyof typeof attachmentFields, Express.Multer.File[]>
>;

const publicFields = {
  id: true,
  title: true,
  category: true,
  author: true,
  excerpt: true,
  featured_image_alt: true,
  content_html: true,
  status: true,
  created_at: true,
  published_at: true,
  post_attachments: {
    where: { file_type: { in: ['featured_image', 'supporting'] } },
    select: { id: true, file_name: true, file_type: true, file_path: true },
  },
} satisfies Prisma.postsSelect;

function formatPost<T extends { post_attachments: unknown }>(post: T) {
  const { post_attachments, ...data } = post;
  return { ...data, attachments: post_attachments as T['post_attachments'] };
}

function auditEntry(
  actor: PostActor,
  action: string,
  ipAddress: string,
  date: Date,
) {
  return {
    user_id: actor.id,
    action,
    ip_address: ipAddress,
    created_at: date,
    updated_at: date,
  };
}

function auditTitle(title: string) {
  return Array.from(title).slice(0, 120).join('');
}

function requestedStatus(status: string, actor: PostActor) {
  return status === 'published' && actor.role !== 'admin' ? 'pending' : status;
}

@Injectable()
export class PostsService {
  private readonly logger = new Logger(PostsService.name);

  constructor(
    private prisma: PrismaService,
    private cloudinary: CloudinaryService,
  ) {}

  async index(status?: string, category?: string, authorId?: bigint) {
    const posts = await this.prisma.posts.findMany({
      where: { status, category, user_id: authorId },
      include: { post_attachments: true },
      orderBy: [
        { created_at: { sort: 'desc', nulls: 'last' } },
        { id: 'desc' },
      ],
    });

    return {
      success: true,
      posts: posts.map((post) => ({
        ...formatPost(post),
        ...(post.status === 'pending' && {
          reviewVersion: reviewVersion(post),
        }),
      })),
    };
  }

  async indexPublic(category?: string) {
    const posts = await this.prisma.posts.findMany({
      where: { status: 'published', category },
      select: publicFields,
      orderBy: [
        { published_at: { sort: 'desc', nulls: 'last' } },
        { created_at: { sort: 'desc', nulls: 'last' } },
        { id: 'desc' },
      ],
    });

    return { success: true, posts: posts.map(formatPost) };
  }

  async showPublic(id: bigint) {
    const post = await this.prisma.posts.findUnique({
      where: { id, status: 'published' },
      select: publicFields,
    });
    if (!post) throw new NotFoundException('Post not found.');
    return { success: true, post: formatPost(post) };
  }

  async store(
    dto: CreatePostDto,
    user: PostActor,
    files: PostFiles | undefined,
    ipAddress: string,
  ) {
    const status = requestedStatus(dto.status, user);
    if (status !== 'draft' && !hasPostBodyText(dto.content_html)) {
      throw new BadRequestException('Enter the post body.');
    }
    const featuredImage = files?.featured_image?.[0];
    if (user.role === 'admin' && status !== 'draft' && !featuredImage) {
      throw new BadRequestException('Choose a featured image for the post.');
    }
    validateFeaturedImage(featuredImage, user);
    const supporting = files?.supporting_file?.[0];
    if (
      user.role === 'admin' &&
      supporting &&
      (supporting.size === 0 || supporting.size > 50 * 1024 * 1024)
    ) {
      throw new BadRequestException(
        'Choose a non-empty supporting file up to 50 MB.',
      );
    }
    const uploaded: CloudinaryAsset[] = [];
    const attachments: Prisma.post_attachmentsCreateWithoutPostsInput[] = [];

    try {
      for (const field of Object.keys(
        attachmentFields,
      ) as (keyof PostFiles)[]) {
        const file = files?.[field]?.[0];
        if (!file) continue;

        const { type, folder, label } = attachmentFields[field];
        const asset = await this.cloudinary.uploadAsset(file, folder);
        if (!asset) {
          throw new ServiceUnavailableException(
            `Couldn’t upload the ${label}. Try again.`,
          );
        }
        uploaded.push(asset);
        if (field === 'featured_image' && asset.resourceType !== 'image') {
          throw new BadRequestException('Choose a valid featured image.');
        }
        attachments.push({
          file_path: asset.url,
          file_type: type,
          file_name: file.originalname,
        });
      }

      const now = new Date();
      const post = await this.prisma.$transaction(async (transaction) => {
        const created = await transaction.posts.create({
          data: {
            user_id: user.id,
            title: dto.title,
            category: dto.category,
            author: user.name,
            excerpt: dto.excerpt || null,
            featured_image_alt: featuredImage
              ? dto.featured_image_alt?.trim() || null
              : null,
            content_html: dto.content_html,
            status,
            assigned_members: dto.assigned_members || null,
            scheduled_at:
              status === 'draft' && dto.scheduled_at
                ? new Date(dto.scheduled_at)
                : null,
            published_at: status === 'published' ? now : null,
            created_at: now,
            updated_at: now,
            post_attachments: {
              create: attachments.map((attachment) => ({
                ...attachment,
                created_at: now,
                updated_at: now,
              })),
            },
          },
          include: { post_attachments: true },
        });
        await transaction.user_activities.create({
          data: auditEntry(
            user,
            `Created a new post: '${auditTitle(created.title)}' with status '${created.status}'.`,
            ipAddress,
            now,
          ),
        });
        return created;
      });

      return {
        success: true,
        post: formatPost(post),
        message: 'Post created successfully.',
      };
    } catch (error) {
      await this.removeUploads(uploaded);
      if (error instanceof HttpException) throw error;
      this.logger.error('A post could not be saved.');
      throw new ServiceUnavailableException(
        'Couldn’t save the post. Try again.',
      );
    }
  }

  approve(id: bigint, admin: PostActor, ipAddress: string, version?: string) {
    return this.review(id, admin, ipAddress, null, version);
  }

  async publish(id: bigint, admin: PostActor, ipAddress: string) {
    return this.prisma.$transaction(async (transaction) => {
      const draft = await transaction.posts.findUnique({
        where: { id },
        include: {
          post_attachments: { where: { file_type: 'featured_image' } },
        },
      });
      if (!draft) throw new NotFoundException('Post not found.');
      if (draft.status !== 'draft') {
        throw new BadRequestException(
          'Only drafts can be published with this action.',
        );
      }
      if (!draft.post_attachments.some((image) => image.file_path.trim())) {
        throw new BadRequestException(
          'Add a featured image before publishing this draft.',
        );
      }
      if (!hasPostBodyText(draft.content_html)) {
        throw new BadRequestException(
          'Write the post body before publishing this draft.',
        );
      }

      const now = new Date();
      const post = await this.updatePost(
        transaction,
        // Publish only the body that passed validation.
        { id, status: 'draft', content_html: draft.content_html },
        {
          status: 'published',
          published_at: now,
          updated_at: now,
        },
      );
      await transaction.user_activities.create({
        data: auditEntry(
          admin,
          `Published post #${id}: '${auditTitle(post.title)}'.`,
          ipAddress,
          now,
        ),
      });
      return {
        success: true,
        post: formatPost(post),
        message: 'Draft published successfully.',
      };
    });
  }

  reject(
    id: bigint,
    feedback: unknown,
    admin: PostActor,
    ipAddress: string,
    version?: string,
  ) {
    const note = typeof feedback === 'string' ? feedback.trim() : '';
    if (note.length < 5) {
      throw new BadRequestException(
        'Rejection feedback is required and must be at least 5 characters.',
      );
    }
    return this.review(id, admin, ipAddress, note, version);
  }

  private review(
    id: bigint,
    admin: PostActor,
    ipAddress: string,
    feedback: string | null,
    version?: string,
  ) {
    const approved = feedback === null;
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.posts.findUnique({
        where: { id },
        include: { post_attachments: true },
      });
      if (!existing) throw new NotFoundException('Post not found.');
      if (existing.status !== 'pending') {
        throw new ConflictException(
          'This post is no longer pending. Refresh the queue.',
        );
      }
      if (version !== undefined && reviewVersion(existing) !== version) {
        throw new ConflictException(
          'This post changed. Refresh the queue and review it again.',
        );
      }
      if (approved && !hasPostBodyText(existing.content_html)) {
        throw new BadRequestException('Enter the post body before approval.');
      }

      const now = new Date();
      const post = await this.updatePost(
        transaction,
        {
          id,
          status: 'pending',
          author: existing.author,
          title: existing.title,
          category: existing.category,
          content_html: existing.content_html,
          excerpt: existing.excerpt,
          assigned_members: existing.assigned_members,
          featured_image_alt: existing.featured_image_alt,
        },
        {
          status: approved ? 'published' : 'rejected',
          published_at: approved ? now : null,
          feedback,
          updated_at: now,
        },
      );

      // An image can be added while the review is waiting on the post row.
      if (version !== undefined && reviewVersion(post) !== version) {
        throw new ConflictException(
          'This post changed. Refresh the queue and review it again.',
        );
      }
      const action = approved
        ? `Approved post #${id}: '${auditTitle(post.title)}'.`
        : `Declined post #${id}: '${auditTitle(post.title)}'. Feedback provided.`;
      await transaction.user_activities.create({
        data: auditEntry(admin, action, ipAddress, now),
      });
      return {
        success: true,
        post: formatPost(post),
        message: approved
          ? 'Post approved and published successfully.'
          : 'Post declined. Feedback saved.',
      };
    });
  }

  async update(
    id: bigint,
    dto: UpdatePostDto,
    user: PostActor,
    ipAddress: string,
    featuredImage?: Express.Multer.File,
  ) {
    validateFeaturedImage(featuredImage, user);

    let asset: CloudinaryAsset | null = null;
    try {
      if (featuredImage) {
        await this.validateUpdate(this.prisma, id, dto, user, true);
        asset = await this.cloudinary.uploadAsset(
          featuredImage,
          attachmentFields.featured_image.folder,
        );
        if (!asset) {
          throw new ServiceUnavailableException(
            'Couldn’t upload the featured image. Try again.',
          );
        }
        if (asset.resourceType !== 'image') {
          throw new BadRequestException('Choose a valid featured image.');
        }
      }

      const uploadedImage = asset;
      return await this.prisma.$transaction(
        async (transaction) => {
          const { existingStatus, status, emptyImageIds } =
            await this.validateUpdate(
              transaction,
              id,
              dto,
              user,
              !!uploadedImage,
            );
          const now = new Date();
          const post = await this.updatePost(
            transaction,
            { id, status: existingStatus },
            {
              title: dto.title,
              category: dto.category,
              content_html: dto.content_html,
              excerpt:
                dto.excerpt === undefined ? undefined : dto.excerpt || null,
              featured_image_alt:
                dto.featured_image_alt === undefined
                  ? undefined
                  : dto.featured_image_alt?.trim() || null,
              assigned_members:
                dto.assigned_members === undefined
                  ? undefined
                  : dto.assigned_members || null,
              status,
              published_at:
                status === undefined || status === existingStatus
                  ? undefined
                  : null,
              updated_at: now,
              ...(uploadedImage &&
                featuredImage && {
                  post_attachments: {
                    deleteMany: { id: { in: emptyImageIds } },
                    create: {
                      file_path: uploadedImage.url,
                      file_type: attachmentFields.featured_image.type,
                      file_name: featuredImage.originalname,
                      created_at: now,
                      updated_at: now,
                    },
                  },
                }),
            },
          );
          await transaction.user_activities.create({
            data: auditEntry(
              user,
              `Updated post: '${auditTitle(post.title)}' (ID: ${id}).`,
              ipAddress,
              now,
            ),
          });

          return {
            success: true,
            post: formatPost(post),
            message: 'Post updated successfully.',
          };
        },
        // Concurrent image additions both update the same post row.
        uploadedImage
          ? { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
          : undefined,
      );
    } catch (error) {
      if (asset) await this.removeUploads([asset]);
      if (
        asset &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new BadRequestException(
          'The post has changed. Refresh and try again.',
        );
      }
      if (!asset || error instanceof HttpException) throw error;
      this.logger.error('A post could not be updated.');
      throw new ServiceUnavailableException(
        'Couldn’t update the post. Try again.',
      );
    }
  }

  private async validateUpdate(
    transaction: Prisma.TransactionClient,
    id: bigint,
    dto: UpdatePostDto,
    user: PostActor,
    addingImage: boolean,
  ) {
    const existing = await transaction.posts.findUnique({
      where: { id },
      include: {
        post_attachments: { where: { file_type: 'featured_image' } },
      },
    });
    if (!existing) throw new NotFoundException('Post not found.');
    if (user.role !== 'admin' && existing.user_id !== user.id) {
      throw new ForbiddenException('Unauthorized action.');
    }
    if (
      !dto.status &&
      existing.status === 'published' &&
      user.role !== 'admin'
    ) {
      throw new ForbiddenException(
        'Changes to published posts must be submitted for review.',
      );
    }
    const status = dto.status ? requestedStatus(dto.status, user) : undefined;
    if (status === 'published' && existing.status !== 'published') {
      throw new BadRequestException(
        'Use Publish for a draft or Approve for a post under review.',
      );
    }
    if (
      (existing.status === 'pending' || existing.status === 'rejected') &&
      status === 'draft'
    ) {
      throw new BadRequestException(
        'Send the post for review and approve it before publishing.',
      );
    }
    if (
      (status ?? existing.status) !== 'draft' &&
      !hasPostBodyText(dto.content_html)
    ) {
      throw new BadRequestException('Enter the post body.');
    }
    if (
      addingImage &&
      (existing.status !== 'draft' ||
        existing.post_attachments.some((image) => image.file_path.trim()))
    ) {
      throw new BadRequestException(
        'A featured image can only be added to a draft without one.',
      );
    }
    return {
      existingStatus: existing.status,
      status,
      emptyImageIds: addingImage
        ? existing.post_attachments.map(({ id }) => id)
        : [],
    };
  }

  private async removeUploads(assets: CloudinaryAsset[]) {
    const cleanups = await Promise.allSettled(
      assets.map((asset) =>
        this.cloudinary.delete(asset.publicId, asset.resourceType),
      ),
    );
    if (
      cleanups.some((result) => result.status === 'rejected' || !result.value)
    ) {
      this.logger.warn(
        'Could not remove all uploads from an unsuccessful post save.',
      );
    }
  }

  private async updatePost(
    transaction: Prisma.TransactionClient,
    where: Prisma.postsWhereUniqueInput,
    data: Prisma.postsUpdateInput,
  ) {
    try {
      return await transaction.posts.update({
        where,
        data,
        include: { post_attachments: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new ConflictException(
          'The post has changed. Refresh and try again.',
        );
      }
      throw error;
    }
  }

  async destroy(id: bigint, user: PostActor, ipAddress: string) {
    await this.prisma.$transaction(async (transaction) => {
      const post = await transaction.posts.findUnique({ where: { id } });
      if (!post) throw new NotFoundException('Post not found.');
      if (user.role !== 'admin' && post.user_id !== user.id) {
        throw new ForbiddenException('Unauthorized action.');
      }

      await transaction.posts.delete({ where: { id } });
      await transaction.user_activities.create({
        data: auditEntry(
          user,
          `Deleted post: '${auditTitle(post.title)}' (ID: ${id}).`,
          ipAddress,
          new Date(),
        ),
      });
    });

    return { success: true, message: 'Post deleted successfully.' };
  }
}
