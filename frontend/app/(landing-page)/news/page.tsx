"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { postDate, postExcerpt, postFeaturedImage, type PublicPost } from "../../lib/public-post";
import { documentsApi, pdfUrl } from "../../lib/documents-api";
import { useDocumentResource } from "../../lib/use-document-library";
import { loadNewsFeed } from "./news-api";
import "./news.css";

// ── Icon Components ────────────────────────────────────────────────────────

const ArrowIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8"  y1="2" x2="8"  y2="6" />
    <line x1="3"  y1="10" x2="21" y2="10" />
  </svg>
);

const UserIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const ExternalLinkIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

// ── Data ───────────────────────────────────────────────────────────────────

type NewsCategory = "All" | "News" | "Events" | "Research";

const NEWS_CATEGORIES: { label: string; value: NewsCategory | "All" }[] = [
  { label: "All",      value: "All"      },
  { label: "News",     value: "News"     },
  { label: "Events",   value: "Events"   },
  { label: "Research", value: "Research" },
];

const ITEMS_PER_PAGE = 6;

function newsCategory(category: string): Exclude<NewsCategory, "All"> {
  switch (category.toLowerCase()) {
    case "event":
    case "events":
      return "Events";
    case "research":
    case "journal":
      return "Research";
    default:
      return "News";
  }
}

// ── News Section ───────────────────────────────────────────────────────────
type FeedResult = { attempt: number } & (
  { status: "ready"; posts: PublicPost[] } | { status: "error" }
);

