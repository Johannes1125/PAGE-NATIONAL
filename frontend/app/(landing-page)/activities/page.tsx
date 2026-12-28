"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { motion, type Variants } from "framer-motion";
import { listActivities } from "./catalog";
import "./activities.css";
import type {
  Activity,
  ActivityType,
} from "./types";
import { ACTIVITY_TYPE_LABELS } from "./types";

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

const MapPinIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const CalendarEmptyIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8"  y1="2" x2="8"  y2="6" />
    <line x1="3"  y1="10" x2="21" y2="10" />
  </svg>
);

// ── Framer Motion Variants ─────────────────────────────────────────────────
const containerVariants: Variants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.07 } },
};

const cardVariants: Variants = {
  hidden:  { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] } },
};

// ── Activities Hero (CBL Hero Header Design) ────────────────────────────────
function ActivitiesHero() {
  return (
    <section className="cbl-hero">
      <div className="cbl-hero-container">
        <div className="cbl-breadcrumb">
          <Link href="/" className="cbl-breadcrumb-link">Home</Link>
          <span className="cbl-breadcrumb-sep">/</span>
          <span className="cbl-breadcrumb-current">National Activities</span>
        </div>
        
        <div className="cbl-hero-left">
          <h1 className="cbl-hero-title">National Activities</h1>
          <div className="cbl-gold-line" />
          <p className="cbl-hero-subtitle">
            Explore conferences, seminars, workshops, and events organized by PAGE for graduate education professionals across the Philippines.
          </p>
        </div>
      </div>
    </section>
  );
}

// ── Skeleton Cards ─────────────────────────────────────────────────────────
function SkeletonGrid() {
  return (
    <div className="acts-skeleton-grid" aria-busy="true" aria-label="Loading activities">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="acts-skeleton-card">
          <div className="acts-skeleton-cover" />
          <div className="acts-skeleton-body">
            <div className="acts-skeleton-line acts-skeleton-line--short" style={{ marginBottom: 14 }} />
            <div className="acts-skeleton-line acts-skeleton-line--title" style={{ marginBottom: 10 }} />
            <div className="acts-skeleton-line acts-skeleton-line--long" />
            <div className="acts-skeleton-line acts-skeleton-line--mid" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Format date helper ─────────────────────────────────────────────────────
function formatDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric",
  });
}

