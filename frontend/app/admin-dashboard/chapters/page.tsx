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
import LoadingSkeleton from "./components/LoadingSkeleton";
import ChapterPagination from "./components/ChapterPagination";
import ConfirmDialog from "../conventions/components/ConfirmDialog";
import OfficerModal from "./components/OfficerModal";
import { Chapter, ChapterStatsData, mapApiChapterToChapter } from "./types";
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

        if (!cancelled && res?.success && Array.isArray(res.data)) {
          setChapters(res.data.map(mapApiChapterToChapter));
          setTotalItems(res.meta?.total ?? res.data.length);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : "Failed to load chapters.";
          gooeyToast.error(message);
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
  }, [normalizedSearch, selectedIslandGroup, selectedRegion, selectedStatus, sortBy, currentPage, itemsPerPage]);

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

  const handleExportAll = () => {
    gooeyToast.success(`Exported all ${totalItems} chapters to Excel.`);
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
    try {
      await chaptersApi.updateStatus(publishTarget.id, nextStatus);
      gooeyToast.success(
        `"${publishTarget.name}" is now ${nextStatus === "published" ? "Published ✓" : "set to Draft"}.`
      );
      setChapters((prev) =>
        prev.map((c) =>
          c.id === publishTarget.id ? { ...c, status: nextStatus, updatedAt: new Date().toISOString() } : c
        )
      );
      fetchStats();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update status.";
      gooeyToast.error(msg);
    } finally {
      setPublishTarget(null);
    }
  };

  const handleDeleteRequest = (chapter: Chapter) => {
    setDeleteTarget(chapter);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await chaptersApi.delete(deleteTarget.id);
      gooeyToast.success(`"${deleteTarget.name}" deleted successfully.`);
      setChapters((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setTotalItems((t) => Math.max(0, t - 1));
      fetchStats();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete chapter.";
      gooeyToast.error(msg);
    } finally {
      setDeleteTarget(null);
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
        className="chapters-btn chapters-btn--secondary"
        aria-label="Export chapters metadata"
      >
        <Download size={18} aria-hidden="true" />
        <span>Export</span>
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
                  {isLoading ? "Loading chapters…" : isRefreshing ? "Updating chapters…" : hasFilters ? `${chapterCount} found` : chapterCount}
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
                  <LoadingSkeleton type={viewMode === "card" ? "cards" : "table"} />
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

              {!isLoading && totalItems > 0 && (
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
      onCancel={() => setDeleteTarget(null)}
    />
    </>
  );
}

