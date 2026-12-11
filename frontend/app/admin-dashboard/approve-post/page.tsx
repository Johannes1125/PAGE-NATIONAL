"use client";

import { createElement, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Inbox,
  MessageSquareText,
  Paperclip,
  RotateCw,
  Search,
} from "lucide-react";
import { gooeyToast } from "goey-toast";
import { Bricolage_Grotesque } from "next/font/google";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import { api } from "../../lib/api-client";
import "./approve-post.css";

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz"],
  variable: "--font-bricolage-grotesque",
  display: "swap",
});

const PAGE_SIZE = 5;
const STACKED_LAYOUT = "(max-width: 1100px)";

const dateFormat = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "Asia/Manila",
});

const attachmentLabels: Record<string, string> = {
  featured_image: "Featured image",
  proof_of_payment: "Proof of payment",
  supporting: "Supporting file",
};

const bodyElements = new Set([
  "b", "blockquote", "br", "code", "dd", "div", "dl", "dt", "em", "h2", "h3", "h4",
  "h5", "h6", "hr", "i", "li", "ol", "p", "pre", "s", "strong", "sub", "sup", "u", "ul",
]);
const omittedElements = new Set(["iframe", "object", "script", "style", "svg", "template"]);

type Attachment = {
  id: string | number;
  file_name: string;
  file_path: string;
  file_type: string;
};

type PendingPost = {
  id: string | number;
  title: string;
  author?: string | null;
  category?: string | null;
  created_at: string;
  excerpt?: string | null;
  content_html?: string | null;
  user?: { university?: string | null };
  attachments?: Attachment[];
};

type Decision = "approve" | "decline";
type QueueState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; posts: PendingPost[] };

function categoryOf(post: PendingPost) {
  return post.category?.trim().toLowerCase() || "general";
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : dateFormat.format(date);
}

function externalUrl(value: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function renderPostBody(html: string): ReactNode {
  // Parse in an inert template and rebuild the editor's formatting without its attributes.
  const template = document.createElement("template");
  template.innerHTML = html;

  function renderNode(node: ChildNode, index: number): ReactNode {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof Element)) return null;

    const tag = node.localName;
    if (omittedElements.has(tag)) return null;

    const children = Array.from(node.childNodes, renderNode);
    if (tag === "a") {
      const href = externalUrl(node.getAttribute("href"));
      if (href) {
        return <a key={index} href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
      }
    }
    if (tag === "img") {
      const href = externalUrl(node.getAttribute("src"));
      if (href) {
        return (
          <a key={index} href={href} target="_blank" rel="noopener noreferrer">
            {node.getAttribute("alt") || "Open inline image"}
          </a>
        );
      }
    }
    if (!bodyElements.has(tag)) return children;
    if (tag === "br" || tag === "hr") return createElement(tag, { key: index });
    return createElement(tag, { key: index }, children);
  }

  if (!template.content.textContent?.trim() && !template.content.querySelector("img")) return null;
  return Array.from(template.content.childNodes, renderNode);
}

