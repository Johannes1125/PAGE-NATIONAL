"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { api } from "../../lib/api-client";
import "./news.css";

// ── Icon Components ────────────────────────────────────────────────────────

const ArrowIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const ChevronDownIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9" />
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

// Journal data with volumes → issues → articles
const JOURNALS_DATA = [
  {
    id: "vol5",
    volume: "Volume 5",
    year: "2025–2026",
    issueCount: 2,
    issues: [
      {
        id: "v5-i1",
        label: "Issue 1",
        articleCount: 5,
        articles: [
          { title: "Transformative Approaches in Philippine Graduate Research Methodology", author: "Dr. Ana Reyes", pages: "pp. 1–18" },
          { title: "Hybrid Learning Models in Post-Pandemic Graduate Programs", author: "Dr. Jose Mendoza & Dr. Luz Garcia", pages: "pp. 19–35" },
          { title: "Faculty Development and Research Productivity in State Universities", author: "Dr. Caridad Abian", pages: "pp. 36–52" },
          { title: "Institutional Readiness for Internationalization of Graduate Education", author: "Dr. Ramir Austria", pages: "pp. 53–70" },
          { title: "Outcomes-Based Education in Master's Level Programs", author: "Dr. Sonia Pajaron", pages: "pp. 71–88" },
        ],
      },
      {
        id: "v5-i2",
        label: "Issue 2",
        articleCount: 4,
        articles: [
          { title: "Digital Competency Among Graduate Faculty in the Philippines", author: "Dr. Joseph Recio", pages: "pp. 89–108" },
          { title: "Research Collaboration Patterns in Philippine Higher Education", author: "Dr. Ruy Reyes", pages: "pp. 109–126" },
          { title: "Sustainability Frameworks in Graduate Curriculum Design", author: "Dr. Yolanda Sayson", pages: "pp. 127–144" },
          { title: "Student Engagement Metrics in Online Dissertation Programs", author: "Dr. Imelda Soriano", pages: "pp. 145–162" },
        ],
      },
    ],
  },
  {
    id: "vol4",
    volume: "Volume 4",
    year: "2024–2025",
    issueCount: 2,
    issues: [
      {
        id: "v4-i1",
        label: "Issue 1",
        articleCount: 5,
        articles: [
          { title: "Challenges in Graduate Thesis Advisory in Regional Universities", author: "Dr. Dolores Quambo", pages: "pp. 1–16" },
          { title: "Innovation Ecosystems in Philippine Graduate Schools", author: "Dr. Lino Reynoso", pages: "pp. 17–34" },
          { title: "Cross-disciplinary Research in ASEAN Graduate Education", author: "Dr. Alper Pineda", pages: "pp. 35–50" },
          { title: "Assessment Literacy Among Graduate Students", author: "Dr. Remedios Bacus", pages: "pp. 51–68" },
          { title: "Gender Equity in Graduate School Leadership", author: "Dr. Judith Chavez", pages: "pp. 69–85" },
        ],
      },
      {
        id: "v4-i2",
        label: "Issue 2",
        articleCount: 3,
        articles: [
          { title: "Open Access Publishing and Graduate Research Dissemination", author: "Dr. Arnel Bravo", pages: "pp. 86–102" },
          { title: "Benchmarking Philippine Graduate Programs Against ASEAN Standards", author: "Dr. Ma. Kathleen Tiglao", pages: "pp. 103–120" },
          { title: "Mentoring Models and Dissertation Completion Rates", author: "Dr. Rowena Abrea", pages: "pp. 121–138" },
        ],
      },
    ],
  },
  {
    id: "vol3",
    volume: "Volume 3",
    year: "2023–2024",
    issueCount: 2,
    issues: [
      {
        id: "v3-i1",
        label: "Issue 1",
        articleCount: 4,
        articles: [
          { title: "Decolonizing Knowledge in Filipino Graduate Research", author: "Dr. Ana Reyes", pages: "pp. 1–20" },
          { title: "STEM Graduate Education and National Development Goals", author: "Dr. Jose Mendoza", pages: "pp. 21–38" },
          { title: "Language Policy and Medium of Instruction in Graduate Studies", author: "Dr. Luz Garcia", pages: "pp. 39–56" },
          { title: "Quality Assurance Systems in Philippine Graduate Programs", author: "Dr. Caridad Abian", pages: "pp. 57–74" },
        ],
      },
      {
        id: "v3-i2",
        label: "Issue 2",
        articleCount: 4,
        articles: [
          { title: "Research Ethics Education in Philippine Doctoral Programs", author: "Dr. Ramir Austria", pages: "pp. 75–92" },
          { title: "Interdisciplinary Approaches to Social Science Research", author: "Dr. Sonia Pajaron", pages: "pp. 93–110" },
          { title: "Graduate Alumni Tracer Studies as Quality Indicators", author: "Dr. Joseph Recio", pages: "pp. 111–128" },
          { title: "Trends in Graduate Enrollment in State Universities and Colleges", author: "Dr. Ruy Reyes", pages: "pp. 129–146" },
        ],
      },
    ],
  },
  {
    id: "vol2",
    volume: "Volume 2",
    year: "2022–2023",
    issueCount: 2,
    issues: [
      {
        id: "v2-i1",
        label: "Issue 1",
        articleCount: 5,
        articles: [
          { title: "Emergency Remote Teaching in Philippine Graduate Education", author: "Dr. Yolanda Sayson", pages: "pp. 1–18" },
          { title: "E-Learning Readiness of Graduate Faculty During COVID-19", author: "Dr. Imelda Soriano", pages: "pp. 19–36" },
          { title: "Pandemic-Resilient Graduate Research Frameworks", author: "Dr. Dolores Quambo", pages: "pp. 37–54" },
          { title: "Mental Health and Well-being of Graduate Students in Crisis", author: "Dr. Lino Reynoso", pages: "pp. 55–72" },
          { title: "Resilience and Adaptive Capacity in Graduate Institutions", author: "Dr. Alper Pineda", pages: "pp. 73–90" },
        ],
      },
      {
        id: "v2-i2",
        label: "Issue 2",
        articleCount: 3,
        articles: [
          { title: "Revisiting Graduate Competency Standards Post-Pandemic", author: "Dr. Remedios Bacus", pages: "pp. 91–108" },
          { title: "Digital Libraries and Graduate Research Access", author: "Dr. Judith Chavez", pages: "pp. 109–126" },
          { title: "Collaborative Research Networks in Philippine Higher Education", author: "Dr. Arnel Bravo", pages: "pp. 127–144" },
        ],
      },
    ],
  },
];

