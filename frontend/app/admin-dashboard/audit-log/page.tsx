"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart3, BookOpen, ChevronLeft, ChevronRight, Clock, Edit, FileText, Filter,
  Globe, RefreshCw, Search, Trash2, UserRound, XOctagon,
} from "lucide-react";
import { gooeyToast } from "goey-toast";
import { api } from "../../lib/api-client";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import EditPostDialog from "./EditPostDialog";
import {
  canPublishDraft,
  formatPostDate,
  getDraftPublishIssue,
  getPostCounts,
  getPostDirectoryPage,
  getPostStatusLabel,
  getPostTimelineDate,
  postCategories,
  postStatusFilters,
  toPostUpdate,
  type DirectoryPost,
  type PostEdit,
  type SortOrder,
  type StatusFilter,
} from "./post-directory";
import "goey-toast/styles.css";
import "./audit-log.css";
import "../admin-dashboard.css";

const statsCards = [
  { key: "total", accent: "navy", label: "Total posts", icon: BarChart3 },
  { key: "published", accent: "blue", label: "Published", icon: Globe },
  { key: "pending", accent: "green", label: "Pending review", icon: Clock },
  { key: "rejected", accent: "red", label: "Declined", icon: XOctagon },
  { key: "draft", accent: "navy", label: "Drafts", icon: FileText },
] as const;

type PostUpdateResult = { success: boolean; post: DirectoryPost };
type DirectoryRead =
  | { status: "loading" | "failed" }
  | { status: "ready"; posts: DirectoryPost[] };

