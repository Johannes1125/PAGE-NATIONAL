"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Archive, ArrowDownWideNarrow, ArrowLeft, ArrowUpRight, BookOpen,
  ChevronDown, ChevronLeft, ChevronRight, ListFilter, Pencil, Plus, Search, X,
} from "lucide-react";
import AdminSidebarLayout from "../../components/AdminSidebarLayout";
import { api, type PaginatedResponse } from "../../../lib/api-client";
import { MilestoneDialog, PROGRAM_TYPES, type Milestone, type DialogAction } from "./MilestoneDialog";
import "../../admin-dashboard.css";
import styles from "./history.module.css";

const historyLinks = (
  <nav className={styles.links} aria-label="History pages">
    <Link id="back-to-dashboard-btn" href="/admin-dashboard/about-page">
      <ArrowLeft size={17} /> About PAGE
    </Link>
    <Link href="/about/history" target="_blank" rel="noopener">
      View public page <ArrowUpRight size={17} />
    </Link>
  </nav>
);

export default function HistoryPage() {
  const [records, setRecords] = useState<Milestone[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [program, setProgram] = useState("all");
  const [order, setOrder] = useState("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [dialog, setDialog] = useState<DialogAction | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const focusAfterSave = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (focusAfterSave.current === null) return;
    const target = document.getElementById(focusAfterSave.current) ?? heading.current;
    focusAfterSave.current = null;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [records]);

  // The unpaginated endpoint lets search and ordering cover the whole timeline.
  useEffect(() => {
    let active = true;
    api.get<PaginatedResponse<Milestone>>("/historical-records")
      .then(response => {
        if (!active) return;
        if (!response.success) throw new Error(response.message);
        setRecords(response.data);
        setStatus("ready");
      })
      .catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [attempt]);

  const term = query.trim().toLowerCase();
  const filtered = records.filter(record =>
    (program === "all" || record.programType === program) &&
    (record.title.toLowerCase().includes(term) || String(record.yearStart).includes(term))
  ).sort((a, b) => order === "newest" ? b.yearStart - a.yearStart : a.yearStart - b.yearStart);
  const pages = Math.max(1, Math.ceil(filtered.length / limit));
  const current = Math.min(page, pages);
  const start = (current - 1) * limit;
  const visible = filtered.slice(start, start + limit);

  function changePage(next: number) {
    setPage(next);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }

  function clearFilters() {
    setQuery("");
    setProgram("all");
    setPage(1);
    search.current?.focus();
  }

  function retry() {
    setStatus("loading");
    setAttempt(value => value + 1);
  }

  function handleSaved(saved: Milestone) {
    setDialog(null);
    let focusId: string | undefined = saved.id;
    if (dialog?.mode === "create") {
      // A new entry comes first within its year in either sort direction.
      const preceding = records.filter(record =>
        order === "newest" ? record.yearStart > saved.yearStart : record.yearStart < saved.yearStart
      );
      setRecords([saved, ...records]);
      setQuery("");
      setProgram("all");
      setPage(Math.floor(preceding.length / limit) + 1);
    } else if (dialog?.mode === "archive") {
      const index = filtered.findIndex(record => record.id === saved.id);
      focusId = (filtered[index + 1] ?? filtered[index - 1])?.id;
      setRecords(records.filter(record => record.id !== saved.id));
      if (visible.length === 1) setPage(Math.max(1, current - 1));
    } else {
      setRecords(records.map(record => record.id === saved.id ? saved : record));
    }

    focusAfterSave.current = focusId ? `edit-record-${focusId}` : "timeline-heading";
  }

  return (
    <AdminSidebarLayout
      pageClassName="admin-dashboard history-page"
      mainClassName="admin-main"
      title="History"
      subtitle="Manage PAGE’s public timeline."
      seniorFriendlyHeader
      headerActions={historyLinks}
    >
      <div className="admin-shell">
        <section className={styles.panel} aria-labelledby="timeline-heading">
          <div className={styles.tools}>
            <div className={styles.heading}>
              <h2 id="timeline-heading" ref={heading} tabIndex={-1}>
                Milestones
                <span aria-live="polite" aria-atomic="true">
                  {status === "ready" && (
                    <>
                      <span className={styles.count}>{filtered.length}</span>
                      <span className={styles.srOnly}> {filtered.length === 1 ? "milestone" : "milestones"} found</span>
                    </>
                  )}
                </span>
              </h2>
              <button id="create-record-btn" className={styles.primary} disabled={status !== "ready"}
                onClick={() => setDialog({ mode: "create" })}>
                <Plus size={19} /> Add milestone
              </button>
            </div>

            <div className={styles.filters}>
              <div className={styles.search}>
                <Search size={18} />
                <input
                  id="search-records-input" ref={search} aria-label="Search by title or year"
                  placeholder="Search by title or year" value={query}
                  onChange={event => { setQuery(event.target.value); setPage(1); }}
                />
                {query && (
                  <button aria-label="Clear search" onClick={() => { setQuery(""); setPage(1); search.current?.focus(); }}>
                    <X size={17} />
                  </button>
                )}
              </div>
              <div className={styles.select}>
                <ListFilter size={18} />
                <select aria-label="Filter by program type" value={program}
                  onChange={event => { setProgram(event.target.value); setPage(1); }}>
                  <option value="all">All program types</option>
                  {PROGRAM_TYPES.map(type => <option key={type}>{type}</option>)}
                </select>
                <ChevronDown size={16} />
              </div>
              <div className={styles.select}>
                <ArrowDownWideNarrow size={18} />
                <select aria-label="Sort by year" value={order}
                  onChange={event => { setOrder(event.target.value); setPage(1); }}>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
                <ChevronDown size={16} />
              </div>
            </div>
          </div>

          {status === "loading" ? (
            <p role="status" className={styles.message}>Loading milestones…</p>
          ) : status === "error" ? (
            <div className={styles.message} role="alert">
              <h3>Couldn’t load the timeline</h3>
              <button className={styles.secondary} onClick={retry}>Try again</button>
            </div>
          ) : !visible.length ? (
            <div className={styles.message}>
              <BookOpen size={32} />
              {term || program !== "all" ? (
                <>
                  <h3>No matching milestones</h3>
                  <button className={styles.secondary} onClick={clearFilters}>Clear filters</button>
                </>
              ) : (
                <>
                  <h3>No milestones yet</h3>
                  <p>Add the first milestone to start PAGE’s timeline.</p>
                </>
              )}
            </div>
          ) : (
            <ol className={styles.timeline} aria-label="PAGE milestones">
              {visible.map((record, i) => {
                const newYear = visible[i - 1]?.yearStart !== record.yearStart;
                return (
                  <li key={record.id} className={styles.entry} data-new-year={newYear}>
                    <time className={styles.year} dateTime={String(record.yearStart)}>{record.yearStart}</time>
                    <div className={styles.copy}>
                      <div className={styles.title}>
                        <h3>{record.title}</h3>
                        <span className={styles.type} data-type={record.programType}>{record.programType}</span>
                      </div>
                      <p>{record.description}</p>
                    </div>
                    <div className={styles.actions}>
                      <button id={`edit-record-${record.id}`} aria-label={`Edit ${record.title}`}
                        onClick={() => setDialog({ mode: "edit", record })}>
                        <Pencil size={16} /> Edit
                      </button>
                      <button id={`delete-record-${record.id}`} aria-label={`Archive ${record.title}`}
                        onClick={() => setDialog({ mode: "archive", record })}>
                        <Archive size={16} /> Archive
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          {status === "ready" && filtered.length > 5 && (
            <nav className={styles.pagination} aria-label="Milestone pages">
              <label>Per page
                <select value={limit} onChange={event => { setLimit(Number(event.target.value)); changePage(1); }}>
                  {[5, 10, 20, 50].map(size => <option key={size}>{size}</option>)}
                </select>
              </label>
              <div>
                <button className={styles.secondary} aria-label="Previous page" disabled={current === 1}
                  onClick={() => changePage(current - 1)}><ChevronLeft size={18} /></button>
                <label>Page
                  <select value={current} onChange={event => changePage(Number(event.target.value))}>
                    {Array.from({ length: pages }, (_, i) => <option key={i}>{i + 1}</option>)}
                  </select>
                  of {pages}
                </label>
                <button className={styles.secondary} aria-label="Next page" disabled={current === pages}
                  onClick={() => changePage(current + 1)}><ChevronRight size={18} /></button>
              </div>
            </nav>
          )}
        </section>
      </div>
      {dialog && (
        <MilestoneDialog action={dialog} onClose={() => setDialog(null)} onSaved={handleSaved} />
      )}
    </AdminSidebarLayout>
  );
}
