"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { motion, type Variants } from "framer-motion";
import { BookOpen, Calendar, FileText, Search } from "lucide-react";
import { documentsApi, pdfUrl, publicationTypeCodes, type PublicationType } from "../../lib/documents-api";
import { useDocumentResource } from "../../lib/use-document-library";
import "./library.css";

const pageSize = 12;
const dateFormat = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium" });
const cardVariants: Variants = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
};

const publicationFeedback = {
  loading: { title: "Loading publications…", detail: "" },
  unavailable: { title: "Document Library unavailable", detail: "Try again to load the publications." },
  empty: { title: "No published documents", detail: "PAGE National has no publications in the library yet. Contact us if you’re looking for a document." },
  noMatches: { title: "No matching publications", detail: "Clear the filters to see all publications." },
};

export default function LibraryPage() {
  const { data, error, loading, retry } = useDocumentResource(documentsApi.listPublic);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<PublicationType | "all">("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const publicationsHeading = useRef<HTMLHeadingElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const query = search.trim().toLowerCase();
  const records = loading || error !== undefined ? undefined : data;
  const matches = (records ?? []).filter((record) =>
    (type === "all" || type === record.type) &&
    [record.title, record.author, record.type, record.year].some((value) => value.toLowerCase().includes(query)),
  );
  if (sort === "oldest") matches.reverse();
  if (sort === "title") matches.sort((a, b) => a.title.localeCompare(b.title));

  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const current = Math.min(page, pages);
  const shown = matches.slice((current - 1) * pageSize, current * pageSize);
  const state = loading ? "loading"
    : !records ? "unavailable"
    : records.length === 0 ? "empty"
    : matches.length === 0 ? "noMatches"
    : "results";
  const feedback = state === "results" ? null : publicationFeedback[state];

  function clearFilters() {
    setSearch("");
    setType("all");
    setSort("newest");
    setPage(1);
    searchInput.current?.focus();
  }

  function retryPublications() {
    publicationsHeading.current?.focus();
    retry();
  }

  return (
    <div className="library-main">
      <section className="cbl-hero">
        <div className="cbl-hero-container">
          <div className="cbl-breadcrumb">
            <Link href="/" className="cbl-breadcrumb-link">Home</Link>
            <span className="cbl-breadcrumb-sep" aria-hidden="true">/</span>
            <span className="cbl-breadcrumb-current" aria-current="page">Library</span>
          </div>
          <div className="cbl-hero-left">
            <h1 className="cbl-hero-title">Document Library</h1>
            <div className="cbl-gold-line" />
            <p className="cbl-hero-subtitle">
              Browse journals, research papers, reports, and conference papers published by PAGE National.
            </p>
          </div>
        </div>
      </section>
      <section className="cbl-content-section" aria-labelledby="publications-heading">
        <div className="cbl-container library-body-wrapper">
          <div className="cbl-section-header library-section-header">
            <div className="library-header-left">
              <BookOpen size={32} aria-hidden="true" />
              <h2 id="publications-heading" className="cbl-section-title" ref={publicationsHeading} tabIndex={-1}>Publications</h2>
            </div>
            <div className="library-controls">
              <div className="library-search-box">
                <Search size={16} className="library-search-icon" aria-hidden="true" />
                <input
                  ref={searchInput}
                  type="search"
                  placeholder="Title or author"
                  value={search}
                  onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                  aria-label="Search publications"
                />
              </div>
              <select aria-label="Publication type" value={type} onChange={(event) => {
                setType(event.target.value as PublicationType | "all");
                setPage(1);
              }}>
                <option value="all">All types</option>
                {Object.keys(publicationTypeCodes).map((label) => <option key={label}>{label}</option>)}
              </select>
              <select aria-label="Sort publications" value={sort} onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">Title A-Z</option>
              </select>
            </div>
          </div>
          <div className={feedback ? "library-empty-state" : "library-results-summary"}>
            <div role="status">
              {feedback ? <>
                {state !== "loading" && <FileText size={36} aria-hidden="true" />}
                <h3>{feedback.title}</h3>
                {feedback.detail && <p>{feedback.detail}</p>}
              </> : <p className="cbl-section-subtitle">
                {matches.length} {matches.length === 1 ? "publication" : "publications"}
                {pages > 1 && <span className="sr-only">. Page {current} of {pages}.</span>}
              </p>}
            </div>
            {state === "empty" && <Link className="library-download-btn" href="/contact">Contact PAGE National</Link>}
            {state === "noMatches" && <button type="button" className="library-download-btn" onClick={clearFilters}>Clear filters</button>}
            {state === "unavailable" && <button type="button" className="library-download-btn" onClick={retryPublications}>Retry</button>}
          </div>
          {state === "results" && <div className="library-grid">
            {shown.map((record) => (
              <motion.article key={record.id} variants={cardVariants} initial="hidden" animate="visible" className="library-card">
                <div className="library-card__header">
                  <div className="library-card__icon-wrap"><FileText size={22} aria-hidden="true" /></div>
                  <span className="library-card__badge">{record.type}</span>
                </div>
                <h3 className="library-card__title">{record.title}</h3>
                <p className="library-card__desc">{record.author}{record.year && " / " + record.year}</p>
                <div className="library-card__date">
                  <Calendar size={13} aria-hidden="true" />
                  <time dateTime={record.publishedAt}>{dateFormat.format(new Date(record.publishedAt))}</time>
                </div>
                <div className="library-card__footer">
                  <a className="library-download-btn" href={pdfUrl(record.id)} target="_blank" rel="noopener noreferrer"
                    aria-label={"Open PDF for " + record.title}>
                    <BookOpen size={14} aria-hidden="true" />
                    <span>Open PDF</span>
                  </a>
                  <span>{record.size}</span>
                </div>
              </motion.article>
            ))}
          </div>}
          {state === "results" && pages > 1 && <nav className="library-pagination" aria-label="Publication pages">
            <button type="button" className="library-download-btn" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
            <span>Page {current} of {pages}</span>
            <button type="button" className="library-download-btn" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
          </nav>}
        </div>
      </section>
    </div>
  );
}
