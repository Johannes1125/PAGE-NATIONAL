import assert from "node:assert/strict";
import test from "node:test";
import * as directory from "../app/admin-dashboard/audit-log/post-directory.ts";
import { mount, find, text } from "./post-page.mjs";

const pageUrl = new URL("../app/admin-dashboard/audit-log/page.tsx", import.meta.url);
function mountDirectory(api) {
  return mount(pageUrl, {
    "goey-toast": { gooeyToast: { success() {} } },
    "../../lib/api-client": { api },
    "../../lib/admin-loader/AdminTypewriterLoader": { default: "DirectoryLoader" },
    "../components/AdminSidebarLayout": { default: "AdminSidebarLayout" },
    "./EditPostDialog": { default: "EditPostDialog" },
    "./post-directory": directory,
  });
}

function byClass(tree, className) {
  return find(tree, ({ props }) => props.className?.split(" ").includes(className));
}

function control(tree, label) {
  const [match] = find(tree, ({ type, props }) =>
    props["aria-label"] === label || (type === "button" && text(props.children).trim() === label),
  );
  assert.ok(match, `Missing control: ${label}`);
  return match.props;
}

const resultCount = (tree) => text(find(tree, ({ props }) => props.role === "status"));
const titles = (tree) => byClass(tree, "audit-target-entity").map(text);
const headings = (tree) => find(tree, ({ type }) => type === "h3").map(text);
const settleRead = () => new Promise(setImmediate);

function fixture(id, status, changes = {}) {
  return {
    id: String(id),
    title: `Post ${id}`,
    author: "Ana Santos",
    category: "research",
    excerpt: null,
    status,
    content_html: "<p>Post body</p>",
    created_at: "2026-12-01T03:00:00Z",
    published_at: status === "published" ? "2026-12-21T05:00:00Z" : null,
    ...changes,
  };
}

test("failed reads hide totals and retry restores the selected search, filters, sort, and page", async () => {
  const posts = Array.from({ length: 6 }, (_, i) => fixture(i + 1, "published", {
    title: `Field report ${i + 1}`,
    published_at: `2026-12-0${i + 1}T05:00:00Z`,
  }));
  posts.push(
    fixture(7, "published", { title: "Field report journal", category: "journal" }),
    fixture(8, "pending", { title: "Field report pending" }),
    fixture(9, "draft"),
    fixture(10, "rejected"),
  );
  const reads = [];
  const render = mountDirectory({
    get(endpoint) {
      assert.equal(endpoint, "/posts");
      return new Promise((resolve, reject) => reads.push({ resolve, reject }));
    },
  });
  function assertCountsHidden(tree) {
    assert.equal(resultCount(tree), "");
    assert.deepEqual(byClass(tree, "audit-stat-value"), []);
    assert.deepEqual(headings(tree), []);
    assert.deepEqual(titles(tree), []);
  }
  let tree = render();
  assertCountsHidden(tree);
  reads[0].resolve({ success: true, posts });
  await settleRead();
  tree = render();
  assert.equal(resultCount(tree), "All posts · 10 of 10 posts");
  assert.deepEqual(byClass(tree, "audit-stat-value").map(text), ["10", "7", "1", "1", "1"]);

  for (const [status, title] of [["Drafts", "Post 9"], ["Pending review", "Field report pending"], ["Declined", "Post 10"]]) {
    control(tree, status).onClick();
    tree = render();
    assert.deepEqual(titles(tree), [title]);
  }
  control(tree, "Published").onClick();
  control(tree, "Search posts").onChange({ target: { value: "field report" } });
  control(tree, "Filter posts by category").onChange({ target: { value: "research" } });
  control(tree, "Sort posts").onChange({ target: { value: "oldest" } });
  tree = render();
  assert.equal(resultCount(tree), "Published · 6 of 10 posts");
  assert.deepEqual(titles(tree), posts.slice(0, 5).map(({ title }) => title));
  control(tree, "Next page").onClick();
  tree = render();
  assert.deepEqual(titles(tree), ["Field report 6"]);

  control(tree, "Refresh").onClick();
  assertCountsHidden(render());
  reads[1].reject(new Error("Service unavailable"));
  await settleRead();
  tree = render();
  assertCountsHidden(tree);
  assert.match(text(find(tree, ({ props }) => props.role === "alert")), /contact your site administrator/i);
  control(tree, "Retry").onClick();
  assertCountsHidden(render());
  reads[2].resolve({ success: false, posts: [] });
  await settleRead();
  tree = render();
  assertCountsHidden(tree);
  assert.equal(control(tree, "Retry").disabled, false);

  control(tree, "Retry").onClick();
  render();
  reads[3].resolve({ success: true, posts: posts.map((post) => post.id === "6"
    ? { ...post, title: "Field report 6 recovered" }
    : post) });
  await settleRead();
  tree = render();
  assert.equal(find(tree, ({ props }) => props.role === "alert").length, 0);
  assert.equal(control(tree, "Search posts").value, "field report");
  assert.equal(control(tree, "Filter posts by category").value, "research");
  assert.equal(control(tree, "Sort posts").value, "oldest");
  assert.equal(control(tree, "Published")["aria-pressed"], true);
  assert.equal(control(tree, "2")["aria-current"], "page");
  assert.equal(resultCount(tree), "Published · 6 of 10 posts");
  assert.deepEqual(titles(tree), ["Field report 6 recovered"]);
});

