import assert from "node:assert/strict";
import test from "node:test";
import { find, loadModule, text } from "./post-page.mjs";

const sidebarUrl = new URL("../app/admin-dashboard/components/AdminSidebar.tsx", import.meta.url);
const jsx = (type, props) => ({ type, props });

function sidebar({ pathname = "/admin-dashboard", mobile = true, open = false, collapsed = false } = {}) {
  const state = [];
  const effects = [];
  let slot;
  let changed;
  const route = { pathname };
  const useState = (initial) => {
    const index = slot++;
    if (!(index in state)) state[index] = initial;
    return [state[index], (value) => {
      const next = typeof value === "function" ? value(state[index]) : value;
      changed ||= !Object.is(state[index], next);
      state[index] = next;
    }];
  };
  const { default: Sidebar } = loadModule(sidebarUrl, {
    react: {
      useState,
      useRef: (current) => useState({ current })[0],
      useEffect() {},
      useLayoutEffect(effect, dependencies) {
        const [previous, setPrevious] = useState(undefined);
        if (previous && dependencies.every((value, index) => Object.is(value, previous.dependencies[index]))) return;
        effects.push(() => {
          previous?.cleanup?.();
          setPrevious({ dependencies, cleanup: effect() });
        });
      },
      useCallback: (callback) => useState(callback)[0],
      useEffectEvent: (callback) => callback,
    },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-dom": {},
    "next/image": { default: "image" },
    "next/link": { default: "a" },
    "next/navigation": { usePathname: () => route.pathname },
    "./AdminSidebarLayout": { ADMIN_MOBILE_BREAKPOINT_PX: 980 },
    "../../lib/version-updates": { VERSION_UPDATES: [] },
    "../../lib/documents-api": { documentsApi: {} },
    "../../lib/use-document-library": { useDocumentResource: () => ({}) },
  });
  const props = {
    isCollapsed: collapsed,
    isMobileViewport: mobile,
    isMobileNavOpen: open,
    onCloseMobileNav: () => { props.isMobileNavOpen = false; },
    onNavigate: (href) => { route.pathname = href; props.isMobileNavOpen = false; },
  };
  function render(attachRefs) {
    let tree;
    do {
      slot = 0;
      changed = false;
      effects.length = 0;
      tree = Sidebar(props);
    } while (changed);
    attachRefs?.(tree);
    effects.splice(0).forEach((effect) => effect());
    return tree;
  }
  return { render, props, route };
}

const links = (tree) => find(tree, ({ type }) => type === "a");
const groups = (tree) => find(tree, ({ props }) => typeof props.onToggle === "function");
const disclosure = (group) => group.type(group.props);
const button = (tree, name) => find(tree, ({ type, props }) => type === "button" && !props["aria-hidden"] && props["aria-label"] === name)[0];
const hrefs = (nodes) => nodes.map(({ props }) => props.href).sort();

test("the mobile drawer exposes every desktop destination through the same groups", () => {
  const desktop = sidebar({ mobile: false }).render();
  const mobile = sidebar();
  groups(mobile.render()).forEach(({ props }) => props.onToggle());
  const drawer = mobile.render();
  assert.ok(hrefs(links(drawer)).includes("/admin-dashboard/archives"));
  assert.deepEqual(hrefs([...links(drawer), ...groups(drawer).flatMap((group) => links(disclosure(group)))]), hrefs(links(desktop)));
});

test("post destinations use the same labels and routes in desktop and compact navigation", () => {
  const desktop = sidebar({ mobile: false }).render();
  const collapsed = sidebar({ mobile: false, collapsed: true }).render();
  const mobile = sidebar({ open: true });
  groups(mobile.render()).find(({ props }) => props.label === "Website content").props.onToggle();
  const drawer = mobile.render();
  const content = groups(drawer).find(({ props }) => props.label === "Website content");

  const destinations = [
    ["/admin-dashboard/create-new-post", "Create post"],
    ["/admin-dashboard/approve-post", "Approve posts"],
    ["/admin-dashboard/audit-log", "Post directory"],
  ];
  for (const navigation of [links(desktop), links(collapsed), [...links(drawer), ...links(disclosure(content))]]) {
    for (const [href, label] of destinations) {
      const link = navigation.find(({ props }) => props.href === href);
      assert.ok(link, `Missing destination ${href}`);
      assert.equal(link.props["aria-label"] ?? text(link).trim(), label);
    }
  }
});

