import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, Award, BookOpen, FileCheck2, Globe2, HandHeart, Handshake,
  Landmark, Lightbulb, Medal, Scale, ShieldCheck, UsersRound,
} from "lucide-react";
import "./about-page.css";

// ── Icon Components ────────────────────────────────────────────────────────

const ArrowIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const EyeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const CompassIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
  </svg>
);

const StarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const CORE_VALUES = [
  {
    icon: Medal,
    title: "Excellence",
    desc: "We set high standards for graduate education, research, and professional development.",
  },
  {
    icon: Handshake,
    title: "Collaboration",
    desc: "We bring institutions, researchers, and professionals together to work toward shared goals.",
  },
  {
    icon: Lightbulb,
    title: "Innovation",
    desc: "We explore new ideas, methods, and technologies to improve graduate education.",
  },
  {
    icon: Globe2,
    title: "Global Outlook",
    desc: "We promote international standards and connect Philippine educators with peers abroad.",
  },
  {
    icon: Scale,
    title: "Integrity",
    desc: "We act ethically, make decisions openly, and take responsibility for our work.",
  },
  {
    icon: HandHeart,
    title: "Service",
    desc: "We support graduate education to help advance national development.",
  },
];

const ABOUT_SUBPAGES = [
  {
    title: "The association",
    pages: [
      {
        title: "History of PAGE",
        href: "/about/history",
        desc: "Trace key milestones since our founding in 1962.",
        icon: Landmark,
      },
      {
        title: "Officers & Board",
        href: "/about/officers",
        desc: "Meet the people who lead PAGE across the Philippines.",
        icon: UsersRound,
      },
      {
        title: "PAGE Logo",
        href: "/about/logo",
        desc: "Discover what the colors and symbols in our seal mean.",
        icon: Award,
      },
    ],
  },
  {
    title: "Governance & records",
    pages: [
      {
        title: "Constitution & By-Laws",
        href: "/about/cbl",
        desc: "Read the rules that govern PAGE and its membership.",
        icon: BookOpen,
      },
      {
        title: "SEC Registration",
        href: "/about/sec",
        desc: "View our registration and certificate of incorporation.",
        icon: FileCheck2,
      },
      {
        title: "BIR Certification",
        href: "/about/bir",
        desc: "Find our tax details and certificate of tax exemption.",
        icon: ShieldCheck,
      },
    ],
  },
];

// ── About Page Header ──────────────────────────────────────────────────────
function AboutHero() {
  return (
    <section className="about-hero">
      <div className="about-hero-bg-container">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/about-bg.jpg" alt="About PAGE Facade" className="about-hero-bg-img" />
        <div className="about-hero-bg-overlay" />
      </div>

      <div className="container">
        <nav className="about-hero__breadcrumb" aria-label="Breadcrumb">
          <Link href="/" className="about-hero__breadcrumb-link">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">About</span>
        </nav>
        <h1 className="about-hero__title">About PAGE</h1>
        <div className="about-hero__divider" />
        <p className="about-hero__name">
          Philippine Association for Graduate Education Philippines, Inc.
        </p>
        <p className="about-hero__subtitle">
          Since 1962, we’ve helped graduate schools across the Philippines share
          research and develop academic leaders.
        </p>
      </div>
    </section>
  );
}

