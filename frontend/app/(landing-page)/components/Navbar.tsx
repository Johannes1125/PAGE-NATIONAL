"use client";
import "./navbar.css";
import type { PublishedChapter } from "../chapters/types";
import { useState, useEffect, useRef, Suspense, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

// ── Icon Components ────────────────────────────────────────────────────────
const HamburgerIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="3" y1="6"  x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

const CloseIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="18" y1="6"  x2="6"  y2="18" />
    <line x1="6"  y1="6"  x2="18" y2="18" />
  </svg>
);

const ChevronDownIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

// ── Island Groups & Regions Configuration ───────────────────────────────────
const ISLAND_GROUPS_NAV = [
  {
    id: "Luzon",
    label: "Luzon",
    desc: "NCR, Northern, Central & Southern Luzon",
    regions: [
      "NCR",
      "CAR",
      "Ilocos Region",
      "Cagayan Valley",
      "Central Luzon",
      "CALABARZON",
      "MIMAROPA",
      "Bicol Region",
    ],
  },
  {
    id: "Visayas",
    label: "Visayas",
    desc: "Western, Central & Eastern Visayas",
    regions: [
      "Western Visayas",
      "Central Visayas",
      "Eastern Visayas",
    ],
  },
  {
    id: "Mindanao",
    label: "Mindanao",
    desc: "Northern Mindanao, Davao, SOCCSKSARGEN, Caraga & BARMM",
    regions: [
      "Zamboanga Peninsula",
      "Northern Mindanao",
      "Davao Region",
      "SOCCSKSARGEN",
      "Caraga",
      "BARMM",
    ],
  },
];

// ── Dropdown Items Configuration ──────────────────────────────────────────
const ABOUT_DROPDOWN_ITEMS = [
  { label: "About PAGE",                href: "/about" },
  { label: "Constitution and By-Laws",  href: "/about/cbl" },
  { label: "History of PAGE",           href: "/about/history" },
  { label: "PAGE Logo & Description",   href: "/about/logo" },
  { label: "PAGE National Officers",    href: "/about/officers" },
  { label: "SEC Registration",          href: "/about/sec" },
  { label: "BIR Certification",         href: "/about/bir" },
];

const MEMBERSHIP_DROPDOWN_ITEMS = [
  { label: "Membership Categories",   href: "/membership" },
  { label: "Apply Online",            href: "/membership/apply" },
  { label: "Regular Members",         href: "/membership?cat=regular#requirements" },
  { label: "Life Members",            href: "/membership?cat=life#requirements" },
  { label: "Membership Forms",        href: "/membership/apply" },
  { label: "Membership Requirements", href: "/membership#requirements" },
];

const RESOURCES_DROPDOWN_ITEMS = [
  { label: "Document Library",             href: "/library" },
  { label: "Research & Journals",           href: "/journals" },
  { label: "Member Directory",              href: "/membership" },
  { label: "Partnerships",                  href: "/partners" },
];

const NEWS_DROPDOWN_ITEMS = [
  { label: "All News & Announcements", href: "/news" },
  { label: "Press Releases",            href: "/news?cat=press" },
  { label: "Statements & Policy Briefs",href: "/news?cat=statements" },
];

const EVENTS_DROPDOWN_ITEMS = [
  { label: "All Events & Activities", href: "/activities" },
  { label: "Upcoming Webinars",       href: "/activities?timeframe=future" },
  { label: "National Conventions",   href: "/convention" },
];

