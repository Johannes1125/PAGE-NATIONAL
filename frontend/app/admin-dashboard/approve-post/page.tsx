"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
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
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import { api } from "../../lib/api-client";
import { externalUrl } from "../../lib/post-body";
import type { PublicPost } from "../../lib/public-post";
import NewsArticle from "../../components/NewsArticle";
import { adminDate } from "../admin-dates";
import "./approve-post.css";

const PAGE_SIZE = 5;
const STACKED_LAYOUT = "(max-width: 1100px)";

const attachmentLabels: Record<string, string> = {
  featured_image: "Featured image",
  proof_of_payment: "Proof of payment",
  supporting: "Supporting file",
};

type PendingPost = PublicPost & { status: "pending"; reviewVersion: string };

type Decision = "approve" | "decline";
type QueueState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; posts: PendingPost[] };

function categoryOf(post: PendingPost) {
  return post.category?.trim().toLowerCase() || "general";
}

export default function ApprovePostPage() {
  const [queue, setQueue] = useState<QueueState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<PendingPost["id"] | null>(null);
  const [previewDate, setPreviewDate] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [submissionError, setSubmissionError] = useState<"failed" | "stale" | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const needsRefresh = submissionError === "stale";

  const queueHeadingRef = useRef<HTMLHeadingElement>(null);
  const reviewRef = useRef<HTMLElement>(null);
  const postHeadingRef = useRef<HTMLHeadingElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const feedbackRef = useRef<HTMLTextAreaElement>(null);
  const dialogRefreshRef = useRef<HTMLButtonElement>(null);
  const reviewRefreshRef = useRef<HTMLButtonElement>(null);
  const decisionTriggerRef = useRef<HTMLButtonElement | null>(null);
  const decisionInFlight = useRef(false);
  const postButtonsRef = useRef(new Map<PendingPost["id"], HTMLButtonElement>());
  const focusAfterDecision = useRef<"queue" | "post" | null>(null);

  useEffect(() => {
    let active = true;
    api.get<{ success: boolean; posts: PendingPost[] }>("/posts?status=pending").then(
      (result) => {
        if (!active) return;
        if (result?.success !== true || !Array.isArray(result.posts) || result.posts.some((post) => (
          post?.status !== "pending" || typeof post.reviewVersion !== "string"
          || !post.reviewVersion.trim() || !Array.isArray(post.attachments)
        ))) {
          setQueue({ status: "error" });
          return;
        }
        setPreviewDate(new Date().toISOString());
        setQueue({ status: "ready", posts: result.posts });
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

  useLayoutEffect(() => {
    if (needsRefresh) (decision ? dialogRefreshRef : reviewRefreshRef).current?.focus();
  }, [decision, needsRefresh]);
  useLayoutEffect(() => {
    if (feedbackError) feedbackRef.current?.focus();
  }, [feedbackError]);

  const posts = queue.status === "ready" ? queue.posts : [];
  const categories = Array.from(new Set([
    ...posts.map(categoryOf),
    ...(category === "all" ? [] : [category]),
  ])).sort();
  const search = query.trim().toLowerCase();
  const filteredPosts = posts.filter((post) => (
    (category === "all" || categoryOf(post) === category)
    && [post.title, post.author].some((field) => field?.toLowerCase().includes(search))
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
    if (decisionInFlight.current) return;
    dialogRef.current?.close();
    setDecision(null);
    setSubmissionError(null);
    setReviewOpen(false);
    setQueue({ status: "loading" });
    setLoadAttempt((attempt) => attempt + 1);
    queueHeadingRef.current?.focus();
  }

  function selectPost(post: PendingPost, fromQueue = false) {
    setPreviewDate(new Date().toISOString());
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
    if (needsRefresh || decisionInFlight.current) return;
    decisionTriggerRef.current = trigger;
    setPreviewDate(new Date().toISOString());
    setDecision(nextDecision);
    setFeedback("");
    setFeedbackError("");
    setSubmissionError(null);
  }

  useEffect(() => {
    if (decision && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [decision]);

  function closeDecision() {
    if (decisionInFlight.current) return;
    dialogRef.current?.close();
    setDecision(null);
    if (!needsRefresh) decisionTriggerRef.current?.focus();
  }

  async function submitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPost || !decision || decisionInFlight.current || needsRefresh) return;

    const note = feedback.trim();
    if (decision === "decline" && note.length < 5) {
      setFeedbackError("Enter at least 5 characters of feedback.");
      if (feedbackError) feedbackRef.current?.focus();
      return;
    }

    const post = selectedPost;
    decisionInFlight.current = true;
    setIsSubmitting(true);
    setSubmissionError(null);
    try {
      const action = decision === "decline" ? "reject" : "approve";
      const result = await api.post(`/posts/${post.id}/${action}`, {
        reviewVersion: post.reviewVersion,
        ...(decision === "decline" && { feedback: note }),
      });
      if (result?.success !== true) {
        setSubmissionError("failed");
        return;
      }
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
    } catch (error) {
      const stale = error instanceof Error && "status" in error && (error.status === 409 || error.status === 404);
      setSubmissionError(stale ? "stale" : "failed");
    } finally {
      decisionInFlight.current = false;
      setIsSubmitting(false);
    }
  }

  const isApproval = decision === "approve";

  return (
    <AdminSidebarLayout
      pageClassName="approve-page"
      mainClassName="approve-main"
      title="Approve posts"
      subtitle="Review posts before they’re published."
    >
      <div className="approve-content admin-records">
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
                <span className="approve-queue__count">
                  {posts.length}<span className="sr-only"> pending {posts.length === 1 ? "post" : "posts"}</span>
                </span>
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
                    <span className="sr-only">Search posts by title or author</span>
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
                    <span className="sr-only">Filter posts by category</span>
                    <select
                      value={category}
                      onChange={(event) => {
                        setCategory(event.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="all">All categories</option>
                      {categories.map((value) => (
                        <option key={value} value={value}>{value.charAt(0).toUpperCase() + value.slice(1)}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} aria-hidden="true" />
                  </label>
                </div>

                <div className="approve-queue__range">
                  <p role="status">
                    {filteredPosts.length
                      ? `${visibleRange} of ${filteredPosts.length} pending ${filteredPosts.length === 1 ? "post" : "posts"}`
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

                <ul className="approve-queue__list" role="list">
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
                          <span>Created · {adminDate(post.created_at)}</span>
                        </span>
                        <span className="approve-post-row__open">Review full post</span>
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
                  <span className="approve-review__category"><FileText size={16} aria-hidden="true" /> Post preview</span>
                  <nav className="approve-post-nav" aria-label="Browse pending posts">
                    <button
                      type="button"
                      aria-label="Previous post"
                      disabled={selectedIndex === 0}
                      onClick={() => navigatePost(selectedIndex - 1)}
                    >
                      <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                    <span role="status">{selectedIndex + 1} of {filteredPosts.length}</span>
                    <button
                      type="button"
                      aria-label="Next post"
                      disabled={selectedIndex === filteredPosts.length - 1}
                      onClick={() => navigatePost(selectedIndex + 1)}
                    >
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </nav>
                </div>
                <h2 id="approve-post-title" ref={postHeadingRef} tabIndex={-1}>
                  {selectedPost.title}
                </h2>
                <dl className="approve-review__metadata">
                  <div>
                    <dt>Post created</dt>
                    <dd>{selectedPost.created_at ? adminDate(selectedPost.created_at, true) : "No creation date saved"}</dd>
                  </div>
                  <div><dt>Publication date</dt><dd>Today if approved now</dd></div>
                </dl>
              </header>

              <div className="approve-review__paper">
                <NewsArticle
                  key={selectedPost.id}
                  article={{ ...selectedPost, published_at: previewDate }}
                  preview
                />

                {Boolean(selectedPost.attachments?.length) && (
                  <section className="approve-review__attachments">
                    <h3>Post attachments <span>{selectedPost.attachments?.length}</span></h3>
                    <ul>
                      {selectedPost.attachments?.map((file) => {
                        const href = externalUrl(file.file_path);
                        const label = attachmentLabels[file.file_type] || "Attachment";
                        return (
                          <li key={file.id}>
                            <Paperclip size={18} aria-hidden="true" />
                            {href ? (
                              <a href={href} target="_blank" rel="noopener noreferrer">
                                <span>{file.file_name || label} · {label}{file.file_type !== "featured_image" && file.file_type !== "supporting" && " · Private"}</span>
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
                {needsRefresh ? (
                  <button type="button" className="approve-button approve-button--primary" ref={reviewRefreshRef} onClick={reloadQueue}>
                    <RotateCw size={16} aria-hidden="true" /> Refresh queue to continue
                  </button>
                ) : (
                  <>
                    <span className="approve-review__status">Publishes immediately on approval</span>
                    <button
                      type="button"
                      className="approve-button"
                      onClick={(event) => openDecision("decline", event.currentTarget)}
                    >
                      <MessageSquareText size={17} aria-hidden="true" /> Decline post
                    </button>
                    <button
                      type="button"
                      className="approve-button approve-button--primary"
                      onClick={(event) => openDecision("approve", event.currentTarget)}
                    >
                      <Check size={18} aria-hidden="true" /> Approve and publish post
                    </button>
                  </>
                )}
              </footer>
            </article>
          ) : (
            <div className={`approve-state${posts.length ? " approve-state--filtered" : ""}`}>
              {queue.status === "loading" ? (
                <AdminTypewriterLoader label="Loading pending posts…" />
              ) : queue.status === "error" ? (
                <>
                  <span className="approve-state__icon"><AlertCircle size={30} aria-hidden="true" /></span>
                  <h2 role="alert">Couldn’t load pending posts</h2>
                  <p>Try again to reload the queue. If the problem continues, contact your site administrator.</p>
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
                  <h2>No posts to review</h2>
                  <p>Posts submitted for review will appear here.</p>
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
        className="approve-dialog admin-records"
        aria-labelledby="approve-dialog-title"
        aria-describedby="approve-dialog-description"
        onCancel={(event) => {
          event.preventDefault();
          closeDecision();
        }}
      >
        {decision && selectedPost && (
          <form onSubmit={submitDecision}>
            <h2 id="approve-dialog-title">{isApproval ? "Approve and publish this post?" : "Decline this post?"}</h2>
            <p className="approve-dialog__post">{selectedPost.title}</p>
            <p id="approve-dialog-description">
              {isApproval
                ? "This post will appear immediately in News on the PAGE website with today’s publication date."
                : "The post will stay off the public website. Your feedback will be saved with the post."}
            </p>
            {!isApproval && (
              <div className="approve-feedback">
                <label htmlFor="approve-feedback">Reason for declining the post</label>
                <p id="approve-feedback-hint">Enter at least 5 characters.</p>
                <textarea
                  id="approve-feedback"
                  ref={feedbackRef}
                  rows={4}
                  value={feedback}
                  autoFocus
                  disabled={isSubmitting || needsRefresh}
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
            {needsRefresh && (
              <p className="approve-error" role="alert">This post changed or was already reviewed. Refresh the queue to continue.</p>
            )}
            {submissionError === "failed" && (
              <p className="approve-error" role="alert">
                {isApproval ? "Couldn’t approve the post. Try again." : "Couldn’t decline the post. Your feedback is still here. Try again."}
              </p>
            )}
            <div className="approve-dialog__actions">
              <button type="button" className="approve-button" disabled={isSubmitting} onClick={closeDecision}>
                {needsRefresh ? "Close" : "Cancel"}
              </button>
              {needsRefresh ? (
                <button type="button" className="approve-button approve-button--primary" ref={dialogRefreshRef} onClick={reloadQueue}>
                  Refresh queue
                </button>
              ) : (
                <button type="submit" className={`approve-button ${isApproval ? "approve-button--primary" : "approve-button--decline"}`} disabled={isSubmitting}>
                  {isSubmitting ? (isApproval ? "Publishing…" : "Declining…") : (isApproval ? "Approve and publish post" : "Decline post")}
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>
    </AdminSidebarLayout>
  );
}
