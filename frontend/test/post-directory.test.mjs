import assert from "node:assert/strict";
import test from "node:test";
import {
  canPublishDraft,
  formatPostDate,
  getPostCounts,
  getPostDirectoryPage,
  getPostStatusLabel,
  getPostTimelineDate,
  postCategories,
  toPostUpdate,
} from "../app/admin-dashboard/audit-log/post-directory.ts";

const post = (overrides = {}) => ({
  id: "100",
  title: "Research Methods",
  category: "research",
  author: "Ana Santos",
  excerpt: null,
  content_html: "<p>Full body</p>",
  status: "published",
  created_at: "2026-12-17T00:00:00.000Z",
  published_at: "2026-12-20T17:05:00.000Z",
  ...overrides,
});

test("post labels describe individual posts without changing stored statuses", () => {
  assert.deepEqual(
    ["draft", "pending", "published", "rejected", "legacy"].map(getPostStatusLabel),
    ["Draft", "Pending review", "Published", "Declined", "legacy"],
  );
});

test("publication and moderation counts follow persisted statuses", () => {
  const posts = [
    post({ id: "1", assigned_members: "Review team" }),
    post({ id: "2", assigned_members: null }),
    post({ id: "3", status: "pending" }),
    post({ id: "4", status: "rejected" }),
    post({ id: "5", status: "draft" }),
    post({ id: "6", status: "legacy" }),
  ];

  assert.deepEqual(getPostCounts(posts), {
    total: 6, published: 2, pending: 1, rejected: 1, draft: 1,
  });
  for (const [status, ids] of [
    ["published", ["1", "2"]], ["pending", ["3"]],
    ["rejected", ["4"]], ["draft", ["5"]],
  ]) {
    assert.deepEqual(getPostDirectoryPage(posts, { status }).posts.map(({ id }) => id), ids);
  }
});

test("published posts use their actual publication date and null dates stay unavailable", () => {
  const publication = getPostTimelineDate(post());
  assert.equal(publication.label, "Published");
  assert.deepEqual(formatPostDate(publication.timestamp), {
    date: "Dec 21, 2026", time: "01:05 PHT",
  });
  assert.deepEqual(getPostTimelineDate(post({ published_at: null })), {
    label: "Created", timestamp: Date.parse("2026-12-17T00:00:00.000Z"),
  });
  for (const created_at of [null, "", "invalid"]) {
    const { timestamp } = getPostTimelineDate(post({ created_at, published_at: null }));
    assert.equal(timestamp, null);
    assert.equal(formatPostDate(timestamp), null);
  }
  assert.equal(getPostTimelineDate(post({ status: "draft" })).label, "Created");
});

test("search combines title, author and ID matching with status and category filters", () => {
  const posts = [
    post({ id: "101", title: "Annual Meeting", category: "announcement" }),
    post({ id: "102", title: "Research Digest", author: "Toni Reyes", status: "pending" }),
    post({ id: "103", title: "Convention", category: "announcement", author: "Luz Reyes" }),
  ];
  const ids = (filters) => getPostDirectoryPage(posts, filters).posts.map(({ id }) => id);
  assert.deepEqual(ids({ search: "  annual " }), ["101"]);
  assert.deepEqual(ids({ search: " reyes ", category: "announcement", status: "published" }), ["103"]);
  assert.deepEqual(ids({ search: "102" }), ["102"]);
  assert.deepEqual(ids({ search: "102", status: "published" }), []);
});

test("pagination sorts real timestamps, leaves undated posts last, and clamps after deletion", () => {
  const posts = [
    post({ id: "4", created_at: null, published_at: null }),
    post({ id: "1", published_at: "2026-12-10T00:00:00Z" }),
    post({ id: "3", published_at: "2026-12-18T00:00:00Z" }),
    post({ id: "2", published_at: "2026-12-14T00:00:00Z" }),
  ];
  assert.deepEqual(getPostDirectoryPage(posts).posts.map(({ id }) => id), ["3", "2", "1", "4"]);
  assert.deepEqual(
    getPostDirectoryPage(posts, { sort: "oldest" }).posts.map(({ id }) => id), ["1", "2", "3", "4"],
  );
  const page = getPostDirectoryPage(posts, { page: 2, pageSize: 3 });
  assert.equal(page.page, 2);
  assert.deepEqual(page.posts.map(({ id }) => id), ["4"]);
  const afterDelete = getPostDirectoryPage(posts.slice(1), { page: 2, pageSize: 3 });
  assert.equal(afterDelete.page, 1);
  assert.equal(afterDelete.totalPages, 1);
  assert.deepEqual(afterDelete.posts.map(({ id }) => id), ["3", "2", "1"]);
});

test("content edits send supported fields and keep publication and assignment metadata server-owned", () => {
  assert.deepEqual(postCategories.map(({ value }) => value), ["article", "research", "journal", "announcement"]);
  for (const status of ["draft", "pending", "published", "rejected", "legacy"]) {
    const editedPost = post({
      title: " Updated title ",
      status,
      author: "Changed author",
      category: "announcement",
      visibility: "members",
      assigned_members: "Review team",
      excerpt: "",
    });
    assert.deepEqual(toPostUpdate({
      ...editedPost, excerpt: editedPost.excerpt ?? "", contentHtml: editedPost.content_html,
    }), {
      title: "Updated title",
      category: "announcement",
      excerpt: "",
      content_html: "<p>Full body</p>",
    });
  }
});

test("draft edits send the missing featured image and empty body in multipart without a status", () => {
  const featuredImage = new File(["image"], "featured.png", { type: "image/png" });
  const body = toPostUpdate({
    title: " Draft title ", category: "article", excerpt: "", contentHtml: "", featuredImage,
  });
  assert.ok(body instanceof FormData);
  assert.deepEqual(Object.fromEntries(body), {
    title: "Draft title", category: "article", excerpt: "", content_html: "", featured_image: featuredImage,
  });
});

test("only drafts with a saved featured image and meaningful body can be published manually", () => {
  const draft = post({
    status: "draft",
    published_at: null,
    scheduled_at: "2027-01-03T06:00:00Z",
  });
  const featured = { file_type: "featured_image", file_path: "https://example.test/featured.png" };
  assert.equal(canPublishDraft(draft), false);
  assert.equal(canPublishDraft({ ...draft, attachments: [{ ...featured, file_type: "supporting" }] }), false);
  assert.equal(canPublishDraft({ ...draft, attachments: [{ ...featured, file_path: "" }] }), false);
  assert.equal(canPublishDraft({ ...draft, attachments: [featured] }), true);
  for (const content_html of ["", "<p><br></p>", "<p>&nbsp;&#160;\u200b</p>", "<!-- Draft --><style>body { color: red; }</style>"]) {
    assert.equal(canPublishDraft({ ...draft, content_html, attachments: [featured] }), false);
  }
  assert.equal(canPublishDraft({ ...draft, status: "pending", attachments: [featured] }), false);
});