export default function ApprovePostPage() {
  const [queue, setQueue] = useState<QueueState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<PendingPost["id"] | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [submissionError, setSubmissionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const queueHeadingRef = useRef<HTMLHeadingElement>(null);
  const reviewRef = useRef<HTMLElement>(null);
  const postHeadingRef = useRef<HTMLHeadingElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const feedbackRef = useRef<HTMLTextAreaElement>(null);
  const decisionTriggerRef = useRef<HTMLButtonElement | null>(null);
  const postButtonsRef = useRef(new Map<PendingPost["id"], HTMLButtonElement>());
  const focusAfterDecision = useRef<"queue" | "post" | null>(null);

  useEffect(() => {
    let active = true;
    api.get<{ posts: PendingPost[] }>("/posts?status=pending").then(
      ({ posts }) => {
        if (active) setQueue({ status: "ready", posts: posts ?? [] });
      },
      () => {
        if (active) setQueue({ status: "error" });
      },
    );
    return () => { active = false; };
  }, [loadAttempt]);

  useLayoutEffect(() => {
    if (focusAfterDecision.current === "post") {
      postHeadingRef.current?.focus({ preventScroll: true });
      reviewRef.current?.scrollIntoView({ block: "start" });
    } else if (focusAfterDecision.current === "queue") {
      queueHeadingRef.current?.focus();
    }
    focusAfterDecision.current = null;
  }, [queue]);

  const posts = queue.status === "ready" ? queue.posts : [];
  const categories = Array.from(new Set([
    ...posts.map(categoryOf),
    ...(category === "all" ? [] : [category]),
  ])).sort();
  const search = query.trim().toLowerCase();
  const filteredPosts = posts.filter((post) => (
    (category === "all" || categoryOf(post) === category)
    && [post.title, post.author, post.user?.university].some((field) => field?.toLowerCase().includes(search))
  ));
  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visiblePosts = filteredPosts.slice(start, start + PAGE_SIZE);
  const visibleRange = visiblePosts.length === 1
    ? String(start + 1)
    : `${start + 1}–${start + visiblePosts.length}`;
  const selectedPost = visiblePosts.find((post) => post.id === selectedId) ?? visiblePosts[0];
  const selectedIndex = selectedPost ? filteredPosts.indexOf(selectedPost) : -1;
  const hasFilters = Boolean(query) || category !== "all";

  function resetFilters() {
    setQuery("");
    setCategory("all");
    setPage(1);
  }

  function reloadQueue() {
    setReviewOpen(false);
    setQueue({ status: "loading" });
    setLoadAttempt((attempt) => attempt + 1);
    queueHeadingRef.current?.focus();
  }

  function selectPost(post: PendingPost, fromQueue = false) {
    setSelectedId(post.id);
    setReviewOpen(true);

    requestAnimationFrame(() => {
      if (window.matchMedia(STACKED_LAYOUT).matches) {
        if (fromQueue) postHeadingRef.current?.focus({ preventScroll: true });
        reviewRef.current?.scrollIntoView({ block: "start" });
      } else if (reviewRef.current && reviewRef.current.getBoundingClientRect().top < 96) {
        reviewRef.current.scrollIntoView({ block: "start" });
      }
    });
  }

  function navigatePost(index: number) {
    const post = filteredPosts[index];
    if (!post) return;
    setPage(Math.floor(index / PAGE_SIZE) + 1);
    selectPost(post);
  }

  function returnToQueue() {
    setReviewOpen(false);
    requestAnimationFrame(() => {
      const selectedButton = selectedPost && postButtonsRef.current.get(selectedPost.id);
      (selectedButton || queueHeadingRef.current)?.focus();
    });
  }

  function openDecision(nextDecision: Decision, trigger: HTMLButtonElement) {
    decisionTriggerRef.current = trigger;
    setDecision(nextDecision);
    setFeedback("");
    setFeedbackError("");
    setSubmissionError("");
  }

  useEffect(() => {
    if (decision && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [decision]);

  function closeDecision() {
    if (isSubmitting) return;
    dialogRef.current?.close();
    setDecision(null);
    decisionTriggerRef.current?.focus();
  }

  async function submitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPost || !decision || isSubmitting) return;

    const note = feedback.trim();
    if (decision === "decline" && note.length < 5) {
      setFeedbackError("Enter at least 5 characters of feedback.");
      feedbackRef.current?.focus();
      return;
    }

    const post = selectedPost;
    setIsSubmitting(true);
    setSubmissionError("");
    try {
      const action = decision === "decline" ? "reject" : "approve";
      await api.post(`/posts/${post.id}/${action}`, decision === "decline" ? { feedback: note } : {});
      const nextPost = filteredPosts[selectedIndex + 1] ?? filteredPosts[selectedIndex - 1];
      const nextIndex = Math.max(0, Math.min(selectedIndex, filteredPosts.length - 2));
      focusAfterDecision.current = nextPost ? "post" : "queue";
      setQueue({ status: "ready", posts: posts.filter(({ id }) => id !== post.id) });
      setPage(Math.floor(nextIndex / PAGE_SIZE) + 1);
      setSelectedId(nextPost?.id ?? null);
      setReviewOpen(Boolean(nextPost));
      dialogRef.current?.close();
      setDecision(null);

      gooeyToast.success(decision === "approve" ? "Post approved and published." : "Post declined. Feedback saved.");
    } catch {
      setSubmissionError(decision === "approve"
        ? "Couldn’t approve the post. Try again."
        : "Couldn’t decline the post. Your feedback is still here. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const postBody = selectedPost?.content_html ? renderPostBody(selectedPost.content_html) : null;
  const isApproval = decision === "approve";

  return (
    <AdminSidebarLayout
      pageClassName="approve-page"
      mainClassName={`approve-main ${bricolageGrotesque.variable}`}
      title="Approve posts"
      subtitle="Review submissions before they appear on the PAGE website."
    >
      <div className="approve-content">
        <div
          className="approve-workspace"
          data-review-open={reviewOpen && Boolean(selectedPost)}
          data-has-posts={posts.length > 0}
        >
          <section className="approve-queue" aria-labelledby="approve-queue-title">
            <header className="approve-queue__header">
              <span className="approve-queue__icon"><Inbox size={21} aria-hidden="true" /></span>
              <h2 id="approve-queue-title" ref={queueHeadingRef} tabIndex={-1}>Review queue</h2>
              {queue.status === "ready" && (
                <span className="approve-queue__count" aria-label={`${posts.length} pending`}>{posts.length}</span>
              )}
              {posts.length > 0 && (
                <button type="button" className="approve-queue__refresh" aria-label="Refresh queue" onClick={reloadQueue}>
                  <RotateCw size={16} aria-hidden="true" />
                </button>
              )}
            </header>

            {posts.length > 0 && (
              <>
                <div className="approve-filters">
                  <label className="approve-field">
                    <span className="sr-only">Search by title or author</span>
                    <Search size={17} aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Search title or author"
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(1);
                      }}
                    />
                  </label>
                  <label className="approve-field approve-field--category">
                    <span className="sr-only">Filter by category</span>
                    <select
                      value={category}
                      onChange={(event) => {
                        setCategory(event.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="all">All categories</option>
                      {categories.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                    <ChevronDown size={16} aria-hidden="true" />
                  </label>
                </div>

                <div className="approve-queue__range">
                  <p role="status">
                    {filteredPosts.length
                      ? `${visibleRange} of ${filteredPosts.length} pending`
                      : "No matching posts"}
                  </p>
                  {totalPages > 1 && (
                    <nav className="approve-pagination" aria-label={`Review queue, page ${currentPage} of ${totalPages}`}>
                      <button
                        type="button"
                        aria-label="Previous page"
                        disabled={currentPage === 1}
                        onClick={() => setPage(currentPage - 1)}
                      >
                        <ChevronLeft size={18} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next page"
                        disabled={currentPage === totalPages}
                        onClick={() => setPage(currentPage + 1)}
                      >
                        <ChevronRight size={18} aria-hidden="true" />
                      </button>
                    </nav>
                  )}
                  {hasFilters && <button type="button" onClick={resetFilters}>Clear filters</button>}
                </div>

                <ul className="approve-queue__list">
                  {visiblePosts.map((post) => (
                    <li key={post.id}>
                      <button
                        type="button"
                        className="approve-post-row"
                        aria-current={post.id === selectedPost?.id ? "true" : undefined}
                        aria-controls="approve-post-review"
                        onClick={() => selectPost(post, true)}
                        ref={(button) => {
                          if (button) postButtonsRef.current.set(post.id, button);
                          else postButtonsRef.current.delete(post.id);
                        }}
                      >
                        <span className="approve-post-row__category">{categoryOf(post)}</span>
                        <span className="approve-post-row__title">{post.title}</span>
                        <span className="approve-post-row__metadata">
                          {post.author && <span>{post.author}</span>}
                          <span>{dateLabel(post.created_at)}</span>
                        </span>
                        <ChevronRight size={17} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>

              </>
            )}
          </section>

          {selectedPost ? (
            <article className="approve-review" id="approve-post-review" aria-labelledby="approve-post-title" ref={reviewRef}>
              <header className="approve-review__masthead">
                <div className="approve-review__top">
                  <button type="button" className="approve-back" onClick={returnToQueue}>
                    <ArrowLeft size={17} aria-hidden="true" /> Back to queue
                  </button>
                  <span className="approve-review__category"><FileText size={16} aria-hidden="true" /> {categoryOf(selectedPost)}</span>
                  <nav className="approve-post-nav" aria-label="Browse submissions">
                    <button
                      type="button"
                      aria-label="Previous submission"
                      disabled={selectedIndex === 0}
                      onClick={() => navigatePost(selectedIndex - 1)}
                    >
                      <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                    <span role="status">{selectedIndex + 1} of {filteredPosts.length}</span>
                    <button
                      type="button"
                      aria-label="Next submission"
                      disabled={selectedIndex === filteredPosts.length - 1}
                      onClick={() => navigatePost(selectedIndex + 1)}
                    >
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </nav>
                </div>
                <h2 id="approve-post-title" ref={postHeadingRef} tabIndex={-1}>{selectedPost.title}</h2>
                <dl className="approve-review__metadata">
                  <div><dt>Submitted by</dt><dd>{selectedPost.author || "Author unavailable"}</dd></div>
                  {selectedPost.user?.university && <div><dt>Institution</dt><dd>{selectedPost.user.university}</dd></div>}
                  <div><dt>Submitted on</dt><dd>{dateLabel(selectedPost.created_at)}</dd></div>
                </dl>
              </header>

              <div className="approve-review__paper">
                {selectedPost.excerpt?.trim() && (
                  <section className="approve-review__summary">
                    <h3>Summary</h3>
                    <p>{selectedPost.excerpt}</p>
                  </section>
                )}

                <section className="approve-review__body">
                  <h3>Post content</h3>
                  {postBody ? <div className="approve-prose">{postBody}</div> : <p>No post content was submitted.</p>}
                </section>

                {Boolean(selectedPost.attachments?.length) && (
                  <section className="approve-review__attachments">
                    <h3>Attachments <span>{selectedPost.attachments?.length}</span></h3>
                    <ul>
                      {selectedPost.attachments?.map((file) => {
                        const href = externalUrl(file.file_path);
                        const label = attachmentLabels[file.file_type] || "Attachment";
                        return (
                          <li key={file.id}>
                            <Paperclip size={18} aria-hidden="true" />
                            {href ? (
                              <a href={href} target="_blank" rel="noopener noreferrer">
                                {file.file_name || label}
                                <ArrowUpRight size={16} aria-hidden="true" />
                              </a>
                            ) : <span>{file.file_name || label} (link unavailable)</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </div>

              <footer className="approve-review__actions">
                <span className="approve-review__status">Awaiting review</span>
                <button
                  type="button"
                  className="approve-button"
                  onClick={(event) => openDecision("decline", event.currentTarget)}
                >
                  <MessageSquareText size={17} aria-hidden="true" /> Decline
                </button>
                <button
                  type="button"
                  className="approve-button approve-button--primary"
                  onClick={(event) => openDecision("approve", event.currentTarget)}
                >
                  <Check size={18} aria-hidden="true" /> Approve and publish
                </button>
              </footer>
            </article>
          ) : (
            <div className={`approve-state${posts.length ? " approve-state--filtered" : ""}`}>
              {queue.status === "loading" ? (
                <p role="status"><RotateCw className="approve-spinner" size={19} aria-hidden="true" /> Loading submissions…</p>
              ) : queue.status === "error" ? (
                <>
                  <span className="approve-state__icon"><AlertCircle size={30} aria-hidden="true" /></span>
                  <h2 role="alert">Couldn’t load submissions</h2>
                  <p>Try loading the review queue again.</p>
                  <button type="button" className="approve-button" onClick={reloadQueue}>Try again</button>
                </>
              ) : posts.length > 0 ? (
                <>
                  <span className="approve-state__icon"><Search size={30} aria-hidden="true" /></span>
                  <h2>No matching posts</h2>
                  <p>Try another search or choose a different category.</p>
                </>
              ) : (
                <>
                  <span className="approve-state__icon"><ClipboardCheck size={31} aria-hidden="true" /></span>
                  <h2>You’re all caught up</h2>
                  <p>New submissions will appear here when they’re ready for review.</p>
                  <button type="button" className="approve-button" onClick={reloadQueue}>
                    <RotateCw size={16} aria-hidden="true" /> Refresh queue
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="approve-dialog"
        data-decline={decision === "decline"}
        aria-labelledby="approve-dialog-title"
        aria-describedby="approve-dialog-description"
        onCancel={(event) => {
          event.preventDefault();
          closeDecision();
        }}
      >
        {decision && selectedPost && (
          <form onSubmit={submitDecision}>
            <h2 id="approve-dialog-title">{isApproval ? "Approve and publish?" : "Decline this post?"}</h2>
            <p className="approve-dialog__post">{selectedPost.title}</p>
            <p id="approve-dialog-description">
              {isApproval
                ? "This post will be published immediately on the PAGE website."
                : "The post will stay off the PAGE website. Your feedback will be saved with the submission."}
            </p>
            {!isApproval && (
              <div className="approve-feedback">
                <label htmlFor="approve-feedback">Feedback for the author</label>
                <p id="approve-feedback-hint">Enter at least 5 characters.</p>
                <textarea
                  id="approve-feedback"
                  ref={feedbackRef}
                  rows={4}
                  value={feedback}
                  autoFocus
                  disabled={isSubmitting}
                  aria-required="true"
                  aria-invalid={Boolean(feedbackError)}
                  aria-describedby={feedbackError ? "approve-feedback-hint approve-feedback-error" : "approve-feedback-hint"}
                  onChange={(event) => {
                    setFeedback(event.target.value);
                    setFeedbackError("");
                  }}
                />
                {feedbackError && <p id="approve-feedback-error" className="approve-error" role="alert">{feedbackError}</p>}
              </div>
            )}
            {submissionError && <p className="approve-error" role="alert">{submissionError}</p>}
            <div className="approve-dialog__actions">
              <button type="button" className="approve-button" disabled={isSubmitting} onClick={closeDecision}>Cancel</button>
              <button type="submit" className={`approve-button ${isApproval ? "approve-button--primary" : "approve-button--decline"}`} disabled={isSubmitting}>
                {isSubmitting ? (isApproval ? "Publishing…" : "Declining…") : (isApproval ? "Approve and publish" : "Decline post")}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </AdminSidebarLayout>
  );
}
