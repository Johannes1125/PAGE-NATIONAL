"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive, BookOpen, ChevronLeft, ChevronRight, FileBarChart2, Files, LibraryBig,
  LockKeyhole, Mic2, NotebookPen, RotateCcw, Search, X,
} from "lucide-react";
import { gooeyToast } from "goey-toast";
import ArchiveFolderShelf from "../components/ArchiveFolderShelf";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import {
  DOCUMENT_LIBRARY_STATE_EVENT, getDocumentLibraryState, restoreDefaultArchiveDocuments,
  saveArchivedDocumentIds, type PublishedLibraryDocument,
} from "./document-library-state";
import { documents as libraryDocuments } from "./DocumentLibrary";
import styles from "./DocumentArchive.module.css";

type DocumentType = PublishedLibraryDocument["type"];
type ArchiveRecord = PublishedLibraryDocument & {
  archivedBy: string;
  archivedAt: string;
  isInitialRecord?: boolean;
};

const initialArchiveRecords: ArchiveRecord[] = [
  {
    id: "archive-journal-applied-sciences",
    title: "Journal of Applied Sciences, Vol. 12",
    author: "Science Research Association",
    size: "4.6 MB",
    pages: 94,
    type: "Journal",
    year: "2026",
    uploaded: "Oct 25, 2026",
    uploadedIso: "2026-10-25",
    archivedBy: "Alex Morgan",
    archivedAt: "Oct 25, 2026",
    isInitialRecord: true,
  },
  {
    id: "archive-remote-learning",
    title: "Remote Learning: A Longitudinal Study",
    author: "Dr. Sarah Mitchell",
    size: "2.4 MB",
    pages: 36,
    type: "Research paper",
    year: "2026",
    uploaded: "Oct 24, 2026",
    uploadedIso: "2026-10-24",
    archivedBy: "Alex Morgan",
    archivedAt: "Oct 24, 2026",
    isInitialRecord: true,
  },
  {
    id: "archive-economic-review",
    title: "Annual Economic Review 2024",
    author: "Centre for Economic Research",
    size: "7.2 MB",
    pages: 128,
    type: "Report",
    year: "2024",
    uploaded: "Oct 22, 2026",
    uploadedIso: "2026-10-22",
    archivedBy: "Alex Morgan",
    archivedAt: "Oct 22, 2026",
    isInitialRecord: true,
  },
  {
    id: "archive-biodiversity",
    title: "Biodiversity & Habitat Conservation",
    author: "L. Garcia et al.",
    size: "3.8 MB",
    pages: 74,
    type: "Research paper",
    year: "2026",
    uploaded: "Oct 20, 2026",
    uploadedIso: "2026-10-20",
    archivedBy: "Alex Morgan",
    archivedAt: "Oct 20, 2026",
    isInitialRecord: true,
  },
  {
    id: "archive-social-policy",
    title: "Journal of Social Policy, Vol. 8",
    author: "Policy Studies Institute",
    size: "5.3 MB",
    pages: 102,
    type: "Journal",
    year: "2026",
    uploaded: "Oct 18, 2026",
    uploadedIso: "2026-10-18",
    archivedBy: "Alex Morgan",
    archivedAt: "Oct 18, 2026",
    isInitialRecord: true,
  },
  {
    id: "archive-hci-proceedings",
    title: "Human-Computer Interaction Proceedings",
    author: "International HCI Forum",
    size: "8.1 MB",
    pages: 164,
    type: "Conference paper",
    year: "2026",
    uploaded: "Oct 15, 2026",
    uploadedIso: "2026-10-15",
    archivedBy: "Alex Morgan",
    archivedAt: "Oct 15, 2026",
    isInitialRecord: true,
  },
];

const publicationTypes = [
  { type: "all", label: "All publications", icon: Files },
  { type: "Journal", label: "Journals", icon: BookOpen },
  { type: "Research paper", label: "Research papers", icon: NotebookPen },
  { type: "Report", label: "Reports", icon: FileBarChart2 },
  { type: "Conference paper", label: "Conference papers", icon: Mic2 },
] as const;

const backToLibrary = (
  <Link href="/admin-dashboard/documents/library" className={styles.back}>
    <ChevronLeft size={16} aria-hidden="true" /> Back to library
  </Link>
);

type Dialog = { kind: "details"; record: ArchiveRecord } | { kind: "restore"; ids: string[] };
const pageSize = 6;