function DesktopDisclosure({ id, label, active, open, onToggle, onClose, children }: {
  id: string;
  label: string;
  active: boolean;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = `public-nav-${id}`;

  return (
    <div
      className="navbar__dropdown-wrap"
      onBlur={event => {
        if (open && !event.currentTarget.contains(event.relatedTarget)) onClose();
      }}
      onKeyDown={event => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          onClose();
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`navbar__dropdown-trigger${open ? " navbar__dropdown-trigger--open" : ""}${active ? " navbar__dropdown-trigger--active" : ""}`}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
      >
        {label}
        <span className="navbar__dropdown-chevron"><ChevronDownIcon /></span>
      </button>
      <div id={panelId} className={`navbar__dropdown${id === "chapters" ? " navbar__dropdown--chapters" : ""}`} hidden={!open}>
        {open && children}
      </div>
    </div>
  );
}

function MobileDisclosure({ id, label, current, open, nested, onToggle, children }: {
  id: string;
  label: string;
  current: boolean;
  open: boolean;
  nested?: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const panelId = `public-mobile-${id}`;

  return (
    <div className={nested ? "navbar__mobile-island-group" : "navbar__mobile-group"}>
      <button
        type="button"
        className="navbar__mobile-accordion-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        aria-describedby={current ? "public-mobile-current-section" : undefined}
        onClick={onToggle}
      >
        {label}
        <span className="navbar__mobile-accordion-icon"><ChevronDownIcon /></span>
      </button>
      <div id={panelId} className="navbar__mobile-accordion-body" hidden={!open}>
        {children}
      </div>
    </div>
  );
}

function NavbarContent({ scrolled }: { scrolled: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [publishedChapters, setPublishedChapters] = useState<PublishedChapter[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const payloadStr = localStorage.getItem("page_user_payload");
      if (payloadStr) {
        try {
          setUser(JSON.parse(payloadStr));
        } catch (e) {
          console.error(e);
        }
      } else {
        setUser(null);
      }
    }
  }, [pathname]);

  // Fetch published chapters for real-time dynamic navbar listings
  useEffect(() => {
    let isMounted = true;
    import("../../lib/chapters-api")
      .then(({ listPublishedChapters }) => listPublishedChapters())
      .then((chapters) => {
        if (isMounted) setPublishedChapters(chapters);
      })
      .catch((err) => {
        console.error("Failed to load chapters for navbar:", err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSignOut = () => {
    localStorage.removeItem("page_user_token");
    localStorage.removeItem("page_user_payload");
    setUser(null);
    window.location.href = "/";
  };

  const isDropdownItemActive = (href: string) => {
    const [destination, fragment] = href.split("#");
    const [path, query] = destination.split("?");
    if (pathname !== path || (fragment && !query)) return false;
    const targetParams = new URLSearchParams(query);
    return targetParams.toString() === searchParams.toString() ||
      (targetParams.size > 0 && Array.from(targetParams).every(([key, value]) => searchParams.get(key) === value));
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [activeIsland, setActiveIsland] = useState("Luzon");
  const [mobileDisclosures, setMobileDisclosures] = useState<Record<string, boolean>>({});
  const [mobileHash, setMobileHash] = useState("");
  const route = `${pathname}?${searchParams}`;
  const [previousRoute, setPreviousRoute] = useState(route);
  const navRef = useRef<HTMLElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileScrollRef = useRef<HTMLElement>(null);
  const mobileLinksRef = useRef<HTMLDivElement>(null);
  const mobileHintRef = useRef<HTMLParagraphElement>(null);

  if (previousRoute !== route) {
    setPreviousRoute(route);
    setOpenDropdown(null);
    setMenuOpen(false);
    setMobileDisclosures({});
  }

  const returnToMenuTrigger = () => {
    setMenuOpen(false);
    menuTriggerRef.current?.focus({ preventScroll: true });
  };

  const toggleMobileDisclosure = (id: string, current: boolean) => {
    setMobileDisclosures(open => ({ ...open, [id]: !(open[id] ?? current) }));
  };

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) {
        setOpenDropdown(null);
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1260px)");
    const resetNavigation = () => { setMenuOpen(false); setOpenDropdown(null); };
    mobile.addEventListener("change", resetNavigation);
    return () => mobile.removeEventListener("change", resetNavigation);
  }, []);

  useEffect(() => {
    const scrollArea = mobileScrollRef.current;
    const links = mobileLinksRef.current;
    const hint = mobileHintRef.current;
    if (!menuOpen || !scrollArea || !links || !hint) return;

    scrollArea.scrollTop = 0;
    const updateHint = () => {
      const availableHeight = scrollArea.clientHeight + hint.offsetHeight;
      hint.hidden = scrollArea.scrollHeight - availableHeight <= 1;
      const remaining = scrollArea.scrollHeight - scrollArea.clientHeight - scrollArea.scrollTop;
      hint.style.visibility = remaining > 1 ? "visible" : "hidden";
    };

    updateHint();
    let hintFrame = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(hintFrame);
      hintFrame = window.requestAnimationFrame(updateHint);
    });
    observer.observe(scrollArea);
    observer.observe(links);
    scrollArea.addEventListener("scroll", updateHint, { passive: true });
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(hintFrame);
      scrollArea.removeEventListener("scroll", updateHint);
      hint.hidden = true;
    };
  }, [menuOpen]);

  const isHomeActive = pathname === "/";
  const isAboutActive = pathname?.startsWith("/about");
  const isMembershipActive = pathname?.startsWith("/membership");
  const isChaptersActive = pathname?.startsWith("/chapters");
  const isResourcesActive = pathname?.startsWith("/library") || pathname?.startsWith("/journals") || pathname?.startsWith("/partners");
  const isNewsActive = pathname?.startsWith("/news");
  const isEventsActive = pathname?.startsWith("/activities") || pathname?.startsWith("/convention");
  const isContactActive = pathname?.startsWith("/contact");
  const groups = [
    { id: "about", label: "About PAGE", active: isAboutActive, items: ABOUT_DROPDOWN_ITEMS },
    { id: "membership", label: "Membership", active: isMembershipActive, items: MEMBERSHIP_DROPDOWN_ITEMS },
    { id: "chapters", label: "Chapters", active: isChaptersActive },
    { id: "resources", label: "Resources", active: isResourcesActive, items: RESOURCES_DROPDOWN_ITEMS },
    { id: "news", label: "News", active: isNewsActive, items: NEWS_DROPDOWN_ITEMS },
    { id: "events", label: "Events", active: isEventsActive, items: EVENTS_DROPDOWN_ITEMS },
  ];

  const isMobileItemCurrent = (href: string) => {
    if (pathname === "/membership" && mobileHash === "#requirements") {
      if (href === "/membership") return false;
      if (href === "/membership#requirements") return !searchParams.has("cat");
    }
    return isDropdownItemActive(href);
  };

  const currentChapterIsland = pathname === "/chapters"
    ? searchParams.get("island")
    : publishedChapters.find(chapter => pathname === `/chapters/${chapter.slug}`)?.island_group;
  const currentChapterRegion = pathname === "/chapters" ? searchParams.get("region") : null;

  const currentIslandData = ISLAND_GROUPS_NAV.find((ig) => ig.id === activeIsland) || ISLAND_GROUPS_NAV[0];
  const chaptersInCurrentIsland = publishedChapters.filter(
    (c) => c.island_group?.toLowerCase() === activeIsland.toLowerCase()
  );

  const chapterLinks = (
    <>
      {/* Left Pane: All Chapters + Island Group Selectors */}
      <div className="navbar__chapters-left">
        <Link
          href="/chapters"
          className={`navbar__dropdown-item navbar__dropdown-item--all${isDropdownItemActive("/chapters") ? " navbar__dropdown-item--active" : ""}`}
          aria-current={isDropdownItemActive("/chapters") ? "page" : undefined}
          onClick={() => setOpenDropdown(null)}
        >
          All Regional Chapters
        </Link>

        <span className="navbar__chapters-section-label">Island Groups</span>

        {ISLAND_GROUPS_NAV.map((ig) => {
          const isSelected = activeIsland === ig.id;
          return (
            <button
              key={ig.id}
              type="button"
              className={`navbar__chapters-island-btn ${isSelected ? "navbar__chapters-island-btn--active" : ""}`}
              onClick={() => setActiveIsland(ig.id)}
              aria-pressed={isSelected}
            >
              <span>{ig.label}</span>
              <span className="navbar__chapters-island-chevron">
                <ChevronRightIcon />
              </span>
            </button>
          );
        })}
      </div>

      {/* Right Pane: Flyout showing selected Island's Chapters & Regions */}
      <div className="navbar__chapters-right">
        <div className="navbar__chapters-right-header">
          <div>
            <h4 className="navbar__chapters-right-title">{currentIslandData.label} Chapters</h4>
            <p className="navbar__chapters-right-desc">{currentIslandData.desc}</p>
          </div>
          <Link
            href={`/chapters?island=${currentIslandData.id}`}
            className="navbar__chapters-view-all-link"
            aria-label={`View all ${currentIslandData.label} chapters`}
            onClick={() => setOpenDropdown(null)}
          >
            View All &rarr;
          </Link>
        </div>

        {/* Published Chapters (if any) */}
        {chaptersInCurrentIsland.length > 0 && (
          <div>
            <div className="navbar__chapters-subheading">Active Chapters</div>
            <div className="navbar__chapters-published-list">
              {chaptersInCurrentIsland.map((ch) => (
                <Link
                  key={ch.slug || ch.id}
                  href={`/chapters/${ch.slug}`}
                  className="navbar__chapters-pub-item"
                  onClick={() => setOpenDropdown(null)}
                >
                  <span className="navbar__chapters-pub-name">{ch.title}</span>
                  {ch.region && <span className="navbar__chapters-pub-badge">{ch.region}</span>}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Available Regions */}
        <div>
          <div className="navbar__chapters-subheading">Regions</div>
          <div className="navbar__chapters-regions-grid">
            {currentIslandData.regions.map((region) => {
              const hasChapter = publishedChapters.some(
                (c) => c.region?.toLowerCase() === region.toLowerCase()
              );
              return (
                <Link
                  key={region}
                  href={`/chapters?island=${currentIslandData.id}&region=${encodeURIComponent(region)}`}
                  className="navbar__chapters-region-chip"
                  aria-label={hasChapter ? `${region}, active chapter available` : undefined}
                  onClick={() => setOpenDropdown(null)}
                >
                  <span>{region}</span>
                  {hasChapter && (
                    <span
                      className="navbar__chapters-region-has-badge"
                      aria-hidden="true"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );

  const mobileChapterLinks = (
    <>
      <Link
        href="/chapters"
        className="navbar__mobile-sublink"
        aria-current={isMobileItemCurrent("/chapters") ? "page" : undefined}
        onNavigate={returnToMenuTrigger}
      >
        All Regional Chapters
      </Link>

      {ISLAND_GROUPS_NAV.map(({ id, label, regions }) => {
        const islandId = `island-${id}`;
        const current = id.toLowerCase() === currentChapterIsland?.toLowerCase();
        return (
          <MobileDisclosure
            key={id}
            id={islandId}
            label={`${label} Island Group`}
            current={current}
            open={mobileDisclosures[islandId] ?? current}
            nested
            onToggle={() => toggleMobileDisclosure(islandId, current)}
          >
            <Link
              href={`/chapters?island=${id}`}
              className="navbar__mobile-nested-link navbar__mobile-nested-link--all"
              aria-current={pathname === "/chapters" && current && !currentChapterRegion ? "page" : undefined}
              onNavigate={returnToMenuTrigger}
            >
              Browse All {label} Chapters
              <span aria-hidden="true">&rarr;</span>
            </Link>

            {publishedChapters.filter(chapter => chapter.island_group?.toLowerCase() === id.toLowerCase()).map(chapter => (
              <Link
                key={chapter.slug || chapter.id}
                href={`/chapters/${chapter.slug}`}
                className="navbar__mobile-nested-link"
                aria-current={pathname === `/chapters/${chapter.slug}` ? "page" : undefined}
                onNavigate={returnToMenuTrigger}
              >
                <span>{chapter.title}</span>
                {chapter.region && <span className="navbar__mobile-nested-tag">{chapter.region}</span>}
              </Link>
            ))}

            {regions.map(region => (
              <Link
                key={region}
                href={`/chapters?island=${id}&region=${encodeURIComponent(region)}`}
                className="navbar__mobile-nested-link"
                aria-current={current && region.toLowerCase() === currentChapterRegion?.toLowerCase() ? "page" : undefined}
                onNavigate={returnToMenuTrigger}
              >
                {region}
              </Link>
            ))}
          </MobileDisclosure>
        );
      })}
    </>
  );

  return (
    <div className="navbar-wrapper">

      {/* Main Header / Navbar */}
      <header
        ref={navRef}
        className={`navbar${scrolled ? " navbar--scrolled" : ""}`}
        onBlur={event => {
          if (menuOpen && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
        }}
        onKeyDown={event => {
          if (menuOpen && event.key === "Escape") {
            event.stopPropagation();
            returnToMenuTrigger();
          }
        }}
      >
        <nav className="navbar__inner" aria-label="Main navigation">
          {/* Logo */}
          <Link href="/" className="navbar__logo" aria-label="PAGE National home">
            <div className="navbar__logo-mark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/PAGE-favicon.png"
                width={50}
                height={50}
                alt="PAGE Logo"
                onError={(e) => {
                  const target = e.currentTarget as HTMLImageElement;
                  target.style.display = "none";
                  const fallback = target.nextElementSibling as HTMLElement;
                  if (fallback) fallback.style.display = "flex";
                }}
              />
              <span className="navbar__logo-mark-fallback" style={{ display: "none" }}>PAGE</span>
            </div>
            <div className="navbar__logo-text">
              <span className="navbar__logo-name">PHILIPPINE ASSOCIATION</span>
              <span className="navbar__logo-name">FOR GRADUATE EDUCATION</span>
              <span className="navbar__logo-badge">National</span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <div className="navbar__links">
            {/* Home */}
            <Link href="/" aria-current={isHomeActive ? "page" : undefined} className={`navbar__link${isHomeActive ? " navbar__link--active" : ""}`}>
              Home
            </Link>

            {groups.map(({ id, label, active, items }) => (
              <DesktopDisclosure
                key={id}
                id={id}
                label={label}
                active={active}
                open={openDropdown === id}
                onToggle={() => setOpenDropdown(current => current === id ? null : id)}
                onClose={() => setOpenDropdown(null)}
              >
                {items ? items.map((item, index) => {
                  const current = isDropdownItemActive(item.href) && items.findIndex(candidate => candidate.href === item.href) === index;
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      aria-current={current ? "page" : undefined}
                      className={`navbar__dropdown-item${index === 0 && id !== "resources" ? " navbar__dropdown-item--all" : ""}${current ? " navbar__dropdown-item--active" : ""}`}
                      onClick={() => setOpenDropdown(null)}
                    >
                      {item.label}
                    </Link>
                  );
                }) : chapterLinks}
              </DesktopDisclosure>
            ))}

            {/* Contact Link */}
            <Link href="/contact" aria-current={isContactActive ? "page" : undefined} className={`navbar__link${isContactActive ? " navbar__link--active" : ""}`}>
              Contact
            </Link>
          </div>

          {/* Right Action Menu */}
          <div className="navbar__actions">
            {user && (
              <div className="navbar__user-menu">
                {user.role === 'admin' && (
                  <Link href="/admin-dashboard" className="navbar__dashboard-btn">Dashboard</Link>
                )}
                {user.role === 'organization' && (
                  <Link href="/org-dashboard" className="navbar__dashboard-btn">Dashboard</Link>
                )}
                <button onClick={handleSignOut} className="navbar__signout-btn">Sign Out</button>
              </div>
            )}

            <button
              ref={menuTriggerRef}
              type="button"
              className="navbar__hamburger"
              onClick={() => {
                if (!menuOpen) setMobileHash(window.location.hash);
                setMenuOpen(!menuOpen);
              }}
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              aria-controls="public-mobile-navigation"
            >
              {menuOpen ? <CloseIcon /> : <HamburgerIcon />}
            </button>
          </div>
        </nav>

        <div className="navbar__mobile-panel" hidden={!menuOpen}>
          <nav
            ref={mobileScrollRef}
            id="public-mobile-navigation"
            className="navbar__mobile-menu"
            aria-label="Mobile navigation"
            tabIndex={-1}
          >
            <span id="public-mobile-current-section" hidden>Current section</span>
            <div ref={mobileLinksRef} className="navbar__mobile-links">
              <Link href="/" aria-current={isHomeActive ? "page" : undefined} className="navbar__mobile-link" onNavigate={returnToMenuTrigger}>
                Home
              </Link>

              {groups.map(({ id, label, active, items }) => (
                <MobileDisclosure
                  key={id}
                  id={id}
                  label={id === "chapters" ? "Regional Chapters" : label}
                  current={active}
                  open={mobileDisclosures[id] ?? active}
                  onToggle={() => toggleMobileDisclosure(id, active)}
                >
                  {items ? items.map(({ label, href }, index) => {
                    const current = active && isMobileItemCurrent(href) && items.findIndex(item => item.href === href) === index;
                    return (
                      <Link
                        key={label}
                        href={href}
                        aria-current={current ? "page" : undefined}
                        className="navbar__mobile-sublink"
                        onNavigate={returnToMenuTrigger}
                      >
                        {label}
                      </Link>
                    );
                  }) : mobileChapterLinks}
                </MobileDisclosure>
              ))}

              <Link href="/contact" aria-current={isContactActive ? "page" : undefined} className="navbar__mobile-link" onNavigate={returnToMenuTrigger}>
                Contact
              </Link>

              {user && (
                <div className="navbar__mobile-user-menu">
                  <div className="navbar__mobile-user-info">
                    <span className="navbar__mobile-user-name">{user.name}</span>
                    <span className="navbar__mobile-user-role">{user.role}</span>
                  </div>
                  {user.role === 'admin' && (
                    <Link href="/admin-dashboard" className="navbar__mobile-dashboard" onNavigate={returnToMenuTrigger}>Admin Dashboard</Link>
                  )}
                  {user.role === 'organization' && (
                    <Link href="/org-dashboard" className="navbar__mobile-dashboard" onNavigate={returnToMenuTrigger}>Organization Dashboard</Link>
                  )}
                  <button type="button" onClick={handleSignOut} className="navbar__mobile-signout">Sign Out</button>
                </div>
              )}
            </div>
          </nav>
          <p ref={mobileHintRef} className="navbar__mobile-scroll-hint" aria-hidden="true" hidden>
            <ChevronDownIcon /> More links below
          </p>
        </div>
      </header>
    </div>
  );
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <Suspense fallback={
      <div className="navbar-wrapper" aria-hidden="true">
        <header className={`navbar${scrolled ? " navbar--scrolled" : ""}`}>
          <nav className="navbar__inner">
            <div className="navbar__logo">
              <div className="navbar__logo-mark">
                <Image src="/PAGE-favicon.png" width={50} height={50} alt="PAGE Logo" />
              </div>
            </div>
            <div className="navbar__links" style={{ opacity: 0.7 }}>
              <span className="navbar__link">Home</span>
              <span className="navbar__link">About PAGE</span>
              <span className="navbar__link">Membership</span>
              <span className="navbar__link">Chapters</span>
              <span className="navbar__link">Resources</span>
              <span className="navbar__link">News</span>
              <span className="navbar__link">Events</span>
              <span className="navbar__link">Contact</span>
            </div>
          </nav>
        </header>
      </div>
    }>
      <NavbarContent scrolled={scrolled} />
    </Suspense>
  );
}
