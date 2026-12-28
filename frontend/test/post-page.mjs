import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Exercise the page handlers in the Node test runner without starting Next.
export function loadModule(url, modules, fetch = globalThis.fetch) {
  const { outputText } = ts.transpileModule(readFileSync(url, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const exports = {};
  function resolve(name) {
    if (name.endsWith(".module.css")) return { default: {} };
    if (name.endsWith(".css") || name === "lucide-react") return {};
    assert.ok(name in modules, `Unexpected dependency: ${name}`);
    return modules[name];
  }
  new Function("require", "exports", "fetch", "process", "requestAnimationFrame", outputText)(
    resolve, exports, fetch, { env: {} }, () => {},
  );
  return exports;
}

const jsx = (type, props) => ({ type, props });

export function mount(url, modules, render = Page => Page()) {
  const slots = [];
  const pending = [];
  let cursor;
  function useState(initial) {
    const index = cursor++;
    if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
    return [slots[index], update => {
      slots[index] = typeof update === "function" ? update(slots[index]) : update;
    }];
  }
  function useEffect(effect, deps) {
    const [previous, set] = useState();
    if (!previous || !deps || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) {
      pending.push(() => {
        previous?.cleanup?.();
        set({ deps, cleanup: effect() });
      });
    }
  }
  const react = {
    useState, useEffect, useLayoutEffect: useEffect,
    useMemo: compute => compute(),
    useRef: initial => useState({ current: initial })[0],
    useId: () => useState(() => `test-id-${cursor}`)[0],
  };
  const { default: Page } = loadModule(url, {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    ...(typeof modules === "function" ? modules(react) : modules),
  });
  return attachRefs => {
    cursor = 0;
    const tree = render(Page);
    attachRefs?.(tree);
    pending.splice(0).forEach(effect => effect());
    return tree;
  };
}

export function find(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap(child => find(child, predicate));
  if (!tree?.props) return [];
  return [...(predicate(tree) ? [tree] : []), ...find(tree.props.children, predicate)];
}

export function text(tree) {
  if (Array.isArray(tree)) return tree.map(text).join("");
  if (typeof tree === "string" || typeof tree === "number") return String(tree);
  return tree?.props ? text(tree.props.children) : "";
}
