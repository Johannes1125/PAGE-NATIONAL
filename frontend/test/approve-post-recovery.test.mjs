import assert from "node:assert/strict";
import test from "node:test";
import { api } from "../app/lib/api-client.ts";
import { mount, find as findAll, text as visibleText } from "./post-page.mjs";

const source = new URL("../app/admin-dashboard/approve-post/page.tsx", import.meta.url);

function mountPage(t, read, decide = () => assert.fail("Unexpected decision request")) {
  const dialog = {
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
  };
  const successes = [];
  const renderPage = mount(source, {
    "../admin-dates": { adminDate: () => "Dec 20, 2026" },
    "../../lib/api-client": { api },
    "goey-toast": { gooeyToast: { success: (message) => successes.push(message) } },
    "next/font/google": { Bricolage_Grotesque: () => ({ variable: "" }) },
    "../../lib/post-body": {},
    "../../lib/admin-loader/AdminTypewriterLoader": { default: "AdminTypewriterLoader" },
    "../components/AdminSidebarLayout": { default: "AdminSidebarLayout" },
    "../../components/NewsArticle": { default: "NewsArticle" },
  });

  t.mock.method(globalThis, "fetch", async (url, { method, body }) => {
    const base = process.env.NEXT_PUBLIC_API_URL || "/api";
    const path = url.slice(base.length);
    if (method === "GET") {
      assert.equal(path, "/posts?status=pending");
      return read();
    }
    assert.equal(method, "POST");
    return decide(path, JSON.parse(body));
  });

  let root;
  function render() {
    root = renderPage(tree => {
      findAll(tree, ({ type }) => type === "dialog")[0].props.ref.current = dialog;
    });
    return root;
  }
  function find(predicate) { return findAll(root, predicate)[0]; }
  function button(label, scope = root) {
    return findAll(scope, (node) => node.type === "button" && visibleText(node).trim() === label)[0];
  }
  function submit() {
    return find(({ type }) => type === "form").props.onSubmit({ preventDefault() {} });
  }
  function openDecision(label) {
    button(label).props.onClick({ currentTarget: { focus() {} } });
    render();
  }
  function pendingCount() {
    const count = find(({ props }) => props.className === "approve-queue__count");
    return count && visibleText(count);
  }
  async function settle() {
    await new Promise(setImmediate);
    render();
  }
  return { render, find, button, submit, openDecision, pendingCount, settle, successes };
}

const submission = {
  id: "17",
  status: "pending",
  reviewVersion: "original-version",
  title: "Research symposium",
  author: "Jo Reyes",
  category: "news",
  created_at: "2026-12-20T12:00:00Z",
  content_html: "<p>The complete submission.</p>",
  attachments: [],
};
const ready = (...posts) => Response.json({ success: true, posts });

test("repeated read failures and invalid responses hide totals until the queue recovers", async (t) => {
  const responses = [
    () => { throw new TypeError("Failed to fetch"); },
    () => Response.json({ message: "Unavailable" }, { status: 503 }),
    () => Response.json({ success: true }),
    () => ready({ ...submission, reviewVersion: undefined }),
    () => ready(),
    () => ready(submission),
  ];
  const page = mountPage(t, () => responses.shift()());

  page.render();
  assert.equal(page.find(({ type }) => type === "AdminSidebarLayout").props.title, "Approve posts");
  assert.equal(page.find(({ type }) => type === "AdminTypewriterLoader").props.label, "Loading pending posts…");
  assert.equal(page.pendingCount(), undefined);
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.settle();
    assert.equal(page.pendingCount(), undefined);
    assert.match(visibleText(page.find(({ props }) => props.role === "alert")), /load pending posts/);
    assert.ok(page.find(({ type, props }) => type === "p" && /contact your site administrator/i.test(props.children)));
    page.button("Try again").props.onClick();
    page.render();
    assert.equal(page.pendingCount(), undefined);
  }

  await page.settle();
  assert.equal(page.pendingCount(), "0 pending posts");
  assert.ok(page.find((node) => node.type === "h2" && visibleText(node) === "No posts to review"));
  page.button("Refresh queue").props.onClick();
  page.render();
  await page.settle();
  assert.equal(page.pendingCount(), "1 pending post");
  assert.ok(page.find(({ props }) => props["aria-label"] === "Browse pending posts"));
  assert.ok(page.find(({ props }) => props["aria-label"] === "Previous post"));
  assert.ok(page.find(({ props }) => props["aria-label"] === "Next post"));
  assert.equal(page.find(({ type }) => type === "NewsArticle").props.article.content_html, submission.content_html);
  assert.equal(responses.length, 0);
});

