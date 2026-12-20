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
const messageA = { id: '1', text: 'First real message', createdAt: date, timestamp: 'today', attachments: [] };
const messageB = { ...messageA, id: '2', text: 'Second real message' };
const orgMessage = { ...messageA, id: '3', text: 'Organization history' };
let failing = false;
let completeOldRequest;
let holdAdminHistory = true;
const messagesApi = {
  async list() {
    requests.push('list');
    const summary = { conversationId: 'a', name: 'Admin', role: 'admin', tag: 'admin', subject: 'Subject', lastMessage: 'Summary', timestamp: date };
    return { threads: [summary, { ...summary, conversationId: 'b', name: 'University', role: 'organization', tag: 'organization' }] };
  },
  async history(id) {
    requests.push(id);
    if (id === 'a' && holdAdminHistory) {
      holdAdminHistory = false;
      return new Promise((resolve) => { completeOldRequest = () => resolve({ messages: [messageA, messageB] }); });
    }
    return { messages: id === 'a' ? [messageA, messageB] : [orgMessage] };
  },
  async reply(id, draft) {
    requests.push({ id, draft });
    if (failing) throw new Error('Storage unavailable');
    return { ...messageA, id: '4', text: draft.text, attachments: [
      { id: '1', fileName: draft.attachment.name, filePath: 'https://files.example.org/proof.pdf' },
    ] };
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

test('keeps history and drafts across filter changes, late requests and mobile navigation', async () => {
  await render();
  let root = await render();
  const button = (label) => find(root, ({ type, props }) => type === 'button' && props['aria-label'] === label)[0];
  const tag = (label) => find(root, ({ type, props }) => type === 'button' && props.children?.[0] === label)[0];
  const bubbles = () => find(root, ({ type }) => type === 'article');
  const body = () => find(root, ({ props }) => props.placeholder === 'Type your message...')[0];
  const change = async () => { await render(); root = await render(); };

  tag('Organization').props.onClick();
  await change();
  assert.equal(bubbles().length, 1);
  completeOldRequest();
  await change();
  assert.equal(bubbles().length, 1);
  tag('Admin').props.onClick();
  await change();
  assert.equal(bubbles().length, 2);
  assert.equal(requests.filter((request) => request === 'list').length, 1);

  const attachment = new File(['file contents'], 'proof.pdf');
  find(root, ({ props }) => props.type === 'file')[0].props.onChange({ target: { files: [attachment] } });
  body().props.onChange({ target: { value: 'Reply' } });
  root = await render();
  failing = true;
  const send = () => find(root, ({ type }) => type === 'form')[0].props.onSubmit({ preventDefault() {} });
  await send();
  root = await render();
  assert.equal(body().props.value, 'Reply');
  assert.ok(button('Remove attachment'));
  assert.equal(find(root, ({ props }) => props.role === 'alert')[0].props.children, 'Storage unavailable');
  find(root, ({ props }) => props.type === 'search')[0].props.onChange({ target: { value: 'Summary' } });
  root = await render();
  failing = false;
  await send();
  root = await render();
  assert.equal(await requests.at(-1).draft.attachment.text(), 'file contents');
  assert.equal(bubbles().length, 3);
  assert.equal(find(root, ({ type }) => type === 'a')[0].props.href, 'https://files.example.org/proof.pdf');
  assert.equal(body().props.value, '');

  mobile = true;
  await change();
  assert.equal(bubbles().length, 0);
  const firstConversation = find(root, ({ props }) => props.className?.split(/\s+/).includes('messages-conversation'))[0];
  firstConversation.props.onClick();
  await change();
  assert.equal(bubbles().length, 3);
  button('Back to conversation list').props.onClick();
  await change();
  assert.equal(bubbles().length, 0);
});