test("the Documents group discloses the current page and expands when a new child becomes current", () => {
  const mobile = sidebar({ pathname: "/admin-dashboard/documents/library" });
  const documents = () => disclosure(groups(mobile.render()).find(({ props }) => props.label === "Documents"));
  let group = documents();
  assert.equal(button(group, "Documents").props["aria-expanded"], true);
  assert.equal(links(group).find(({ props }) => props["aria-current"] === "page").props.href, mobile.route.pathname);

  button(group, "Documents").props.onClick();
  group = documents();
  const collapsed = button(group, "Documents").props;
  assert.equal(collapsed["aria-expanded"], false);
  assert.equal(find(group, ({ props }) => props.id === collapsed["aria-controls"])[0].props.hidden, true);
  assert.equal(text(find(group, ({ props }) => props.id === collapsed["aria-describedby"])[0]), "Current: Document library");

  mobile.route.pathname = "/admin-dashboard/documents/archive";
  group = documents();
  assert.equal(button(group, "Documents").props["aria-expanded"], true);
  assert.equal(links(group).find(({ props }) => props["aria-current"] === "page").props.href, mobile.route.pathname);
});

test("the drawer cues follow overflow and reopening reveals a new destination without resetting a dismissed drawer", (context) => {
  let resize;
  let focused;
  const originalObserver = globalThis.ResizeObserver;
  context.after(() => {
    if (originalObserver) globalThis.ResizeObserver = originalObserver;
    else delete globalThis.ResizeObserver;
  });
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() {}
  };
  const mobile = sidebar({ open: true });
  const scrollArea = {
    scrollTop: 0, scrollHeight: 800, clientHeight: 200,
    getBoundingClientRect: () => ({ top: 100, bottom: 300 }),
  };
  const nav = {
    querySelector: () => ({ getBoundingClientRect: () => mobile.route.pathname.endsWith("/archives")
      ? { top: 620 - scrollArea.scrollTop, bottom: 664 - scrollArea.scrollTop }
      : { top: 120 - scrollArea.scrollTop, bottom: 164 - scrollArea.scrollTop } }),
  };
  const scroller = (tree) => find(tree, ({ type, props }) => type === "div" && props.ref && props.onScroll)[0];
  const view = () => mobile.render((tree) => {
    const scrollPanel = scroller(tree);
    if (scrollPanel) scrollPanel.props.ref.current = scrollArea;
    find(tree, ({ type }) => type === "nav")[0].props.ref.current = nav;
    button(tree, "Close navigation menu").props.ref.current = { focus: (options) => { focused = options; } };
  });
  const cues = () => find(view(), ({ type, props }) => type === "div" && props["aria-hidden"] && text(props.children).startsWith("More "))
    .filter(({ props }) => props["data-visible"]).map(text);

  view();
  assert.deepEqual(focused, { preventScroll: true });
  resize();
  assert.deepEqual(cues(), ["More below"]);
  scrollArea.scrollTop = 250;
  scroller(view()).props.onScroll();
  assert.deepEqual(cues(), ["More above", "More below"]);
  scrollArea.scrollTop = 600;
  scroller(view()).props.onScroll();
  assert.deepEqual(cues(), ["More above"]);

  const drawer = () => find(view(), ({ props }) => props.id === "admin-sidebar")[0];
  assert.equal(drawer().props["aria-modal"], true);
  drawer().props.onKeyDown({ key: "Escape", preventDefault() {} });
  assert.equal(drawer().props.inert, true);
  mobile.props.isMobileNavOpen = true;
  view();
  assert.equal(scrollArea.scrollTop, 600);

  scrollArea.scrollTop = 0;
  const archives = links(view()).find(({ props }) => props.href === "/admin-dashboard/archives");
  archives.props.onNavigate({ preventDefault: () => assert.fail("Next.js owns navigation") });
  assert.equal(drawer().props.inert, true);
  mobile.props.isMobileNavOpen = true;
  assert.equal(links(view()).find(({ props }) => props["aria-current"] === "page").props.href, archives.props.href);
  assert.equal(scrollArea.scrollTop, 372);

  scrollArea.scrollHeight = scrollArea.clientHeight;
  scrollArea.scrollTop = -5;
  resize();
  assert.deepEqual(cues(), []);
});

test("keyboard focus wraps between the close button and the last visible drawer link", (context) => {
  context.after(() => { delete globalThis.document; });
  globalThis.document = {};
  const { render } = sidebar({ open: true });
  const drawer = find(render(), ({ props }) => props.id === "admin-sidebar")[0];
  assert.equal(links(drawer).at(-1).props["aria-label"], "View public site");

  const control = (hidden = false) => ({
    closest: () => hidden || null,
    focus() { document.activeElement = this; },
  });
  const close = control();
  const publicSite = control();
  const currentTarget = { querySelectorAll: () => [close, control(), publicSite, control(true)] };
  let prevented = 0;
  const keyEvent = { key: "Tab", currentTarget, preventDefault() { prevented++; } };

  close.focus();
  drawer.props.onKeyDown({ ...keyEvent, shiftKey: true });
  assert.equal(document.activeElement, publicSite);
  drawer.props.onKeyDown(keyEvent);
  assert.equal(document.activeElement, close);
  assert.equal(prevented, 2);
});
