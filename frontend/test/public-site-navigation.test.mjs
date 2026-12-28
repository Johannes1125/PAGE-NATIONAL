import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const gateSource = readFileSync(new URL('../app/(landing-page)/components/LandingAccessGate.tsx', import.meta.url), 'utf8');
const gateCode = ts.transpileModule(gateSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function visitPublicSite(payload) {
  const session = new Map();
  if (payload !== undefined) {
    session.set('page_user_payload', payload);
    session.set('page_user_token', 'test-token');
  }
  const redirects = [];
  const exports = {};
  runInNewContext(gateCode, {
    exports,
    console: { error() {} },
    localStorage: {
      getItem: key => session.get(key) ?? null,
      removeItem: key => session.delete(key),
    },
    require(name) {
      if (name === 'react') return { useEffect: effect => effect() };
      if (name === 'next/navigation') return { useRouter: () => ({ replace: path => redirects.push(path) }) };
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  const content = {};
  assert.equal(exports.default({ children: content }), content);
  return { redirects, session };
}

test('admins can browse the public site and keep their dashboard session', () => {
  const payload = JSON.stringify({ role: 'admin' });
  const { redirects, session } = visitPublicSite(payload);
  assert.deepEqual(redirects, []);
  assert.equal(session.get('page_user_payload'), payload);
  assert.equal(session.get('page_user_token'), 'test-token');
});

test('public-site access preserves guest, organization, and member routing', () => {
  assert.deepEqual(visitPublicSite().redirects, []);
  assert.deepEqual(visitPublicSite('{"role":"organization"}').redirects, ['/org-dashboard']);
  assert.deepEqual(visitPublicSite('{"role":"member"}').redirects, ['/member-login']);
});

test('a malformed local session is cleared without redirecting the public site', () => {
  const { redirects, session } = visitPublicSite('{');
  assert.deepEqual(redirects, []);
  assert.equal(session.size, 0);
});