test("failed declines retain feedback and await confirmed success before removing the post", async (t) => {
  const decisions = [];
  const feedback = "Please include the final schedule.";
  const page = mountPage(t, () => ready(submission), (path, body) => {
    decisions.push({ path, body });
    if (decisions.length === 1) return Response.json({ message: "Unavailable" }, { status: 503 });
    return Response.json({ success: decisions.length > 2 });
  });
  page.render();
  await page.settle();
  page.openDecision("Decline post");
  assert.equal(visibleText(page.find(({ props }) => props.id === "approve-dialog-title")), "Decline this post?");
  page.find(({ type }) => type === "textarea").props.onChange({ target: { value: feedback } });
  page.render();

  for (let attempt = 0; attempt < 2; attempt++) {
    await page.submit();
    page.render();
    assert.equal(page.pendingCount(), "1 pending post");
    assert.equal(page.find(({ type }) => type === "textarea").props.value, feedback);
    assert.match(visibleText(page.find(({ props }) => props.role === "alert")), /couldn’t decline/i);
    assert.deepEqual(page.successes, []);
  }

  await Promise.all([page.submit(), page.submit()]);
  page.render();
  assert.equal(page.pendingCount(), "0 pending posts");
  assert.deepEqual(page.successes, ["Post declined. Feedback saved."]);
  assert.deepEqual(decisions, Array.from({ length: 3 }, () => ({
    path: "/posts/17/reject", body: { reviewVersion: submission.reviewVersion, feedback },
  })));
});

test("a stale approval requires a refresh and uses the newly loaded review version", async (t) => {
  const decisions = [];
  const revised = { ...submission, reviewVersion: "new-version", content_html: "<p>Revised submission.</p>" };
  let pending = submission;
  const page = mountPage(t, () => ready(pending), (path, body) => {
    decisions.push({ path, body });
    if (body.reviewVersion !== pending.reviewVersion) return Response.json({ message: "Changed" }, { status: 409 });
    return Response.json({ success: true });
  });
  page.render();
  await page.settle();
  page.openDecision("Approve and publish post");
  assert.equal(visibleText(page.find(({ props }) => props.id === "approve-dialog-title")), "Approve and publish this post?");
  assert.match(visibleText(page.find(({ props }) => props.id === "approve-dialog-description")), /immediately in News on the PAGE website/);
  pending = revised;
  await page.submit();
  page.render();

  assert.equal(page.pendingCount(), "1 pending post");
  assert.deepEqual(page.successes, []);
  assert.match(visibleText(page.find(({ props }) => props.role === "alert")), /refresh the queue/i);
  await page.submit();
  assert.equal(decisions.length, 1);

  const form = page.find(({ type }) => type === "form");
  page.button("Refresh queue", form).props.onClick();
  page.render();
  await page.settle();
  assert.equal(page.find(({ type }) => type === "NewsArticle").props.article.content_html, revised.content_html);
  page.openDecision("Approve and publish post");
  await page.submit();
  page.render();

  assert.deepEqual(decisions, [submission, revised].map(({ reviewVersion }) => ({
    path: "/posts/17/approve", body: { reviewVersion },
  })));
  assert.deepEqual(page.successes, ["Post approved and published."]);
  assert.equal(page.pendingCount(), "0 pending posts");
});

test("closing a stale decision still requires a refresh when another reviewer has decided the post", async (t) => {
  let reads = 0;
  let decisions = 0;
  const nextPost = { ...submission, id: "18", title: "Chapter report" };
  const page = mountPage(t, () => (reads++ === 0 ? ready(submission, nextPost) : ready(nextPost)), () => {
    decisions++;
    return Response.json({ message: "Already reviewed" }, { status: 409 });
  });
  page.render();
  await page.settle();
  page.openDecision("Approve and publish post");
  await page.submit();
  page.render();
  page.button("Close").props.onClick();
  page.render();

  assert.equal(page.button("Approve and publish post"), undefined);
  assert.equal(page.pendingCount(), "2 pending posts");
  page.button("Refresh queue to continue").props.onClick();
  page.render();
  await page.settle();
  assert.equal(page.pendingCount(), "1 pending post");
  assert.equal(page.find(({ type }) => type === "NewsArticle").props.article.id, nextPost.id);
  assert.ok(page.button("Approve and publish post"));
  assert.equal(decisions, 1);
  assert.deepEqual(page.successes, []);
});
