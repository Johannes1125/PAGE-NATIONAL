"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Archive, ArrowDownWideNarrow, CalendarDays, ChevronDown, ChevronLeft, ChevronRight,
  FileText, LayoutGrid, List, Search, SearchX, Upload, X,
} from "lucide-react";
import { gooeyToast } from "goey-toast";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import {
  DOCUMENT_LIBRARY_STATE_EVENT, getDocumentLibraryState, saveArchivedDocumentIds,
  type PublishedLibraryDocument,
} from "./document-library-state";
import PublicationCover from "./PublicationCover";
import styles from "./[slug]/documents.module.css";

export type LibraryDocument = PublishedLibraryDocument;

export const documents: LibraryDocument[] = [
  {
    id: "doc-environmental-studies",
    title: "Journal of Environmental Studies, Vol. 18",
    author: "R. Chen et al.",
    size: "4.2 MB",
    pages: 86,
    type: "Journal",
    uploaded: "Oct 24, 2026",
    uploadedIso: "2026-10-24",
  },
  {
    id: "doc-clinical-decision",
    title: "AI in Clinical Decision-Making",
    author: "Dr. Maya Patel",
    size: "2.8 MB",
    pages: 24,
    type: "Research paper",
    uploaded: "Oct 23, 2026",
    uploadedIso: "2026-10-23",
  },
  {
    id: "doc-urban-mobility",
    title: "Urban Mobility & Sustainable Cities",
    author: "James Wilson",
    size: "3.6 MB",
    pages: 42,
    type: "Research paper",
    uploaded: "Oct 22, 2026",
    uploadedIso: "2026-10-22",
  },
  {
    id: "doc-public-health",
    title: "Quarterly Review of Public Health",
    author: "Health Research Council",
    size: "5.1 MB",
    pages: 112,
    type: "Journal",
    uploaded: "Oct 21, 2026",
    uploadedIso: "2026-10-21",
  },
  {
    id: "doc-energy-outlook",
    title: "Renewable Energy Outlook 2026",
    author: "Institute for Energy Policy",
    size: "6.4 MB",
    pages: 68,
    type: "Report",
    uploaded: "Oct 20, 2026",
    uploadedIso: "2026-10-20",
  },
  {
    id: "doc-materials-science",
    title: "Advances in Materials Science",
    author: "Prof. Elena Rossi",
    size: "1.9 MB",
    pages: 18,
    type: "Conference paper",
    uploaded: "Oct 19, 2026",
    uploadedIso: "2026-10-19",
  },
  {
    id: "doc-digital-literacy",
    title: "Digital Literacy in Higher Education",
    author: "A. Thompson & S. Lee",
    size: "2.3 MB",
    pages: 32,
    type: "Research paper",
    uploaded: "Oct 18, 2026",
    uploadedIso: "2026-10-18",
  },
];

const categories = [
  ["all", "All documents"],
  ["Journal", "Journals"],
  ["Research paper", "Research papers"],
  ["Report", "Reports"],
  ["Conference paper", "Conference papers"],
] as const;

type Category = (typeof categories)[number][0];
type Dialog = { kind: "details"; record: LibraryDocument } | { kind: "archive"; ids: string[] };
const pageSize = 12;

const headerActions = (
  <div className={styles.headerActions}>
    <Link href="/admin-dashboard/documents/archive" className={styles.secondary}>
      <Archive size={17} aria-hidden="true" /> Archive
    </Link>
    <Link href="/admin-dashboard/documents/bulk-upload" className={styles.primary}>
      <Upload size={17} aria-hidden="true" /> Upload documents
    </Link>
  </div>
);

function fileInfo(record: LibraryDocument) {
  return [record.size, record.pages != null && `${record.pages} pages`].filter(Boolean).join(" · ");
}

