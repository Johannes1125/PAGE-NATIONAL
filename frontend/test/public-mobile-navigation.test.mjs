import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { find, mount, text } from "./post-page.mjs";

const navbar = new URL("../app/(landing-page)/components/Navbar.tsx", import.meta.url);
const chapter = { id: 1, slug: "page-ncr", title: "PAGE NCR", region: "NCR", island_group: "Luzon" };
const get = (tree, predicate) => {
  const [node] = find(tree, predicate);
  assert.ok(node, "Expected navigation element");
  return node;
};
const link = (tree, href) => get(tree, node => node.type === "a" && node.props.href === href);
const links = tree => find(tree, node => node.type === "a").map(node => node.props.href);
const mobileMenu = tree => get(tree, node => node.props["aria-label"] === "Mobile navigation");
const menuToggle = tree => get(tree, node => node.props["aria-label"] === "Toggle menu");
const mobilePanel = tree => get(tree, node => node.props.className === "navbar__mobile-panel");
const disclosure = (tree, label) => get(tree, node => node.type?.name === "MobileDisclosure" && node.props.label === label);
const disclosureButton = component => get(component.type(component.props), node => node.type === "button");

function mountNavbar(t, initialPath = "/") {
  let location = new URL(initialPath, "https://example.test");
  let focused = 0;
  let resize;
  const outside = {};
  const listeners = new Map();
  const scrollListeners = new Map();
  const hint = { hidden: true, get offsetHeight() { return this.hidden ? 0 : 30; }, style: {} };
  const scrollArea = {
    get clientHeight() { return 200 - hint.offsetHeight; },
    scrollHeight: 190,
    scrollTop: 0,
    addEventListener: (event, handler) => scrollListeners.set(event, handler),
    removeEventListener: event => scrollListeners.delete(event),
  };

  const browser = {
    localStorage: { getItem: () => null },
    document: {
      addEventListener: (event, handler) => listeners.set(event, handler),
      removeEventListener: event => listeners.delete(event),
    },
    window: {
      get location() { return location; },
      scrollY: 0,
      addEventListener() {},
      removeEventListener() {},
      requestAnimationFrame(callback) { callback(); return 1; },
      cancelAnimationFrame() {},
      matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }),
    },
    ResizeObserver: class {
      constructor(callback) { resize = callback; }
      observe() {}
      disconnect() { resize = undefined; }
    },
  };
  for (const [key, value] of Object.entries(browser)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key]);
  }

  const render = mount(navbar, {
    "next/image": { default: "img" },
    "next/link": { default: "a" },
    "next/navigation": { usePathname: () => location.pathname, useSearchParams: () => location.searchParams },
    "../../lib/chapters-api": { listPublishedChapters: async () => [chapter] },
  }, Navbar => {
    const child = Navbar().props.children;
    return child.type(child.props);
  });

  const view = () => render(tree => {
    get(tree, node => node.type === "header").props.ref.current = { contains: target => target !== outside };
    menuToggle(tree).props.ref.current = { focus(options) {
      assert.deepEqual(options, { preventScroll: true });
      focused++;
    } };
    mobileMenu(tree).props.ref.current = scrollArea;
    get(tree, node => node.props.className === "navbar__mobile-links").props.ref.current = {};
    get(tree, node => node.props.className === "navbar__mobile-scroll-hint").props.ref.current = hint;
  });

  return {
    view, hint, scrollArea,
    focusCount: () => focused,
    resize: () => resize(),
    scroll: () => scrollListeners.get("scroll")?.(),
    dismissOutside: () => listeners.get("pointerdown")({ target: outside }),
    visit(path) { location = new URL(path, location); },
    open() {
      menuToggle(view()).props.onClick();
      return view();
    },
  };
}

test("mobile disclosures preserve desktop destinations and all Regional Chapter links", async t => {
  const navbar = mountNavbar(t);
  const opened = navbar.open();
  await setImmediate();
  const tree = navbar.view();
  const mobile = mobileMenu(tree);
  assert.equal(mobilePanel(opened).props.hidden, false);
  const desktop = get(tree, node => node.props.className === "navbar__links");

  for (const label of ["About PAGE", "Membership", "Resources", "News", "Events"]) {
    const desktopGroup = get(desktop, node => node.type?.name === "DesktopDisclosure" && node.props.label === label);
    const group = disclosure(mobile, label);
    assert.deepEqual(links(group), links(desktopGroup));
    assert.equal(disclosureButton(group).props["aria-expanded"], false);
  }

  assert.equal(text(link(mobile, "/")), "Home");
  assert.equal(text(link(mobile, "/contact")), "Contact");
  const chapters = disclosure(mobile, "Regional Chapters");
  assert.equal(text(link(chapters, "/chapters")), "All Regional Chapters");
  assert.equal(links(mobile).at(-1), "/contact");
  const desktopChapters = view => get(view, node => node.type?.name === "DesktopDisclosure" && node.props.label === "Chapters");
  for (const island of ["Luzon", "Visayas", "Mindanao"]) {
    const desktopButton = get(desktopChapters(tree), node => node.type === "button" && text(node) === island);
    desktopButton.props.onClick();
    const desktopIslandLinks = links(desktopChapters(navbar.view())).filter(href => href !== "/chapters");
    const group = disclosure(chapters, `${island} Island Group`);
    assert.deepEqual(links(group), desktopIslandLinks);
  }
  assert.ok(link(disclosure(chapters, "Luzon Island Group"), "/chapters/page-ncr"));
});

