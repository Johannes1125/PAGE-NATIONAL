import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const state = [];
let cursor;
let effects;
let mobile = false;
global.window = { matchMedia: () => ({ matches: mobile }), requestAnimationFrame: (callback) => callback() };
const hooks = {
  useState(initial) {
    const index = cursor++;
    if (!(index in state)) state[index] = initial;
    return [state[index], (update) => {
      state[index] = typeof update === 'function' ? update(state[index]) : update;
    }];
  },
  useRef(initial) { return hooks.useState({ current: initial })[0]; },
  useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot(); },
  useEffect(fn, deps) {
    const [previous, set] = hooks.useState(undefined);
    if (!previous || deps.some((value, index) => value !== previous.deps[index])) {
      effects.push(() => {
        previous?.cleanup?.();
        set({ deps, cleanup: fn() });
      });
    }
  },
};
const node = (type, props) => ({ type, props });
const requests = [];
const date = '2026-12-20T00:00:00.000Z';
const messageA = { id: '1', subject: 'Payment Verification Issue', text: 'First real message', createdAt: date, timestamp: 'today', attachments: [] };
const messageB = { ...messageA, id: '2', text: 'Second real message' };
const orgMessage = { ...messageA, id: '3', subject: ' RE: re: Membership renewal ', text: 'Organization history' };
const userMessage = { ...messageA, id: '4', subject: null, text: 'User history' };
const saved = { a: [messageA, messageB], b: [orgMessage], c: [userMessage] };
let failing = false;
let completeOldRequest;
let holdAdminHistory = true;
const messagesApi = {
  async list() {
    requests.push('list');
    return { threads: [
      { conversationId: 'a', name: 'Admin', role: 'admin' },
      { conversationId: 'b', name: 'University', role: 'organization' },
      { conversationId: 'c', name: 'Member', role: 'users' },
    ].map(({ conversationId, name, role }) => ({
      conversationId, name, role, tag: role, subject: saved[conversationId].at(-1).subject,
      lastMessage: 'Summary', timestamp: date,
    })) };
  },
  async history(id) {
    requests.push(id);
    if (id === 'a' && holdAdminHistory) {
      holdAdminHistory = false;
      return new Promise((resolve) => { completeOldRequest = () => resolve({ messages: [messageA, messageB] }); });
    }
    return { messages: [...saved[id]] };
  },
  async reply(id, draft) {
    requests.push({ id, draft });
    if (failing) throw new Error('Storage unavailable');
    const result = { ...messageA, id: '5', subject: draft.subject, text: draft.text, attachments: draft.attachment
      ? [{ id: '1', fileName: draft.attachment.name, filePath: 'https://files.example.org/proof.pdf' }] : [] };
    saved[id].push(result);
    return result;
  },
};
function load(path) {
  const output = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exportsObject = {};
  new Function('require', 'exports', output)((name) => {
    if (name === 'react') return hooks;
    if (name === 'react/jsx-runtime') return { jsx: node, jsxs: node };
    if (name.endsWith('/messages-api')) return { messagesApi };
    if (name === './message-history') return load('../app/admin-dashboard/view-messages/message-history.ts');
    return {};
  }, exportsObject);
  return exportsObject;
}
const page = load('../app/admin-dashboard/view-messages/page.tsx');

async function render() {
  cursor = 0;
  effects = [];
  const root = page.default();
  for (const effect of effects) effect();
  await new Promise(setImmediate);
  return root;
}

function find(root, predicate) {
  if (Array.isArray(root)) return root.flatMap((child) => find(child, predicate));
  if (!root?.props) return [];
  if (root.type?.name === 'MessageBubble') return find(root.type(root.props), predicate);
  return [...(predicate(root) ? [root] : []), ...find(root.props.children, predicate)];
}

