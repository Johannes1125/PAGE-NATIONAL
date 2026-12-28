import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { loadModule, mount, find, text } from "./post-page.mjs";

const newsDir = new URL("../app/(landing-page)/news/", import.meta.url);
const loadNewsApi = fetch => loadModule(new URL("news-api.ts", newsDir), {}, fetch);

function mountFeed() {
  const requests = [];
  const newsApi = loadNewsApi((url, options) => new Promise(resolve => requests.push({ url, options, resolve })));
  const render = mount(new URL("page.tsx", newsDir), {
    "next/image": { default: "img" },
    "next/link": { default: "a" },
    "../../lib/public-post": {
      postDate: () => null,
      postExcerpt: post => post.excerpt,
      postFeaturedImage: () => null,
    },
    "../../lib/documents-api": {},
    "../../lib/use-document-library": {},
    "./news-api": newsApi,
  }, Page => {
    const section = Page().props.children[1];
    return section.type(section.props);
  });
  return { render, requests };
}

const count = tree => find(tree, ({ props }) => props.className === "news-filter-count").map(text);
const published = { id: "101", title: "PAGE convention", author: "PAGE National", category: "Events", status: "published" };
const announcement = { ...published, id: "102", title: "Membership update", category: "Announcement" };
const draft = { ...published, id: "103", title: "Private draft", status: "draft" };

test("News hides counts until a successful response and recovers after a failed retry", async () => {
  const { render, requests } = mountFeed();
  function assertNoResultsYet(tree) {
    assert.deepEqual(count(tree), []);
    assert.doesNotMatch(text(tree), /No news|No articles match/);
  }
  function retry(tree) {
    assertNoResultsYet(tree);
    const [error] = find(tree, ({ props }) => props.role === "alert");
    assert.match(text(error), /Couldn’t load the news/);
    assert.equal(find(error, ({ props }) => props.href === "/contact").length, 1);
    const [button] = find(error, element => element.type === "button" && text(element) === "Try again");
    button.props.onClick();
    const retrying = render();
    assertNoResultsYet(retrying);
    assert.match(text(retrying), /Loading news articles/);
  }

  const loading = render();
  assertNoResultsYet(loading);
  assert.match(text(loading), /Loading news articles/);
  requests[0].resolve(new Response(null, { status: 503 }));
  await setImmediate();
  retry(render());

  requests[1].resolve(new Response(null, { status: 401 }));
  await setImmediate();
  retry(render());

  requests[2].resolve(Response.json({ success: true, posts: [published, draft, announcement] }));
  await setImmediate();
  const recovered = render();
  assert.deepEqual(count(recovered), ["2 results"]);
  assert.deepEqual(find(recovered, ({ props }) => props.className === "news-card__read-more").map(({ props }) => props.href),
    ["/news/101", "/news/102"]);
  assert.doesNotMatch(text(recovered), /Private draft|Couldn’t load/);
  assert.equal(requests.length, 3);

  const [category] = find(recovered, ({ type }) => type === "select");
  category.props.onChange({ target: { value: "Events" } });
  assert.deepEqual(count(render()), ["1 result"]);
  const [search] = find(render(), ({ props }) => props["aria-label"] === "Search news");
  search.props.onChange({ target: { value: "missing" } });
  const filtered = render();
  assert.deepEqual(count(filtered), ["0 results"]);
  assert.match(text(filtered), /No articles match your filters/);
  assert.equal(requests.length, 3);
});

test("News reports a genuinely empty feed only after a valid response", async () => {
  const { render, requests } = mountFeed();
  render();
  requests[0].resolve(Response.json(null));
  await setImmediate();
  const failed = render();
  assert.deepEqual(count(failed), []);
  assert.match(text(failed), /Couldn’t load the news/);
  const [retry] = find(failed, element => element.type === "button" && text(element) === "Try again");
  retry.props.onClick();
  render();
  requests[1].resolve(Response.json({ success: true, posts: [] }));
  await setImmediate();
  const empty = render();
  assert.deepEqual(count(empty), ["0 results"]);
  assert.match(text(empty), /No news or announcements yet/);
});

test("direct article requests use the fresh public endpoint and handle unpublished articles as unavailable", async () => {
  const requests = [];
  const responses = [
    Response.json({ success: true, post: published }),
    new Response(null, { status: 404 }),
    Response.json({ success: true, post: draft }),
    new Response(null, { status: 503 }),
  ];
  const { loadNewsArticle } = loadNewsApi(async (url, options) => {
    requests.push([url, options]);
    return responses.shift();
  });
  const { signal } = new AbortController();
  assert.deepEqual(await loadNewsArticle(published.id, signal), published);
  assert.equal(await loadNewsArticle(draft.id, signal), null);
  assert.equal(await loadNewsArticle(draft.id, signal), null);
  await assert.rejects(loadNewsArticle(published.id, signal), /Couldn’t load the article/);
  assert.deepEqual(requests.map(([url]) => url),
    ["/api/public/posts/101", "/api/public/posts/103", "/api/public/posts/103", "/api/public/posts/101"]);
  for (const [, options] of requests) {
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    assert.equal(new Headers(options.headers).has("Authorization"), false);
  }
});
