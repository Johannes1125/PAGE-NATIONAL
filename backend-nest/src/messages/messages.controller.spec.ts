import { Readable } from 'node:stream';
import { type NestInterceptor, ValidationPipe } from '@nestjs/common';
import { INTERCEPTORS_METADATA } from '@nestjs/common/constants';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { lastValueFrom, of } from 'rxjs';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';

const handler = Object.getOwnPropertyDescriptor(
  MessagesController.prototype,
  'store',
)?.value as object;
const [AttachmentInterceptor] = Reflect.getMetadata(
  INTERCEPTORS_METADATA,
  handler,
) as [new () => NestInterceptor<unknown, unknown>];
const actor = { id: 1n, name: 'Admin', role: 'admin' };

async function runMultipart(form: FormData) {
  const request = new Request('http://local.test/api/messages', {
    method: 'POST',
    body: form,
  });
  const buffer = Buffer.from(await request.arrayBuffer());
  const input = Object.assign(Readable.from([buffer]), {
    headers: {
      'content-type': request.headers.get('content-type'),
      'content-length': String(buffer.length),
    },
    body: {},
    file: undefined as Express.Multer.File | undefined,
  });
  const store = jest.fn<
    unknown,
    [CreateMessageDto, Express.Multer.File | undefined, typeof actor]
  >();
  const controller = new MessagesController({
    store,
  } as unknown as MessagesService);
  const context = new ExecutionContextHost([input, {}]);
  const pipe = new ValidationPipe({ whitelist: true, transform: true });
  const response = new AttachmentInterceptor().intercept(context, {
    handle: () => of(input.body),
  });

  const body = await lastValueFrom(await response);
  const dto = (await pipe.transform(body, {
    type: 'body',
    metatype: CreateMessageDto,
  })) as CreateMessageDto;
  await controller.store(dto, input.file, actor);
  return store;
}

test('passes the uploaded bytes and original filename to the message service', async () => {
  const form = new FormData();
  form.set('conversation_id', 'inquiry');
  form.set('subject', 'Follow-up');
  form.set('attachment', new File(['file contents'], 'proof.pdf'));

  const store = await runMultipart(form);
  const [[dto, file]] = store.mock.calls;
  expect(dto).toMatchObject({
    conversation_id: 'inquiry',
    subject: 'Follow-up',
  });
  expect(file?.originalname).toBe('proof.pdf');
  expect(file?.buffer).toEqual(Buffer.from('file contents'));
});

test('rejects a second attachment in the same reply', async () => {
  const form = new FormData();
  form.set('conversation_id', 'inquiry');
  form.append('attachment', new File(['first attachment'], 'one.pdf'));
  form.append('attachment', new File(['second attachment'], 'two.pdf'));

  await expect(runMultipart(form)).rejects.toMatchObject({ status: 400 });
});
