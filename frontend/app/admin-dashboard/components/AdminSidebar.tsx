"use client";

import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Archive,
  BadgeCheck,
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  FileStack,
  FileUp,
  Globe2,
  Landmark,
  LayoutDashboard,
  MessageSquareText,
  Newspaper,
  Users,
  UserCheck,
  BookOpen,
  X,
  type LucideIcon,
} from "lucide-react";
import styles from "./AdminSidebar.module.css";
import { ADMIN_MOBILE_BREAKPOINT_PX } from "./AdminSidebarLayout";
import { VERSION_UPDATES } from "../../lib/version-updates";
import { documentsApi } from "../../lib/documents-api";
import { useDocumentResource } from "../../lib/use-document-library";

type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

type AdminSidebarSection = {
  title: string;
  items: AdminNavItem[];
};

type SidebarDropdownItem = AdminNavItem & {
  badgeCount?: number;
};

function matchesDestination(pathname: string, href: string) {
  return pathname === href || (href !== "/admin-dashboard" && pathname.startsWith(`${href}/`));
}

type SidebarFlyoutState = {
  id: string;
  trigger: HTMLButtonElement;
  top: number;
  focusFirstLink: boolean;
};

function getFlyoutPlacement(row: DOMRect, panel: HTMLDivElement | null) {
  return Math.max(8, Math.min(row.top, window.innerHeight - (panel?.offsetHeight ?? 0) - 8));
}

function getFlyoutLinks(panel: HTMLDivElement | null, id: string) {
  return Array.from(panel?.querySelectorAll<HTMLAnchorElement>(`#${id} a[href]`) ?? []);
}

type SidebarDropdownProps = {
  id: string;
  label: string;
  icon: LucideIcon;
  items: SidebarDropdownItem[];
  pathname: string;
  isExpanded: boolean;
  currentItem?: AdminNavItem;
  onToggle: () => void;
  onNavigate: (href: string) => void;
};

