"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Image from "next/image";
import {
  CalendarClock, ChevronDown, Clock3, Eye, FileText, Globe2, History,
  Image as ImageIcon, ListChecks, Loader2, Save, Send, SlidersHorizontal,
  SquarePen, Users, X,
} from "lucide-react";
import { gooeyToast } from "goey-toast";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import { getPostStatusLabel } from "../audit-log/post-directory";
import { api } from "../../lib/api-client";
import { renderPostBody } from "../../lib/post-body";
import PostEditor from "./PostEditor";
import PostFile from "./PostFile";
import styles from "./post.module.css";

const publishing = {
  published: { label: "Publish now", action: "Publish post", icon: Globe2, success: "Post published in News." },
  pending: { label: "Send for review", action: "Send for review", icon: ListChecks, success: "Post sent for review." },
  later: { label: "Plan for later", action: "Save dated draft", icon: CalendarClock, success: "Draft saved with a planned date." },
};
type Mode = keyof typeof publishing;
type Field = "title" | "excerpt" | "body" | "team" | "featured" | "planned";
type Post = {
  id: number | string;
  title: string;
  status: string;
  created_at: string | null;
  published_at: string | null;
  scheduled_at: string | null;
};

function RecentPosts() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.get<{ posts: Post[] }>("/posts").then(
      ({ posts }) => {
        if (!active) return;
        if (Array.isArray(posts)) setPosts(posts);
        else setFailed(true);
      },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [attempt]);

  return (
    <details className={styles.recent}>
      <summary><History size={18} /> Recent posts <ChevronDown size={17} /></summary>
      {failed ? (
        <p>Couldn’t load posts. <button type="button" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Try again</button></p>
      ) : !posts ? <p>Loading posts…</p> : !posts.length ? <p>No posts yet.</p> : (
        <>
          <p>{posts.filter(p => p.status === "published").length} published · {posts.filter(p => p.status === "draft").length} drafts</p>
          {posts.slice(0, 4).map(post => {
            const planned = post.status === "draft" ? post.scheduled_at : null;
            const date = planned || post.published_at || post.created_at;
            return (
              <article key={post.id}>
                <strong>{post.title}</strong>
                <span>{getPostStatusLabel(post.status)}{date && " · " + (planned ? "Planned for " : "") + new Date(date).toLocaleDateString("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" })}</span>
              </article>
            );
          })}
        </>
      )}
    </details>
  );
}

function accountName() {
  try {
    const account = JSON.parse(localStorage.getItem("page_user_payload") || "null");
    return typeof account?.name === "string" ? account.name.trim() || "Admin" : "Admin";
  } catch {
    return "Admin";
  }
}

