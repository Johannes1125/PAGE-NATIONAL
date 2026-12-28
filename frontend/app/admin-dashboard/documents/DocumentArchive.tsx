"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Archive, BookOpen, ChevronLeft, ChevronRight, FileBarChart2, Files, LibraryBig,
  LockKeyhole, Mic2, NotebookPen, RotateCcw, Search, X,
} from "lucide-react";
import { gooeyToast } from "goey-toast";
import ArchiveFolderShelf from "../components/ArchiveFolderShelf";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import { documentsApi, type AdminLibraryRecord as ArchiveRecord, type PublicationType } from "../../lib/documents-api";
import { notifyDocumentLibraryChanged, useDocumentResource } from "../../lib/use-document-library";
import DocumentMetadataForm from "./DocumentMetadataForm";
import styles from "./DocumentArchive.module.css";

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

type Dialog = { kind: "details"; record: ArchiveRecord } | { kind: "edit"; record: ArchiveRecord } | { kind: "restore"; ids: string[] };
const pageSize = 6;

export default function DocumentArchive() {
  const { data, error, loading, retry } = useDocumentResource(documentsApi.listAdmin);
  const [pending, setPending] = useState(false);
  const [mutationError, setMutationError] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState<PublicationType | "all">("all");
  const [day, setDay] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const selectPage = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const dialogKind = dialog?.kind;
  const dialogOpen = !!dialogKind;

  useLayoutEffect(() => {
    const element = modal.current;
    if (!dialogOpen || !element) return;
    element.showModal();
    return () => element.close();
  }, [dialogOpen]);
  useLayoutEffect(() => {
    modal.current?.querySelector<HTMLElement>(dialogKind === "restore" ? "[data-confirm-cancel]" : "h2")?.focus();
  }, [dialogKind]);

  const records = (data ?? []).filter(record => record.status === "ARCHIVED");

  const query = search.trim().toLowerCase();
  const matches = records.filter(record =>
    (type === "all" || record.type === type) && (!day || record.archiveDay === day) &&
    [record.title, record.author, record.archivedBy, record.type].some(text => text.toLowerCase().includes(query)),
  ).sort((a, b) => {
    if (sort === "title") return a.title.localeCompare(b.title);
    if (sort === "oldest") return a.archivedTimestamp.localeCompare(b.archivedTimestamp);
    return b.archivedTimestamp.localeCompare(a.archivedTimestamp);
  });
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

  async function restore(ids: string[]) {
    if (pending) return;
    setPending(true);
    setMutationError("");
    try {
      const { count } = await documentsApi.restore(ids);
      notifyDocumentLibraryChanged();
      if (count) gooeyToast.success(count + (count === 1 ? " document " : " documents ") + "restored to the library.");
      else gooeyToast.info("No documents needed this change.");
      resetSelection();
      modal.current?.close();
      setDialog(null);
      searchInput.current?.focus();
    } catch (cause) {
      setMutationError(cause instanceof Error ? cause.message : "Could not restore documents.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AdminSidebarLayout pageClassName="" mainClassName="" title="Document archive"
      subtitle="Find archived publications and restore them to the document library." headerActions={backToLibrary}>
      {error && <div className={styles.empty} role="alert"><p>{error}</p>
        <button className={styles.restore} onClick={retry}>Retry</button>
      </div>}
      {loading && !data && <AdminTypewriterLoader label="Loading archived documents..." />}
      {data && <div className={`${styles.page} admin-records`}>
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
          <p className={styles.access}><LockKeyhole size={16} aria-hidden="true" /> Archived files are hidden from readers.</p>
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
            <select className={styles.sort} aria-label="Sort archived documents" value={sort}
              onChange={event => { setSort(event.target.value); setPage(1); }}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>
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
                <p className={styles.file}>PDF · {record.size}</p>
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
      </div>}
      {dialog && <dialog className={`${styles.dialog} admin-records`} ref={modal} aria-labelledby="archive-dialog-title" onCancel={() => { setDialog(null); setMutationError(""); }}
        onClick={event => { if (event.target === event.currentTarget) {
          const box = event.currentTarget.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) setDialog(null);
        } }}>
        <button className={styles.close} aria-label="Close dialog" onClick={() => setDialog(null)}><X size={19} /></button>
        {dialog.kind === "edit" ? <>
          <h2 id="archive-dialog-title" tabIndex={-1}>Edit document details</h2>
          <DocumentMetadataForm record={dialog.record}
            onCancel={() => setDialog({ kind: "details", record: dialog.record })}
            onSave={() => {
              notifyDocumentLibraryChanged();
              setDialog(null);
              gooeyToast.success("Document details saved.");
            }} />
        </> : dialog.kind === "details" ? <>
          <span className={styles.kind}>{dialog.record.type}</span>
          <h2 id="archive-dialog-title" tabIndex={-1}>{dialog.record.title}</h2>
          <dl>{Object.entries({
            Author: dialog.record.author, File: dialog.record.size,
            "Archived by": dialog.record.archivedBy, "Date archived": dialog.record.archivedAt, "Reader access": "Hidden while archived",
          }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <div className={styles.dialogActions}>
            <button className={styles.restore} onClick={() => setDialog({ kind: "edit", record: dialog.record })}>Edit details</button>
            <button className={styles.primary} onClick={() => setDialog({ kind: "restore", ids: [dialog.record.id] })}>Restore to library</button>
          </div>
        </> : <>
          <h2 id="archive-dialog-title">Restore {dialog.ids.length === 1 ? "publication" : `${dialog.ids.length} publications`}?</h2>
          {dialog.ids.length === 1 && <strong>{records.find(record => record.id === dialog.ids[0])?.title}</strong>}
          <p>Readers will be able to open these PDFs in the public library.</p>
          {mutationError && <p role="alert">{mutationError}</p>}
          <div className={styles.dialogActions}>
            <button className={styles.restore} data-confirm-cancel onClick={() => setDialog(null)}>Cancel</button>
            <button className={styles.primary} disabled={pending} onClick={() => restore(dialog.ids)}>
              {pending ? "Restoring…" : "Restore to library"}
            </button>
          </div>
        </>}
      </dialog>}
    </AdminSidebarLayout>
  );
}
