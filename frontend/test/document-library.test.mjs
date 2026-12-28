import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { find, loadModule, mount, text } from "./post-page.mjs";

const libraryPage = new URL("../app/(landing-page)/library/page.tsx", import.meta.url);
const documentsApiFile = new URL("../app/lib/documents-api.ts", import.meta.url);
const resourceHook = new URL("../app/lib/use-document-library.ts", import.meta.url);

const publications = Array.from({ length: 14 }, (_, index) => ({
  id: `f6aebf59-e1af-4cac-b177-bf2017598c${String(index).padStart(2, "0")}`,
  title: `Graduate research ${String(index + 1).padStart(2, "0")}`,
  author: "PAGE National",
  type: index % 2 === 0 ? "RESEARCH_PAPER" : "REPORT",
  year: 2026,
  fileSize: 1024,
  publishedAt: new Date(Date.UTC(2026, 11, 20 - index)).toISOString(),
}));

function mountLibrary(t) {
  const requests = [];
  const focus = [];
  const window = new EventTarget();
  globalThis.window = window;
  t.after(() => { delete globalThis.window; });

  const documentsApi = loadModule(documentsApiFile, { "./api-client": {} }, (url, options) =>
    new Promise(resolve => requests.push({ url, options, resolve })));
  const renderPage = mount(libraryPage, react => ({
    "next/link": { default: "a" },
    "framer-motion": { motion: { article: "article" } },
    "../../lib/documents-api": documentsApi,
    "../../lib/use-document-library": loadModule(resourceHook, { react }),
  }));

  function render() {
    return renderPage(tree => {
      control(tree, "Search publications").props.ref.current = { focus: () => focus.push("Search publications") };
      find(tree, ({ props }) => props.id === "publications-heading")[0].props.ref.current = {
        focus: () => focus.push("Publications"),
      };
    });
  }

  async function respond(response) {
    requests.at(-1).resolve(response);
    await setImmediate();
    return render();
  }

  return { focus, requests, render, respond, refresh: () => window.dispatchEvent(new Event("focus")) };
}

const status = tree => text(find(tree, ({ props }) => props.role === "status")[0]);
const control = (tree, label) => find(tree, ({ props }) => props["aria-label"] === label)[0];
const button = (tree, label) => find(tree, node => node.type === "button" && text(node) === label)[0];
const pdfLinks = tree => find(tree, ({ type, props }) => type === "a" && props.target === "_blank");
const pdfNames = tree => pdfLinks(tree).map(({ props }) => props["aria-label"]);
const change = (tree, label, value) => control(tree, label).props.onChange({ target: { value } });

function assertPendingState(tree, message) {
  assert.match(status(tree), message);
  assert.doesNotMatch(text(tree), /No published documents|No matching publications|\d+ publications?/);
  assert.equal(pdfLinks(tree).length, 0);
  assert.equal(control(tree, "Publication pages"), undefined);
}

test("a successful empty catalogue offers contact even with a search entered", async t => {
  const library = mountLibrary(t);
  const loading = library.render();
  assertPendingState(loading, /Loading publications/);
  change(loading, "Search publications", "graduate research");

  const empty = await library.respond(Response.json([]));
  assert.match(status(empty), /No published documents/);
  assert.doesNotMatch(text(empty), /No matching publications|\d+ publications?/);
  assert.equal(button(empty, "Clear filters"), undefined);
  const [contact] = find(empty, ({ type, props }) => type === "a" && props.href === "/contact");
  assert.equal(text(contact), "Contact PAGE National");
});

test("clear restores search, type, sort, first page, and the original published files", async t => {
  const library = mountLibrary(t);
  library.render();
  let tree = await library.respond(Response.json(publications));
  const originalLinks = pdfNames(tree);
  assert.equal(originalLinks.length, 12);
  assert.match(status(tree), /14 publications\. Page 1 of 2/);
  assert.equal(pdfLinks(tree)[0].props.href, `/api/documents/${publications[0].id}/pdf`);
  assert.equal(originalLinks[0], `Open PDF for ${publications[0].title}`);

  change(tree, "Sort publications", "oldest");
  tree = library.render();
  assert.equal(pdfNames(tree)[0], `Open PDF for ${publications.at(-1).title}`);
  button(tree, "Next").props.onClick();
  tree = library.render();
  assert.match(status(tree), /Page 2 of 2/);
  assert.equal(pdfNames(tree).length, 2);

  change(tree, "Publication type", "Report");
  change(tree, "Search publications", publications[0].title);
  tree = library.render();
  assert.match(status(tree), /No matching publications/);
  assert.doesNotMatch(text(tree), /No published documents/);
  assert.equal(pdfLinks(tree).length, 0);
  assert.equal(control(tree, "Publication pages"), undefined);
  button(tree, "Clear filters").props.onClick();

  tree = library.render();
  assert.equal(control(tree, "Search publications").props.value, "");
  assert.equal(control(tree, "Publication type").props.value, "all");
  assert.equal(control(tree, "Sort publications").props.value, "newest");
  assert.match(status(tree), /Page 1 of 2/);
  assert.equal(button(tree, "Previous").props.disabled, true);
  assert.deepEqual(pdfNames(tree), originalLinks);
  assert.deepEqual(library.focus, ["Search publications"]);
  assert.equal(library.requests.length, 1);
});

test("delayed and failed refreshes hide stale results, while Retry preserves current filters", async t => {
  const library = mountLibrary(t);
  assertPendingState(library.render(), /Loading publications/);
  let tree = await library.respond(Response.json(publications));
  change(tree, "Search publications", "Graduate research");
  change(tree, "Publication type", "Report");
  change(tree, "Sort publications", "oldest");
  tree = library.render();
  const filtered = pdfNames(tree);
  assert.equal(filtered.length, 7);

  library.refresh();
  assertPendingState(library.render(), /Loading publications/);
  tree = await library.respond(new Response(null, { status: 503 }));
  assertPendingState(tree, /Document Library unavailable/);
  button(tree, "Retry").props.onClick();
  assertPendingState(library.render(), /Loading publications/);
  tree = await library.respond(Response.json(null));
  assertPendingState(tree, /Document Library unavailable/);
  button(tree, "Retry").props.onClick();
  assertPendingState(library.render(), /Loading publications/);

  tree = await library.respond(Response.json(publications));
  assert.deepEqual(pdfNames(tree), filtered);
  assert.equal(control(tree, "Search publications").props.value, "Graduate research");
  assert.equal(control(tree, "Publication type").props.value, "Report");
  assert.equal(control(tree, "Sort publications").props.value, "oldest");
  assert.deepEqual(library.focus, ["Publications", "Publications"]);
  assert.deepEqual(library.requests.map(({ url, options }) => [url, options]), Array.from({ length: 4 }, () =>
    ["/api/documents", { cache: "no-store", credentials: "omit" }]));
});
