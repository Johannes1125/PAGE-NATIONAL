"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart3, BookOpen, ChevronLeft, ChevronRight, Clock, Edit, FileText, Filter,
  Globe, RefreshCw, Search, ShieldAlert, Trash2, UserRound, XOctagon,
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
  { key: "total", accent: "navy", label: "Total Posts", icon: BarChart3 },
  { key: "published", accent: "blue", label: "Published", icon: Globe },
  { key: "pending", accent: "green", label: "Pending Review", icon: Clock },
  { key: "rejected", accent: "red", label: "Rejected", icon: XOctagon },
  { key: "draft", accent: "navy", label: "Drafts", icon: FileText },
] as const;

type PostUpdateResult = { success: boolean; post: DirectoryPost };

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
  const [posts, setPosts] = useState<DirectoryPost[] | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [status, setStatus] = useState<StatusFilter>("published");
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
        const response = await api.get<{ posts: DirectoryPost[] }>("/posts");
        if (!Array.isArray(response?.posts)) throw new Error("Post records missing from response.");
        if (active) setPosts(response.posts);
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setIsRefreshing(false);
      }
    }

    void loadPosts();
    return () => { active = false; };
  }, [refreshVersion]);

  const counts = useMemo(() => getPostCounts(posts ?? []), [posts]);
  const { page, totalPages, posts: pagePosts } = useMemo(() =>
    getPostDirectoryPage(posts ?? [], { status, search, category, sort, page: requestedPage }),
  [posts, status, search, category, sort, requestedPage]);

  const firstPage = Math.min(Math.max(1, page - 1), Math.max(1, totalPages - 3));
  const visiblePages = Array.from({ length: Math.min(4, totalPages) }, (_, index) => firstPage + index);
  const rowActionsDisabled = isRefreshing || pendingAction !== null || editingPost !== null;

  function refresh() {
    setLoadError(false);
    setIsRefreshing(true);
    setRefreshVersion((version) => version + 1);
  }

  async function deletePost(post: DirectoryPost) {
    if (!window.confirm(`Permanently delete "${post.title}"?`)) return;
    setPendingAction({ id: post.id, type: "delete" });
    try {
      const response = await api.delete<{ success: boolean }>(`/posts/${post.id}`);
      if (!response.success) throw new Error("Delete failed.");
      setPosts((current) => current?.filter(({ id }) => id !== post.id) ?? null);
      gooeyToast.success("Post deleted.");
    } catch {
      gooeyToast.error("Could not delete the post. Try again.");
    } finally {
      setPendingAction(null);
    }
  }

  function replacePost(id: DirectoryPost["id"], post: DirectoryPost) {
    if (!post || String(post.id) !== String(id)) throw new Error("Could not confirm the change. Refresh and try again.");
    setPosts((current) => current?.map((record) => record.id === id ? post : record) ?? null);
  }

  async function savePost(id: DirectoryPost["id"], edit: PostEdit) {
    const endpoint = `/posts/${id}`;
    const body = toPostUpdate(edit);
    const { success, post } = body instanceof FormData
      ? await updatePostWithImage(endpoint, body)
      : await api.put<PostUpdateResult>(endpoint, body);
    if (!success) throw new Error("Could not update the post. Try again.");
    replacePost(id, post);
    setEditingPost(null);
    gooeyToast.success("Post updated.");
  }

  async function publishDraft(draft: DirectoryPost) {
    if (!canPublishDraft(draft) || !window.confirm(`Publish "${draft.title}" on the public site now?`)) return;
    setPendingAction({ id: draft.id, type: "publish" });
    try {
      const { success, post } = await api.post<{ success: boolean; post: DirectoryPost }>(`/posts/${draft.id}/publish`, {});
      if (!success || post?.status !== "published") throw new Error("Could not confirm publication. Refresh and try again.");
      replacePost(draft.id, post);
      gooeyToast.success("Post published.");
    } catch (cause) {
      gooeyToast.error(cause instanceof Error ? cause.message : "Could not publish the draft. Try again.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <>
      <AdminSidebarLayout
        pageClassName="audit-page"
        mainClassName="audit-main"
        title="National Post Directory"
        subtitle="Review, edit, and delete national posts."
        eyebrow="Content Management"
      >
        {posts === null && isRefreshing ? (
          <AdminTypewriterLoader label="Loading national post directory..." />
        ) : (
          <section className="audit-content">
            {loadError && (
              <div className="audit-load-error" role="alert">
                <span>{posts === null ? "Could not load posts." : "Could not refresh posts. Showing the last loaded records."}</span>
                <button type="button" className="audit-btn-action audit-btn-action--edit" onClick={refresh} disabled={rowActionsDisabled}>
                  Retry
                </button>
              </div>
            )}

            {posts !== null && (
              <>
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
                        aria-label="Document type"
                        value={category}
                        onChange={(event) => { setCategory(event.target.value); setRequestedPage(1); }}
                        className="audit-select"
                      >
                        <option value="">All Document Types</option>
                        {postCategories.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </div>
                    <select
                      aria-label="Sort posts"
                      value={sort}
                      onChange={(event) => { setSort(event.target.value === "oldest" ? "oldest" : "newest"); setRequestedPage(1); }}
                      className="audit-select audit-select--sort"
                    >
                      <option value="newest">Sort: Newest First</option>
                      <option value="oldest">Sort: Oldest First</option>
                    </select>
                    <button type="button" className="audit-btn-action audit-btn-action--edit" onClick={refresh} disabled={rowActionsDisabled}>
                      <RefreshCw size={14} /> {isRefreshing ? "Refreshing…" : "Refresh"}
                    </button>
                  </div>
                </div>

                <div className="audit-list-container" aria-busy={isRefreshing}>
                  <div className="audit-list-header">
                    <div className="audit-col audit-col--header">Date</div>
                    <div className="audit-col audit-col--header">Author</div>
                    <div className="audit-col audit-col--header">Document Type</div>
                    <div className="audit-col audit-col--details-header">Post</div>
                    <div className="audit-col audit-col--header">Actions</div>
                  </div>
                  <div className="audit-list">
                    {pagePosts.map((post) => {
                      const timeline = getPostTimelineDate(post);
                      const date = formatPostDate(timeline.timestamp);
                      const categoryLabel = postCategories.find((option) => option.value === post.category)?.label ?? post.category;
                      const publishIssue = post.status === "draft" ? getDraftPublishIssue(post) : "";
                      const isPublishing = pendingAction?.id === post.id && pendingAction.type === "publish";
                      const isDeleting = pendingAction?.id === post.id && pendingAction.type === "delete";
                      return (
                        <div key={post.id} className="audit-row">
                          <div className="audit-col audit-col--time">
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

                          <div className="audit-col audit-col--user">
                            <div className="audit-user-box">
                              <UserRound size={16} className="audit-icon-muted" />
                              <span>{post.author || "Unavailable"}</span>
                            </div>
                          </div>

                          <div className="audit-col audit-col--type">
                            <span className="audit-type-badge">
                              {post.category === "journal" ? <BookOpen size={14} /> : <FileText size={14} />}
                              {categoryLabel}
                            </span>
                          </div>

                          <div className="audit-col audit-col--details">
                            <strong className="audit-target-entity" title={post.title}>{post.title}</strong>
                            <span className="audit-post-status">{getPostStatusLabel(post.status)}</span>
                          </div>

                          <div className="audit-col audit-col--controls">
                            <button type="button" className="audit-btn-action audit-btn-action--edit" onClick={() => setEditingPost(post)} disabled={rowActionsDisabled}>
                              <Edit size={14} /> Edit
                            </button>
                            <button type="button" className="audit-btn-action audit-btn-action--delete" onClick={() => deletePost(post)} disabled={rowActionsDisabled}>
                              <Trash2 size={14} /> {isDeleting ? "Deleting…" : "Delete"}
                            </button>
                            {post.status === "draft" && (
                              <>
                                <button
                                  type="button"
                                  className="audit-btn-action audit-btn-action--edit"
                                  onClick={() => publishDraft(post)}
                                  disabled={rowActionsDisabled || !!publishIssue}
                                  aria-describedby={publishIssue ? `audit-publish-note-${post.id}` : undefined}
                                >
                                  <Globe size={14} /> {isPublishing ? "Publishing…" : "Publish Now"}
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
                    {pagePosts.length === 0 && (
                      <div className="audit-empty-state">
                        <ShieldAlert size={40} className="audit-empty-icon" />
                        <h3>No posts found</h3>
                        <p>Try another status, search, or document type.</p>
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
        )}
      </AdminSidebarLayout>
      {editingPost && <EditPostDialog key={editingPost.id} post={editingPost} onClose={() => setEditingPost(null)} onSave={savePost} />}
    </>
  );
}
