import { useRef, useState } from "react";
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
  { label: "Metadata", description: "Title and document type" },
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

function BodyEditor({ html, onChange }: { html: string; onChange: (value: string) => void }) {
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
        <span id="audit-post-body-label">Post Body <span className="cnp-required">*</span></span>
        <div className="cnp-editor-toolbar" onMouseDown={(event) => event.preventDefault()}>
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
        className="cnp-editor"
        contentEditable
        role="textbox"
        aria-labelledby="audit-post-body-label"
        aria-multiline="true"
        aria-required="true"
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

export default function EditPostDialog({ post, onClose, onSave }: Props) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(post.title);
  const [category, setCategory] = useState(post.category);
  const [excerpt, setExcerpt] = useState(post.excerpt ?? "");
  const [contentHtml, setContentHtml] = useState(post.content_html);
  const [featuredImage, setFeaturedImage] = useState<File>();
  const featuredInput = useRef<HTMLInputElement>(null);
  const selectedCategory = postCategories.find((option) => option.value === category);
  const isDraft = post.status === "draft";
  const canAddFeaturedImage = isDraft && !hasFeaturedImage(post);

  function validateStep(index: number) {
    if (index === 0) {
      if (!title.trim()) return "Enter a post title.";
      if (Array.from(title.trim()).length > 255) return "Use 255 characters or fewer for the title.";
      if (!selectedCategory) return "Choose a document type.";
    }
    if (index === 1) {
      if (!isDraft && !hasPostBodyText(contentHtml) && !/<img\b/i.test(contentHtml)) return "Enter the post body.";
      if (featuredImage && !featuredImage.type.startsWith("image/")) return "Choose an image file for the featured image.";
    }
    return "";
  }

  function goToStep(next: number) {
    const message = next > step ? validateStep(step) : "";
    setError(message);
    if (!message) setStep(next);
  }

  async function save() {
    const message = validateStep(0) || validateStep(1);
    if (message) {
      setError(message);
      return;
    }

    setError("");
    setSaving(true);
    try {
      await onSave(post.id, { title, category, excerpt, contentHtml, featuredImage });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the post. Try again.");
      setSaving(false);
    }
  }

  return (
    <div className="audit-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="audit-edit-title">
      <div className="audit-modal">
        <div className="audit-modal__header">
          <div>
            <h2 className="audit-modal__title" id="audit-edit-title">Edit Post</h2>
            <p className="audit-modal__subtitle">Post #{post.id}</p>
          </div>
          <button type="button" className="audit-modal__close" aria-label="Close editor" onClick={onClose} disabled={saving}>
            <X size={18} />
          </button>
        </div>

        <div className="audit-modal__body">
          <nav className="cnp-stepper" aria-label="Edit steps">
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

          {step === 0 && (
            <div className="audit-modal-step">
              <label className="cnp-field">
                <span>Post Title <span className="cnp-required">*</span></span>
                <input value={title} onChange={(event) => setTitle(event.target.value)} required />
              </label>
              <label className="cnp-field">
                <span>Document Type <span className="cnp-required">*</span></span>
                <select value={selectedCategory?.value ?? ""} onChange={(event) => setCategory(event.target.value)} required>
                  {!selectedCategory && <option value="" disabled>Choose a supported document type</option>}
                  {postCategories.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
          )}

          {step === 1 && (
            <div className="audit-modal-step">
              <label className="cnp-field">
                <span>Excerpt</span>
                <textarea rows={3} value={excerpt} onChange={(event) => setExcerpt(event.target.value)} />
              </label>
              <BodyEditor html={contentHtml} onChange={setContentHtml} />
              {canAddFeaturedImage && (
                <div className="cnp-field">
                  <label htmlFor="audit-edit-featured">Featured Image</label>
                  <input
                    id="audit-edit-featured"
                    ref={featuredInput}
                    type="file"
                    accept="image/*"
                    aria-describedby={featuredImage ? "audit-edit-featured-file" : undefined}
                    onChange={(event) => {
                      setFeaturedImage(event.currentTarget.files?.[0]);
                      setError("");
                    }}
                  />
                  {featuredImage && (
                    <div>
                      <small id="audit-edit-featured-file">{featuredImage.name}</small>{" "}
                      <button type="button" className="cnp-btn cnp-btn--secondary" onClick={() => {
                        if (featuredInput.current) featuredInput.current.value = "";
                        setFeaturedImage(undefined);
                        setError("");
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
                <article><span>Document Type</span><strong>{selectedCategory?.label}</strong></article>
                <article><span>Author</span><strong>{post.author || "Unavailable"}</strong></article>
                <article><span>Status</span><strong>{getPostStatusLabel(post.status)}</strong></article>
                {featuredImage && <article><span>Featured Image</span><strong>{featuredImage.name}</strong></article>}
                <PostDateDetail label="Created" value={post.created_at} />
                {post.status === "published" && <PostDateDetail label="Published" value={post.published_at} />}
                {post.status === "draft" && post.scheduled_at && (
                  <PostDateDetail label="Planned Publication" value={post.scheduled_at} />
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
            <button type="button" className="cnp-btn cnp-btn--primary" onClick={() => goToStep(step + 1)}>Continue</button>
          ) : (
            <button type="button" className="cnp-btn cnp-btn--primary" disabled={saving} onClick={save}>
              {saving ? "Saving…" : "Update Post"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
