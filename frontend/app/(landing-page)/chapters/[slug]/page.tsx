"use client";
import { useState, useEffect, use, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import { getPublishedChapter } from "../../../lib/chapters-api";
import ChapterCover from "../../../components/chapter-cover/ChapterCover";
import { failedChapterImages, getChapterImageSource } from "../../../components/chapter-cover/image-source";
import type { ChapterFull } from "../../../admin-dashboard/chapters/types";
import Lightbox from "../../components/Lightbox";
import { FileText, FileImage, Presentation, Download, Calendar, ChevronDown, MapPin, Users, BookOpen, AlertCircle } from "lucide-react";
import "./chapter-detail.css";

// ── Detail page animations ──────────────────────────────────────────────────
const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.06 },
  },
};

const sectionVariants: Variants = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
  },
};

// ── Detail Skeleton Loader ──────────────────────────────────────────────────
function DetailSkeleton() {
  return (
    <div className="chapter-detail-skeleton" aria-busy="true">
      <div className="skeleton-hero animate-pulse" />
      <div className="skeleton-container container">
        <div className="skeleton-row">
          <div className="skeleton-main-col">
            <div className="skeleton-card animate-pulse" style={{ height: "240px" }} />
            <div className="skeleton-card animate-pulse" style={{ height: "300px", marginTop: "32px" }} />
          </div>
          <div className="skeleton-sidebar">
            <div className="skeleton-card animate-pulse" style={{ height: "400px" }} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Page Template ──────────────────────────────────────────────────────
export default function ChapterDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);

  const [loading, setLoading] = useState(true);
  const [chapter, setChapter] = useState<ChapterFull | null>(null);
  
  // Expanded IDs states
  const [expandedActivity, setExpandedActivity] = useState<string | null>(null);
  const [expandedAnnouncement, setExpandedAnnouncement] = useState<string | null>(null);
  
  // Lightbox state
  const [lightbox, setLightbox] = useState<{ images: string[]; startIndex: number } | null>(null);
  const failedImages = useSyncExternalStore(
    failedChapterImages.subscribe,
    failedChapterImages.getSnapshot,
    failedChapterImages.getServerSnapshot,
  );

  // Fetch chapter data from NestJS API by slug
  useEffect(() => {
    async function fetchChapter() {
      try {
        setLoading(true);
        const res = await getPublishedChapter(slug);
        if (res.success && res.data) {
          setChapter(res.data);
        } else {
          setChapter(null);
        }
      } catch (err) {
        console.error("Failed to load chapter:", err);
        setChapter(null);
      } finally {
        setLoading(false);
      }
    }
    fetchChapter();
  }, [slug]);

  // Dynamically extract and group officers' terms from the database
  const terms: number[] = useMemo(() => {
    if (!chapter || !chapter.officers || chapter.officers.length === 0) return [];
    const years = Array.from(
      new Set(
        chapter.officers
          .map((o) => o.year_joined)
          .filter((y) => typeof y === "number" && !isNaN(y))
      )
    );
    return years.sort((a, b) => b - a);
  }, [chapter]);

  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  useEffect(() => {
    if (terms.length > 0 && selectedYear === null) {
      setSelectedYear(terms[0]);
    }
  }, [terms, selectedYear]);

  const currentOfficers = useMemo(() => {
    if (!chapter || !chapter.officers) return [];
    if (selectedYear === null) return chapter.officers;
    return chapter.officers.filter((o) => o.year_joined === selectedYear);
  }, [chapter, selectedYear]);

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return iso;
    }
  };

  const toggleActivity = (id: string) => {
    setExpandedActivity((prev) => (prev === id ? null : id));
  };

  const toggleAnnouncement = (id: string) => {
    setExpandedAnnouncement((prev) => (prev === id ? null : id));
  };

  const getDocIcon = (fileType: string) => {
    const t = fileType?.toLowerCase() || "";
    if (t.includes("image") || t.includes("png") || t.includes("jpg")) return <FileImage className="doc-icon" />;
    if (t.includes("ppt") || t.includes("presentation")) return <Presentation className="doc-icon" />;
    return <FileText className="doc-icon" />;
  };

  const gallery = (chapter?.images ?? []).map((image) => ({
    ...image,
    src: getChapterImageSource(image.file_url),
  }));

  const handleOpenLightbox = (index: number) => {
    const available = gallery.flatMap(({ src }, i) => src && !failedImages.has(src) ? [{ src, index: i }] : []);
    const startIndex = available.findIndex((item) => item.index === index);
    if (startIndex >= 0) setLightbox({ images: available.map((item) => item.src), startIndex });
  };

  // Mapped values
  const officersCount = chapter?.officers?.length ?? 0;
  const overviewText = chapter?.overview || "";
  const missionText = chapter?.mission || "";
  const visionText = chapter?.vision || "";

  if (!loading && !chapter) {
    return (
      <>
        <div className="chapter-detail-error container">
          <div className="acts-error" style={{ padding: "120px 0", textAlign: "center" }}>
            <div className="acts-error__icon" style={{ display: "inline-block", color: "var(--accent)", marginBottom: 16 }}><AlertCircle /></div>
            <h1 className="acts-error__title" style={{ fontFamily: "var(--serif)", fontSize: 32, marginBottom: 12 }}>Chapter Not Found</h1>
            <p className="acts-error__desc" style={{ color: "var(--ink-60)", marginBottom: 24 }}>
              The regional chapter you are looking for does not exist or has been moved.
            </p>
            <Link href="/chapters" className="navbar__signin" style={{ marginLeft: 0 }}>
              Back to Chapters Directory
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Hero Breadcrumb and Action Section */}
      <section className="chapter-detail-hero-bar">
        <div className="container chapter-detail-hero-bar__inner">
          <div className="chapter-detail-hero-bar__breadcrumb">
            <Link href="/" className="chapter-detail-hero-bar__link">Home</Link>
            <span className="chapter-detail-hero-bar__sep">/</span>
            <Link href="/chapters" className="chapter-detail-hero-bar__link">Chapters</Link>
            <span className="chapter-detail-hero-bar__sep">/</span>
            <span className="chapter-detail-hero-bar__current">{chapter?.title}</span>
          </div>
          <Link href="/chapters" className="chapter-detail-hero-bar__back">
            &larr; Back to Directory
          </Link>
        </div>
      </section>

      <div style={{ paddingBottom: "100px" }}>
        {loading || !chapter ? (
          <DetailSkeleton />
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {/* ── SECTION 1: Chapter Hero ── */}
            <motion.section className="ch-hero" variants={sectionVariants}>
              <div className="container">
                <div className="ch-hero__card">
                  {/* Left Column: Visual representation */}
                  <ChapterCover
                    src={chapter.images?.[0]?.file_url}
                    className="ch-hero__visual"
                    loading="eager"
                  />

                  {/* Right Column: Key Details */}
                  <div className="ch-hero__content">
                    {chapter.region && <p className="ch-hero__badge">{chapter.region}</p>}
                    <h1 className="ch-hero__title">{chapter.title}</h1>
                    {chapter.short_description && <p className="ch-hero__tagline">{chapter.short_description}</p>}
                    <div className="ch-hero__stats">
                      <div className="ch-hero__stat-pill">
                        <MapPin size={15} />
                        <span>{chapter.island_group}</span>
                      </div>
                      <div className="ch-hero__stat-pill">
                        <Users size={15} />
                        <span>{officersCount === 1 ? "1 officer listed" : `${officersCount} officers listed`}</span>
                      </div>
                      <div className="ch-hero__stat-pill">
                        <BookOpen size={15} />
                        <span>{chapter.activities?.length || 0} Regional Activities</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>

            {/* Main detail layout */}
            <div className="container chapter-layout">
              {/* ── Main Column ── */}
              <div className="chapter-layout__main">
                {/* ── SECTION 2: About the Chapter ── */}
                <motion.section className="ch-section card-container" variants={sectionVariants}>
                  <h2 className="ch-section__title">About the Chapter</h2>
                  <p className="ch-section__desc">{overviewText}</p>
                  
                  {(missionText || visionText) && (
                    <div className="ch-mv-grid">
                      {missionText && (
                        <div className="ch-mv-block">
                          <h3 className="ch-mv-block__title">Our Mission</h3>
                          <p className="ch-mv-block__text">{missionText}</p>
                        </div>
                      )}
                      {visionText && (
                        <div className="ch-mv-block">
                          <h3 className="ch-mv-block__title">Our Vision</h3>
                          <p className="ch-mv-block__text">{visionText}</p>
                        </div>
                      )}
                    </div>
                  )}
                </motion.section>

                {/* ── SECTION 3: Chapter Officers ── */}
                <motion.section className="ch-section card-container" variants={sectionVariants}>
                  <div className="ch-section__header-row">
                    <h2 className="ch-section__title">Chapter Officers</h2>
                    
                    {/* Term switcher using dynamic terms */}
                    {terms.length > 0 && (
                      <div className="term-selector" role="tablist" aria-label="Filter terms">
                        {terms.map((year) => {
                          const officerWithEnd = chapter.officers?.find((o) => o.year_joined === year && o.year_end);
                          const label = officerWithEnd?.year_end
                            ? `${year}–${officerWithEnd.year_end}`
                            : `${year}–Present`;
                          const isActive = selectedYear === year;
                          return (
                            <button
                              key={year}
                              role="tab"
                              aria-selected={isActive}
                              className={`term-selector__btn${isActive ? " term-selector__btn--active" : ""}`}
                              onClick={() => setSelectedYear(year)}
                            >
                              {label}
                              {isActive && (
                                <motion.div
                                  layoutId="active-term-pill"
                                  className="term-selector__active-indicator"
                                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <AnimatePresence mode="wait">
                    {currentOfficers.length === 0 ? (
                      <p style={{ color: "var(--af-text-muted)", fontSize: "14px" }}>No officers configured for this term.</p>
                    ) : (
                      <motion.div
                        key={selectedYear}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.25 }}
                        className="ch-officers-grid"
                      >
                        {currentOfficers.map((officer) => (
                          <div key={officer.id} className="ch-officer-card">
                            <div className="ch-officer-card__avatar">
                              <img
                                src={officer.image_url || "/images/officer-placeholder.png"}
                                width={80}
                                height={80}
                                alt={`${officer.name} profile photo`}
                                style={{ objectFit: "cover", borderRadius: "50%", width: "100%", height: "100%" }}
                              />
                            </div>
                            <div className="ch-officer-card__info">
                              <span className="ch-officer-card__role">{officer.category_type}</span>
                              <h4 className="ch-officer-card__name">{officer.name}</h4>
                              <p className="ch-officer-card__uni">Member University</p>
                            </div>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.section>

                {/* ── SECTION 4: Chapter Activities ── */}
                <motion.section className="ch-section card-container" variants={sectionVariants}>
                  <h2 className="ch-section__title">Chapter Activities</h2>
                  {(!chapter.activities || chapter.activities.length === 0) ? (
                    <p style={{ color: "var(--af-text-muted)", fontSize: "14px" }}>No recent activities listed.</p>
                  ) : (
                    <div className="ch-activities-list">
                      {chapter.activities.map((act) => {
                        const isExpanded = expandedActivity === act.id;
                        return (
                          <div key={act.id} className="ch-activity-item">
                            <div
                              className="ch-activity-item__header"
                              onClick={() => toggleActivity(act.id)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleActivity(act.id); }}
                            >
                              <div className="ch-activity-item__title-col">
                                <span className="ch-activity-badge ch-activity-badge--conference">
                                  Event
                                </span>
                                <h3 className="ch-activity-item__title">{act.title}</h3>
                              </div>
                              <div className="ch-activity-item__trigger">
                                <span className={`ch-trigger-chevron${isExpanded ? " ch-trigger-chevron--rotated" : ""}`}>
                                  <ChevronDown size={18} />
                                </span>
                              </div>
                            </div>

                            <AnimatePresence initial={false}>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.28, ease: "easeInOut" }}
                                  style={{ overflow: "hidden" }}
                                >
                                  <div className="ch-activity-item__body">
                                    <div className="ch-activity-item__meta">
                                      <div className="ch-activity-meta-p">
                                        <Calendar size={13} />
                                        <span>{formatDate(act.date)}</span>
                                      </div>
                                    </div>
                                    <p className="ch-activity-item__desc">{act.description}</p>
                                    {act.image_url && (
                                      <img src={act.image_url} alt={act.title} className="ch-activity-img" style={{ marginTop: "12px", maxWidth: "100%", borderRadius: "8px" }} />
                                    )}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.section>

                {/* ── SECTION 5: Announcements ── */}
                <motion.section className="ch-section card-container" variants={sectionVariants}>
                  <h2 className="ch-section__title">Recent Announcements</h2>
                  {(!chapter.announcements || chapter.announcements.length === 0) ? (
                    <p style={{ color: "var(--af-text-muted)", fontSize: "14px" }}>No recent announcements.</p>
                  ) : (
                    <div className="ch-announcements-list">
                      {chapter.announcements.map((ann) => {
                        const isExpanded = expandedAnnouncement === ann.id;
                        return (
                          <div key={ann.id} className="ch-ann-item">
                            <div
                              className="ch-ann-item__header"
                              onClick={() => toggleAnnouncement(ann.id)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toggleAnnouncement(ann.id); }}
                            >
                              <div>
                                <h3 className="ch-ann-item__title">{ann.title}</h3>
                                <span className="ch-ann-item__date">{formatDate(ann.date)}</span>
                              </div>
                              <div className="ch-ann-item__trigger">
                                <span className={`ch-trigger-chevron${isExpanded ? " ch-trigger-chevron--rotated" : ""}`}>
                                  <ChevronDown size={18} />
                                </span>
                              </div>
                            </div>

                            <AnimatePresence initial={false}>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.28, ease: "easeInOut" }}
                                  style={{ overflow: "hidden" }}
                                >
                                  <div className="ch-ann-item__body">
                                    <p className="ch-ann-item__text">{ann.content}</p>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.section>
              </div>

              {/* ── Sidebar Column ── */}
              <div className="chapter-layout__sidebar">
                {/* ── SECTION 6: Gallery ── */}
                <motion.section className="ch-sidebar-section card-container" variants={sectionVariants}>
                  <h3 className="ch-sidebar-section__title">Photo Gallery</h3>
                  {gallery.length === 0 ? (
                    <p style={{ color: "var(--af-text-muted)", fontSize: "14px", margin: 0 }}>No photos uploaded yet.</p>
                  ) : (
                    <div className="ch-gallery-grid">
                      {gallery.map((item, idx) => {
                        const photo = <ChapterCover src={item.src} className="ch-gallery-img" />;
                        if (!item.src || failedImages.has(item.src)) {
                          return <div key={item.id} className="ch-gallery-item ch-gallery-item--unavailable">{photo}</div>;
                        }

                        return (
                          <button
                            key={item.id}
                            type="button"
                            className="ch-gallery-item"
                            onClick={() => handleOpenLightbox(idx)}
                            aria-label={`Open gallery image ${idx + 1}`}
                          >
                            {photo}
                            <span className="ch-gallery-overlay" aria-hidden="true">
                              <span className="ch-gallery-caption">{item.file_name || "Gallery Image"}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.section>

                {/* ── SECTION 7: Document Repository ── */}
                <motion.section className="ch-sidebar-section card-container" variants={sectionVariants}>
                  <h3 className="ch-sidebar-section__title">Document Repository</h3>
                  {(!chapter.documents || chapter.documents.length === 0) ? (
                    <p style={{ color: "var(--af-text-muted)", fontSize: "14px", margin: 0 }}>No documents available.</p>
                  ) : (
                    <div className="ch-docs-list">
                      {chapter.documents.map((doc) => (
                        <div key={doc.id} className="ch-doc-row">
                          <div className="ch-doc-row__info">
                            {getDocIcon(doc.file_type)}
                            <div style={{ minWidth: 0 }}>
                              <p className="ch-doc-filename" title={doc.file_name}>{doc.file_name}</p>
                              <span className="ch-doc-date">Uploaded: {new Date(doc.created_at).toLocaleDateString()}</span>
                            </div>
                          </div>
                          <a
                            href={doc.file_url}
                            download={doc.file_name}
                            className="ch-doc-download"
                            aria-label={`Download ${doc.file_name}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Download size={14} />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.section>
              </div>
            </div>

            {/* Shared Lightbox Overlay */}
            <AnimatePresence>
              {lightbox && <Lightbox {...lightbox} onClose={() => setLightbox(null)} />}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </>
  );
}