test("mobile disclosure buttons reflect expanded state and describe the current section", async t => {
  const navbar = mountNavbar(t, "/chapters?region=Western%20Visayas&island=Visayas");
  let menu = mobileMenu(navbar.open());
  const getChapters = () => disclosure(menu, "Regional Chapters");
  let button = disclosureButton(getChapters());
  assert.equal(button.props["aria-expanded"], true);
  assert.equal(text(get(menu, node => node.props.id === button.props["aria-describedby"])), "Current section");

  const visayas = disclosure(getChapters(), "Visayas Island Group");
  assert.equal(disclosureButton(visayas).props["aria-expanded"], true);
  assert.equal(link(visayas, "/chapters?island=Visayas&region=Western%20Visayas").props["aria-current"], "page");
  assert.equal(link(visayas, "/chapters?island=Visayas").props["aria-current"], undefined);

  button.props.onClick();
  menu = mobileMenu(navbar.view());
  const collapsed = getChapters();
  button = disclosureButton(collapsed);
  assert.equal(button.props["aria-expanded"], false);
  assert.equal(get(collapsed.type(collapsed.props), node => node.props.id === button.props["aria-controls"]).props.hidden, true);
  button.props.onClick();
  menu = mobileMenu(navbar.view());
  assert.equal(disclosureButton(getChapters()).props["aria-expanded"], true);

  await setImmediate();
  navbar.visit("/chapters/page-ncr");
  navbar.view();
  menu = mobileMenu(navbar.open());
  const luzon = disclosure(getChapters(), "Luzon Island Group");
  assert.equal(disclosureButton(luzon).props["aria-expanded"], true);
  assert.equal(link(luzon, "/chapters/page-ncr").props["aria-current"], "page");
});

test("Escape and link activation return focus while outside dismissal leaves it alone", t => {
  const navbar = mountNavbar(t, "/membership#requirements");
  let tree = navbar.open();
  const menu = mobileMenu(tree);
  assert.deepEqual(find(menu, node => node.props["aria-current"] === "page").map(node => node.props.href), ["/membership#requirements"]);

  const events = disclosure(menu, "Events");
  disclosureButton(events).props.onClick();
  get(tree, node => node.type === "header").props.onKeyDown({ key: "Escape", stopPropagation() {} });
  assert.equal(menuToggle(navbar.view()).props["aria-expanded"], false);
  assert.equal(navbar.focusCount(), 1);
  tree = navbar.open();
  const reopened = disclosure(mobileMenu(tree), "Events");
  assert.equal(disclosureButton(reopened).props["aria-expanded"], true);
  link(reopened, "/convention").props.onNavigate();
  assert.equal(mobilePanel(navbar.view()).props.hidden, true);
  assert.equal(navbar.focusCount(), 2);

  navbar.open();
  navbar.dismissOutside();
  assert.equal(mobilePanel(navbar.view()).props.hidden, true);
  assert.equal(navbar.focusCount(), 2);
});

test("the scroll cue tracks overflow and the menu reopens at the top", t => {
  const navbar = mountNavbar(t);
  navbar.open();
  navbar.resize();
  assert.equal(navbar.hint.hidden, true);
  navbar.scrollArea.scrollHeight = 400;
  navbar.resize();
  assert.equal(navbar.hint.hidden, false);
  assert.equal(navbar.hint.style.visibility, "visible");
  navbar.scrollArea.scrollTop = navbar.scrollArea.scrollHeight - navbar.scrollArea.clientHeight;
  navbar.scroll();
  assert.equal(navbar.hint.style.visibility, "hidden");
  navbar.dismissOutside();
  navbar.view();
  assert.equal(navbar.hint.hidden, true);
  navbar.open();
  navbar.resize();
  assert.equal(navbar.scrollArea.scrollTop, 0);
  assert.equal(navbar.hint.style.visibility, "visible");
});