export default function DocumentLibrary() {
  const [library, setLibrary] = useState(getDocumentLibraryState);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<Category>("all");
  const [day, setDay] = useState("");
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const selectPage = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => setLibrary(getDocumentLibraryState());
    window.addEventListener("storage", sync);
    window.addEventListener(DOCUMENT_LIBRARY_STATE_EVENT, sync);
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

  const query = search.trim().toLowerCase();
  const filtered = [...library.publishedDocuments, ...documents].filter(record =>
    !library.archivedIds.includes(record.id) && (!day || record.uploadedIso === day) &&
    [record.title, record.author, record.type].some(value => value.toLowerCase().includes(query)),
  );
  const counts = categories.map(([key, label]) => ({
    key, label, count: key === "all" ? filtered.length : filtered.filter(record => record.type === key).length,
  }));
  const matches = filtered.filter(record => type === "all" || record.type === type).sort((a, b) => {
    if (sort === "title") return a.title.localeCompare(b.title);
    if (sort === "author") return a.author.localeCompare(b.author);
    return sort === "oldest" ? a.uploadedIso.localeCompare(b.uploadedIso) : b.uploadedIso.localeCompare(a.uploadedIso);
  });
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const current = Math.min(page, pages);
  const shown = matches.slice((current - 1) * pageSize, current * pageSize);
  const selectedIds = matches.filter(record => selected.includes(record.id)).map(record => record.id);
  const checkedCount = shown.filter(record => selected.includes(record.id)).length;
  const hasFilters = Boolean(query || day || type !== "all");

  useEffect(() => {
    if (selectPage.current) selectPage.current.indeterminate = checkedCount > 0 && checkedCount < shown.length;
  }, [checkedCount, shown.length]);

  function resetResults() {
    setPage(1);
    setSelected([]);
  }

  function clearFilters() {
    setSearch("");
    setType("all");
    setDay("");
    resetResults();
    searchInput.current?.focus();
  }

  function archive(ids: string[]) {
    const latest = getDocumentLibraryState();
    const added = ids.filter(id => !latest.archivedIds.includes(id));
    if (added.length) {
      saveArchivedDocumentIds([...latest.archivedIds, ...added]);
      gooeyToast.success(`${added.length} ${added.length === 1 ? "document" : "documents"} archived.`);
    } else {
      gooeyToast.info("These documents are already in the archive.");
    }
    setSelected(previous => previous.filter(id => !ids.includes(id)));
    setDialog(null);
    searchInput.current?.focus();
  }

  return (
    <AdminSidebarLayout
      pageClassName="" mainClassName="" title="Document library"
      subtitle="Readers can view published PDFs but can’t download, print, or edit them."
      headerActions={headerActions} centerHeaderActions
    >
      <section className={styles.page} aria-label="Published documents">
        <div className={styles.tools}>
          <label className={styles.search}>
            <Search size={19} aria-hidden="true" />
            <input ref={searchInput} type="search" aria-label="Search by title or author"
              placeholder="Title or author" value={search}
              onChange={event => { setSearch(event.target.value); resetResults(); }} />
          </label>
          <label className={styles.date} data-active={Boolean(day)}>
            <CalendarDays size={17} aria-hidden="true" />
            <span>{day ? new Date(day + "T00:00:00").toLocaleDateString("en-US", {
              month: "short", day: "numeric", year: "numeric",
            }) : "Date uploaded"}</span>
            <input type="date" aria-label="Date uploaded" value={day}
              onChange={event => { setDay(event.target.value); resetResults(); }} />
          </label>
          <label className={styles.sort}>
            <ArrowDownWideNarrow size={17} aria-hidden="true" />
            <select aria-label="Sort documents" value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
              <option value="author">Author A–Z</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
          <div className={styles.views} role="group" aria-label="Document layout">
            <button aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={19} /></button>
            <button aria-label="List view" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={20} /></button>
          </div>
        </div>

        <div className={styles.filters}>
          <div className={styles.categories} role="group" aria-label="Publication type">
            {counts.map(({ key, label, count }) => (
              <button key={key} aria-pressed={type === key} onClick={() => { setType(key); resetResults(); }}>
                {label} <span>{count}</span>
              </button>
            ))}
          </div>
          <label className={styles.typeSelect}>
            <select aria-label="Publication type" value={type} onChange={event => {
              setType(event.target.value as Category);
              resetResults();
            }}>
              {counts.map(({ key, label, count }) => <option key={key} value={key}>{label} ({count})</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </label>
          {shown.length > 0 && (
            <label className={styles.selectPage}>
              <input type="checkbox" ref={selectPage} checked={checkedCount === shown.length}
                onChange={event => {
                  const ids = shown.map(record => record.id);
                  setSelected(event.target.checked ? [...new Set([...selected, ...ids])] : selected.filter(id => !ids.includes(id)));
                }} />
              {pages > 1 ? "Select page" : "Select all"}
            </label>
          )}
        </div>
        <div className={hasFilters ? styles.summary : "sr-only"}>
          <span role="status">{matches.length} {matches.length === 1 ? "document" : "documents"} found</span>
          {hasFilters && <button className={styles.link} onClick={clearFilters}>Clear filters <X size={14} /></button>}
        </div>
        {selectedIds.length > 0 && (
          <div className={styles.selection}>
            <strong>{selectedIds.length} selected</strong>
            {selectedIds.length < matches.length &&
              <button className={styles.link} onClick={() => setSelected(matches.map(record => record.id))}>Select all {matches.length}</button>}
            <button className={styles.link} onClick={() => setSelected([])}>Clear selection</button>
            <button className={styles.primary} onClick={() => setDialog({ kind: "archive", ids: selectedIds })}>
              <Archive size={16} aria-hidden="true" /> Archive selected
            </button>
          </div>
        )}

        {shown.length ? (
          <ul className={styles.results} data-view={view}>
            {shown.map(record => (
              <li className={styles.card} key={record.id} data-selected={selected.includes(record.id)}>
                <label className={styles.check}>
                  <input type="checkbox" aria-label={`Select ${record.title}`} checked={selected.includes(record.id)}
                    onChange={event => {
                      const checked = event.target.checked;
                      setSelected(previous => checked ? [...previous, record.id] : previous.filter(id => id !== record.id));
                    }} />
                </label>
                <button className={styles.cover} aria-label={`View details for ${record.title}`}
                  onClick={() => setDialog({ kind: "details", record })}>
                  <PublicationCover record={record} />
                </button>
                <div className={styles.description}>
                  <span className={styles.kind}>{record.type}</span>
                  <h2><button onClick={() => setDialog({ kind: "details", record })}>{record.title}</button></h2>
                  <p>{record.author}</p>
                </div>
                <div className={styles.file}>
                  <span><FileText size={15} aria-hidden="true" /> PDF · {record.size}</span>
                  <time dateTime={record.uploadedIso} title="Date uploaded">{record.uploaded}</time>
                </div>
                <button className={styles.archive} aria-label={`Archive ${record.title}`} title="Archive document"
                  onClick={() => setDialog({ kind: "archive", ids: [record.id] })}>
                  <Archive size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.empty}>
            <SearchX size={32} aria-hidden="true" />
            <h2>{hasFilters ? "No matching documents" : "No published documents"}</h2>
            <p>{hasFilters ? "Try another title, author, or upload date." : "Upload a PDF or restore a document from the archive."}</p>
            {hasFilters && <button className={styles.secondary} onClick={clearFilters}>Show all documents</button>}
          </div>
        )}
        {pages > 1 && (
          <nav className={styles.pager} aria-label="Document pages">
            <button className={styles.secondary} disabled={current === 1} onClick={() => setPage(current - 1)}>
              <ChevronLeft size={16} /> Previous
            </button>
            <span>Page {current} of {pages}</span>
            <button className={styles.secondary} disabled={current === pages} onClick={() => setPage(current + 1)}>
              Next <ChevronRight size={16} />
            </button>
          </nav>
        )}

        {dialog && (
          <dialog className={styles.dialog} ref={modal} aria-labelledby="document-dialog-title"
            onCancel={() => setDialog(null)} onClick={event => {
              if (event.target !== event.currentTarget) return;
              const box = event.currentTarget.getBoundingClientRect();
              if (event.clientX < box.left || event.clientX > box.right ||
                event.clientY < box.top || event.clientY > box.bottom) setDialog(null);
            }}>
            <button className={styles.close} aria-label="Close dialog" onClick={() => setDialog(null)}><X size={20} /></button>
            {dialog.kind === "details" ? (
              <>
                <div className={styles.preview}><PublicationCover record={dialog.record} /></div>
                <span className={styles.kind}>{dialog.record.type}</span>
                <h2 id="document-dialog-title">{dialog.record.title}</h2>
                <dl>
                  <div><dt>Author</dt><dd>{dialog.record.author}</dd></div>
                  {dialog.record.year && <div><dt>Year</dt><dd>{dialog.record.year}</dd></div>}
                  <div><dt>Uploaded</dt><dd>{dialog.record.uploaded}</dd></div>
                  <div><dt>File</dt><dd>PDF · {fileInfo(dialog.record)}</dd></div>
                  <div><dt>Reader access</dt><dd>View only</dd></div>
                </dl>
                <div className={styles.actions}>
                  <button className={styles.secondary} onClick={() => setDialog({ kind: "archive", ids: [dialog.record.id] })}>
                    <Archive size={16} /> Archive
                  </button>
                  <button className={styles.primary} onClick={() => setDialog(null)}>Close</button>
                </div>
              </>
            ) : (
              <>
                <h2 id="document-dialog-title">Archive {dialog.ids.length === 1 ? "document" : `${dialog.ids.length} documents`}?</h2>
                {dialog.ids.length === 1 && <strong>{matches.find(record => record.id === dialog.ids[0])?.title}</strong>}
                <p>Readers will lose access. You can restore archived documents from the archive at any time.</p>
                <div className={styles.actions}>
                  <button className={styles.secondary} autoFocus onClick={() => setDialog(null)}>Cancel</button>
                  <button className={styles.primary} onClick={() => archive(dialog.ids)}>
                    Archive {dialog.ids.length === 1 ? "document" : "documents"}
                  </button>
                </div>
              </>
            )}
          </dialog>
        )}
      </section>
    </AdminSidebarLayout>
  );
}
