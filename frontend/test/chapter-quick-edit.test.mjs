import assert from "node:assert/strict";
import test from "node:test";
import * as chapterEdit from "../app/admin-dashboard/chapters/utils/chapter-edit.ts";
import { selectChapterCover } from "../app/admin-dashboard/chapters/utils/select-chapter-cover.ts";
import { find, mount, text } from "./post-page.mjs";

const wizard = new URL("../app/admin-dashboard/chapters/components/ChapterWizard.tsx", import.meta.url);
const chapter = {
  id: "chapter-1",
  title: "Metro Manila Chapter",
  short_description: "Chapter profile",
  island_group: "Luzon",
  region: "NCR",
  overview: "Original overview",
  mission: "Original mission",
  status: "published",
  published_at: "2026-01-25T00:00:00Z",
  images: [
    { id: "cover", file_url: "https://example.com/cover.jpg", file_name: "cover.jpg", sort_order: 0 },
    { id: "gallery", file_url: "https://example.com/gallery.jpg", file_name: "gallery.jpg", sort_order: 1 },
  ],
  documents: [{ id: "doc", file_url: "https://example.com/charter.pdf", file_name: "charter.pdf", file_type: "application/pdf" }],
  officers: [],
  activities: [{ id: "activity", title: "Workshop", description: "Workshop notes", date: "2026-12-21T00:00:00.000Z" }],
  announcements: [{ id: "announcement", title: "Meeting", content: "Meeting notes", date: "2026-12-25T00:00:00.000Z" }],
};

function get(tree, match) {
  const [node] = find(tree, match);
  assert.ok(node);
  return node;
}

function openEditor({ initialData = chapter, getChapter, update } = {}) {
  const routes = [];
  const successes = [];
  const updates = [];
  const view = mount(wizard, react => ({
    react: { ...react, useTransition: () => [false, action => action()] },
    "next/image": { default: "Image" },
    "next/navigation": { useRouter: () => ({ push: (route) => routes.push(route) }) },
    "framer-motion": { motion: {}, AnimatePresence: "AnimatePresence" },
    "goey-toast": { gooeyToast: { success: (message) => successes.push(message) } },
    "../../../lib/chapters-api": {
      chaptersApi: {
        get: getChapter ?? (async () => ({ success: true, data: initialData })),
        update: async (id, body) => {
          updates.push([id, body]);
          return update ? update() : { success: true };
        },
      },
    },
    "../../../components/chapter-cover/ChapterCover": { default: "ChapterCover" },
    "./ChapterCoverPreview": { default: "ChapterCoverPreview" },
    "./ChapterEditReview": { default: "ChapterEditReview" },
    "../utils/select-chapter-cover": { selectChapterCover },
    "../utils/chapter-edit": chapterEdit,
  }), (Editor) => Editor({ mode: "edit", initialData }));

  const button = (label) => get(view(), (node) => node.type === "button" && (node.props["aria-label"] || text(node)) === label);
  const overview = () => get(view(), (node) => node.type.name === "Step2").props;
  const review = () => get(view(), (node) => node.type === "ChapterEditReview").props;

  return { button, overview, review, routes, successes, updates, view };
}

test("a quick edit reviews only changed fields and reads the current publication status", async () => {
  const draft = { ...chapter, status: "draft", published_at: null };
  const editor = openEditor({
    initialData: { ...chapter, images: [], documents: [] },
    getChapter: async () => ({ success: true, data: draft }),
  });
  editor.button("Overview").props.onClick();
  const { data, onChange } = editor.overview();
  onChange({ ...data, mission: "" });
  await editor.button("Review Changes").props.onClick();

  assert.deepEqual(editor.review().changes, { mission: null });
  assert.equal(editor.review().publication.status, "draft");
  await editor.button("Save Changes").props.onClick();
  assert.deepEqual(editor.updates, [[chapter.id, { mission: null }]]);
  assert.deepEqual(editor.successes, ["Chapter changes saved."]);
});

test("invalid edits identify their section and cancellation sends no update", async () => {
  const editor = openEditor();
  editor.button("Overview").props.onClick();
  const { data, onChange } = editor.overview();
  onChange({ ...data, overview: " " });
  await editor.button("Review Changes").props.onClick();

  assert.equal(editor.overview().errors.overview, "Overview is required.");
  assert.match(text(get(editor.view(), (node) => node.props.role === "alert")), /Check Overview/);
  editor.button("Cancel").props.onClick();
  assert.deepEqual(editor.routes, ["/admin-dashboard/chapters"]);
  assert.deepEqual(editor.updates, []);
  assert.deepEqual(editor.successes, []);
});

test("a failed Save & Publish keeps edited values and only confirms success after a retry resolves", async () => {
  let attempts = 0;
  let finishSave;
  const editor = openEditor({
    update: () => {
      if (++attempts === 1) {
        throw Object.assign(new Error("Validation error"), { errors: { overview: ["Overview could not be saved."] } });
      }
      return new Promise((resolve) => { finishSave = resolve; });
    },
  });
  editor.button("Overview").props.onClick();
  const { data, onChange } = editor.overview();
  onChange({ ...data, overview: "Revised overview" });
  await editor.button("Review Changes").props.onClick();
  await editor.button("Save & Publish").props.onClick();

  assert.match(text(get(editor.view(), (node) => node.props.role === "alert")), /Overview could not be saved/);
  assert.equal(editor.review().changes.overview, "Revised overview");
  assert.deepEqual(editor.routes, []);
  assert.deepEqual(editor.successes, []);

  const retry = editor.button("Save & Publish").props.onClick();
  assert.equal(editor.button("Cancel").props.disabled, true);
  assert.deepEqual(editor.successes, []);
  finishSave({ success: true });
  await retry;
  const expected = [chapter.id, { overview: "Revised overview", publish: true }];
  assert.deepEqual(editor.updates, [expected, expected]);
  assert.deepEqual(editor.successes, ["Chapter published."]);
});

test("the edit payload keeps cover order and calendar dates while omitting unchanged attachments and collections", () => {
  const initial = chapterEdit.chapterToWizardData(chapter);
  const baseline = chapterEdit.wizardToPayload(initial);
  const draft = {
    ...initial,
    step1: { ...initial.step1, images: selectChapterCover(initial.step1.images, initial.step1.images[1]) },
    step4: { ...initial.step4, activities: [{ ...initial.step4.activities[0], description: "Updated workshop notes" }] },
  };

  const changes = chapterEdit.getChapterChanges(baseline, draft);
  assert.deepEqual(Object.keys(changes).sort(), ["activities", "images"]);
  assert.deepEqual(changes.images.map(({ file_name, sort_order }) => [file_name, sort_order]), [["gallery.jpg", 0], ["cover.jpg", 1]]);
  assert.equal(changes.activities[0].date, "2026-12-21");
  assert.deepEqual(chapterEdit.getChapterChanges(baseline, initial), {});
});