// ── Activity Card ──────────────────────────────────────────────────────────
function ActivityCard({ activity }: { activity: Activity }) {
  const coverUrl = activity.gallery[0] ?? null;
  const excerpt  = activity.description.split("\n")[0].slice(0, 160) +
    (activity.description.length > 160 ? "…" : "");

  return (
    <motion.div className="act-card" variants={cardVariants}>
      {/* Cover */}
      <div className="act-card__cover">
        {coverUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={coverUrl} alt={activity.title} className="act-card__cover-img" />
        ) : (
          <div className="act-card__cover-fallback" />
        )}
        <span className={`act-card__type-badge act-card__type-badge--${activity.type}`}>
          {ACTIVITY_TYPE_LABELS[activity.type]}
        </span>
      </div>

      {/* Body */}
      <div className="act-card__body">
        <div className="act-card__meta">
          <time className="act-card__date" dateTime={activity.date}>
            <CalendarIcon /> {formatDate(activity.date)}
          </time>
          <span className="act-card__venue" title={activity.venue}>
            <MapPinIcon /> {activity.venue}
          </span>
        </div>

        <h3 className="act-card__title">{activity.title}</h3>
        <p className="act-card__excerpt">{excerpt}</p>

        <div className="act-card__footer">
          <Link href={`/activities/${activity.slug}`} className="act-card__cta" aria-label={`View details for ${activity.title}`}>
            View Details <ArrowIcon />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

// ── Activities Section ─────────────────────────────────────────────────────
function ActivitiesSection() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const type = searchParams.get("type");
  const typeFilter = type && Object.hasOwn(ACTIVITY_TYPE_LABELS, type)
    ? type as ActivityType | "all" : "all";
  const yearFilter = Number(searchParams.get("year")) || null;
  const timeframe = searchParams.get("timeframe");
  const timeframeFilter = timeframe === "latest" || timeframe === "future" ? timeframe : null;
  const { activities, years, total, totalPages, page } = listActivities({
    type: typeFilter,
    year: yearFilter,
    timeframe: timeframeFilter,
    page: Number(searchParams.get("page")),
  });

  const updateUrl = (type: ActivityType | "all", year: number | null, nextPage = 1) => {
    const params = new URLSearchParams();
    if (type !== "all") params.set("type", type);
    if (year !== null) params.set("year", String(year));
    if (timeframeFilter) params.set("timeframe", timeframeFilter);
    if (nextPage > 1) params.set("page", String(nextPage));
    router.push(params.size ? pathname + "?" + params : pathname, { scroll: false });
  };

  const setPage = (nextPage: number) => updateUrl(typeFilter, yearFilter, nextPage);

  const handleTypeChange = (val: ActivityType | "all") => {
    updateUrl(val, yearFilter);
  };

  const handleYearChange = (yr: number | null) => {
    const newVal = yearFilter === yr ? null : yr;
    updateUrl(typeFilter, newVal);
  };

  return (
    <section className="acts-section">
      <div className="container">
        {/* Filter toolbar */}
        <div className="acts-filters">
          {/* Type dropdown */}
          <select
            id="activities-type-filter"
            className="acts-type-select"
            value={typeFilter}
            onChange={e => handleTypeChange(e.target.value as ActivityType | "all")}
            aria-label="Filter by activity type"
          >
            {Object.entries(ACTIVITY_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>

          {/* Separator */}
          {years.length > 0 && <div className="acts-filter-sep" />}

          {/* Year pills */}
          {years.length > 0 && (
            <div className="acts-year-pills" role="group" aria-label="Filter by year">
              {years.map(yr => (
                <button
                  key={yr}
                  className={`acts-year-pill${yearFilter === yr ? " acts-year-pill--active" : ""}`}
                  onClick={() => handleYearChange(yr)}
                  aria-pressed={yearFilter === yr}
                >
                  {yr}
                </button>
              ))}
            </div>
          )}

          <span className="acts-filter-count" role="status">
            {total > 0 ? `${total} ${total === 1 ? "result" : "results"}` : ""}
          </span>
        </div>

        {/* Empty */}
        {total === 0 && (
          <div className="acts-empty">
            <div className="acts-empty__icon"><CalendarEmptyIcon /></div>
            <p className="acts-empty__title">No activities found</p>
            <p className="acts-empty__desc">
              Try adjusting your filters or check back soon for upcoming events.
            </p>
          </div>
        )}

        {/* Activity cards grid */}
        {total > 0 && (
          <motion.div
            className="acts-grid"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {activities.map(act => (
              <ActivityCard key={act.id} activity={act} />
            ))}
          </motion.div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="acts-pagination">
            <button
              className="acts-pagination__btn"
              onClick={() => setPage(page - 1)}
              disabled={page === 1}
              aria-label="Previous page"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button
                key={p}
                className={`acts-pagination__btn${page === p ? " acts-pagination__btn--active" : ""}`}
                onClick={() => setPage(p)}
                aria-label={`Page ${p}`}
                aria-current={page === p ? "page" : undefined}
              >
                {p}
              </button>
            ))}

            <button
              className="acts-pagination__btn"
              onClick={() => setPage(page + 1)}
              disabled={page === totalPages}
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

// ── Main Page ──────────────────────────────────────────────────────────────
export default function ActivitiesPage() {
  return (
    <div>
      <ActivitiesHero />
      <Suspense fallback={<div className="container"><SkeletonGrid /></div>}>
        <ActivitiesSection />
      </Suspense>
    </div>
  );
}
