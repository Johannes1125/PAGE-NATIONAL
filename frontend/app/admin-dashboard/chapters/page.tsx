"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, Download, Building2, EyeOff, Globe, Trash2 } from "lucide-react";
import { gooeyToast } from "goey-toast";
import "goey-toast/styles.css";

import AdminSidebarLayout from "../components/AdminSidebarLayout";
import ChapterIslandFilters from "./components/ChapterIslandFilters";
import ChapterToolbar from "./components/ChapterToolbar";
import ChapterCard from "./components/ChapterCard";
import ChapterTable from "./components/ChapterTable";
import ViewToggle from "./components/ViewToggle";
import EmptyState from "./components/EmptyState";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import ChapterPagination from "./components/ChapterPagination";
import ConfirmDialog from "../conventions/components/ConfirmDialog";
import OfficerModal from "./components/OfficerModal";
import { Chapter, ChapterStatsData, mapApiChapterToChapter } from "./types";
import { chapterDirectoryCsv } from "./utils/chapter-export";
import { chaptersApi } from "../../lib/chapters-api";
import "../admin-dashboard.css";
import "../conventions/conventions.css";
import "./chapters.css";

const ITEMS_PER_PAGE = 10;
const SEARCH_DELAY_MS = 180;

export default function ChaptersPage() {
  const router = useRouter();

  // ── Data state ──────────────────────────────────────────────────────────────
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [stats, setStats] = useState<ChapterStatsData | undefined>();
  const [totalItems, setTotalItems] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<Chapter | null>(null);
  const [publishTarget, setPublishTarget] = useState<Chapter | null>(null);
  const [viewOfficersTarget, setViewOfficersTarget] = useState<Chapter | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [directoryError, setDirectoryError] = useState("");
  const [revision, setRevision] = useState(0);

  // ── Filter / sort state (mirrors toolbar props) ─────────────────────────────
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIslandGroup, setSelectedIslandGroup] = useState("All");
  const [selectedRegion, setSelectedRegion] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [sortBy, setSortBy] = useState("updated-desc");
  const [viewMode, setViewMode] = useState<"card" | "list">("list");

  // ── Pagination ──────────────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(ITEMS_PER_PAGE);

  // ── Loading states ──────────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // ── Fetch chapters from API ─────────────────────────────────────────────────
  const lastRequestedSearch = useRef("");
  const normalizedSearch = searchQuery.trim();

  useEffect(() => {
    let cancelled = false;
    const delay = normalizedSearch && normalizedSearch !== lastRequestedSearch.current
      ? SEARCH_DELAY_MS
      : 0;

    const timer = window.setTimeout(async () => {
      lastRequestedSearch.current = normalizedSearch;
      setIsRefreshing(true);
      setDirectoryError("");
      try {
        const res = await chaptersApi.list({
          search: normalizedSearch || undefined,
          island_group: selectedIslandGroup !== "All" ? selectedIslandGroup : undefined,
          region: selectedRegion !== "All" ? selectedRegion : undefined,
          status: selectedStatus !== "All" ? selectedStatus : undefined,
          sort: sortBy,
          page: currentPage,
          limit: itemsPerPage,
        });

        if (cancelled) return;
        if (!res?.success || !Array.isArray(res.data)) throw new Error(res?.message || "Failed to load chapters.");
        const total = res.meta?.total ?? res.data.length;
        const lastPage = Math.max(1, Math.ceil(total / itemsPerPage));
        if (currentPage > lastPage) {
          setCurrentPage(lastPage);
          return;
        }
        setChapters(res.data.map(mapApiChapterToChapter));
        setTotalItems(total);
      } catch (err: unknown) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : "Failed to load chapters.";
          setDirectoryError(message);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [normalizedSearch, selectedIslandGroup, selectedRegion, selectedStatus, sortBy, currentPage, itemsPerPage, revision]);

  // ── Fetch stats from API ────────────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    try {
      const res = await chaptersApi.stats();
      if (res?.success && res.data) setStats(res.data);
    } catch {
      // stats are non-critical; silently ignore
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // ── Actions ─────────────────────────────────────────────────────────────────

  const handleCreateChapter = () => {
    router.push("/admin-dashboard/chapters/create");
  };

  const handleExportAll = async () => {
    setIsExporting(true);
    try {
      const chapters: Chapter[] = [];
      const limit = 100;
      for (let page = 1; ; page++) {
        const result = await chaptersApi.list({ page, limit, sort: "name-asc" });
        if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || "Failed to export chapters.");
        chapters.push(...result.data.map(mapApiChapterToChapter));
        if (!result.data.length || page * limit >= (result.meta?.total ?? result.data.length)) break;
      }
      const url = URL.createObjectURL(new Blob(["\ufeff", chapterDirectoryCsv(chapters)], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "regional-chapters.csv";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (err) {
      gooeyToast.error(err instanceof Error ? err.message : "Failed to export chapters.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleEdit = (chapter: Chapter) => {
    router.push(`/admin-dashboard/chapters/${chapter.id}/edit`);
  };

  const handleTogglePublishRequest = (chapter: Chapter) => {
    setPublishTarget(chapter);
  };

  const handlePublishConfirm = async () => {
    if (!publishTarget) return;
    const nextStatus = publishTarget.status === "published" ? "draft" : "published";
    setIsMutating(true);
    try {
      const result = await chaptersApi.updateStatus(publishTarget.id, nextStatus);
      if (!result?.success) throw new Error(result?.message || "Failed to update status.");
      gooeyToast.success(
        `"${publishTarget.name}" is now ${nextStatus === "published" ? "Published ✓" : "set to Draft"}.`
      );
      setPublishTarget(null);
      setRevision((value) => value + 1);
      fetchStats();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update status.";
      gooeyToast.error(msg);
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteRequest = (chapter: Chapter) => {
    setDeleteTarget(chapter);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsMutating(true);
    try {
      const result = await chaptersApi.delete(deleteTarget.id);
      if (!result?.success) throw new Error(result?.message || "Failed to delete chapter.");
      gooeyToast.success(`"${deleteTarget.name}" deleted successfully.`);
      setDeleteTarget(null);
      setRevision((value) => value + 1);
      fetchStats();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete chapter.";
      gooeyToast.error(msg);
    } finally {
      setIsMutating(false);
    }
  };

  const handleViewAllOfficers = (chapter: Chapter) => {
    setViewOfficersTarget(chapter);
  };


  const handleClearFilters = () => {
    setCurrentPage(1);
    setSearchQuery("");
    setSelectedIslandGroup("All");
    setSelectedRegion("All");
    setSelectedStatus("All");
    setSortBy("updated-desc");
  };

  const hasFilters =
    Boolean(normalizedSearch) ||
    selectedIslandGroup !== "All" ||
    selectedRegion !== "All" ||
    selectedStatus !== "All";
  const chapterCount = `${totalItems.toLocaleString()} ${totalItems === 1 ? "chapter" : "chapters"}`;

  function changeFilter(setFilter: (value: string) => void, value: string) {
    setCurrentPage(1);
    setFilter(value);
  }

  // ── Header actions ─────────────────────────────────────────────────────────
  const headerActionsBlock = (
    <div className="chapters-header-actions">
      <button
        type="button"
        onClick={handleExportAll}
        disabled={isExporting}
        className="chapters-btn chapters-btn--secondary"
        aria-label="Export chapters metadata"
      >
        <Download size={18} aria-hidden="true" />
        <span>{isExporting ? "Exporting…" : "Export CSV"}</span>
      </button>

      <button
        type="button"
        onClick={handleCreateChapter}
        className="chapters-btn chapters-btn--primary"
        aria-label="Create new regional chapter"
      >
        <Plus size={20} aria-hidden="true" />
        <span>Create Chapter</span>
      </button>
    </div>
  );

  return (
    <>
      <AdminSidebarLayout
        pageClassName="chapters-management-page chapters-index-page"
        mainClassName="admin-main-content"
        eyebrow="CHAPTER MANAGEMENT"
        title="All Chapters"
        subtitle="Manage regional chapter profiles, officer rosters, and publication status."
        seniorFriendlyHeader={true}
        headerActions={headerActionsBlock}
        titleIcon={<Building2 size={28} strokeWidth={2.2} aria-hidden="true" />}
        premiumHeader={true}
      >
        <div className="chapters-container">
          <section className="chapters-section chapters-directory" aria-labelledby="chapter-directory-title">
            <div className="chapters-directory__heading">
              <div>
                <h2 id="chapter-directory-title" className="chapters-section__label">Chapter Directory</h2>
                <p className="chapters-directory__count" role="status">
                  {isLoading ? "Loading chapters…" : isRefreshing ? "Updating chapters…" : directoryError ? "Chapter count unavailable" : hasFilters ? `${chapterCount} found` : chapterCount}
                </p>
              </div>
              <ViewToggle viewMode={viewMode} onChange={setViewMode} />
            </div>

            <div className="chapters-directory__panel">
              <fieldset className="min-w-0" disabled={isLoading}>
                <ChapterToolbar
                  searchQuery={searchQuery}
                  setSearchQuery={(value) => {
                    if (value.trim() !== normalizedSearch) setCurrentPage(1);
                    setSearchQuery(value);
                  }}
                  selectedIslandGroup={selectedIslandGroup}
                  selectedRegion={selectedRegion}
                  setSelectedRegion={(value) => changeFilter(setSelectedRegion, value)}
                  selectedStatus={selectedStatus}
                  setSelectedStatus={(value) => changeFilter(setSelectedStatus, value)}
                  sortBy={sortBy}
                  setSortBy={(value) => changeFilter(setSortBy, value)}
                  hasResettableControls={hasFilters || sortBy !== "updated-desc"}
                  onClearFilters={handleClearFilters}
                >
                  <ChapterIslandFilters
                    stats={stats}
                    selected={selectedIslandGroup}
                    onChange={(group) => {
                      changeFilter(setSelectedIslandGroup, group);
                      setSelectedRegion("All");
                    }}
                  />
                </ChapterToolbar>
              </fieldset>

              <div aria-busy={isLoading || isRefreshing}>
                {isLoading ? (
                  <AdminTypewriterLoader label="Loading chapters..." />
                ) : directoryError ? (
                  <div role="alert">
                    <p>{directoryError}</p>
                    <button type="button" className="chapters-btn chapters-btn--secondary" onClick={() => setRevision((value) => value + 1)}>Try again</button>
                  </div>
                ) : chapters.length === 0 ? (
                  <EmptyState
                    onCreateChapter={handleCreateChapter}
                    hasFilters={hasFilters}
                    hasResultsOnOtherPages={totalItems > 0}
                    onClearFilters={() => {
                      handleClearFilters();
                      document.getElementById("search-chapters")?.focus();
                    }}
                  />
                ) : viewMode === "card" ? (
                  <div className="chapters-grid">
                    {chapters.map((chapter) => (
                      <ChapterCard
                        key={chapter.id}
                        chapter={chapter}
                        onEdit={handleEdit}
                        onTogglePublish={handleTogglePublishRequest}
                        onViewAllOfficers={handleViewAllOfficers}
                        onDelete={handleDeleteRequest}
                      />
                    ))}
                  </div>
                ) : (
                  <ChapterTable
                    chapters={chapters}
                    onEdit={handleEdit}
                    onTogglePublish={handleTogglePublishRequest}
                    onDelete={handleDeleteRequest}
                    onViewOfficers={handleViewAllOfficers}
                  />
                )}
              </div>

              {!isLoading && !directoryError && totalItems > 0 && (
                <ChapterPagination
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  totalItems={totalItems}
                  onPageChange={setCurrentPage}
                  onItemsPerPageChange={(count) => {
                    setItemsPerPage(count);
                    setCurrentPage(1);
                  }}
                />
              )}
            </div>
          </section>
        </div>
      </AdminSidebarLayout>

    {/* Officers Registry Modal */}
    <OfficerModal
      key={viewOfficersTarget?.id}
      open={Boolean(viewOfficersTarget)}
      chapter={viewOfficersTarget}
      onClose={() => setViewOfficersTarget(null)}
    />

    {/* Unpublish / Publish Confirmation Dialog */}
    <ConfirmDialog
      open={Boolean(publishTarget)}
      title={publishTarget?.status === "published" ? "Unpublish Chapter" : "Publish Chapter"}
      message={
        publishTarget?.status === "published"
          ? `Are you sure you want to unpublish "${publishTarget?.name}"? It will be hidden from the public website.`
          : `Are you sure you want to publish "${publishTarget?.name}"? It will become visible on the public website.`
      }
      confirmLabel={publishTarget?.status === "published" ? "Unpublish Chapter" : "Publish Chapter"}
      cancelLabel="Cancel"
      variant={publishTarget?.status === "published" ? "danger" : "primary"}
      icon={publishTarget?.status === "published" ? <EyeOff size={28} strokeWidth={2} /> : <Globe size={28} strokeWidth={2} />}
      onConfirm={handlePublishConfirm}
      busy={isMutating}
      onCancel={() => setPublishTarget(null)}
    />

    {/* Delete Confirmation Dialog */}
    <ConfirmDialog
      open={Boolean(deleteTarget)}
      title="Delete Chapter"
      message={`Are you sure you want to delete "${deleteTarget?.name}"? This action will permanently remove the chapter, its officers, activities, and documents.`}
      confirmLabel="Delete Chapter"
      cancelLabel="Cancel"
      variant="danger"
      icon={<Trash2 size={28} strokeWidth={2} />}
      onConfirm={handleDeleteConfirm}
      busy={isMutating}
      onCancel={() => setDeleteTarget(null)}
    />
    </>
  );
}