function subscribeToAccount(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function useAttachment() {
  const [attachment, setAttachment] = useState<{ file: File | null; url?: string }>({ file: null });
  useEffect(() => () => {
    if (attachment.url) URL.revokeObjectURL(attachment.url);
  }, [attachment]);

  function choose(file: File | null) {
    setAttachment({ file, url: file?.type.startsWith("image/") ? URL.createObjectURL(file) : undefined });
  }
  return { ...attachment, choose };
}

export default function CreateNewPostPage() {
  const author = useSyncExternalStore(subscribeToAccount, accountName, () => "Admin");
  const [category, setCategory] = useState("article");
  const [mode, setMode] = useState<Mode>("published");
  const [imageAlt, setImageAlt] = useState("");
  const [checkingImage, setCheckingImage] = useState(false);
  const { file: featured, url: featuredUrl, choose: setFeatured } = useAttachment();
  const { file: supporting, url: supportingUrl, choose: setSupporting } = useAttachment();
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [words, setWords] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const invalidField = useRef<Field | undefined>(undefined);
  const [saving, setSaving] = useState<"draft" | "submit" | null>(null);
  const [submissionError, setSubmissionError] = useState("");
  const submitting = useRef(false);
  const [revision, setRevision] = useState(0);
  const [preview, setPreview] = useState<{ type: "post" | "featured" | "supporting"; body: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const { icon: PublishIcon, action } = publishing[mode];

  useLayoutEffect(() => {
    if (!invalidField.current) return;
    const field = document.getElementById(invalidField.current);
    invalidField.current = undefined;
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: "center" });
  }, [errors]);

  // Keep header content stable across the shared layout's context updates.
  const actions = useMemo(() => (
    <div className={`${styles.actions} admin-records`}>
      <button type="submit" form="post-form" value="preview" disabled={!!saving || checkingImage}>
        <Eye size={17} /> Preview post
      </button>
      {mode !== "later" && (
        <button type="submit" form="post-form" value="draft" disabled={!!saving || checkingImage}>
          {saving === "draft" ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
          {saving === "draft" ? "Saving…" : "Save draft"}
        </button>
      )}
      <button className={styles.primary} type="submit" form="post-form" value="submit" disabled={!!saving || checkingImage}>
        {saving === "submit" ? <Loader2 className="animate-spin" size={17} />
          : mode === "later" ? <CalendarClock size={17} /> : <Send size={16} />}
        {saving === "submit" ? "Submitting…" : action}
      </button>
    </div>
  ), [saving, checkingImage, mode, action]);

  function openPreview(type: NonNullable<typeof preview>["type"]) {
    setPreview({ type, body: type === "post" ? editor.current?.innerHTML || "" : "" });
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }

  function clearError(field: Field) {
    if (errors[field]) setErrors(previous => ({ ...previous, [field]: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || checkingImage) return;
    const intent = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
    if (!intent) return;
    if (intent === "preview") {
      openPreview("post");
      return;
    }

    const data = new FormData(event.currentTarget);
    const team = String(data.get("team") || "");
    const planned = String(data.get("planned") || "");
    const draft = intent === "draft" || mode === "later";
    const invalid: typeof errors = {};
    if (!title.trim()) invalid.title = "Enter a post title.";
    if (!draft) {
      if (!excerpt.trim()) invalid.excerpt = "Add a short summary of the post.";
      if (!editor.current?.innerText.trim()) invalid.body = "Write the body of your post.";
      if (!team) invalid.team = "Choose a team for this post.";
      if (!featured) invalid.featured = "Choose a featured image.";
    }
    if (mode === "later" && !(Date.parse(planned) > Date.now())) invalid.planned = "Choose a future date and time.";
    const firstInvalid = (Object.keys(invalid) as Field[])[0];
    invalidField.current = firstInvalid;
    setErrors(invalid);
    if (firstInvalid) return;

    const payload = new FormData();
    payload.set("title", title.trim());
    payload.set("category", category);
    payload.set("excerpt", excerpt.trim());
    // A title-only draft has one empty paragraph in the HTML document.
    payload.set("content_html", editor.current?.innerHTML || "<p><br></p>");
    payload.set("status", draft ? "draft" : mode);
    if (team) payload.set("assigned_members", team);
    if (mode === "later") payload.set("scheduled_at", new Date(planned).toISOString());
    if (featured) payload.set("featured_image", featured);
    if (featured && imageAlt.trim()) payload.set("featured_image_alt", imageAlt.trim());
    if (supporting) payload.set("supporting_file", supporting);

    submitting.current = true;
    setSaving(intent === "draft" ? "draft" : "submit");
    setSubmissionError("");
    try {
      const response = await api.postMultipart<{ success: boolean; post: Post }>("/posts", payload);
      if (!response?.success || response.post?.status !== payload.get("status")) {
        throw new Error("Couldn’t confirm that the post was saved with the selected status.");
      }
      gooeyToast.success(intent === "draft" ? "Draft saved." : publishing[mode].success);
      setTitle("");
      setExcerpt("");
      setWords(0);
      setFeatured(null);
      setImageAlt("");
      setSupporting(null);
      setMode("published");
      setCategory("article");
      setRevision(current => current + 1);
      window.scrollTo({ top: 0 });
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "Couldn’t save your post. Try again.");
    } finally {
      submitting.current = false;
      setSaving(null);
    }
  }

  const image = preview?.type === "supporting" ? supportingUrl : featuredUrl;
  return (
    <AdminSidebarLayout pageClassName="cnp-page" mainClassName={`cnp-main ${styles.main}`}
      title="Create post" subtitle="Published posts appear in News on the public site."
      headerActions={actions} centerHeaderActions>
      <form id="post-form" className={`${styles.workspace} admin-records`} key={revision} noValidate onSubmit={submit}
        inert={!!saving} aria-busy={!!saving}>
        <div className={styles.layout}>
          <section className={styles.panel} aria-labelledby="content-title">
            <div className={styles.heading}>
              <h2 id="content-title"><SquarePen size={20} /> Post content</h2>
              <span className={styles.count}>
                {words} {words === 1 ? "word" : "words"}
                <span className={styles.readTime}><Clock3 size={14} /> {Math.ceil(words / 200)} min read</span>
              </span>
            </div>
            <div className={styles.fields}>
              {submissionError && <p className={styles.error} role="alert">{submissionError} Your changes are still in the editor.</p>}
              <div className={styles.field}>
                <label className={styles.label} htmlFor="title">Post title <span aria-hidden="true">*</span></label>
                <input id="title" className={styles.title} maxLength={255} placeholder="Enter a post title"
                  value={title} onChange={event => { setTitle(event.target.value); clearError("title"); }}
                  onKeyDown={event => {
                    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    document.getElementById("excerpt")?.focus();
                  }}
                  required aria-invalid={!!errors.title} aria-describedby={errors.title && "title-error"} />
                {errors.title && <p className={styles.error} id="title-error">{errors.title}</p>}
              </div>
              <div className={styles.field}>
                <div className={styles.labelRow}>
                  <label className={styles.label} htmlFor="excerpt">Excerpt <span aria-hidden="true">*</span></label>
                  <span className={styles.count}>{excerpt.length} / 500</span>
                </div>
                <textarea id="excerpt" maxLength={500} rows={3} value={excerpt}
                  placeholder="Write a short summary of the post…"
                  aria-required={mode !== "later"} aria-invalid={!!errors.excerpt} aria-describedby={errors.excerpt && "excerpt-error"}
                  onChange={event => { setExcerpt(event.target.value); clearError("excerpt"); }} />
                {errors.excerpt && <p className={styles.error} id="excerpt-error">{errors.excerpt}</p>}
              </div>
              <PostEditor editor={editor} required={mode !== "later"} error={errors.body} onChange={count => { setWords(count); clearError("body"); }} />
              <PostFile file={supporting} imageUrl={supportingUrl} onChange={setSupporting} onPreview={() => openPreview("supporting")} />
            </div>
          </section>

          <aside className={styles.sidebar}>
            <section className={styles.panel} aria-labelledby="settings-title">
              <div className={styles.heading}>
                <h2 id="settings-title"><SlidersHorizontal size={20} /> Post settings</h2>
              </div>
              <div className={styles.fields}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="category">Category</label>
                  <div className={styles.select}>
                    <FileText size={17} />
                    <select id="category" value={category} onChange={event => setCategory(event.target.value)}>
                      <option value="article">Article</option>
                      <option value="research">Research</option>
                      <option value="journal">Journal</option>
                      <option value="announcement">Announcement</option>
                    </select>
                    <ChevronDown size={16} />
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="team">Assigned team <span aria-hidden="true">*</span></label>
                  <div className={styles.select}>
                    <Users size={17} />
                    <select name="team" id="team" defaultValue="" onChange={() => clearError("team")}
                      aria-required={mode !== "later"} aria-invalid={!!errors.team} aria-describedby={errors.team && "team-error"}>
                      <option value="">Select a team</option>
                      <option value="board-a">Editorial Board A</option>
                      <option value="board-b">Editorial Board B</option>
                      <option value="peer-review">Peer Review Team</option>
                    </select>
                    <ChevronDown size={16} />
                  </div>
                  {errors.team && <p className={styles.error} id="team-error">{errors.team}</p>}
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="publish-mode">Publishing</label>
                  <div className={styles.select}>
                    <PublishIcon size={17} />
                    <select id="publish-mode" value={mode} aria-describedby={mode === "pending" ? "review-help" : undefined}
                      onChange={event => { setMode(event.target.value as Mode); clearError("planned"); }}>
                      {Object.entries(publishing).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
                    </select>
                    <ChevronDown size={16} />
                  </div>
                  {mode === "pending" && (
                    <p id="review-help" className={styles.note}>Reviewers will find this post in <strong>Approve posts</strong>. It stays private until approved.</p>
                  )}
                </div>
                {mode === "later" && (
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="planned">Planned date and time</label>
                    <input id="planned" name="planned" type="datetime-local" onChange={() => clearError("planned")}
                      required aria-invalid={!!errors.planned} aria-describedby="planned-help" />
                    <p id="planned-help" className={errors.planned ? styles.error : styles.note}>
                      {errors.planned || "Saves a draft with your local date and time. You’ll need to publish it manually."}
                    </p>
                  </div>
                )}
                <div className={styles.byline}><span>Author</span><strong>{author}</strong></div>
              </div>
            </section>
            <section className={styles.panel} aria-labelledby="image-title">
              <div className={styles.heading}>
                <h2 id="image-title"><ImageIcon size={20} /> Featured image <span aria-hidden="true">*</span></h2>
              </div>
              <PostFile featured file={featured} alt={imageAlt} onChecking={setCheckingImage} imageUrl={featuredUrl} error={errors.featured}
                onChange={file => { setFeatured(file); setImageAlt(""); clearError("featured"); }} onPreview={() => openPreview("featured")} />
              {featured && <div className={styles.fields}>
                <label className={styles.field}>
                  <span className={styles.label}>Image alt text</span>
                  <textarea rows={3} maxLength={255} value={imageAlt} aria-describedby="alt-help"
                    onChange={event => setImageAlt(event.target.value)} />
                  <span className={styles.fileHelp} id="alt-help">Describe what the image adds for readers who cannot see it. Leave blank for decorative images.</span>
                </label>
              </div>}
            </section>
            <RecentPosts />
          </aside>
        </div>
      </form>

      <dialog ref={dialog} className={`${styles.dialog} admin-records`} aria-labelledby="preview-title"
        onClose={() => setPreview(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div>
          <div className={styles.heading}>
            <h2 id="preview-title">{preview?.type === "post" ? "Post preview" : "Image preview"}</h2>
            <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}><X size={20} /></button>
          </div>
          {preview && image && <div className={styles.previewImage}><Image src={image} alt={preview.type === "supporting" ? "Supporting image" : imageAlt} fill unoptimized /></div>}
          {preview?.type === "post" && (
            <article>
              <span>{category} · {author}</span>
              <h2>{title.trim() || "Untitled post"}</h2>
              <p>{excerpt}</p>
              <div className={styles.prose}>{renderPostBody(preview.body)}</div>
              {supporting && <footer>Attachment · {supporting.name}</footer>}
            </article>
          )}
        </div>
      </dialog>
    </AdminSidebarLayout>
  );
}