test("an empty directory and an unmatched search have different empty states", async () => {
  let posts = [fixture(1, "draft")];
  const render = mountDirectory({ get: async () => ({ success: true, posts }) });
  render();
  await settleRead();
  control(render(), "Search posts").onChange({ target: { value: "missing" } });
  let tree = render();
  assert.equal(resultCount(tree), "All posts · 0 of 1 post");
  assert.deepEqual(headings(tree), ["No matching posts"]);

  posts = [];
  control(tree, "Refresh").onClick();
  render();
  await settleRead();
  tree = render();
  assert.equal(resultCount(tree), "All posts · 0 of 0 posts");
  assert.deepEqual(headings(tree), ["No posts yet"]);
});

test("the directory exposes post actions and identifies News in the publish confirmation", async (t) => {
  const prompts = [];
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { confirm(message) { prompts.push(message); return false; } },
  });
  t.after(() => {
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else delete globalThis.window;
  });
  const post = fixture(1, "draft", {
    title: "Field report",
    attachments: [{ file_type: "featured_image", file_path: "https://example.test/featured.png" }],
  });
  const render = mountDirectory({ get: async () => ({ success: true, posts: [post] }) });
  render();
  await settleRead();
  const tree = render();
  const [layout] = find(tree, ({ type }) => type === "AdminSidebarLayout");
  assert.equal(layout.props.title, "Post directory");
  const [table] = find(tree, ({ props }) => props.role === "table");
  assert.equal(table.props["aria-label"], "Post directory");
  assert.deepEqual(find(table, ({ props }) => props.role === "columnheader").map(text),
    ["Date", "Author", "Category", "Post", "Actions"]);
  assert.match(text(find(table, ({ props }) => props.role === "rowheader")), /Field report/);
  assert.equal(control(table, "Edit post “Field report”")["aria-haspopup"], "dialog");
  await control(table, "Delete post “Field report”").onClick();
  await control(table, "Publish post “Field report”").onClick();
  assert.deepEqual(prompts, [
    "Permanently delete the post “Field report”?",
    "Publish the post “Field report” now? It will appear in News on the PAGE website.",
  ]);
  assert.deepEqual(titles(render()), ["Field report"]);
});

test("saving content sends no publication fields and a reload reads the saved record", async () => {
  const posts = ["draft", "pending", "published", "rejected"].map((status, i) => fixture(i + 1, status));
  const stored = new Map(posts.map((post) => [post.id, post]));
  const api = {
    get: async () => ({ success: true, posts: [...stored.values()] }),
    async put(endpoint, body) {
      const id = endpoint.replace(/^\/posts\//, "");
      assert.ok(stored.has(id));
      assert.deepEqual(body, {
        title: `Edited post ${id}`, category: "research", excerpt: "New excerpt", content_html: "<p>Updated body</p>",
      });
      const post = { ...stored.get(id), ...body };
      stored.set(id, post);
      return { success: true, post };
    },
  };
  const render = mountDirectory(api);
  render();
  await settleRead();
  for (const original of posts) {
    const row = byClass(render(), "audit-row").find((candidate) => titles(candidate).includes(original.title));
    control(row, "Edit post").onClick();
    const [dialog] = find(render(), ({ type }) => type === "EditPostDialog");
    await dialog.props.onSave(original.id, {
      ...original,
      title: `Edited post ${original.id}`,
      excerpt: "New excerpt",
      contentHtml: "<p>Updated body</p>",
    });
    assert.ok(titles(render()).includes(`Edited post ${original.id}`));
  }

  const reload = mountDirectory(api);
  reload();
  await settleRead();
  const tree = reload();
  for (const original of posts) {
    const row = byClass(tree, "audit-row").find((candidate) => titles(candidate).includes(`Edited post ${original.id}`));
    control(row, "Edit post").onClick();
    const [dialog] = find(reload(), ({ type }) => type === "EditPostDialog");
    assert.equal(dialog.props.post.content_html, "<p>Updated body</p>");
    assert.equal(dialog.props.post.status, original.status);
    assert.equal(dialog.props.post.published_at, original.published_at);
    dialog.props.onClose();
  }
});