function NewsSection() {
  const [category, setCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<FeedResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    loadNewsFeed(signal).then(
      posts => {
        if (!signal.aborted) setResult({ attempt, status: "ready", posts });
      },
      () => {
        if (!signal.aborted) setResult({ attempt, status: "error" });
      },
    );
    return () => controller.abort();
  }, [attempt]);

  const current = result?.attempt === attempt ? result : null;
  const posts = current?.status === "ready" ? current.posts : null;
  const query = search.trim().toLowerCase();
  const filtered = (posts ?? []).filter(item => {
    const matchCat = category === "All" || newsCategory(item.category) === category;
    const matchSearch = item.title.toLowerCase().includes(query) || item.author.toLowerCase().includes(query);
    return matchCat && matchSearch;
  });

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated  = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const handleCatChange = (val: string) => { setCategory(val); setPage(1); };
  const handleSearch    = (val: string) => { setSearch(val);   setPage(1); };

  return (
    <section className="news-section">
      <div className="container">
        {/* Filters */}
        <div className="news-filters">
          <select
            className="news-filter-select"
            value={category}
            onChange={e => handleCatChange(e.target.value)}
            aria-label="Filter by category"
          >
            {NEWS_CATEGORIES.map(c => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>

          <input
            type="text"
            className="news-filter-search"
            placeholder="Search articles, authors…"
            value={search}
            onChange={e => handleSearch(e.target.value)}
            aria-label="Search news"
          />

          {posts && <span className="news-filter-count" role="status">
            {filtered.length} {filtered.length === 1 ? "result" : "results"}
          </span>}
        </div>

        {/* Grid */}
        {current?.status === "error" ? (
          <div className="news-state" role="alert">
            <h2>Couldn’t load the news.</h2>
            <p>Try again in a moment. If the problem continues, contact PAGE National.</p>
            <div className="news-state__actions">
              <button type="button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
              <Link href="/contact">Contact support</Link>
            </div>
          </div>
        ) : !posts ? (
          <p className="news-state" role="status">Loading news articles…</p>
        ) : paginated.length > 0 ? (
          <div className="news-grid">
            {paginated.map(item => {
              const image = postFeaturedImage(item);
              const date = postDate(item);
              return (
              <div key={item.id} className="news-card">
                <div className="news-card__image">
                  {image && <Image src={image} alt={item.featured_image_alt ?? ""} fill unoptimized className="news-card__photo" />}
                  <span className="news-card__badge">{newsCategory(item.category)}</span>
                </div>
                <div className="news-card__body">
                  <div className="news-card__meta">
                    {date && <time className="news-card__date" dateTime={item.published_at ?? item.created_at ?? undefined}><CalendarIcon /> {date}</time>}
                    <span className="news-card__author">
                      <UserIcon /> {item.author || "PAGE National"}
                    </span>
                  </div>
                  <h3 className="news-card__title">{item.title}</h3>
                  <p className="news-card__excerpt">{postExcerpt(item, 150)}</p>
                  <div className="news-card__footer">
                    <Link href={`/news/${encodeURIComponent(item.id)}`} className="news-card__read-more" aria-label={`Read more about ${item.title}`}>
                      Read More <ArrowIcon />
                    </Link>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        ) : (
          <div className="news-state">
            <h2>{posts.length ? "No articles match your filters." : "No news or announcements yet."}</h2>
            <p>{posts.length ? "Try a different search or category." : "Check back later for updates from PAGE National."}</p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="news-pagination">
            <button
              className="news-pagination__btn"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              style={{ opacity: page === 1 ? 0.4 : 1, cursor: page === 1 ? "not-allowed" : "pointer" }}
              aria-label="Previous page"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button
                key={p}
                className={`news-pagination__btn${page === p ? " news-pagination__btn--active" : ""}`}
                onClick={() => setPage(p)}
                aria-label={`Page ${p}`}
                aria-current={page === p ? "page" : undefined}
              >
                {p}
              </button>
            ))}

            <button
              className="news-pagination__btn"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              style={{ opacity: page === totalPages ? 0.4 : 1, cursor: page === totalPages ? "not-allowed" : "pointer" }}
              aria-label="Next page"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ── Issue Accordion ────────────────────────────────────────────────────────
function JournalsSection() {
  const [search, setSearch] = useState("");
  const { data, error, retry } = useDocumentResource(documentsApi.listPublic);
  const query = search.trim().toLowerCase();
  const journals = data?.filter(item => item.type === "Journal" &&
    [item.title, item.author, item.year].some(value => value.toLowerCase().includes(query)));
  return (
    <section className="journals-section">
      <div className="container">
        <div className="journals-header-row">
          <div className="journals-header-left">
            <span className="section-label">Publications</span>
            <h2 className="section-title">PAGE Journals</h2>
            <p className="section-subtitle">Read published journals from the PAGE document library.</p>
          </div>
          <div className="journals-search">
            <input type="search" className="journals-search-input" placeholder="Search journals, authors, years…"
              value={search} onChange={event => setSearch(event.target.value)} aria-label="Search journals" />
          </div>
        </div>
        {error ? <p role="alert">{error} <button onClick={retry}>Retry</button></p>
          : !journals ? <p>Loading journals…</p>
          : !journals.length ? <p>{query ? "No matching journals." : "No published journals."}</p>
          : <div className="journals-list">
            {journals.map(item => (
              <div key={item.id} className="article-item">
                <div className="article-item__content">
                  <p className="article-item__title">{item.title}</p>
                  <div className="article-item__meta">{[item.author, item.year].filter(Boolean).join(" · ")}</div>
                </div>
                <a href={pdfUrl(item.id)} target="_blank" rel="noopener noreferrer" className="article-item__action">
                  View PDF <ExternalLinkIcon />
                </a>
              </div>
            ))}
          </div>}
      </div>
    </section>
  );
}

function NewsHero() {
  return (
    <section className="cbl-hero">
      <div className="cbl-hero-container">
        <div className="cbl-breadcrumb">
          <Link href="/" className="cbl-breadcrumb-link">Home</Link>
          <span className="cbl-breadcrumb-sep">/</span>
          <span className="cbl-breadcrumb-current">News &amp; Announcements</span>
        </div>
        
        <div className="cbl-hero-left">
          <h1 className="cbl-hero-title">News &amp; Announcements</h1>
          <div className="cbl-gold-line" />
          <p className="cbl-hero-subtitle">
            Stay informed with official announcements, research breakthroughs, publication releases, and upcoming academic events from the Philippine Association for Graduate Education.
          </p>
        </div>
      </div>
    </section>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function NewsPage() {
  return (
    <div className="news-main">
      <NewsHero />
      <NewsSection />
      <JournalsSection />
    </div>
  );
}
