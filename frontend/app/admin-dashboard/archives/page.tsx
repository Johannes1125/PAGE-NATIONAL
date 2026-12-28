"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Archive, ArrowDownUp, BookOpen, ChevronDown, CircleAlert, FolderClosed, History, Image as ImageIcon, RotateCcw, Search, ShieldCheck, Users, X, type LucideIcon } from "lucide-react";
import { gooeyToast } from "goey-toast";
import "goey-toast/styles.css";
import ArchiveFolderShelf from "../components/ArchiveFolderShelf";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import { api } from "../../lib/api-client";
import { loadArchive, type ArchivedRecord, type Collection } from "./archive-data";
import "./archives.css";

const collections = {
  all: { label: "All records", icon: Archive },
  cbl: { label: "Governance", icon: BookOpen },
  history: { label: "History", icon: History },
  officers: { label: "Officers", icon: Users },
  logos: { label: "PAGE logos", icon: ImageIcon },
  compliance: { label: "SEC & BIR", icon: ShieldCheck },
} as const satisfies Record<Collection | "all", { label: string; icon: LucideIcon }>;

type Filter = keyof typeof collections;
const collectionKeys = Object.keys(collections) as Filter[];
const dateFormat = new Intl.DateTimeFormat("en-PH", { day: "numeric", month: "short", year: "numeric" });

function RecordRow({ record, busy, onRestore }: {
  record: ArchivedRecord;
  busy: boolean;
  onRestore: () => void;
}) {
  const Icon = collections[record.collection].icon;
  const stamp = Date.parse(record.updated || "");
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <li className="sa-row">
      <div className="sa-thumb" aria-hidden="true">
        {record.imageUrl && !imageFailed
          ? <Image src={record.imageUrl} alt="" width={56} height={56} unoptimized onError={() => setImageFailed(true)} />
          : <Icon size={24} strokeWidth={1.5} />}
      </div>
      <div className="sa-record">
        <span className="sa-kind">{record.kind}</span>
        <h3>{record.title}</h3>
        {record.subtitle && <p>{record.subtitle}</p>}
        {record.description && (
          <details>
            <summary>Record details <ChevronDown size={14} aria-hidden="true" /></summary>
            <p>{record.description}</p>
          </details>
        )}
      </div>
      <div className="sa-row-end">
        <span className="sa-date">{record.updated && Number.isFinite(stamp) ? <time dateTime={record.updated}>Updated {dateFormat.format(stamp)}</time> : "Date unavailable"}</span>
        <button className="sa-action" type="button" onClick={onRestore} disabled={busy} aria-label={`Restore ${record.title}`}>
          <RotateCcw size={15} aria-hidden="true" /> {busy ? "Restoring…" : "Restore"}
        </button>
      </div>
    </li>
  );
}

