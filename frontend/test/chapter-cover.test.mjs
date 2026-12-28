import assert from "node:assert/strict";
import test from "node:test";
import { failedChapterImages, getChapterImageSource } from "../app/components/chapter-cover/image-source.ts";
import { selectChapterCover } from "../app/admin-dashboard/chapters/utils/select-chapter-cover.ts";
import { find, loadModule, text } from "./post-page.mjs";

const coverModule = new URL("../app/components/chapter-cover/ChapterCover.tsx", import.meta.url);

function mountCover(props) {
  let loaded = false;
  const jsx = (type, props) => ({ type, props });
  const { default: ChapterCover } = loadModule(coverModule, {
    react: {
      useCallback: callback => callback,
      useState: () => [loaded, (value) => { loaded = value; }],
      useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
    },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "next/image": { default: "Image" },
    "./image-source": { failedChapterImages, getChapterImageSource },
  });

  return () => {
    const wrapper = ChapterCover(props);
    const tree = wrapper.type(wrapper.props);
    return {
      image: find(tree, (node) => node.type === "Image")[0],
      cover: find(tree, (node) => node.props["aria-hidden"] === "true")[0],
      status: text(find(tree, (node) => node.props.role === "status")),
    };
  };
}

test("a missing Regional Chapter cover retains the cover slot and uses the PAGE fallback", () => {
  const render = mountCover({ className: "chapter-visual", showStatus: true });
  const { image, cover, status } = render();

  assert.equal(image, undefined);
  assert.match(cover.props.className, /chapter-visual/);
  assert.ok(find(cover, (node) => node.type === "span").length > 1);
  assert.match(status, /PAGE fallback/);
});

test("broken and inaccessible Regional Chapter covers stop rendering the failed source", () => {
  for (const src of ["/covers/missing.jpg", "https://storage.example/private.jpg"]) {
    const render = mountCover({ src, showStatus: true });
    const first = render();
    assert.equal(first.image.props.src, src);
    assert.equal(first.image.props.alt, "");
    assert.equal(first.image.props["data-ready"], undefined);

    first.image.props.onError();
    assert.equal(render().image, undefined);
    assert.match(render().status, /could not load/);
    assert.equal(mountCover({ src })().image, undefined);
  }
});

test("a replacement Regional Chapter cover uses its persisted URL and reports success after load", () => {
  const src = "https://storage.example/replacement%20cover.jpg?version=2";
  const render = mountCover({ src, className: "chapter-visual", showStatus: true });
  const first = render();
  assert.equal(first.image.props.src, src);
  assert.equal(first.image.props.unoptimized, true);
  assert.match(first.status, /Checking cover/);
  first.image.props.onLoad();

  const loaded = render();
  assert.equal(loaded.image.props["data-ready"], true);
  assert.equal(loaded.cover.props.className, first.cover.props.className);
  assert.match(loaded.status, /Cover preview loaded/);
});

test("cover source handling retains public paths and signed URLs and skips invalid sources", () => {
  assert.equal(getChapterImageSource(" /covers/chapter.jpg "), "/covers/chapter.jpg");
  assert.equal(getChapterImageSource("https://storage.example/cover.jpg?token=a%2Bb"), "https://storage.example/cover.jpg?token=a%2Bb");
  assert.equal(getChapterImageSource(""), undefined);
  assert.equal(getChapterImageSource("https://"), undefined);
  assert.equal(getChapterImageSource("file:///cover.jpg"), undefined);
});

test("duplicate cover errors do not notify the directory and gallery twice", () => {
  const src = "/covers/same-failure.jpg";
  let reports = 0;
  const unsubscribe = failedChapterImages.subscribe(() => { reports++; });
  try {
    failedChapterImages.record(src);
    const afterFirstError = failedChapterImages.getSnapshot();
    failedChapterImages.record(src);
    assert.equal(failedChapterImages.getSnapshot(), afterFirstError);
    assert.equal(reports, 1);
  } finally {
    unsubscribe();
  }
});

test("choosing a Regional Chapter cover moves only the selected image to the front", () => {
  const original = { file_url: "/cover.jpg" };
  const other = { file_url: "/gallery.jpg" };
  const replacement = { file_url: "/replacement.jpg" };
  const images = [original, other, replacement];

  assert.deepEqual(selectChapterCover(images, replacement), [replacement, original, other]);
  assert.deepEqual(images, [original, other, replacement]);
  assert.equal(selectChapterCover(images, original), images);
  assert.equal(selectChapterCover(images, { file_url: "/already-removed.jpg" }), images);
});