function archiveDay(record: ArchiveRecord) {
  if (/^\d{4}-\d{2}-\d{2}/.test(record.archivedAt)) return record.archivedAt.slice(0, 10);
  const date = new Date(record.archivedAt);
  return Number.isFinite(date.getTime())
    ? [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-")
    : "";
}

export default function DocumentArchive() {
  const [library, setLibrary] = useState(getDocumentLibraryState);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<DocumentType | "all">("all");
  const [day, setDay] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const selectPage = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => setLibrary(getDocumentLibraryState());
    window.addEventListener("storage", sync);
    window.addEventListener(DOCUMENT_LIBRARY_STATE_EVENT, sync);
    sync();
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(DOCUMENT_LIBRARY_STATE_EVENT, sync);
    };
  }, []);

  useEffect(() => {
    const element = modal.current;
    if (!dialog || !element) return;
    element.showModal();
    return () => element.close();
  }, [dialog]);

  const records = useMemo(() => {
    const initial = initialArchiveRecords.filter(record => !library.restoredArchiveIds.includes(record.id));
    const documents: PublishedLibraryDocument[] = [...library.publishedDocuments, ...libraryDocuments];
    const added = documents.filter(doc => library.archivedIds.includes(doc.id)).map(doc => ({
      ...doc, isInitialRecord: false, archivedBy: doc.archivedBy || "Unrecorded",
      archivedAt: doc.archivedAt || "Date unavailable",
    }));
    return [...initial, ...added].sort((a, b) => archiveDay(b).localeCompare(archiveDay(a)));
  }, [library]);

  const query = search.trim().toLowerCase();
  const matches = records.filter(record =>
    (type === "all" || record.type === type) && (!day || archiveDay(record) === day) &&
    [record.title, record.author, record.archivedBy, record.type].some(text => text.toLowerCase().includes(query)),
  );
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const current = Math.min(page, pages);
  const shown = matches.slice((current - 1) * pageSize, current * pageSize);
  const selectedMatches = matches.filter(record => selected.includes(record.id)).map(record => record.id);
  const checkedOnPage = shown.filter(record => selected.includes(record.id)).length;
  const hasFilters = Boolean(query || day || type !== "all");

  useEffect(() => {
    if (selectPage.current) selectPage.current.indeterminate = checkedOnPage > 0 && checkedOnPage < shown.length;
  }, [checkedOnPage, shown.length]);

  function resetSelection() {
    setPage(1);
    setSelected([]);
  }

  function clearFilters() {
    setSearch("");
    setType("all");
    setDay("");
    resetSelection();
    searchInput.current?.focus();
  }

  function restore(ids: string[]) {
    const latest = getDocumentLibraryState();
    const targets = records.filter(record => ids.includes(record.id));
    const initial = targets.filter(record => record.isInitialRecord && !latest.restoredArchiveIds.includes(record.id));
    const added = targets.filter(record => !record.isInitialRecord && latest.archivedIds.includes(record.id));
    const count = initial.length + added.length;
    if (added.length) {
      const restored = new Set(added.map(record => record.id));
      saveArchivedDocumentIds(latest.archivedIds.filter(id => !restored.has(id)));
    }
    if (initial.length) restoreDefaultArchiveDocuments(initial);
    setDialog(null);
    resetSelection();
    if (count) gooeyToast.success(`${count} ${count === 1 ? "document" : "documents"} restored to the library.`);
    else gooeyToast.info("These documents have already been restored.");
    searchInput.current?.focus();
  }

  return (
    <AdminSidebarLayout pageClassName="" mainClassName="" title="Document archive"
      subtitle="Find archived publications and restore them to the document library." headerActions={backToLibrary}>
      <div className={styles.page}>
        <section className={styles.index} aria-labelledby="publication-index">
          <div className={styles.indexHeading}>
            <LibraryBig size={26} aria-hidden="true" />
            <h2 id="publication-index">Publication index</h2>
          </div>
          <ArchiveFolderShelf
            folders={publicationTypes.map(item => ({
              key: item.type,
              label: item.label,
              icon: item.icon,
              count: item.type === "all" ? records.length : records.filter(doc => doc.type === item.type).length,
            }))}
            selected={type}
            onSelect={next => { setType(next); resetSelection(); }}
            label="Publication type"
            unit="document"
          />
          <p className={styles.access}><LockKeyhole size={16} aria-hidden="true" /> Archived files are hidden from readers. Restored files return as view only.</p>
        </section>

        <section className={styles.catalog} aria-labelledby="catalog-title">
          <div className={styles.heading}>
            <h2 id="catalog-title">{type === "all" ? "Archived publications" : publicationTypes.find(item => item.type === type)?.label}</h2>
            <p role="status">{matches.length} {matches.length === 1 ? "publication" : "publications"} {hasFilters ? "found" : "in the index"}</p>
          </div>
          <div className={styles.tools}>
            <label className={styles.search}>
              <Search size={18} aria-hidden="true" />
              <input ref={searchInput} type="search" aria-label="Search archived publications" placeholder="Search by title or author"
                value={search} onChange={event => { setSearch(event.target.value); resetSelection(); }} />
            </label>
            <label className={styles.date}>Archived on
              <input type="date" value={day} onChange={event => { setDay(event.target.value); resetSelection(); }} />
            </label>
            {hasFilters && <button className={styles.linkButton} onClick={clearFilters}>Clear filters</button>}
          </div>
          {shown.length > 0 && (
            <div className={styles.selection}>
              <label><input ref={selectPage} type="checkbox" checked={checkedOnPage === shown.length} onChange={event => {
                const ids = shown.map(record => record.id);
                setSelected(event.target.checked ? [...new Set([...selected, ...ids])] : selected.filter(id => !ids.includes(id)));
              }} />Select this page</label>
              {selectedMatches.length > 0 && <>
                {selectedMatches.length < matches.length && <button className={styles.linkButton} onClick={() => setSelected(matches.map(record => record.id))}>Select all {matches.length}</button>}
                <button className={styles.linkButton} onClick={() => setSelected([])}>Clear selection</button>
                <button className={styles.primary} onClick={() => setDialog({ kind: "restore", ids: selectedMatches })}>Restore selected ({selectedMatches.length})</button>
              </>}
            </div>
          )}
          <ul className={styles.cards}>
            {shown.map(record => (
              <li className={styles.card} key={record.id} data-type={record.type} data-selected={selected.includes(record.id)}>
                <div className={styles.cardHead}>
                  <span className={styles.kind}>{record.type}</span>
                  <input type="checkbox" aria-label={`Select ${record.title}`} checked={selected.includes(record.id)} onChange={event => {
                    const checked = event.target.checked;
                    setSelected(previous => checked ? [...previous, record.id] : previous.filter(id => id !== record.id));
                  }} />
                </div>
                <h3><button onClick={() => setDialog({ kind: "details", record })}>{record.title}</button></h3>
                <p className={styles.author}>{record.author}</p>
                <p className={styles.file}>PDF · {record.size}{record.pages != null && ` · ${record.pages} pages`}</p>
                <div className={styles.cardFoot}>
                  <div><small>Archived</small><span>{record.archivedAt}</span></div>
                  <button className={styles.restore} aria-label={`Restore ${record.title}`} onClick={() => setDialog({ kind: "restore", ids: [record.id] })}>
                    <RotateCcw size={15} aria-hidden="true" /> Restore
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {!shown.length && <div className={styles.empty}>
            <Archive size={30} aria-hidden="true" /><h3>{hasFilters ? "No matching publications" : "No publications in the index"}</h3>
            <p>{hasFilters ? "Try another title, publication type, or archive date." : "Documents archived from the library appear here."}</p>
            {hasFilters && <button className={styles.restore} onClick={clearFilters}>Show all publications</button>}
          </div>}
          {pages > 1 && <nav className={styles.pager} aria-label="Publication pages">
            <button disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={16} /> Previous</button>
            <span>Page {current} of {pages}</span>
            <button disabled={current === pages} onClick={() => setPage(current + 1)}>Next <ChevronRight size={16} /></button>
          </nav>}
        </section>
      </div>
      {dialog && <dialog className={styles.dialog} ref={modal} aria-labelledby="archive-dialog-title" onCancel={() => setDialog(null)}
        onClick={event => { if (event.target === event.currentTarget) {
          const box = event.currentTarget.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) setDialog(null);
        } }}>
        <button className={styles.close} aria-label="Close dialog" onClick={() => setDialog(null)}><X size={19} /></button>
        {dialog.kind === "details" ? <>
          <span className={styles.kind}>{dialog.record.type}</span>
          <h2 id="archive-dialog-title">{dialog.record.title}</h2>
          <dl>{Object.entries({
            Author: dialog.record.author, File: [dialog.record.size, dialog.record.pages != null && `${dialog.record.pages} pages`].filter(Boolean).join(" · "),
            "Archived by": dialog.record.archivedBy, "Date archived": dialog.record.archivedAt, "Reader access": "Hidden while archived",
          }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <button className={styles.primary} onClick={() => setDialog({ kind: "restore", ids: [dialog.record.id] })}>Restore to library</button>
        </> : <>
          <h2 id="archive-dialog-title">Restore {dialog.ids.length === 1 ? "publication" : `${dialog.ids.length} publications`}?</h2>
          {dialog.ids.length === 1 && <strong>{records.find(record => record.id === dialog.ids[0])?.title}</strong>}
          <p>Readers will be able to view the restored files. Download, print, and edit permissions stay disabled.</p>
          <div className={styles.dialogActions}>
            <button className={styles.restore} autoFocus onClick={() => setDialog(null)}>Cancel</button>
            <button className={styles.primary} onClick={() => restore(dialog.ids)}>Restore to library</button>
          </div>
        </>}
      </dialog>}
    </AdminSidebarLayout>
  );
}