export default function ArchivesPage() {
  const [archive, setArchive] = useState<Awaited<ReturnType<typeof loadArchive>> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [restoring, setRestoring] = useState<Set<string>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    loadArchive().then((result) => { if (active) setArchive(result); });
    return () => { active = false; };
  }, [attempt]);

  async function restore(record: ArchivedRecord) {
    setRestoring((previous) => new Set(previous).add(record.endpoint));
    try {
      const result = await api.patch<{ success: boolean; message?: string }>(record.endpoint, {});
      if (!result.success) throw new Error(result.message || "Could not restore this record. Try again.");
      setArchive((current) => current && ({
        ...current, records: current.records.filter((r) => r.endpoint !== record.endpoint),
      }));
      gooeyToast.success(`Restored “${record.title}”.`);
    } catch (err) {
      gooeyToast.error(err instanceof Error ? err.message : "Could not restore this record. Try again.");
    } finally {
      setRestoring((previous) => {
        const next = new Set(previous);
        next.delete(record.endpoint);
        return next;
      });
    }
  }

  const keyword = query.trim().toLowerCase();
  const rows = useMemo(() => {
    const visible = (archive?.records ?? []).filter((r) =>
      (filter === "all" || r.collection === filter) &&
      [r.title, r.subtitle, r.description, r.kind, collections[r.collection].label].some((s) => s?.toLowerCase().includes(keyword))
    );
    return visible.sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      const first = Date.parse(a.updated || "");
      const second = Date.parse(b.updated || "");
      if (!Number.isFinite(first)) return Number.isFinite(second) ? 1 : 0;
      if (!Number.isFinite(second)) return -1;
      return sort === "oldest" ? first - second : second - first;
    });
  }, [archive, filter, keyword, sort]);
  const missing = archive?.unavailable.filter((s) => filter === "all" || s.collection === filter) ?? [];
  const emptyTitle = keyword ? "No matching records" : filter === "all" ? "The archive is empty" : "This collection is empty";
  function collectionCount(key: Filter) {
    if (!archive || archive.unavailable.some((s) => key === "all" || s.collection === key)) return null;
    return key === "all" ? archive.records.length : archive.records.filter((r) => r.collection === key).length;
  }

  return (
    <AdminSidebarLayout pageClassName="archives-page" mainClassName="admin-main" title="System Archives"
      subtitle="Restore association records. Archived library PDFs are in Documents → Document archive." eyebrow="Administration" seniorFriendlyHeader>
      <div className="admin-shell sa-page">
        <div className="sa-workspace">
          <section className="sa-index" aria-labelledby="sa-index-title">
            <h2 id="sa-index-title"><FolderClosed size={18} aria-hidden="true" /> Collections</h2>
            <ArchiveFolderShelf
              folders={collectionKeys.map(key => ({ key, ...collections[key], count: collectionCount(key) }))}
              selected={filter} onSelect={setFilter} label="Filter by collection" unit="record"
            />
          </section>

          <section className="sa-register" aria-labelledby="sa-register-title">
            <header className="sa-register-head">
              <div>
                <h2 id="sa-register-title">{collections[filter].label}</h2>
                {archive && <p role="status">{`${rows.length} ${keyword ? "matching " : ""}record${rows.length === 1 ? "" : "s"}${missing.length ? " available" : ""}`}</p>}
              </div>
            </header>
            <div className="sa-controls">
              <div className="sa-search">
                <Search size={18} aria-hidden="true" />
                <input ref={searchRef} aria-label="Search archived records" placeholder="Search titles, names, or details" value={query} onChange={(e) => setQuery(e.target.value)} />
                {query && <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); searchRef.current?.focus(); }}><X size={16} /></button>}
              </div>
              <label className="sa-sort">
                <ArrowDownUp size={16} aria-hidden="true" />
                <select aria-label="Sort records" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A–Z</option>
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </label>
            </div>
            {missing.length > 0 && (
              <div className="sa-warning" role="status">
                <CircleAlert size={19} aria-hidden="true" />
                <p>Couldn’t load these records: {missing.map((s) => s.kind).join(", ")}.</p>
                <button type="button" className="sa-action" disabled={restoring.size > 0} onClick={() => { setArchive(null); setAttempt((n) => n + 1); }}>Retry</button>
              </div>
            )}
            {!archive ? (
              <AdminTypewriterLoader label="Loading archived records..." />
            ) : rows.length ? (
              <ul className="sa-list">{rows.map((r) => <RecordRow key={r.endpoint} record={r} busy={restoring.has(r.endpoint)} onRestore={() => restore(r)} />)}</ul>
            ) : !missing.length && (
              <div className="sa-empty">
                {keyword ? <Search size={30} aria-hidden="true" /> : <FolderClosed size={34} strokeWidth={1.4} aria-hidden="true" />}
                <h3>{emptyTitle}</h3>
                <p>{keyword ? "Try another title, name, or keyword." : "Records appear here when you archive them in their original section."}</p>
                {keyword ? <button className="sa-action" onClick={() => { setQuery(""); searchRef.current?.focus(); }}>Clear search</button>
                  : filter !== "all" && <button className="sa-action" onClick={() => setFilter("all")}>View all records</button>}
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminSidebarLayout>
  );
}
