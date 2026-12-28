import { fileProblem } from "../create-new-post/file-rules";
import { useLayoutEffect, useRef, useState } from "react";
import { Check, List, ListOrdered, X } from "lucide-react";
import { externalUrl } from "../../lib/post-body";
import {
  formatPostDate,
  getPostStatusLabel,
  hasFeaturedImage,
  hasPostBodyText,
  parsePostDate,
  postCategories,
  type DirectoryPost,
  type PostEdit,
} from "./post-directory";

const steps = [
  { label: "Details", description: "Title and category" },
  { label: "Content", description: "Excerpt and body" },
  { label: "Review", description: "Confirm changes" },
] as const;

const bodyTags = new Set([
  "a", "b", "blockquote", "br", "code", "dd", "div", "dl", "dt", "em", "h2", "h3", "h4",
  "h5", "h6", "hr", "i", "img", "li", "ol", "p", "pre", "s", "strike", "strong", "sub", "sup", "u", "ul",
]);
const hiddenBodyTags = new Set(["iframe", "object", "script", "style", "svg", "template"]);

function editableHtml(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const body = document.createElement("div");

  function append(nodes: NodeListOf<ChildNode>, destination: HTMLElement) {
    for (const node of Array.from(nodes)) {
      if (node.nodeType === Node.TEXT_NODE) destination.append(node.textContent ?? "");
      if (node.nodeType !== Node.ELEMENT_NODE) continue;

      const source = node as Element;
      const tag = source.localName;
      if (hiddenBodyTags.has(tag)) continue;
      if (!bodyTags.has(tag)) {
        append(source.childNodes, destination);
        continue;
      }

      const element = document.createElement(tag);
      if (tag === "img" || tag === "a") {
        const attribute = tag === "img" ? "src" : "href";
        const url = externalUrl(source.getAttribute(attribute));
        if (url) element.setAttribute(attribute, url);
        if (tag === "img") element.setAttribute("alt", source.getAttribute("alt") ?? "");
      }
      append(source.childNodes, element);
      destination.append(element);
    }
  }

  append(template.content.childNodes, body);
  return body.innerHTML;
}

function BodyEditor({ html, error, required, onChange }: {
  html: string;
  error?: string;
  required: boolean;
  onChange: (value: string) => void;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const [initialHtml] = useState(() => editableHtml(html));

  function syncContent() {
    onChange(editor.current?.innerHTML ?? "");
  }

  function applyFormat(command: string) {
    editor.current?.focus();
    document.execCommand(command);
    syncContent();
  }

  return (
    <section className="cnp-editor-block">
      <div className="cnp-editor-block__head">
        <span id="audit-post-body-label">Post body {required && <span className="cnp-required" aria-hidden="true">*</span>}</span>
        <div className="cnp-editor-toolbar" role="group" aria-label="Text formatting" onMouseDown={(event) => event.preventDefault()}>
          <button type="button" aria-label="Bold" onClick={() => applyFormat("bold")}>B</button>
          <button type="button" aria-label="Italic" onClick={() => applyFormat("italic")}>I</button>
          <button type="button" aria-label="Underline" onClick={() => applyFormat("underline")}>U</button>
          <button type="button" aria-label="Bulleted list" onClick={() => applyFormat("insertUnorderedList")}>
            <List size={16} />
          </button>
          <button type="button" aria-label="Numbered list" onClick={() => applyFormat("insertOrderedList")}>
            <ListOrdered size={16} />
          </button>
        </div>
      </div>
      <div
        ref={editor}
        id="audit-edit-body"
        className="cnp-editor"
        contentEditable
        role="textbox"
        aria-labelledby="audit-post-body-label"
        aria-multiline="true"
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? "audit-edit-body-error" : undefined}
        onInput={syncContent}
        onDrop={(event) => event.preventDefault()}
        onPaste={(event) => {
          event.preventDefault();
          document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
          syncContent();
        }}
        dangerouslySetInnerHTML={{ __html: initialHtml }}
        suppressContentEditableWarning
      />
      {error && <p id="audit-edit-body-error" className="cnp-field-error" role="alert">{error}</p>}
    </section>
  );
}

function PostDateDetail({ label, value }: { label: string; value: string | null }) {
  const date = formatPostDate(parsePostDate(value));
  return <article><span>{label}</span><strong>{date ? `${date.date} · ${date.time}` : "Unavailable"}</strong></article>;
}

type Props = {
  post: DirectoryPost;
  onClose: () => void;
  onSave: (id: DirectoryPost["id"], edit: PostEdit) => Promise<void>;
};

