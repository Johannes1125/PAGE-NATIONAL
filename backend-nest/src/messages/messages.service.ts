import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  messages,
  message_attachments,
  Prisma,
  users,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateMessageDto } from './dto/create-message.dto';

export type MessageUser = Pick<users, 'id' | 'name' | 'role'>;

const participantSelect = { id: true, name: true, role: true } as const;
const participants = {
  users_messages_sender_idTousers: { select: participantSelect },
  users_messages_receiver_idTousers: { select: participantSelect },
} as const;

type MessageWithParticipants = Prisma.messagesGetPayload<{
  include: typeof participants;
}>;

const newestFirst: Prisma.messagesOrderByWithRelationInput[] = [
  { created_at: { sort: 'desc', nulls: 'last' } },
  { id: 'desc' },
];

function conversationPartner(
  message: MessageWithParticipants,
  user: MessageUser,
) {
  const sender = message.users_messages_sender_idTousers;
  const receiver = message.users_messages_receiver_idTousers;

  if (sender.id === user.id) return receiver;
  if (receiver?.id === user.id) return sender;
  // Another admin's outgoing reply still belongs to the inquirer's category.
  return sender.role === 'admin' && receiver && receiver.role !== 'admin'
    ? receiver
    : sender;
}

function formatMessage(
  message: messages & { message_attachments: message_attachments[] },
  sender: MessageUser,
  viewer: MessageUser,
) {
  return {
    id: message.id.toString(),
    senderId: message.sender_id.toString(),
    senderName: sender.name,
    senderRole: sender.role,
    isMine: message.sender_id === viewer.id,
    subject: message.subject,
    text: message.text,
    status: message.status,
    createdAt: message.created_at?.toISOString() ?? null,
    timestamp: message.created_at
      ? message.created_at.toLocaleString('en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Asia/Manila',
        })
      : 'Date unavailable',
    attachments: message.message_attachments.map((attachment) => ({
      id: attachment.id.toString(),
      filePath: attachment.file_path,
      fileName: attachment.file_name,
    })),
  };
}

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async index(user: MessageUser) {
    const [latestMessages, unreadMessages] = await Promise.all([
      this.prisma.messages.findMany({
        where: user.role === 'admin' ? {} : this.participation(user),
        distinct: ['conversation_id'],
        orderBy: newestFirst,
        include: participants,
      }),
      this.prisma.messages.findMany({
        where: { receiver_id: user.id, status: 'sent' },
        distinct: ['conversation_id'],
        select: { conversation_id: true },
      }),
    ]);
    const unread = new Set(
      unreadMessages.map(({ conversation_id }) => conversation_id),
    );

    return {
      success: true,
      threads: latestMessages.map((message) => {
        const partner = conversationPartner(message, user);
        const role = partner?.role ?? 'user';
        return {
          conversationId: message.conversation_id,
          name: partner?.name ?? 'General User',
          role,
          subject: message.subject?.trim() || null,
          lastMessage: message.text,
          timestamp: message.created_at?.toISOString() ?? null,
          unread: unread.has(message.conversation_id),
          tag: role === 'admin' || role === 'organization' ? role : 'users',
        };
      }),
    };
  }

  async show(conversationId: string, user: MessageUser) {
    if (user.role !== 'admin')
      await this.requireParticipation(conversationId, user);

    const messages = await this.prisma.messages.findMany({
      where: { conversation_id: conversationId },
      include: {
        users_messages_sender_idTousers: { select: participantSelect },
        message_attachments: { orderBy: { id: 'asc' } },
      },
      orderBy: [{ created_at: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
    });

    const incoming = messages.filter(
      (message) => message.receiver_id === user.id && message.status === 'sent',
    );
    if (incoming.length) {
      await this.prisma.messages.updateMany({
        where: { id: { in: incoming.map(({ id }) => id) }, status: 'sent' },
        data: { status: 'read' },
      });
      for (const message of incoming) message.status = 'read';
    }

    return {
      success: true,
      messages: messages.map((message) =>
        formatMessage(message, message.users_messages_sender_idTousers, user),
      ),
    };
  }

  async store(
    dto: CreateMessageDto,
    file: Express.Multer.File | undefined,
    user: MessageUser,
  ) {
    const conversationId = dto.conversation_id;
    const text = dto.text?.trim() ?? '';
    if (!conversationId.trim())
      throw new BadRequestException('A conversation is required.');
    if (!text && !file)
      throw new BadRequestException('Enter a message or attach a file.');

    const latest = await this.prisma.messages.findFirst({
      where: { conversation_id: conversationId },
      orderBy: newestFirst,
      include: participants,
    });
    if (latest && user.role !== 'admin') {
      await this.requireParticipation(conversationId, user);
    }

    const partner = latest && conversationPartner(latest, user);
    const requestedReceiver = dto.receiver_id ? BigInt(dto.receiver_id) : null;
    if (requestedReceiver && requestedReceiver > 9223372036854775807n) {
      throw new BadRequestException('Invalid receiver ID.');
    }
    if (
      latest &&
      user.role !== 'admin' &&
      requestedReceiver &&
      requestedReceiver !== partner?.id
    ) {
      throw new BadRequestException(
        'The receiver does not match this conversation.',
      );
    }
    const receiverId =
      requestedReceiver ??
      partner?.id ??
      (
        await this.prisma.users.findFirst({
          where: { role: 'admin' },
          orderBy: { id: 'asc' },
          select: { id: true },
        })
      )?.id ??
      null;

    const asset = file
      ? await this.cloudinary.uploadAsset(file, 'chat/attachments')
      : null;
    if (file && !asset) {
      throw new ServiceUnavailableException(
        'Unable to upload the attachment. Try again.',
      );
    }

    const createdAt = new Date();
    const message = await this.prisma.messages
      .create({
        data: {
          conversation_id: conversationId,
          sender_id: user.id,
          receiver_id: receiverId,
          subject: dto.subject?.trim() || null,
          text,
          status: 'sent',
          created_at: createdAt,
          ...(asset &&
            file && {
              message_attachments: {
                create: {
                  file_path: asset.url,
                  file_name: file.originalname,
                  created_at: createdAt,
                },
              },
            }),
        },
        include: { message_attachments: true },
      })
      .catch(async () => {
        if (
          asset &&
          !(await this.cloudinary.delete(asset.publicId, asset.resourceType))
        ) {
          this.logger.warn(
            'Could not clean up the attachment after a failed message write.',
          );
        }
        this.logger.error('Message write failed.');
        throw new ServiceUnavailableException(
          'Unable to save the reply. Try again.',
        );
      });

    return {
      success: true,
      message,
      formatted: formatMessage(message, user, user),
    };
  }

  private participation(user: MessageUser): Prisma.messagesWhereInput {
    return { OR: [{ sender_id: user.id }, { receiver_id: user.id }] };
  }

  private async requireParticipation(
    conversationId: string,
    user: MessageUser,
  ) {
    const participating = await this.prisma.messages.findFirst({
      where: { conversation_id: conversationId, ...this.participation(user) },
      select: { id: true },
    });
    if (!participating) throw new NotFoundException('Conversation not found.');
  }
}
