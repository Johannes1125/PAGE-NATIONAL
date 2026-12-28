import test from "node:test";
import assert from "node:assert/strict";
import { onRouterTransitionStart } from "../instrumentation-client.ts";
import { restorePosition } from "../app/components/navigation/restore-position.ts";
import { mount, text } from "./post-page.mjs";

function browser(t) {
  const view = Object.assign(new EventTarget(), {
    navigation: { currentEntry: { key: "list" } },
    scrollY: 830,
    scrollTo({ top }) { this.scrollY = top; },
    setTimeout, clearTimeout,
  });
  const root = { clientHeight: 576, scrollHeight: 2400 };
  const doc = Object.assign(new EventTarget(), { documentElement: root, body: {} });
  let observer;
  class Element {
    closest() { return this; }
  }
  class HTMLAnchorElement extends Element {
    constructor(href) { super(); this.href = href; }
    hasAttribute() { return false; }
  }
  class ResizeObserver {
    constructor(resize) { this.resize = resize; }
    observe() { observer = this.resize; }
    disconnect() { observer = undefined; }
  }
  const location = new URL("https://page.test/chapters");
  const globals = { window: view, document: doc, location, Element, HTMLAnchorElement, ResizeObserver };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  const click = (target, modifiers = {}) => {
    const event = Object.assign(new Event("click", { cancelable: true }), modifiers);
    Object.defineProperty(event, "target", { value: target });
    return doc.dispatchEvent(event);
  };
  return { view, location, root, click, resize: () => observer?.(), button: new Element(),
    link: path => new HTMLAnchorElement(new URL(path, location).href) };
}

test("a delayed route blocks repeat activation, permits a newer destination and releases on failure or cancellation", t => {
  const { view, location, click, button, link } = browser(t);
  let pending = null;
  const render = mount(new URL("../app/components/navigation/NavigationFeedback.tsx", import.meta.url), react => ({
    react: { ...react, useOptimistic: () => [pending, value => { pending = value; }] },
    "next/navigation": { usePathname: () => location.pathname, useSearchParams: () => location.searchParams },
    "./restore-position": { restorePosition },
  }));
  // React drops an optimistic update on commit or when it abandons the transition.
  function settle(path, key) {
    if (path) {
      location.href = new URL(path, location).href;
      view.navigation.currentEntry.key = key;
    }
    pending = null;
    assert.equal(text(render()), "");
  }
  assert.equal(render().props.role, "status");
  assert(click(button));
  onRouterTransitionStart("/chapters/edit", "push");
  assert.match(text(render()), /Loading page/);
  assert(!click(button));
  assert(!click(link("/chapters/edit")));
  assert(click(link("/chapters/edit"), { ctrlKey: true }));
  assert(click(link("/news")));
  onRouterTransitionStart("/news", "push");
  render();
  assert(!click(link("/news")));
  assert(click(button));
  settle();
  assert(click(link("/news")));
  onRouterTransitionStart("/news", "push");
  render();
  assert.equal(view.scrollY, 830);
  settle("/news", "news");
  assert.equal(view.scrollY, 0);
  onRouterTransitionStart("/chapters", "traverse");
  settle("/chapters", "list");
  assert.equal(view.scrollY, 830);
  onRouterTransitionStart("/membership#requirements", "push");
  settle("/membership#requirements", "anchor");
  assert.equal(view.scrollY, 830);

  location.href = new URL("/admin-dashboard", location).href;
  assert.equal(render(), null);
  onRouterTransitionStart("/admin-dashboard/chapters", "push");
  assert.equal(render(), null);
});

test("restoration waits for a short list to grow and yields to the reader or another route", t => {
  const { view, root, resize } = browser(t);
  root.scrollHeight = 600;
  restorePosition(1000);
  view.scrollY = 24;
  root.scrollHeight = 1800;
  resize();
  assert.equal(view.scrollY, 1000);
  for (const cancel of ["wheel", "touchstart", "pointerdown", "keydown", "route"]) {
    const stop = restorePosition(2000);
    if (cancel === "route") stop();
    else view.dispatchEvent(new Event(cancel));
    view.scrollY = 50;
    resize();
    assert.equal(view.scrollY, 50);
  }
});
