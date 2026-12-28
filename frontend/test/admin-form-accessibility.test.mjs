import assert from "node:assert/strict";
import test from "node:test";
import * as directory from "../app/admin-dashboard/audit-log/post-directory.ts";
import * as fileRules from "../app/admin-dashboard/create-new-post/file-rules.ts";
import { find, loadModule, mount, text } from "./post-page.mjs";

const editorUrl = new URL("../app/admin-dashboard/audit-log/EditPostDialog.tsx", import.meta.url);
const documentsUrl = new URL("../app/lib/documents-api.ts", import.meta.url);
const metadataUrl = new URL("../app/admin-dashboard/documents/DocumentMetadataForm.tsx", import.meta.url);

function get(tree, predicate) {
  const [node] = find(tree, predicate);
  assert.ok(node);
  return node;
}

function change(field, value) {
  const input = { value };
  field.props.onChange({ target: input, currentTarget: input });
}

test("the edit modal identifies, describes, and focuses an invalid title before advancing", () => {
  let focused;
  let dismissals = 0;
  const modal = {
    showModal() {},
    close() {},
    querySelector(selector) {
      return { focus() { focused = selector; } };
    },
  };
  const post = { id: 1, status: "draft", title: "Post title", category: "research", content_html: "" };
  const render = mount(editorUrl, {
    "../create-new-post/file-rules": fileRules,
    "../../lib/post-body": {},
    "./post-directory": directory,
  }, Edit => Edit({ post, onClose: () => { dismissals++; }, onSave: () => assert.fail("Unexpected save") }));
  const view = () => render(tree => { tree.props.ref.current = modal; });
  const input = tree => get(tree, node => node.type === "input" && node.props.id === "audit-edit-title");
  const submit = tree => get(tree, node => node.type === "form").props.onSubmit({ preventDefault() {} });

  let tree = view();
  assert.equal(tree.type, "dialog");
  assert.notEqual(tree.props["aria-labelledby"], input(tree).props.id);
  assert.equal(text(get(tree, ({ props }) => props.id === tree.props["aria-labelledby"])), "Edit post");
  assert.match(text(get(tree, ({ props }) => props.htmlFor === "audit-edit-title")), /^Post title/);
  change(input(tree), "   ");
  submit(view());
  tree = view();
  assert.equal(focused, "#audit-edit-title");
  assert.equal(input(tree).props["aria-invalid"], true);
  const description = input(tree).props["aria-describedby"];
  assert.equal(text(get(tree, ({ props }) => props.id === description)), "Enter a post title.");
  change(input(tree), "Corrected title");
  tree = view();
  assert.equal(input(tree).props["aria-invalid"], false);
  submit(tree);
  tree = view();
  assert.match(text(get(tree, ({ props }) => props["aria-current"] === "step")), /Content/);
  tree.props.onCancel({ preventDefault() {} });
  assert.equal(dismissals, 1);
});

test("document details report blank text and a malformed year, then save corrected values", async () => {
  let focused;
  let saved = false;
  const requests = [];
  const api = { patch: (...args) => requests.push(args) };
  const documents = loadModule(documentsUrl, { "./api-client": { api } });
  const render = mount(metadataUrl, { "../../lib/documents-api": documents }, Form => Form({
    record: { id: "15", title: "Old title", author: "PAGE", type: "Journal", year: "" },
    onSave: () => { saved = true; },
  }));
  const view = () => render(tree => {
    tree.props.ref.current = {
      querySelector(selector) { return { focus() { focused = selector; } }; },
    };
  });
  const field = (tree, name) => get(tree, ({ props }) => props.name === name);
  const submit = tree => tree.props.onSubmit({ preventDefault() {} });

  let tree = view();
  change(field(tree, "title"), " ");
  change(field(tree, "year"), "26");
  await submit(view());
  tree = view();
  assert.deepEqual(requests, []);
  assert.equal(focused, '[name="title"]');
  for (const [name, message] of [["title", "Enter a title."], ["year", "Enter a four-digit year, such as 2026."]]) {
    const { props } = field(tree, name);
    assert.equal(props["aria-invalid"], true);
    assert.equal(text(get(tree, node => node.props.id === props["aria-describedby"])), message);
  }

  change(field(tree, "title"), "Updated title");
  await submit(view());
  tree = view();
  assert.equal(focused, '[name="year"]');
  assert.equal(field(tree, "title").props["aria-invalid"], false);
  change(field(tree, "year"), "2026");
  await submit(view());
  assert.deepEqual(requests, [[
    "/documents/metadata/15", { title: "Updated title", author: "PAGE", type: "JOURNAL", year: 2026 },
  ]]);
  assert.equal(saved, true);
});