const NEWS_CATEGORIES: { label: string; value: NewsCategory | "All" }[] = [
  { label: "All",      value: "All"      },
  { label: "News",     value: "News"     },
  { label: "Events",   value: "Events"   },
  { label: "Research", value: "Research" },
];

const ITEMS_PER_PAGE = 6;

// ── News Section ───────────────────────────────────────────────────────────
function NewsSection() {
  const [category, setCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [newsItems, setNewsItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadNews() {
      try {
        setIsLoading(true);
        const res = await api.get<{ success: boolean; posts: any[] }>("/public/posts");
        if (res.success && Array.isArray(res.posts)) {
          const fetched = res.posts;
          const mapped = fetched.map((p: any) => ({
            id: p.id,
            category: p.category || "News",
            date: p.published_at || p.created_at
              ? new Date(p.published_at || p.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
              : "Recent",
            author: p.author?.name || "PAGE National",
            title: p.title,
            excerpt: p.summary || p.content?.replace(/<[^>]+>/g, "").slice(0, 150) || "",
          }));
          setNewsItems(mapped);
        } else {
          setNewsItems([]);
        }
      } catch (err) {
        console.error("Failed to load news posts:", err);
        setNewsItems([]);
      } finally {
        setIsLoading(false);
      }
    }
    loadNews();
  }, []);

  const filtered = newsItems.filter(item => {
    const matchCat  = category === "All" || item.category === category;
    const matchSearch = !search ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.author.toLowerCase().includes(search.toLowerCase());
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

          <span className="news-filter-count">
            {filtered.length} {filtered.length === 1 ? "result" : "results"}
          </span>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "var(--ink-30)" }}>
            <p style={{ fontSize: "15px" }}>Loading news articles...</p>
          </div>
        ) : paginated.length > 0 ? (
          <div className="news-grid">
            {paginated.map(item => (
              <div key={item.id} className="news-card">
                <div className="news-card__image">
                  <span className="news-card__badge">{item.category}</span>
                </div>
                <div className="news-card__body">
                  <div className="news-card__meta">
                    <span className="news-card__date">
                      <CalendarIcon /> {item.date}
                    </span>
                    <span className="news-card__dot" />
                    <span className="news-card__author">
                      <UserIcon /> {item.author}
                    </span>
                  </div>
                  <h3 className="news-card__title">{item.title}</h3>
                  <p className="news-card__excerpt">{item.excerpt}</p>
                  <div className="news-card__footer">
                    <Link href={`/news/${item.id}`} className="news-card__read-more">
                      Read More <ArrowIcon />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "80px 0", color: "var(--ink-30)" }}>
            <p style={{ fontFamily: "var(--serif)", fontSize: "18px", marginBottom: "8px" }}>No news or announcements found</p>
            <p style={{ fontSize: "13px" }}>Check back later for updates from PAGE National.</p>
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
function IssueAccordion({ issue }: {
  issue: { id: string; label: string; articleCount: number; articles: { title: string; author: string; pages: string }[] }
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`issue-accordion${open ? " issue-accordion--open" : ""}`}>
      <div
        className="issue-accordion__header"
        onClick={() => setOpen(o => !o)}
        role="button"
        aria-expanded={open}
        tabIndex={0}
        onKeyDown={e => { if (e.key === "Enter" || e.key === " ") setOpen(o => !o); }}
      >
        <div className="issue-accordion__left">
          <div className="issue-accordion__dot" />
          <span className="issue-accordion__label">{issue.label}</span>
          <span className="issue-accordion__articles-count">{issue.articleCount} articles</span>
        </div>
        <span className="issue-accordion__chevron">
          <ChevronDownIcon />
        </span>
      </div>
      <div className="issue-accordion__body">
        <div className="articles-list">
          {issue.articles.map((article, idx) => (
            <div key={idx} className="article-item">
              <span className="article-item__num">{String(idx + 1).padStart(2, "0")}</span>
            <div className="article-item__content">
            <p className="article-item__title">{article.title}</p>
            <div className="article-item__meta">
                <span className="article-item__author">{article.author}</span>
                <span className="article-item__sep" />
                <span className="article-item__pages">{article.pages}</span>
            </div>
            </div>
            {/* Change this div to a Link and pass a formatted slug or ID */}
            <Link href={`/news/journal-article-1`} className="article-item__action">
            View <ExternalLinkIcon />
            </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Volume Accordion ───────────────────────────────────────────────────────
function VolumeAccordion({
  vol,
  searchQuery,
}: {
  vol: typeof JOURNALS_DATA[0];
  searchQuery: string;
}) {
  const [open, setOpen] = useState(false);

  // Auto-open if search matches
  useEffect(() => {
    if (searchQuery) {
      const hasMatch = vol.issues.some(issue =>
        issue.articles.some(a =>
          a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          a.author.toLowerCase().includes(searchQuery.toLowerCase())
        )
      );
      setOpen(hasMatch);
    }
  }, [searchQuery, vol.issues]);

  const totalArticles = vol.issues.reduce((sum, i) => sum + i.articleCount, 0);

  return (
    <div className={`volume-accordion${open ? " volume-accordion--open" : ""}`}>
      <div
        className="volume-accordion__header"
        onClick={() => setOpen(o => !o)}
        role="button"
        aria-expanded={open}
        tabIndex={0}
        onKeyDown={e => { if (e.key === "Enter" || e.key === " ") setOpen(o => !o); }}
      >
        <div className="volume-accordion__title-group">
          <span className="volume-accordion__badge">Volume</span>
          <span className="volume-accordion__name">{vol.volume}</span>
          <span className="volume-accordion__year">{vol.year}</span>
        </div>
        <div className="volume-accordion__right">
          <span className="volume-accordion__count">
            {vol.issueCount} issues · {totalArticles} articles
          </span>
          <div className="volume-accordion__chevron">
            <ChevronDownIcon />
          </div>
        </div>
      </div>

      <div className="volume-accordion__body">
        <div className="volume-accordion__issues">
          {vol.issues.map(issue => (
            <IssueAccordion key={issue.id} issue={issue} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Journals Section ───────────────────────────────────────────────────────
function JournalsSection() {
  const [search, setSearch] = useState("");

  const filteredVolumes = JOURNALS_DATA.filter(vol =>
    !search ||
    vol.volume.toLowerCase().includes(search.toLowerCase()) ||
    vol.year.includes(search) ||
    vol.issues.some(issue =>
      issue.articles.some(a =>
        a.title.toLowerCase().includes(search.toLowerCase()) ||
        a.author.toLowerCase().includes(search.toLowerCase())
      )
    )
  );

  return (
    <section className="journals-section">
      <div className="container">
        {/* Header row */}
        <div className="journals-header-row">
          <div className="journals-header-left">
            <span className="section-label">Publications</span>
            <h2 className="section-title">PAGE Journals</h2>
            <p className="section-subtitle">
              Browse peer-reviewed research organized by volume and issue. Select a volume
              to explore individual articles and access full publications.
            </p>
          </div>
          <div className="journals-search">
            <input
              type="text"
              className="journals-search-input"
              placeholder="Search journals, articles, authors…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Search journals"
            />
          </div>
        </div>

        {/* Accordion list */}
        {filteredVolumes.length > 0 ? (
          <div className="journals-list">
            {filteredVolumes.map(vol => (
              <VolumeAccordion key={vol.id} vol={vol} searchQuery={search} />
            ))}
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "80px 0", color: "var(--ink-30)" }}>
            <p style={{ fontFamily: "var(--serif)", fontSize: "18px", marginBottom: "8px" }}>No journals found</p>
            <p style={{ fontSize: "13px" }}>Try a different search term.</p>
          </div>
        )}
      </div>
    </section>
  );
}

// ── News Hero (Matching CBL Hero Design, NO Top Label Badge) ─────────────────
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