type Field = "title" | "category" | "body" | "featured";
type FieldIssue = { field: Field; message: string };

export default function EditPostDialog({ post, onClose, onSave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [issue, setIssue] = useState<FieldIssue>();
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(post.title);
  const [category, setCategory] = useState(post.category);
  const [excerpt, setExcerpt] = useState(post.excerpt ?? "");
  const [contentHtml, setContentHtml] = useState(post.content_html);
  const [imageAlt, setImageAlt] = useState(post.featured_image_alt ?? "");
  const [featuredImage, setFeaturedImage] = useState<File>();
  const featuredInput = useRef<HTMLInputElement>(null);
  const selectedCategory = postCategories.find((option) => option.value === category);
  const isDraft = post.status === "draft";
  const canAddFeaturedImage = isDraft && !hasFeaturedImage(post);

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useLayoutEffect(() => {
    stepHeading.current?.focus();
  }, [step]);

  useLayoutEffect(() => {
    if (issue) dialog.current?.querySelector<HTMLElement>(`#audit-edit-${issue.field}`)?.focus();
  }, [issue]);

  function clearIssue(field: Field) {
    setIssue(current => current?.field === field ? undefined : current);
  }

  function validateStep(index: number): FieldIssue | undefined {
    if (index === 0) {
      if (!title.trim()) return { field: "title", message: "Enter a post title." };
      if (Array.from(title.trim()).length > 255) return { field: "title", message: "Use 255 characters or fewer for the title." };
      if (!selectedCategory) return { field: "category", message: "Choose a post category." };
    }
    if (index === 1) {
      if (!isDraft && !hasPostBodyText(contentHtml) && !/<img\b/i.test(contentHtml)) {
        return { field: "body", message: "Enter the post body." };
      }
      const fileError = featuredImage && fileProblem(featuredImage, true);
      if (fileError) return { field: "featured", message: fileError };
    }
  }

  function fieldError(field: Field) {
    return issue?.field === field ? issue.message : undefined;
  }

  function goToStep(next: number) {
    const problem = next > step ? validateStep(step) : undefined;
    setIssue(problem);
    setError("");
    if (!problem) setStep(next);
  }

  async function save() {
    const metadataIssue = validateStep(0);
    const problem = metadataIssue || validateStep(1);
    if (problem) {
      setStep(metadataIssue ? 0 : 1);
      setIssue(problem);
      return;
    }

    setError("");
    setSaving(true);
    try {
      await onSave(post.id, { title, category, excerpt, contentHtml, featuredImage, imageAlt });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the post. Try again.");
      setSaving(false);
    }
  }

  return (
    <dialog className="audit-modal-dialog admin-records" ref={dialog} aria-labelledby="audit-edit-dialog-title"
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}>
      <form className="audit-modal" noValidate onSubmit={(event) => {
        event.preventDefault();
        if (saving) return;
        if (step < steps.length - 1) goToStep(step + 1);
        else void save();
      }}>
        <div className="audit-modal__header">
          <div>
            <h2 className="audit-modal__title" id="audit-edit-dialog-title">Edit post</h2>
            <p className="audit-modal__subtitle">Post #{post.id}</p>
          </div>
          <button type="button" className="audit-modal__close" aria-label="Close post editor" onClick={onClose} disabled={saving}>
            <X size={18} />
          </button>
        </div>

        <div className="audit-modal__body">
          <nav className="cnp-stepper" aria-label="Edit post steps">
            <div className="cnp-stepper__track">
              <div className="cnp-stepper__progress" style={{ width: `${(step / (steps.length - 1)) * 100}%` }} />
            </div>
            {steps.map(({ label, description }, index) => (
              <button
                key={label}
                type="button"
                className={`cnp-stepper__item ${index === step ? "cnp-stepper__item--active" : ""} ${index < step ? "cnp-stepper__item--completed" : ""}`}
                onClick={() => goToStep(index)}
                disabled={saving || index > step + 1}
                aria-current={index === step ? "step" : undefined}
              >
                <div className="cnp-stepper__node">{index < step ? <Check size={16} strokeWidth={3} /> : index + 1}</div>
                <div className="cnp-stepper__copy">
                  <span className="cnp-stepper__label">{label}</span>
                  <span className="cnp-stepper__description">{description}</span>
                </div>
              </button>
            ))}
          </nav>

          <h3 className="audit-modal-step-title" tabIndex={-1} ref={stepHeading}>{steps[step].label}</h3>
          {step === 0 && (
            <div className="audit-modal-step">
              <div className="cnp-field">
                <label htmlFor="audit-edit-title">Post title <span className="cnp-required" aria-hidden="true">*</span></label>
                <input id="audit-edit-title" value={title}
                  aria-invalid={!!fieldError("title")} aria-describedby={fieldError("title") ? "audit-edit-title-error" : undefined}
                  onChange={(event) => { setTitle(event.target.value); clearIssue("title"); }} required />
                {fieldError("title") && <p id="audit-edit-title-error" className="cnp-field-error" role="alert">{fieldError("title")}</p>}
              </div>
              <div className="cnp-field">
                <label htmlFor="audit-edit-category">Category <span className="cnp-required" aria-hidden="true">*</span></label>
                <select id="audit-edit-category" value={selectedCategory?.value ?? ""}
                  aria-invalid={!!fieldError("category")} aria-describedby={fieldError("category") ? "audit-edit-category-error" : undefined}
                  onChange={(event) => { setCategory(event.target.value); clearIssue("category"); }} required>
                  {!selectedCategory && <option value="" disabled>Choose a supported category</option>}
                  {postCategories.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
                {fieldError("category") && <p id="audit-edit-category-error" className="cnp-field-error" role="alert">{fieldError("category")}</p>}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="audit-modal-step">
              <label className="cnp-field">
                <span>Excerpt</span>
                <textarea rows={3} value={excerpt} onChange={(event) => setExcerpt(event.target.value)} />
              </label>
              <BodyEditor html={contentHtml} error={fieldError("body")} required={!isDraft}
                onChange={(html) => { setContentHtml(html); clearIssue("body"); }} />
              {(featuredImage || hasFeaturedImage(post)) && (
                <label className="cnp-field">
                  <span>Image alt text</span>
                  <input maxLength={255} value={imageAlt} onChange={event => setImageAlt(event.target.value)} />
                </label>
              )}
              {canAddFeaturedImage && (
                <div className="cnp-field">
                  <label htmlFor="audit-edit-featured">Featured image · JPG, PNG or WebP up to 10 MB · 1200 × 675 px recommended</label>
                  <input
                    id="audit-edit-featured"
                    ref={featuredInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-invalid={!!fieldError("featured")}
                    aria-describedby={fieldError("featured") ? "audit-edit-featured-error" : undefined}
                    onChange={(event) => {
                      setFeaturedImage(event.currentTarget.files?.[0]);
                      clearIssue("featured");
                    }}
                  />
                  {fieldError("featured") && <p id="audit-edit-featured-error" className="cnp-field-error" role="alert">{fieldError("featured")}</p>}
                  {featuredImage && (
                    <div>
                      <span>{featuredImage.name}</span>{" "}
                      <button type="button" className="cnp-btn cnp-btn--secondary" onClick={() => {
                        if (featuredInput.current) featuredInput.current.value = "";
                        setFeaturedImage(undefined);
                        clearIssue("featured");
                        featuredInput.current?.focus();
                      }}>Remove file</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="audit-modal-step">
              <div className="cnp-review-grid">
                <article><span>Title</span><strong>{title.trim()}</strong></article>
                <article><span>Category</span><strong>{selectedCategory?.label}</strong></article>
                <article><span>Author</span><strong>{post.author || "Unavailable"}</strong></article>
                <article><span>Status</span><strong>{getPostStatusLabel(post.status)}</strong></article>
                {featuredImage && <article><span>Featured image</span><strong>{featuredImage.name}</strong></article>}
                <PostDateDetail label="Created" value={post.created_at} />
                {post.status === "published" && <PostDateDetail label="Published" value={post.published_at} />}
                {post.status === "draft" && post.scheduled_at && (
                  <PostDateDetail label="Planned publication" value={post.scheduled_at} />
                )}
              </div>
            </div>
          )}

          {error && <div className="cnp-error-banner" role="alert">{error}</div>}
        </div>

        <div className="audit-modal__footer">
          <button type="button" className="cnp-btn cnp-btn--secondary" disabled={saving}
            onClick={() => (step === 0 ? onClose() : goToStep(step - 1))}
          >
            {step === 0 ? "Cancel" : "Back"}
          </button>
          {step < steps.length - 1 ? (
            <button type="submit" className="cnp-btn cnp-btn--primary">Continue</button>
          ) : (
            <button type="submit" className="cnp-btn cnp-btn--primary" disabled={saving}>
              {saving ? "Saving…" : "Save post"}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
