import assert from 'node:assert/strict';
import test from 'node:test';
import { api } from '../app/lib/api-client.ts';

test('JSON requests use the configured API base and serialize the payload', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true }));
  const result = await api.patch('/example', { title: 'Updated' });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, (process.env.NEXT_PUBLIC_API_URL || '/api') + '/example');
  assert.equal(options.method, 'PATCH');
  assert.equal(options.headers['Content-Type'], 'application/json');
  assert.equal(options.body, '{"title":"Updated"}');
  assert.deepEqual(result, { success: true });
});

test('multipart requests let fetch set the boundary and accept an empty response', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
  const form = new FormData();
  form.append('name', 'Document');
  assert.equal(await api.postMultipart('/documents', form), undefined);
  const [, options] = fetch.mock.calls[0].arguments;
  assert.equal(options.method, 'POST');
  assert.equal(options.headers['Content-Type'], undefined);
  assert.equal(options.body, form);
});

test('validation errors preserve the status and field messages', async t => {
  const errors = { title: ['Title is required'] };
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ message: 'Validation error', errors }, { status: 422 }));
  await assert.rejects(api.post('/example', {}), { message: 'Validation error', status: 422, errors });
});