// ── About Organization ─────────────────────────────────────────────────────
function AboutOrganization() {
  return (
    <section className="about-org" aria-labelledby="about-org-title">
      <div className="container about-org__inner">
        <div className="about-org__text">
          <h2 id="about-org-title" className="section-title">About the Organization</h2>
          <p className="about-org__lead">
            PAGE is a national association of graduate schools working to strengthen
            teaching and research in the Philippines.
          </p>
          <h3>Academic partnerships</h3>
          <p>
            We work with universities, research institutions, and government agencies
            to help graduate programs meet international standards.
          </p>
          <h3>Professional development</h3>
          <p>
            Graduate students, faculty, and administrators share research and learn
            from one another through our conferences, workshops, and publications.
          </p>
        </div>

        <div className="about-org__seal">
          <Image src="/PAGE-favicon.png" width={180} height={180} alt="Official PAGE seal" />
          <p className="about-org__image-label">Philippine Association<br />for Graduate Education</p>
          <p className="about-org__image-sub">Est. 1962 · SEC Registered</p>
          <Link href="/about/logo" className="about-org__seal-link">
            What the seal means
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ── Mission & Vision ──────────────────────────────────────────────────────
function MissionVision() {
  return (
    <section className="mv">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">Mission &amp; Vision Goals</h2>
          <p className="section-subtitle">
            The guiding principles that shape our approach to advancing graduate education
            across the Philippines and beyond.
          </p>
        </div>

        <div className="mv__cards">
          <div className="mv-card">
            <div className="mv-card__icon-wrap">
              <EyeIcon />
            </div>
            <h3 className="mv-card__title">Our Vision</h3>
            <p className="mv-card__text">
              The Philippine Association for Graduate Education Philippines, Inc. (PAGE) envisions herself as
              an association of accredited graduate institutions offering diverse, relevant programs which are
              globally recognized and administered by highly qualified and socially responsible graduate
              educators.
            </p>
          </div>

          <div className="mv-card">
            <div className="mv-card__icon-wrap">
              <CompassIcon />
            </div>
            <h3 className="mv-card__title">Our Mission</h3>
            <p className="mv-card__text">
              Being the national organization that has concerned itself with achieving quality graduate
              education for 62 years (1962-2024), the Philippine Association for Graduate Education Philippines
              (PAGE), Inc. shall continue to assist in the task of enhancing the quality of Filipino professionals and
              leaders as active participants in the attainment of national and international goals for sustained
              human development.
            </p>
          </div>

          <div className="mv-card">
            <div className="mv-card__icon-wrap">
              <StarIcon />
            </div>
            <h3 className="mv-card__title">Goals &amp; Objectives</h3>
            <p className="mv-card__text" style={{ fontSize: "13px" }}>
              PAGE supports national development goals through these institutional objectives:
            </p>
            <ul style={{ listStyleType: "none", padding: 0, marginTop: "8px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "12px", color: "var(--ink-60)" }}>
              <li style={{ display: "flex", gap: "6px" }}>
                <span>🡆</span> <span>Encourage the production and dissemination of basic and functional research.</span>
              </li>
              <li style={{ display: "flex", gap: "6px" }}>
                <span>🡆</span> <span>Promote scholarship, professional growth, and administrative competence.</span>
              </li>
              <li style={{ display: "flex", gap: "6px" }}>
                <span>🡆</span> <span>Make library and research resources reciprocally available via consortium arrangements.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── History Preview ───────────────────────────────────────────────────────
function HistoryPreviewSection() {
  const MILESTONES_PREVIEW = [
    { year: "1962", title: "Foundation of PAGE", desc: "Established on September 26, 1962 by nine pioneering higher education institutions to improve graduate education quality." },
    { year: "1994", title: "Antedating CHED", desc: "Pre-dating CHED by 32 years, actively collaborating as a key consultant and constructive policy advocate." },
    { year: "2012", title: "Golden Anniversary", desc: "Marked 50 years of excellence with international plenary assemblies and launching the PAGE National Anthem." },
    { year: "2024", title: "SEC Re-registration", desc: "Renewed corporate identity under PAGE Philippines, Inc., reactivating regional chapters nationwide." },
  ];

  return (
    <section className="about-history-preview">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">Over 60 Years of Academic Excellence</h2>
          <p className="section-subtitle">
            From humble beginnings in 1962 to a nationwide network driving higher education reforms and research leadership.
          </p>
        </div>

        <div className="history-preview-grid">
          {MILESTONES_PREVIEW.map((item) => (
            <div key={item.year} className="history-preview-card">
              <div className="history-preview-year">{item.year}</div>
              <h3 className="history-preview-title">{item.title}</h3>
              <p className="history-preview-desc">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="history-preview-cta">
          <Link href="/about/history" className="history-preview-btn">
            <span>Explore Full Interactive History Timeline</span>
            <ArrowIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ── Subpages Hub ──────────────────────────────────────────────────────────
function SubpagesHub() {
  return (
    <nav className="subpages-hub" aria-labelledby="about-directory">
      <div className="container">
        <h2 id="about-directory" className="section-title">Explore PAGE Sub-pages</h2>
        <div className="subpages-hub__grid">
          {ABOUT_SUBPAGES.map(({ title, pages }) => (
            <div key={title}>
              <h3 className="subpages-hub__group">{title}</h3>
              <ul className="subpages-hub__list">
                {pages.map(({ href, title, desc, icon: Icon }) => (
                  <li key={href}>
                    <Link href={href} className="subpage-link">
                      <span className="subpage-link__icon" aria-hidden="true">
                        <Icon size={24} strokeWidth={1.75} />
                      </span>
                      <span className="subpage-link__title">{title}</span>
                      <span className="subpage-link__desc">{desc}</span>
                      <ArrowRight className="subpage-link__arrow" size={20} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}

// ── Core Values ───────────────────────────────────────────────────────────
function CoreValues() {
  return (
    <section className="about-values" aria-labelledby="about-values-title">
      <div className="container about-values__layout">
        <div className="about-values__intro">
          <h2 id="about-values-title" className="section-title">Our Core Values</h2>
          <p>These six principles guide how we serve graduate schools and educators across the Philippines.</p>
        </div>
        <ul className="about-values__list">
          {CORE_VALUES.map(({ title, desc, icon: Icon }) => (
            <li key={title}>
              <h3>
                <Icon size={26} strokeWidth={1.75} aria-hidden="true" />
                {title}
              </h3>
              <p>{desc}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function AboutPage() {
  return (
    <div className="about-main">
      <AboutHero />
      <AboutOrganization />
      <MissionVision />
      <HistoryPreviewSection />
      <SubpagesHub />
      <CoreValues />
    </div>
  );
}

