import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { attachmentUrl, mergeMessages } from '../app/admin-dashboard/view-messages/message-history.ts';

const resolver = registerHooks({
  resolve(specifier, context, nextResolve) {
    const fromMessagesApi = context.parentURL?.endsWith('/app/lib/messages-api.ts');
    return nextResolve(fromMessagesApi && specifier === './api-client' ? './api-client.ts' : specifier, context);
  },
});
const { messagesApi } = await import('../app/lib/messages-api.ts');
resolver.deregister();

test('a reply uploads one actual file as multipart and uses the persisted attachment URL', async (t) => {
  const formatted = { id: '3', attachments: [{ id: '10', fileName: 'proof.pdf', filePath: 'https://files.example.org/proof.pdf' }] };
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const request = new Request('https://example.org/api/messages', options);
    assert.match(request.headers.get('Content-Type'), /^multipart\/form-data; boundary=/);
    const body = await request.formData();
    assert.equal(body.get('conversation_id'), 'inquiry');
    assert.equal(body.get('subject'), 'Follow-up');
    assert.equal(body.get('text'), 'Reply');
    const [file] = body.getAll('attachment');
    assert.equal(body.getAll('attachment').length, 1);
    assert.equal(file.name, 'proof.pdf');
    assert.equal(await file.text(), 'file contents');
    return Response.json({ success: true, formatted });
  });
  const draft = { subject: ' Follow-up ', text: ' Reply ', attachment: new File(['file contents'], 'proof.pdf') };
  assert.deepEqual(await messagesApi.reply('inquiry', draft), formatted);
  assert.equal(fetch.mock.callCount(), 1);
});

test('failed reply requests leave the draft and selected File usable for retry', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'Upload unavailable' }, { status: 503 }));
  const attachment = new File(['file contents'], 'proof.pdf');
  const draft = { subject: 'Follow-up', text: 'Reply', attachment };
  await assert.rejects(messagesApi.reply('inquiry', draft), { status: 503, message: 'Upload unavailable' });
  assert.deepEqual(draft, { subject: 'Follow-up', text: 'Reply', attachment });
  assert.equal(await draft.attachment.text(), 'file contents');
});

test('a history request that started before a send keeps the confirmed reply in chronological order', () => {
  const date = '2026-12-20T03:00:00.000Z';
  const legacy = { id: '1', createdAt: null };
  const earlier = { id: '9007199254740992', createdAt: date };
  const reply = { id: '9007199254740993', createdAt: date, status: 'sent' };
  const history = mergeMessages([reply], [earlier, legacy]);
  assert.deepEqual(history, [legacy, earlier, reply]);
  assert.deepEqual(mergeMessages(history, [{ ...reply, status: 'read' }]), [legacy, earlier, { ...reply, status: 'read' }]);
});

test('persisted attachment links support storage URLs and local paths', () => {
  assert.equal(attachmentUrl('https://files.example.org/proof.pdf'), 'https://files.example.org/proof.pdf');
  assert.equal(attachmentUrl('/storage/messages/proof.pdf'), '/storage/messages/proof.pdf');
  assert.equal(attachmentUrl('proof.pdf'), null);
  assert.equal(attachmentUrl('//files.example.org/proof.pdf'), null);
  assert.equal(attachmentUrl('javascript:void(0)'), null);
});