function SidebarDropdown({
  id,
  label,
  icon: Icon,
  items,
  pathname,
  isExpanded,
  currentItem,
  onToggle,
  onNavigate,
}: SidebarDropdownProps) {
  const isGroupOpen = isExpanded;
  const currentPageId = !isGroupOpen && currentItem ? `${id}-current` : undefined;
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }

    const group = event.currentTarget;
    const focusableItems = Array.from(group.querySelectorAll<HTMLElement>("button, a[href]"))
      .filter((item) => !item.closest("[hidden]"));
    const activeItem = event.target instanceof HTMLElement
      ? event.target.closest<HTMLElement>("button, a[href]")
      : null;
    const currentIndex = activeItem
      ? focusableItems.indexOf(activeItem)
      : -1;

    if (event.key === "ArrowDown" && !isGroupOpen && currentIndex === 0) {
      event.preventDefault();
      onToggle();
      window.requestAnimationFrame(() => {
        group.querySelector<HTMLElement>(`#${id} a[href]`)?.focus();
      });
      return;
    }

    if (currentIndex < 0 || focusableItems.length < 2) {
      return;
    }

    event.preventDefault();
    const nextIndex =
      event.key === "ArrowDown"
        ? (currentIndex + 1) % focusableItems.length
        : (currentIndex - 1 + focusableItems.length) % focusableItems.length;
    focusableItems[nextIndex].focus();
  };

  return (
    <div
      className={styles.groupRow}
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        className={joinClasses(
          styles.navLink,
          Boolean(currentPageId) && styles.navLinkActive,
        )}
        onClick={onToggle}
        aria-label={label}
        aria-describedby={currentPageId}
        aria-expanded={isGroupOpen}
        aria-controls={id}
        data-current-destination={currentPageId ? "" : undefined}
      >
        <span className={styles.navIcon} aria-hidden="true">
          <Icon size={18} strokeWidth={1.7} />
        </span>
        <span className={styles.navLabel}>
          {label}
          {currentPageId && currentItem && (
            <span id={currentPageId} className={styles.currentChild}>Current: {currentItem.label}</span>
          )}
        </span>
        <span className={styles.groupChevron} aria-hidden="true">
          <ChevronDown size={16} strokeWidth={2} />
        </span>
      </button>

      <div id={id} className={styles.subItems} hidden={!isGroupOpen}>
        {isGroupOpen && items.map((subItem) => {
          const subIsActive = matchesDestination(pathname, subItem.href);

          return (
            <Link
              key={subItem.href}
              href={subItem.href}
              className={joinClasses(
                styles.navLink,
                styles.subItemLink,
                subIsActive && styles.navLinkActive,
              )}
              aria-current={subIsActive ? "page" : undefined}
              onNavigate={() => onNavigate(subItem.href)}
            >
              <subItem.icon size={16} strokeWidth={1.7} aria-hidden="true" />
              <span className={styles.navLabel}>{subItem.label}</span>
              {subItem.badgeCount !== undefined ? (
                <span className={styles.subItemBadge}>{subItem.badgeCount}</span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

const websiteGroup = { href: "#website-content", label: "Website content", icon: Globe2 };
const documentsGroup = { href: "#documents", label: "Documents", icon: BookOpen };

const websiteMenuItems: AdminNavItem[] = [
  { href: "/admin-dashboard/create-new-post", label: "Create post", icon: Newspaper },
  { href: "/admin-dashboard/about-page", label: "About PAGE", icon: BookOpen },
  { href: "/admin-dashboard/chapters", label: "Chapters", icon: Building2 },
  { href: "/admin-dashboard/conventions", label: "Conventions", icon: Landmark },
];

const documentMenuItems: SidebarDropdownItem[] = [
  {
    href: "/admin-dashboard/documents/library",
    label: "Document library",
    icon: FileStack,
  },
  {
    href: "/admin-dashboard/documents/bulk-upload",
    label: "Bulk upload",
    icon: FileUp,
  },
  {
    href: "/admin-dashboard/documents/archive",
    label: "Document archive",
    icon: Archive,
  },
];

const adminSections: AdminSidebarSection[] = [
  {
    title: "Dashboard",
    items: [{ href: "/admin-dashboard", label: "Overview", icon: LayoutDashboard }],
  },
  {
    title: "Content",
    items: [
      websiteGroup,
      { href: "/admin-dashboard/approve-post", label: "Approve posts", icon: BadgeCheck },
      documentsGroup,
    ],
  },
  {
    title: "Membership",
    items: [
      { href: "/admin-dashboard/membership-applications", label: "Review applications", icon: UserCheck },
      { href: "/admin-dashboard/manage-users", label: "Manage users", icon: Users },
    ],
  },
  {
    title: "Communication",
    items: [
      { href: "/admin-dashboard/view-messages", label: "Messages", icon: MessageSquareText },
      { href: "/admin-dashboard/recent-activity", label: "Recent activity", icon: Activity },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin-dashboard/audit-log", label: "Post directory", icon: ClipboardList },
      { href: "/admin-dashboard/archives", label: "System archives", icon: Archive },
    ],
  },
];

const destinations = [...websiteMenuItems, ...documentMenuItems, ...adminSections.flatMap(section => section.items)];

export function sectionName(pathname: string) {
  return destinations.find(item => matchesDestination(pathname, item.href))?.label ?? "Administration";
}

type AdminSidebarProps = {
  isCollapsed: boolean;
  isMobileViewport: boolean;
  isMobileNavOpen: boolean;
  animateMobileNav: boolean;
  onCloseMobileNav: (animate: boolean) => void;
  onNavigate: (href: string) => void;
};

function joinClasses(...parts: Array<string | false | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function useSidebarTooltip(isCollapsed: boolean) {
  const [tooltip, setTooltip] = useState<{ label: string; top: number; left: number } | null>(null);
  const timer = useRef<number | null>(null);
  const isVisible = useRef(false);
  const instantUntil = useRef(0);

  const cancelPendingTooltip = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const hideTooltip = useCallback(() => {
    cancelPendingTooltip();
    if (isVisible.current) instantUntil.current = performance.now() + 700;
    isVisible.current = false;
    setTooltip(null);
  }, [cancelPendingTooltip]);

  useEffect(() => {
    if (!isCollapsed) return;
    window.addEventListener("resize", hideTooltip);
    return () => {
      window.removeEventListener("resize", hideTooltip);
      hideTooltip();
      instantUntil.current = 0;
    };
  }, [isCollapsed, hideTooltip]);

  const showTooltip = (target: EventTarget | null, fromKeyboard: boolean) => {
    if (!isCollapsed || !(target instanceof Element)) return;
    const control = target.closest<HTMLElement>("a[aria-label], button[aria-label]");
    const label = control?.getAttribute("aria-label");
    if (!control || !label || control.getAttribute("aria-expanded") === "true") return;
    if (fromKeyboard && !control.matches(":focus-visible")) return;

    cancelPendingTooltip();
    const show = () => {
      const rect = control.getBoundingClientRect();
      const top = Math.max(18, Math.min(window.innerHeight - 18, rect.top + rect.height / 2));
      setTooltip({ label, top, left: rect.right + 10 });
      isVisible.current = true;
      timer.current = null;
    };
    if (fromKeyboard || performance.now() < instantUntil.current) show();
    else timer.current = window.setTimeout(show, 450);
  };

  return { tooltip: isCollapsed ? tooltip : null, showTooltip, hideTooltip };
}

export default function AdminSidebar({
  isCollapsed,
  isMobileViewport,
  isMobileNavOpen,
  animateMobileNav,
  onCloseMobileNav,
  onNavigate,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const currentWebsiteItem = websiteMenuItems.find((item) => matchesDestination(pathname, item.href));
  const currentDocumentItem = documentMenuItems.find((item) => matchesDestination(pathname, item.href));
  const isWebsiteRoute = Boolean(currentWebsiteItem);
  const isDocumentsRoute = Boolean(currentDocumentItem);
  const [activeItems, setActiveItems] = useState({ website: currentWebsiteItem, document: currentDocumentItem });
  const [isContentExpanded, setIsContentExpanded] = useState(isWebsiteRoute);
  const [isDocumentsExpanded, setIsDocumentsExpanded] = useState(isDocumentsRoute);
  const { data: documentCounts } = useDocumentResource(documentsApi.counts);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const lastDrawerPath = useRef<string | null>(null);
  const [scrollCues, setScrollCues] = useState({ above: false, below: false });
  const flyoutRef = useRef<HTMLDivElement>(null);
  const [flyout, setFlyout] = useState<SidebarFlyoutState | null>(null);
  const [flyoutPath, setFlyoutPath] = useState(pathname);
  if (flyoutPath !== pathname) {
    setFlyoutPath(pathname);
    setFlyout(null);
  }
  const isDrawerOpen = isMobileViewport && isMobileNavOpen;
  const { tooltip, showTooltip, hideTooltip } = useSidebarTooltip(isCollapsed);

  const openFlyout = (id: string, trigger: HTMLButtonElement, focusFirstLink: boolean) => {
    hideTooltip();
    const top = getFlyoutPlacement(trigger.getBoundingClientRect(), flyoutRef.current);
    setFlyout({ id, trigger, top, focusFirstLink });
  };

  const flyoutId = flyout?.id;
  const shouldFocusFlyout = flyout?.focusFirstLink;
  useLayoutEffect(() => {
    if (flyoutId && shouldFocusFlyout) {
      getFlyoutLinks(flyoutRef.current, flyoutId)[0]?.focus({ preventScroll: true });
    }
  }, [flyoutId, shouldFocusFlyout]);

  const updateFlyoutPosition = () => {
    if (!flyout) return;
    const row = flyout.trigger.getBoundingClientRect();
    const nav = navRef.current?.getBoundingClientRect();
    if (nav && (row.bottom < nav.top || row.top > nav.bottom)) {
      setFlyout(null);
      return;
    }
    const top = getFlyoutPlacement(row, flyoutRef.current);
    if (top !== flyout.top) {
      setFlyout({ ...flyout, top });
    }
  };

  const resizeFlyout = useEffectEvent(() => {
    if (window.matchMedia(`(max-width: ${ADMIN_MOBILE_BREAKPOINT_PX}px)`).matches) setFlyout(null);
    else updateFlyoutPosition();
  });

  useEffect(() => {
    const onResize = () => resizeFlyout();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!flyout || isMobileViewport) return;
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (flyoutRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        flyout.trigger.focus();
      } else if (document.activeElement === flyout.trigger) {
        event.preventDefault();
      }
      setFlyout(null);
    };
    const onOutsidePress = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (flyout.trigger.contains(event.target) || flyoutRef.current?.contains(event.target)) return;
      setFlyout(null);
    };
    document.addEventListener("keydown", onEscape);
    document.addEventListener("pointerdown", onOutsidePress);
    return () => {
      document.removeEventListener("keydown", onEscape);
      document.removeEventListener("pointerdown", onOutsidePress);
    };
  }, [flyout, isMobileViewport]);

  const handleFlyoutBlur = (nextFocus: EventTarget | null) => {
    if (!(nextFocus instanceof Node) || !flyout) return;
    if (nextFocus === flyout.trigger || flyoutRef.current?.contains(nextFocus)) return;
    setFlyout(null);
  };

  const handleFlyoutTab = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !flyout) return;
    const links = getFlyoutLinks(flyoutRef.current, flyout.id);
    if (event.shiftKey && event.target === links[0]) {
      event.preventDefault();
      flyout.trigger.focus();
      return;
    }
    if (!event.shiftKey && event.target === links.at(-1)) {
      const controls = Array.from(navRef.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? []);
      const next = controls[controls.indexOf(flyout.trigger) + 1];
      if (next) {
        event.preventDefault();
        next.focus();
      }
    }
  };

  const updateScrollCues = useCallback(() => {
    const scrollArea = scrollAreaRef.current;
    if (!scrollArea) return;
    const { scrollHeight, clientHeight, scrollTop } = scrollArea;
    const maxScrollTop = scrollHeight - clientHeight;
    const above = maxScrollTop > 1 && scrollTop > 1;
    const below = maxScrollTop > 1 && scrollTop < maxScrollTop - 1;
    setScrollCues((current) => current.above === above && current.below === below ? current : { above, below });
  }, []);

  useLayoutEffect(() => {
    if (!isMobileViewport) lastDrawerPath.current = null;
    if (!isDrawerOpen) return;

    closeButtonRef.current?.focus({ preventScroll: true });
    const scrollArea = scrollAreaRef.current;
    const nav = navRef.current;
    if (!scrollArea || !nav) return;

    // Reveal a newly selected page while preserving the drawer position on dismissal.
    if (lastDrawerPath.current !== pathname) {
      lastDrawerPath.current = pathname;
      const current = nav.querySelector('[aria-current="page"], [data-current-destination]');
      if (current) {
        const link = current.getBoundingClientRect();
        const viewport = scrollArea.getBoundingClientRect();
        if (link.top < viewport.top) scrollArea.scrollTop += link.top - viewport.top - 8;
        else if (link.bottom > viewport.bottom) scrollArea.scrollTop += link.bottom - viewport.bottom + 8;
      }
    }

    const observer = new ResizeObserver(updateScrollCues);
    observer.observe(scrollArea);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [isDrawerOpen, isMobileViewport, pathname, updateScrollCues]);

  const handleDrawerKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!isDrawerOpen || event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onCloseMobileNav(false);
      return;
    }
    if (event.key !== "Tab") return;

    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button, a[href]"))
      .filter((control) => !control.closest("[hidden]"));
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const currentVersion = VERSION_UPDATES[0]?.version || "v0.3.0-dev";
  const currentVersionShort = currentVersion.split("-")[0] || "v0.3.0";

  if (activeItems.website !== currentWebsiteItem || activeItems.document !== currentDocumentItem) {
    setActiveItems({ website: currentWebsiteItem, document: currentDocumentItem });
    if (currentWebsiteItem && activeItems.website !== currentWebsiteItem) setIsContentExpanded(true);
    if (currentDocumentItem && activeItems.document !== currentDocumentItem) setIsDocumentsExpanded(true);
  }


  const groups = {
    "#website-content": {
      label: websiteGroup.label,
      id: "content-subitems",
      items: websiteMenuItems,
      currentItem: currentWebsiteItem,
      isActive: isWebsiteRoute,
      isExpanded: isContentExpanded,
      toggle: () => setIsContentExpanded((current) => !current),
    },
    "#documents": {
      label: documentsGroup.label,
      id: "documents-subitems",
      currentItem: currentDocumentItem,
      items: documentMenuItems.map((item) => ({
        ...item,
        badgeCount: item.href.endsWith("/library")
          ? documentCounts?.libraryCount
          : item.href.endsWith("/archive") ? documentCounts?.archiveCount : undefined,
      })),
      isActive: isDocumentsRoute,
      isExpanded: isDocumentsExpanded,
      toggle: () => setIsDocumentsExpanded((current) => !current),
    },
  };

  const navigateFromSidebar = (href: string) => {
    if (href === pathname) flyout?.trigger.focus({ preventScroll: true });
    setFlyout(null);
    onNavigate(href);
  };

  const renderGroup = (item: AdminNavItem, group: (typeof groups)[keyof typeof groups]) => {
    if (isMobileViewport) {
      return (
        <SidebarDropdown
          key={item.href}
          id={group.id}
          label={item.label}
          icon={item.icon}
          items={group.items}
          pathname={pathname}
          isExpanded={group.isExpanded}
          currentItem={group.currentItem}
          onToggle={group.toggle}
          onNavigate={navigateFromSidebar}
        />
      );
    }

    const isOpen = flyout?.id === group.id;
    return (
      <button
        key={item.href}
        type="button"
        className={joinClasses(styles.navLink, styles.flyoutTrigger, group.isActive && styles.navLinkActive)}
        aria-label={group.currentItem ? `${item.label}, current page: ${group.currentItem.label}` : item.label}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={group.id}
        data-flyout-trigger
        onBlur={(event) => handleFlyoutBlur(event.relatedTarget)}
        onClick={(event) => {
          if (isOpen) setFlyout(null);
          else openFlyout(group.id, event.currentTarget, event.detail === 0);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowRight" &&
              (event.key !== "Tab" || event.shiftKey || !isOpen)) return;
          event.preventDefault();
          if (isOpen) {
            getFlyoutLinks(flyoutRef.current, group.id)[0]?.focus();
          } else {
            openFlyout(group.id, event.currentTarget, true);
          }
        }}
      >
        <span className={styles.navIcon} aria-hidden="true">
          <item.icon size={18} strokeWidth={1.7} />
        </span>
        <span className={styles.navLabel}>
          {item.label}
          {group.currentItem && <span className={styles.currentChild}>{group.currentItem.label}</span>}
        </span>
        <ChevronRight className={styles.flyoutChevron} size={15} aria-hidden="true" />
      </button>
    );
  };

  return (
    <>
      <button
        type="button"
        className={joinClasses(
          styles.backdrop,
          isMobileViewport && styles.backdropMobile,
          isDrawerOpen && styles.backdropVisible,
          animateMobileNav && styles.backdropAnimated,
        )}
        aria-label="Close navigation menu"
        aria-hidden="true"
        tabIndex={-1}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onCloseMobileNav(true)}
      />

      <div
        className={joinClasses(
          styles.navbar,
          isCollapsed && styles.navbarCollapsed,
          isMobileViewport && styles.navbarMobile,
          isDrawerOpen && styles.navbarMobileOpen,
          isMobileViewport && animateMobileNav && styles.navbarMobileAnimated,
        )}
        id="admin-sidebar"
        inert={isMobileViewport && !isDrawerOpen}
        role={isMobileViewport ? "dialog" : "complementary"}
        aria-modal={isDrawerOpen || undefined}
        aria-label={isMobileViewport ? "Admin navigation" : undefined}
        onKeyDown={handleDrawerKeyDown}
      >
        <div className={styles.inner}>
          <div className={styles.brand}>
            <div className={styles.brandStart}>
              <div className={styles.brandMark} aria-hidden="true">
                <Image src="/PAGE-favicon.png" alt="" width={36} height={36} />
              </div>

              <div className={styles.identity}>
                <div className={styles.brandName}>PAGE National</div>
                <div className={styles.brandTagline}>Administration</div>
              </div>
            </div>

            <button
              type="button"
              className={styles.closeButton}
              ref={closeButtonRef}
              onClick={(event) => onCloseMobileNav(event.detail > 0)}
              aria-label="Close navigation menu"
            >
              <X size={20} strokeWidth={2} />
            </button>
          </div>

          {isMobileViewport && (
            <div className={styles.scrollCue} data-visible={scrollCues.above || undefined} aria-hidden="true">
              <ChevronUp size={15} />
              More above
            </div>
          )}
          <div ref={scrollAreaRef} className={styles.scrollArea} onScroll={isDrawerOpen ? updateScrollCues : undefined}>
            <nav
              ref={navRef}
              className={styles.nav}
              id="admin-navigation"
              aria-label="Admin navigation"
              onFocus={(event) => showTooltip(event.target, true)}
              onBlur={hideTooltip}
              onScroll={() => {
                hideTooltip();
                updateFlyoutPosition();
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") hideTooltip();
              }}
              onPointerOver={(event) => {
                if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
                const control = event.target.closest("a[aria-label], button[aria-label]");
                if (event.relatedTarget instanceof Node && control?.contains(event.relatedTarget)) return;
                showTooltip(control, false);
              }}
              onPointerOut={(event) => {
                if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
                const control = event.target.closest("a[aria-label], button[aria-label]");
                if (control && !(event.relatedTarget instanceof Node && control.contains(event.relatedTarget))) {
                  hideTooltip();
                }
              }}
            >
              {adminSections.map((section) => {
                return (
                  <section key={section.title} className={styles.section} aria-label={section.title}>
                    {section.title !== "Dashboard" && <div className={styles.sectionLabel}>{section.title}</div>}

                    <div className={styles.sectionItems}>
                      {section.items.map((item) => {
                        if (item.href === "#website-content" || item.href === "#documents") {
                          return renderGroup(item, groups[item.href]);
                        }

                        const isActive = matchesDestination(pathname, item.href);

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            className={joinClasses(styles.navLink, isActive && styles.navLinkActive)}
                            aria-current={isActive ? "page" : undefined}
                            aria-label={isCollapsed ? item.label : undefined}
                            onNavigate={() => navigateFromSidebar(item.href)}
                          >
                            <span className={styles.navIcon} aria-hidden="true">
                              <item.icon size={18} strokeWidth={1.7} />
                            </span>
                            <span className={styles.navLabel}>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </nav>

            <div className={styles.footer}>
              <Link
                href="/"
                className={styles.siteLink}
                aria-label="View public site"
                title={isCollapsed ? "View public site" : undefined}
                onNavigate={() => navigateFromSidebar("/")}
              >
                <ArrowUpRight size={17} aria-hidden="true" />
                <span className={styles.navLabel}>View public site</span>
              </Link>
              <span className={styles.versionText}>
                {isCollapsed ? currentVersionShort : currentVersion}
              </span>
            </div>
          </div>
          {isMobileViewport && (
            <div className={styles.scrollCue} data-visible={scrollCues.below || undefined} aria-hidden="true">
              <ChevronDown size={15} />
              More below
            </div>
          )}
        </div>
      </div>
      {!isMobileViewport && (
        <div className={styles.flyoutBounds}>
          <div
            ref={flyoutRef}
            className={styles.flyoutPosition}
            data-sidebar-flyout
            data-open={Boolean(flyout) || undefined}
            style={{ top: flyout?.top ?? 0 }}
            inert={!flyout}
            onBlur={(event) => handleFlyoutBlur(event.relatedTarget)}
            onKeyDown={handleFlyoutTab}
          >
            <div className={styles.flyoutCard}>
              {Object.values(groups).map((group) => (
                <section
                  key={group.id}
                  id={group.id}
                  role="dialog"
                  aria-labelledby={`${group.id}-title`}
                  className={styles.flyoutPanel}
                  data-active={flyout?.id === group.id || undefined}
                  aria-hidden={flyout?.id !== group.id || undefined}
                  inert={flyout?.id !== group.id}
                >
                  <p id={`${group.id}-title`} className={styles.flyoutLabel}>{group.label}</p>
                  {group.items.map(({ href, label, badgeCount, icon: Icon }: SidebarDropdownItem) => (
                    <Link
                      key={href}
                      href={href}
                      className={styles.flyoutLink}
                      aria-current={matchesDestination(pathname, href) ? "page" : undefined}
                      onNavigate={() => navigateFromSidebar(href)}
                    >
                      <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                      <span>{label}</span>
                      {badgeCount !== undefined && <span className={styles.flyoutBadge}>{badgeCount}</span>}
                    </Link>
                  ))}
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
      {tooltip && createPortal(
        <div className={styles.tooltip} style={{ top: tooltip.top, left: tooltip.left }} aria-hidden="true">
          {tooltip.label}
        </div>,
        document.body,
      )}
    </>
  );
}