async function updatePostWithImage(endpoint: string, body: FormData): Promise<PostUpdateResult> {
  const token = localStorage.getItem("page_user_token");
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "/api"}${endpoint}`, {
    method: "PUT",
    headers,
    body,
  });
  if (response.status === 401) {
    localStorage.removeItem("page_user_token");
    localStorage.removeItem("page_user_payload");
    window.location.href = "/admin-login";
    throw new Error("Session expired. Please log in again.");
  }
  const result: (PostUpdateResult & { message?: string | string[] }) | null =
    await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    const message = Array.isArray(result?.message) ? result.message.join(" ") : result?.message;
    throw new Error(message || "Could not update the post. Try again.");
  }
  return result;
}

export default function AuditLogPage() {
  const [directory, setDirectory] = useState<DirectoryRead>({ status: "loading" });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [requestedPage, setRequestedPage] = useState(1);
  const [editingPost, setEditingPost] = useState<DirectoryPost | null>(null);
  const [pendingAction, setPendingAction] = useState<{ id: DirectoryPost["id"]; type: "delete" | "publish" } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPosts() {
      try {
        const response = await api.get<{ success: boolean; posts: DirectoryPost[] }>("/posts");
        if (response?.success !== true || !Array.isArray(response.posts)) {
          throw new Error("Post records missing from response.");
        }
        if (active) setDirectory({ status: "ready", posts: response.posts });
      } catch {
        if (active) setDirectory({ status: "failed" });
      }
    }

    void loadPosts();
    return () => { active = false; };
  }, [refreshVersion]);

  const posts = directory.status === "ready" ? directory.posts : null;
  const counts = useMemo(() => posts && getPostCounts(posts), [posts]);
  const results = useMemo(() =>
    posts && getPostDirectoryPage(posts, { status, search, category, sort, page: requestedPage }),
  [posts, status, search, category, sort, requestedPage]);
  const page = results?.page ?? 1;
  const totalPages = results?.totalPages ?? 1;
  const firstPage = Math.min(Math.max(1, page - 1), Math.max(1, totalPages - 3));
  const visiblePages = Array.from({ length: Math.min(4, totalPages) }, (_, index) => firstPage + index);
  const isLoading = directory.status === "loading";
  const loadFailed = directory.status === "failed";
  const actionInProgress = pendingAction !== null;

  function refresh() {
    setDirectory({ status: "loading" });
    setRefreshVersion((version) => version + 1);
  }

  async function deletePost(post: DirectoryPost) {
    if (!window.confirm(`Permanently delete the post “${post.title}”?`)) return;
    setPendingAction({ id: post.id, type: "delete" });
    try {
      const response = await api.delete<{ success: boolean }>(`/posts/${post.id}`);
      if (!response.success) throw new Error("Delete failed.");
      setDirectory((current) => current.status === "ready"
        ? { ...current, posts: current.posts.filter(({ id }) => id !== post.id) }
        : current);
      gooeyToast.success("Post deleted.");
    } catch {
      gooeyToast.error("Could not delete the post. Try again.");
    } finally {
      setPendingAction(null);
    }
  }

  function replacePost(id: DirectoryPost["id"], post: DirectoryPost) {
    if (!post || String(post.id) !== String(id)) throw new Error("Could not confirm the change. Refresh and try again.");
    setDirectory((current) => current.status === "ready"
      ? { ...current, posts: current.posts.map((record) => record.id === id ? post : record) }
      : current);
  }

  async function savePost(id: DirectoryPost["id"], edit: PostEdit) {
    const endpoint = `/posts/${id}`;
    const body = toPostUpdate(edit);
    const result = body instanceof FormData
      ? await updatePostWithImage(endpoint, body)
      : await api.put<PostUpdateResult>(endpoint, body);
    if (result?.success !== true) throw new Error("Could not update the post. Try again.");
    replacePost(id, result.post);
    setEditingPost(null);
    gooeyToast.success("Post updated.");
  }

  async function publishDraft(draft: DirectoryPost) {
    if (!canPublishDraft(draft) || !window.confirm(`Publish the post “${draft.title}” now? It will appear in News on the PAGE website.`)) return;
    setPendingAction({ id: draft.id, type: "publish" });
    try {
      const { success, post } = await api.post<{ success: boolean; post: DirectoryPost }>(`/posts/${draft.id}/publish`, {});
      if (!success || post?.status !== "published") throw new Error("Could not confirm publication. Refresh and try again.");
      replacePost(draft.id, post);
      gooeyToast.success("Post published.");
    } catch (cause) {
      gooeyToast.error(cause instanceof Error ? cause.message : "Could not publish the post. Try again.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <>
      <AdminSidebarLayout
        pageClassName="audit-page"
        mainClassName="audit-main"
        title="Post directory"
        subtitle="Find, edit, publish, or delete posts."
        eyebrow="Content management"
      >
        <section className="audit-content admin-records">
          {counts && (
            <div className="audit-stats-grid">
              {statsCards.map(({ key, accent, label, icon: Icon }) => (
                <div key={key} className={`audit-stat-card audit-stat-card--accent-${accent}`}>
                  <div className={`audit-stat-icon audit-stat-icon--${key}`}><Icon size={22} /></div>
                  <div className="audit-stat-info">
                    <span className="audit-stat-label">{label}</span>
                    <span className="audit-stat-value">{counts[key]}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="audit-header-area">
            <div className="audit-tabs" role="group" aria-label="Post status">
              {postStatusFilters.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className={`audit-tab ${value === status ? "audit-tab--active" : ""}`}
                  aria-pressed={value === status}
                  onClick={() => { setStatus(value); setRequestedPage(1); }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="audit-toolbar-card">
            <div className="audit-toolbar__search">
              <Search size={16} className="audit-toolbar__search-icon" />
              <input
                type="search"
                aria-label="Search posts"
                placeholder="Search titles, authors, or IDs..."
                value={search}
                onChange={(event) => { setSearch(event.target.value); setRequestedPage(1); }}
              />
            </div>
            <div className="audit-toolbar__filters">
              <div className="audit-filter-group">
                <Filter size={14} className="audit-filter-icon" />
                <select
                  aria-label="Filter posts by category"
                  value={category}
                  onChange={(event) => { setCategory(event.target.value); setRequestedPage(1); }}
                  className="audit-select"
                >
                  <option value="">All categories</option>
                  {postCategories.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <select
                aria-label="Sort posts"
                value={sort}
                onChange={(event) => { setSort(event.target.value === "oldest" ? "oldest" : "newest"); setRequestedPage(1); }}
                className="audit-select audit-select--sort"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
              <button type="button" className="audit-btn-action audit-btn-action--edit" onClick={refresh} disabled={isLoading || actionInProgress}>
                <RefreshCw size={14} aria-hidden="true" /> {isLoading ? "Loading…" : loadFailed ? "Retry" : "Refresh"}
              </button>
            </div>
          </div>

          {isLoading && <AdminTypewriterLoader label="Loading posts…" />}

          {loadFailed && (
            <div className="audit-load-error" role="alert">
              <strong>Could not load posts.</strong>
              <p>Use Retry to load posts again. If the problem continues, contact your site administrator.</p>
            </div>
          )}

          {counts && results && (
            <>
              <p role="status">
                {postStatusFilters.find(filter => filter.value === status)?.label} · {results.matchingCount} of {counts.total} {counts.total === 1 ? "post" : "posts"}
              </p>
              <div className="audit-list-container" role="table" aria-label="Post directory">
                <div className="audit-list-header" role="row">
                  <div className="audit-col audit-col--header" role="columnheader">Date</div>
                  <div className="audit-col audit-col--header" role="columnheader">Author</div>
                  <div className="audit-col audit-col--header" role="columnheader">Category</div>
                  <div className="audit-col audit-col--details-header" role="columnheader">Post</div>
                  <div className="audit-col audit-col--header" role="columnheader">Actions</div>
                </div>
                <div className="audit-list" role="rowgroup">
                  {results.posts.map((post) => {
                    const timeline = getPostTimelineDate(post);
                    const date = formatPostDate(timeline.timestamp);
                    const categoryLabel = postCategories.find((option) => option.value === post.category)?.label ?? post.category;
                    const publishIssue = post.status === "draft" ? getDraftPublishIssue(post) : "";
                    const isPublishing = pendingAction?.id === post.id && pendingAction.type === "publish";
                    const isDeleting = pendingAction?.id === post.id && pendingAction.type === "delete";
                    return (
                      <div key={post.id} className="audit-row" role="row">
                        <div className="audit-col audit-col--time" role="cell">
                          <div className="audit-time-stack">
                            <div className="audit-dt-row">
                              <span className="audit-dt-badge">{timeline.label}</span>
                              <span className="audit-dt-value">{date?.date ?? "Unavailable"}</span>
                            </div>
                            {date && (
                              <div className="audit-dt-row audit-dt-row--muted">
                                <div className="audit-dt-icon-wrapper"><Clock size={14} className="audit-icon-muted" /></div>
                                <span className="audit-dt-value">{date.time}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="audit-col audit-col--user" role="cell">
                          <div className="audit-user-box">
                            <UserRound size={16} className="audit-icon-muted" />
                            <span>{post.author || "Unavailable"}</span>
                          </div>
                        </div>

                        <div className="audit-col audit-col--type" role="cell">
                          <span className="audit-type-badge">
                            {post.category === "journal" ? <BookOpen size={14} /> : <FileText size={14} />}
                            {categoryLabel}
                          </span>
                        </div>

                        <div className="audit-col audit-col--details" role="rowheader">
                          <strong className="audit-target-entity">{post.title}</strong>
                          <span className="audit-post-status">{getPostStatusLabel(post.status)}</span>
                        </div>

                        <div className="audit-col audit-col--controls" role="cell">
                          <button type="button" className="audit-btn-action audit-btn-action--edit" aria-haspopup="dialog"
                            aria-label={`Edit post “${post.title}”`} onClick={() => setEditingPost(post)} disabled={actionInProgress}>
                            <Edit size={14} aria-hidden="true" /> Edit post
                          </button>
                          <button type="button" className="audit-btn-action audit-btn-action--delete"
                            aria-label={`${isDeleting ? "Deleting" : "Delete"} post “${post.title}”`} onClick={() => deletePost(post)} disabled={actionInProgress}>
                            <Trash2 size={14} aria-hidden="true" /> {isDeleting ? "Deleting…" : "Delete post"}
                          </button>
                          {post.status === "draft" && (
                            <>
                              <button
                                type="button"
                                className="audit-btn-action audit-btn-action--edit"
                                onClick={() => publishDraft(post)}
                                disabled={actionInProgress || !!publishIssue}
                                aria-label={`${isPublishing ? "Publishing" : "Publish"} post “${post.title}”`}
                                aria-describedby={publishIssue ? `audit-publish-note-${post.id}` : undefined}
                              >
                                <Globe size={14} aria-hidden="true" /> {isPublishing ? "Publishing…" : "Publish post"}
                              </button>
                              {publishIssue && (
                                <span className="audit-action-note" id={`audit-publish-note-${post.id}`}>
                                  {publishIssue}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {results.matchingCount === 0 && (
                    <div role="row">
                      <div className="audit-empty-state" role="cell" aria-colspan={5}>
                        <FileText size={40} className="audit-empty-icon" aria-hidden="true" />
                        <h3>{counts.total === 0 ? "No posts yet" : "No matching posts"}</h3>
                        {counts.total > 0 && <p>Try another status, search, or category.</p>}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {totalPages > 1 && (
                <nav className="audit-pagination" aria-label="Post pages">
                  <button type="button" className="audit-pagination__nav" aria-label="Previous page" onClick={() => setRequestedPage(page - 1)} disabled={page === 1}>
                    <ChevronLeft size={16} />
                  </button>
                  <div className="audit-pagination__pages">
                    {visiblePages.map((number) => (
                      <button
                        key={number}
                        type="button"
                        className={`audit-pagination__page ${number === page ? "audit-pagination__page--active" : ""}`}
                        aria-current={number === page ? "page" : undefined}
                        onClick={() => setRequestedPage(number)}
                      >
                        {number}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="audit-pagination__nav" aria-label="Next page" onClick={() => setRequestedPage(page + 1)} disabled={page === totalPages}>
                    <ChevronRight size={16} />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </AdminSidebarLayout>
      {editingPost && <EditPostDialog key={editingPost.id} post={editingPost} onClose={() => setEditingPost(null)} onSave={savePost} />}
    </>
  );
}
