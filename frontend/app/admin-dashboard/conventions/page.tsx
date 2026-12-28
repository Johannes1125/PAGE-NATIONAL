"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EyeOff, Globe, Plus, Search } from "lucide-react";
import { gooeyToast } from "goey-toast";
import "goey-toast/styles.css";

import AdminSidebarLayout from "../components/AdminSidebarLayout";
import ConventionCard from "./components/ConventionCard";
import ConventionTable from "./components/ConventionTable";
import ViewToggle from "./components/ViewToggle";
import EmptyState from "./components/EmptyState";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import ConfirmDialog from "./components/ConfirmDialog";
import type { Convention } from "./types";
import { conventionsApi } from "../../lib/conventions-api";
import "../admin-dashboard.css";
import "./conventions.css";
import "./convention-index.css";

const publicationFilters = [
  { value: "all", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "published", label: "Published" },
] as const;

export default function ConventionsPage() {
  const router = useRouter();
  const searchField = useRef<HTMLInputElement>(null);
  const [conventions, setConventions] = useState<Convention[]>([]);
  const [viewMode, setViewMode] = useState<"card" | "list">("card");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Convention["status"]>("all");
  const [attempt, setAttempt] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Convention | null>(null);
  const [publishTarget, setPublishTarget] = useState<Convention | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await conventionsApi.list();
        if (!res.success || !res.data) throw new Error(res.message || "The convention directory is unavailable.");
        if (active) setConventions(Array.isArray(res.data) ? res.data : [res.data]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "The convention directory is unavailable.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);

  const normalizedQuery = query.trim().toLowerCase();
  const results = conventions.filter(c =>
    (status === "all" || c.status === status) &&
    [c.title, c.convention_number, c.location].some(value => value?.toLowerCase().includes(normalizedQuery))
  );
  const counts = {
    all: conventions.length,
    draft: conventions.filter(c => c.status === "draft").length,
    published: conventions.filter(c => c.status === "published").length,
  };

  const actions = {
    onEdit: (c: Convention) => router.push(`/admin-dashboard/conventions/${c.id}/edit`),
    onTogglePublish: setPublishTarget,
    onDelete: setDeleteTarget,
  };

  async function confirmPublication() {
    if (!publishTarget) return;
    const target = publishTarget;
    setIsMutating(true);
    const published = target.status === "published";
    try {
      const res = published ? await conventionsApi.unpublish(target.id) : await conventionsApi.publish(target.id);
      if (!res.success || !res.data) throw new Error(res.message || "Could not update publication status.");
      setConventions(prev => prev.map(c => c.id === target.id ? res.data : c));
      setPublishTarget(null);
      gooeyToast.success(published ? `“${target.title}” moved to drafts.` : `“${target.title}” published.`);
    } catch (err) {
      gooeyToast.error(err instanceof Error ? err.message : "Could not update publication status.");
    } finally {
      setIsMutating(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setIsMutating(true);
    try {
      const result = await conventionsApi.delete(target.id);
      if (!result?.success) throw new Error(result?.message || "Could not delete the convention.");
      setConventions(prev => prev.filter(c => c.id !== target.id));
      setDeleteTarget(null);
      gooeyToast.success(`“${target.title}” deleted.`);
    } catch (err) {
      gooeyToast.error(err instanceof Error ? err.message : "Could not delete the convention.");
    } finally {
      setIsMutating(false);
    }
  }

  function clearFilters() {
    setQuery("");
    setStatus("all");
    searchField.current?.focus();
  }

  return (
    <>
      <AdminSidebarLayout
        pageClassName="conv-management-page convention-index"
        mainClassName="admin-main-content"
        title="Conventions"
        subtitle="Prepare convention programs, update speakers and venues, and choose which editions appear on the PAGE website."
        seniorFriendlyHeader
        premiumHeader
      >
        <section className="edition-directory" aria-labelledby="edition-directory-title">
          <header className="edition-directory__header">
            <div className="edition-directory__title">
              <h2 id="edition-directory-title">Convention directory</h2>
              {!isLoading && !error && <span className="edition-count" role="status">
                <span className="sr-only">Matching conventions </span>{results.length}
              </span>}
            </div>
            <Link className="edition-create" href="/admin-dashboard/conventions/create"><Plus size={18} aria-hidden="true" /> Create convention</Link>
          </header>
          {isLoading ? <AdminTypewriterLoader label="Loading conventions..." /> : error ? (
            <div className="edition-state" role="alert">
              <h3>Couldn’t load conventions</h3>
              <p>{error}</p>
              <button type="button" onClick={() => { setError(""); setIsLoading(true); setAttempt(value => value + 1); }}>Try again</button>
            </div>
          ) : conventions.length === 0 ? <EmptyState /> : (
            <>
              <div className="edition-toolbar">
                <div className="edition-filters" role="group" aria-label="Publication status">
                  {publicationFilters.map(filter => (
                    <button key={filter.value} type="button" aria-pressed={status === filter.value} onClick={() => setStatus(filter.value)}>
                      {filter.label} <span>{counts[filter.value]}</span>
                    </button>
                  ))}
                </div>
                <label className="edition-search">
                  <Search size={18} aria-hidden="true" />
                  <span className="sr-only">Search by title, edition, or venue</span>
                  <input ref={searchField} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search title, edition, or venue" />
                </label>
                <ViewToggle viewMode={viewMode} onChange={setViewMode} />
              </div>
              {results.length === 0 ? (
                <div className="edition-state">
                  <h3>No matching conventions</h3>
                  <p>Try another title, edition, or venue, or clear the publication filter.</p>
                  <button type="button" onClick={clearFilters}>Clear filters</button>
                </div>
              ) : viewMode === "card" ? (
                <div className="edition-grid">
                  {results.map(c => <ConventionCard key={c.id} convention={c} {...actions} />)}
                </div>
              ) : <ConventionTable conventions={results} {...actions} />}
            </>
          )}
        </section>
      </AdminSidebarLayout>

      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete convention?" message={`Permanently delete “${deleteTarget?.title}” and its program details?`}
        confirmLabel="Delete convention" busy={isMutating} onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)} />
      <ConfirmDialog open={Boolean(publishTarget)} title={publishTarget?.status === "published" ? "Unpublish convention?" : "Publish convention?"}
        message={publishTarget?.status === "published" ? `Move “${publishTarget.title}” to drafts and hide it from the public website?` : `Make “${publishTarget?.title}” visible on the public website?`}
        confirmLabel={publishTarget?.status === "published" ? "Unpublish" : "Publish"} variant="primary"
        icon={publishTarget?.status === "published" ? <EyeOff size={28} /> : <Globe size={28} />}
        busy={isMutating} onConfirm={confirmPublication} onCancel={() => setPublishTarget(null)} />
    </>
  );
}
