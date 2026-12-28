import { Logger } from '@nestjs/common';
import type { messages, message_attachments } from '@prisma/client';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesService } from './messages.service';

const admin = { id: 2n, name: 'Inbox Admin', role: 'admin' };
const colleague = { id: 3n, name: 'Another Admin', role: 'admin' };
const partner = { id: 1n, name: 'University', role: 'organization' };
const draft = {
  conversation_id: 'inquiry',
  text: 'Reply',
  subject: 'Follow-up',
};
const file = {
  originalname: 'proof.pdf',
  buffer: Buffer.from('file contents'),
} as Express.Multer.File;
const asset = {
  url: 'https://res.cloudinary.com/test/raw/upload/proof.pdf',
  publicId: 'chat/attachments/proof.pdf',
  resourceType: 'raw',
};
const stored: messages = {
  id: 10n,
  conversation_id: draft.conversation_id,
  sender_id: admin.id,
  receiver_id: partner.id,
  subject: draft.subject,
  text: draft.text,
  status: 'sent',
  created_at: null,
  updated_at: null,
};

function setup() {
  const prisma = {
    messages: {
      create: jest.fn(
        ({
          data,
        }: {
          data: messages & {
            message_attachments?: { create: message_attachments };
          };
        }) =>
          Promise.resolve({
            ...stored,
            ...data,
            message_attachments: data.message_attachments
              ? [{ ...data.message_attachments.create, id: 11n }]
              : [],
          }),
      ),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    users: { findFirst: jest.fn().mockResolvedValue({ id: partner.id }) },
  };
  const cloudinary = {
    uploadAsset: jest.fn().mockResolvedValue(null),
    delete: jest.fn(),
  };
  const service = new MessagesService(
    prisma as unknown as PrismaService,
    cloudinary as unknown as CloudinaryService,
  );
  return { service, prisma, cloudinary };
}

test('persists a new reply timestamp and returns it with the message subject', async () => {
  const { service, prisma } = setup();
  const { formatted } = await service.store(draft, undefined, admin);
  const [{ data }] = prisma.messages.create.mock.calls[0];
  expect(data.created_at).toBeInstanceOf(Date);
  expect(formatted.createdAt).toBe(data.created_at?.toISOString());
  expect(formatted.timestamp).toBeTruthy();
  expect(formatted.subject).toBe(draft.subject);
});

test('a storage failure rejects the reply before creating a message', async () => {
  const { service, prisma } = setup();
  await expect(service.store(draft, file, admin)).rejects.toThrow(
    'Unable to upload the attachment',
  );
  expect(prisma.messages.create).not.toHaveBeenCalled();
});

test('uses one nested write for an attachment-only reply and returns its URL', async () => {
  const { service, prisma, cloudinary } = setup();
  cloudinary.uploadAsset.mockResolvedValue(asset);

  const { formatted } = await service.store(
    { ...draft, text: '' },
    file,
    admin,
  );

  expect(cloudinary.uploadAsset).toHaveBeenCalledWith(file, 'chat/attachments');
  expect(prisma.messages.create).toHaveBeenCalledTimes(1);
  const [{ data }] = prisma.messages.create.mock.calls[0];
  expect(data.message_attachments?.create).toEqual({
    file_path: asset.url,
    file_name: file.originalname,
    created_at: data.created_at,
  });
  expect(formatted.attachments).toEqual([
    { id: '11', fileName: file.originalname, filePath: asset.url },
  ]);
});

test('cleans up the uploaded asset with its resource type if the nested write fails', async () => {
  const { service, prisma, cloudinary } = setup();
  const logger = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
  cloudinary.uploadAsset.mockResolvedValue(asset);
  cloudinary.delete.mockResolvedValue(true);
  prisma.messages.create.mockRejectedValue(new Error('database unavailable'));

  try {
    await expect(service.store(draft, file, admin)).rejects.toThrow(
      'Unable to save the reply',
    );
    expect(cloudinary.delete).toHaveBeenCalledWith(
      asset.publicId,
      asset.resourceType,
    );
  } finally {
    logger.mockRestore();
  }
});

test('uses the Organization as the inbox partner and reply recipient after another admin replied', async () => {
  const { service, prisma } = setup();
  const outgoing = {
    ...stored,
    sender_id: colleague.id,
    users_messages_sender_idTousers: colleague,
    users_messages_receiver_idTousers: partner,
  };
  prisma.messages.findMany
    .mockResolvedValueOnce([outgoing])
    .mockResolvedValueOnce([]);
  prisma.messages.findFirst.mockResolvedValue(outgoing);

  const { threads } = await service.index(admin);
  expect(threads[0]).toMatchObject({ tag: 'organization', name: partner.name });
  await service.store(draft, undefined, admin);
  expect(prisma.messages.create.mock.calls[0][0].data.receiver_id).toBe(
    partner.id,
  );
});

test('returns an absent conversation subject as null for legacy blank subjects', async () => {
  const { service, prisma } = setup();
  prisma.messages.findMany
    .mockResolvedValueOnce([
      {
        ...stored,
        subject: '   ',
        users_messages_sender_idTousers: admin,
        users_messages_receiver_idTousers: partner,
      },
    ])
    .mockResolvedValueOnce([]);

  const { threads } = await service.index(admin);
  expect(threads[0]).toMatchObject({
    conversationId: draft.conversation_id,
    subject: null,
  });
});

test('retries a failed attachment reply with the selected conversation subject and recipient', async () => {
  const { service, prisma, cloudinary } = setup();
  const reply = { ...draft, subject: 'Re: Payment Verification Issue' };
  const incoming = {
    ...stored,
    subject: 'Payment Verification Issue',
    sender_id: partner.id,
    receiver_id: admin.id,
    users_messages_sender_idTousers: partner,
    users_messages_receiver_idTousers: admin,
  };
  const other = {
    ...incoming,
    conversation_id: 'other-inquiry',
    sender_id: colleague.id,
    users_messages_sender_idTousers: colleague,
  };
  prisma.messages.findFirst.mockImplementation(
    ({ where }: { where: { conversation_id: string } }) =>
      Promise.resolve(
        [incoming, other].find(
          (message) => message.conversation_id === where.conversation_id,
        ),
      ),
  );
  cloudinary.uploadAsset
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(asset);

  await expect(service.store(reply, file, admin)).rejects.toThrow(
    'Unable to upload the attachment',
  );
  const { formatted } = await service.store(reply, file, admin);

  expect(prisma.messages.create).toHaveBeenCalledTimes(1);
  expect(prisma.messages.create.mock.calls[0][0].data).toMatchObject({
    conversation_id: reply.conversation_id,
    subject: reply.subject,
    receiver_id: partner.id,
  });
  expect(formatted.subject).toBe(reply.subject);
});

test('blocks a non-admin from opening or replying to a conversation they do not participate in', async () => {
  const { service, prisma, cloudinary } = setup();
  await expect(service.show(draft.conversation_id, partner)).rejects.toThrow(
    'Conversation not found',
  );
  expect(prisma.messages.findMany).not.toHaveBeenCalled();
  prisma.messages.findFirst.mockResolvedValueOnce(stored);
  await expect(service.store(draft, file, partner)).rejects.toThrow(
    'Conversation not found',
  );
  expect(cloudinary.uploadAsset).not.toHaveBeenCalled();
  expect(prisma.messages.create).not.toHaveBeenCalled();
});

test('a non-admin cannot add an unrelated receiver to an existing conversation', async () => {
  const { service, prisma, cloudinary } = setup();
  prisma.messages.findFirst
    .mockResolvedValueOnce({
      ...stored,
      users_messages_sender_idTousers: admin,
      users_messages_receiver_idTousers: partner,
    })
    .mockResolvedValueOnce({ id: stored.id });
  await expect(
    service.store({ ...draft, receiver_id: '3' }, file, partner),
  ).rejects.toThrow('The receiver does not match this conversation');
  expect(cloudinary.uploadAsset).not.toHaveBeenCalled();
});

test('loads a complete, ordered history including legacy timestamps and marks the returned incoming messages read', async () => {
  const { service, prisma } = setup();
  const attachment = {
    id: 11n,
    file_path: asset.url,
    file_name: file.originalname,
  };
  prisma.messages.findMany.mockResolvedValue([
    {
      ...stored,
      id: 9n,
      sender_id: partner.id,
      receiver_id: admin.id,
      users_messages_sender_idTousers: partner,
      message_attachments: [attachment],
    },
    {
      ...stored,
      created_at: new Date('2026-12-20T03:00:00Z'),
      users_messages_sender_idTousers: admin,
      message_attachments: [],
    },
  ]);

  const { messages } = await service.show(draft.conversation_id, admin);

  expect(prisma.messages.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      orderBy: [{ created_at: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
    }),
  );
  expect(prisma.messages.updateMany).toHaveBeenCalledWith({
    where: { id: { in: [9n] }, status: 'sent' },
    data: { status: 'read' },
  });
  expect(messages).toMatchObject([
    {
      id: '9',
      isMine: false,
      status: 'read',
      createdAt: null,
      timestamp: 'Date unavailable',
      attachments: [{ filePath: asset.url }],
    },
    { id: '10', isMine: true, createdAt: '2026-12-20T03:00:00.000Z' },
  ]);
});