test('binds drafts to conversations through switches, late history, retry and reload', async () => {
  await render();
  let root = await render();
  const button = (label) => find(root, ({ type, props }) => type === 'button' && props['aria-label'] === label)[0];
  const tag = (label) => find(root, ({ type, props }) => type === 'button' && props.children?.[0] === label)[0];
  const bubbles = () => find(root, ({ type }) => type === 'article');
  const body = () => find(root, ({ props }) => props.placeholder === 'Type your message...')[0];
  const subject = () => find(root, ({ type, props }) => type === 'input' && props.maxLength === 255)[0];
  const conversations = () => find(root, ({ type, props }) =>
    type === 'button' && props.className?.split(/\s+/).includes('messages-conversation'));
  const enter = (field, value) => field().props.onChange({ target: { value } });
  const change = async () => { await render(); root = await render(); };

  assert.equal(subject().props.value, 'Re: Payment Verification Issue');
  assert.equal(bubbles().length, 0);
  const attachment = new File(['file contents'], 'proof.pdf');
  find(root, ({ props }) => props.type === 'file')[0].props.onChange({ target: { files: [attachment] } });
  enter(subject, 'Payment receipt follow-up');
  enter(body, 'Reply');
  root = await render();

  conversations()[1].props.onClick();
  await change();
  assert.equal(subject().props.value, 'Re: Membership renewal');
  assert.equal(body().props.value, '');
  assert.equal(button('Remove attachment'), undefined);
  enter(body, 'Organization draft');
  assert.equal(bubbles().length, 1);
  tag('Users').props.onClick();
  await change();
  assert.equal(subject().props.value, 'Re: (No subject)');
  completeOldRequest();
  await change();
  assert.equal(bubbles().length, 1);
  tag('Admin').props.onClick();
  await change();
  assert.equal(bubbles().length, 2);
  assert.equal(subject().props.value, 'Payment receipt follow-up');
  assert.equal(body().props.value, 'Reply');
  assert.ok(button('Remove attachment'));
  assert.equal(requests.filter((request) => request === 'list').length, 1);

  failing = true;
  const send = () => find(root, ({ type }) => type === 'form')[0].props.onSubmit({ preventDefault() {} });
  await send();
  root = await render();
  assert.equal(subject().props.value, 'Payment receipt follow-up');
  assert.equal(body().props.value, 'Reply');
  assert.ok(button('Remove attachment'));
  assert.equal(find(root, ({ props }) => props.role === 'alert')[0].props.children, 'Storage unavailable');
  assert.deepEqual(saved.a, [messageA, messageB]);
  tag('Organization').props.onClick();
  await change();
  assert.equal(body().props.value, 'Organization draft');
  assert.equal(find(root, ({ props }) => props.role === 'alert').length, 0);
  tag('Admin').props.onClick();
  await change();
  find(root, ({ props }) => props.type === 'search')[0].props.onChange({ target: { value: 'Summary' } });
  root = await render();
  failing = false;
  await Promise.all([send(), send()]);
  root = await render();
  assert.deepEqual(requests.filter((request) => typeof request === 'object'), [
    { id: 'a', draft: { subject: 'Payment receipt follow-up', text: 'Reply', attachment } },
    { id: 'a', draft: { subject: 'Payment receipt follow-up', text: 'Reply', attachment } },
  ]);
  assert.equal(await requests.at(-1).draft.attachment.text(), 'file contents');
  assert.equal(bubbles().length, 3);
  assert.equal(find(root, ({ type }) => type === 'a')[0].props.href, 'https://files.example.org/proof.pdf');
  assert.equal(body().props.value, '');
  assert.equal(subject().props.value, 'Re: Payment receipt follow-up');

  state.length = 0;
  await change();
  await change();
  assert.equal(bubbles().length, 3);
  assert.ok(find(root, ({ props }) => props.className === 'message-bubble__subject')
    .some(({ props }) => props.children === 'Payment receipt follow-up'));
  assert.deepEqual(saved.b, [orgMessage]);
  assert.deepEqual(saved.c, [userMessage]);
});

test('the mobile list reopens the conversation with its draft, attachment and send error', async () => {
  state.length = 0;
  mobile = true;
  let root = await render();
  const change = async () => { await render(); root = await render(); };
  const button = (label) => find(root, ({ type, props }) => type === 'button' && props['aria-label'] === label)[0];
  const openFirstConversation = () => find(root, ({ props }) => props.className?.split(/\s+/).includes('messages-conversation'))[0].props.onClick();
  await change();
  assert.equal(find(root, ({ type }) => type === 'form').length, 0);
  openFirstConversation();
  await change();
  assert.equal(find(root, ({ props }) => props['aria-label'] === 'Message history')[0].props.tabIndex, 0);
  const attachment = new File(['file contents'], 'failed-proof.pdf');
  find(root, ({ props }) => props.type === 'file')[0].props.onChange({ target: { files: [attachment] } });
  root = await render();
  failing = true;
  await find(root, ({ type }) => type === 'form')[0].props.onSubmit({ preventDefault() {} });
  root = await render();
  assert.ok(button('Send message'));
  assert.equal(find(root, ({ props }) => props.role === 'alert')[0].props.children, 'Storage unavailable');
  button('Back to conversation list').props.onClick();
  await change();
  assert.equal(find(root, ({ type }) => type === 'form').length, 0);
  openFirstConversation();
  await change();
  assert.ok(button('Remove attachment'));
  assert.equal(find(root, ({ props }) => props.role === 'alert')[0].props.children, 'Storage unavailable');
});
