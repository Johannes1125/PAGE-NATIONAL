"use client";

import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Archive,
  BadgeCheck,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Landmark,
  LayoutDashboard,
  MessageSquareText,
  PlusCircle,
  Users,
  UserCheck,
  BookOpen,
  X,
  type LucideIcon,
} from "lucide-react";
import styles from "./AdminSidebar.module.css";
import { ADMIN_MOBILE_BREAKPOINT_PX } from "./AdminSidebarLayout";
import { VERSION_UPDATES } from "../../lib/version-updates";
import {
  DOCUMENT_LIBRARY_STATE_EVENT,
  getDocumentLibraryState,
} from "../documents/document-library-state";

type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

type AdminSidebarItem = AdminNavItem & {
  isIndented?: boolean;
};

type AdminSidebarSection = {
  title: string;
  items: AdminSidebarItem[];
};

type SidebarDropdownItem = {
  href: string;
  label: string;
  badgeCount?: number;
};

type SidebarFlyoutState = {
  id: string;
  trigger: HTMLButtonElement;
  top: number;
  origin: number;
  open: boolean;
  animate: boolean;
  slide: boolean;
};

const FLYOUT_CLOSE_DELAY = 160;

function getFlyoutPlacement(row: DOMRect, panel: HTMLDivElement | null) {
  const top = Math.max(8, Math.min(row.top, window.innerHeight - (panel?.offsetHeight ?? 0) - 8));
  return { top, origin: (row.top + row.bottom) / 2 - top };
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
  isActive: boolean;
  arrowNavigation?: boolean;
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
  isActive,
  arrowNavigation = false,
  onToggle,
  onNavigate,
}: SidebarDropdownProps) {
  const isGroupOpen = isExpanded;
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!arrowNavigation || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) {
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
      className={joinClasses(styles.groupRow, isGroupOpen && styles.groupRowExpanded)}
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        className={joinClasses(
          styles.navLink,
          styles.groupTrigger,
          isActive && styles.navLinkActive,
        )}
        onClick={onToggle}
        aria-expanded={isGroupOpen}
        aria-controls={id}
        aria-label={label}
      >
        <span className={styles.navIcon} aria-hidden="true">
          <Icon size={16} strokeWidth={1.9} />
        </span>
        <span className={styles.navLabel}>{label}</span>
        <span className={styles.groupChevron} aria-hidden="true">
          <ChevronDown size={16} strokeWidth={2} />
        </span>
      </button>

      <div id={id} className={styles.subItems} hidden={!isGroupOpen}>
        {isGroupOpen && items.map((subItem) => {
          const subIsActive = pathname.startsWith(subItem.href);

          return (
            <Link
              key={subItem.href}
              href={subItem.href}
              className={joinClasses(
                styles.navLink,
                styles.subItemLink,
                styles.subItemIndented,
                subIsActive && styles.navLinkActive,
              )}
              aria-current={subIsActive ? "page" : undefined}
              onNavigate={() => onNavigate(subItem.href)}
            >
              <span className={styles.subItemBullet} aria-hidden="true" />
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

const documentMenuItems: SidebarDropdownItem[] = [
  {
    href: "/admin-dashboard/documents/library",
    label: "Document Library",
    badgeCount: 128,
  },
  {
    href: "/admin-dashboard/documents/bulk-upload",
    label: "Bulk Upload",
  },
  {
    href: "/admin-dashboard/documents/archive",
    label: "Archive",
    badgeCount: 24,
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
      { href: "#create-posts", label: "Create Posts", icon: PlusCircle },
      { href: "/admin-dashboard/create-new-post", label: "Create News", icon: PlusCircle, isIndented: true },
      { href: "/admin-dashboard/about-page", label: "About PAGE", icon: BookOpen, isIndented: true },
      { href: "/admin-dashboard/chapters", label: "Chapters", icon: Building2, isIndented: true },
      { href: "/admin-dashboard/conventions", label: "Conventions", icon: Landmark, isIndented: true },
      { href: "/admin-dashboard/approve-post", label: "Approve Posts", icon: BadgeCheck },
      { href: "#documents", label: "Documents", icon: BookOpen },
    ],
  },
  {
    title: "Membership",
    items: [
      { href: "/admin-dashboard/membership-applications", label: "Membership Applications", icon: UserCheck },
      { href: "/admin-dashboard/manage-users", label: "Manage Users", icon: Users },
    ],
  },
  {
    title: "Communication",
    items: [
      { href: "/admin-dashboard/view-messages", label: "Messages", icon: MessageSquareText },
      { href: "/admin-dashboard/recent-activity", label: "Recent Activity", icon: Activity },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin-dashboard/audit-log", label: "Audit Log", icon: ClipboardList },
      { href: "/admin-dashboard/archives", label: "Archives", icon: Archive },
    ],
  },
];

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
    if (!control || !label || control.hasAttribute("data-flyout-trigger")) return;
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
  const isCreatePostsRoute =
    pathname.startsWith("/admin-dashboard/create-new-post") ||
    pathname.startsWith("/admin-dashboard/about-page") ||
    pathname.startsWith("/admin-dashboard/chapters") ||
    pathname.startsWith("/admin-dashboard/conventions");
  const isDocumentsRoute = documentMenuItems.some((item) => pathname.startsWith(item.href));
  const [activeGroups, setActiveGroups] = useState({ content: isCreatePostsRoute, documents: isDocumentsRoute });
  const [isContentExpanded, setIsContentExpanded] = useState(isCreatePostsRoute);
  const [isDocumentsExpanded, setIsDocumentsExpanded] = useState(isDocumentsRoute);
  const [documentCounts, setDocumentCounts] = useState({ libraryCount: 128, archiveCount: 24 });
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const returningFocus = useRef(false);
  const [flyout, setFlyout] = useState<SidebarFlyoutState | null>(null);
  const [flyoutPath, setFlyoutPath] = useState(pathname);
  if (flyoutPath !== pathname) {
    setFlyoutPath(pathname);
    setFlyout(null);
  }
  const isDrawerOpen = isMobileViewport && isMobileNavOpen;
  const { tooltip, showTooltip, hideTooltip } = useSidebarTooltip(isCollapsed);

  const cancelFlyoutClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const closeFlyout = useCallback((animate: boolean) => {
    cancelFlyoutClose();
    setFlyout((current) => current?.open ? { ...current, open: false, animate } : current);
  }, [cancelFlyoutClose]);

  const openFlyout = (id: string, trigger: HTMLButtonElement, animate: boolean) => {
    cancelFlyoutClose();
    hideTooltip();
    const placement = getFlyoutPlacement(trigger.getBoundingClientRect(), flyoutRef.current);
    setFlyout((current) => ({
      id,
      trigger,
      ...placement,
      open: true,
      animate,
      slide: animate && Boolean(current?.open) && current?.top !== placement.top,
    }));
  };

  const scheduleFlyoutClose = () => {
    if (!flyout?.open) return;
    cancelFlyoutClose();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      const focus = document.activeElement;
      if (focus?.matches(":focus-visible") &&
          (focus === flyout.trigger || flyoutRef.current?.contains(focus))) return;
      closeFlyout(true);
    }, FLYOUT_CLOSE_DELAY);
  };

  const updateFlyoutPosition = () => {
    if (!flyout?.open) return;
    const row = flyout.trigger.getBoundingClientRect();
    const nav = navRef.current?.getBoundingClientRect();
    if (nav && (row.bottom < nav.top || row.top > nav.bottom)) {
      closeFlyout(false);
      return;
    }
    const placement = getFlyoutPlacement(row, flyoutRef.current);
    if (placement.top !== flyout.top || placement.origin !== flyout.origin) {
      setFlyout({ ...flyout, ...placement, slide: false });
    }
  };

  useEffect(() => cancelFlyoutClose, [cancelFlyoutClose]);

  const resizeFlyout = useEffectEvent(() => {
    if (window.matchMedia(`(max-width: ${ADMIN_MOBILE_BREAKPOINT_PX}px)`).matches) closeFlyout(false);
    else updateFlyoutPosition();
  });

  useEffect(() => {
    const onResize = () => resizeFlyout();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!flyout?.open || isMobileViewport) return;
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (flyoutRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        returningFocus.current = true;
        flyout.trigger.focus();
        returningFocus.current = false;
      } else if (document.activeElement === flyout.trigger) {
        event.preventDefault();
      }
      closeFlyout(false);
    };
    const onOutsidePress = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (navRef.current?.contains(event.target) || flyoutRef.current?.contains(event.target)) return;
      closeFlyout(event.pointerType === "mouse");
    };
    document.addEventListener("keydown", onEscape);
    document.addEventListener("pointerdown", onOutsidePress);
    return () => {
      document.removeEventListener("keydown", onEscape);
      document.removeEventListener("pointerdown", onOutsidePress);
    };
  }, [closeFlyout, flyout, isMobileViewport]);

  const handleFlyoutBlur = (nextFocus: EventTarget | null) => {
    if (!(nextFocus instanceof Node) || !flyout?.open) return;
    if (nextFocus === flyout.trigger || flyoutRef.current?.contains(nextFocus)) return;
    closeFlyout(false);
  };

  const handleFlyoutTab = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !flyout?.open) return;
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

  useLayoutEffect(() => {
    if (isDrawerOpen) closeButtonRef.current?.focus({ preventScroll: true });
  }, [isDrawerOpen]);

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

  if (activeGroups.content !== isCreatePostsRoute || activeGroups.documents !== isDocumentsRoute) {
    setActiveGroups({ content: isCreatePostsRoute, documents: isDocumentsRoute });
    if (isCreatePostsRoute) setIsContentExpanded(true);
    if (isDocumentsRoute) setIsDocumentsExpanded(true);
  }

  useEffect(() => {
    const syncCounts = () => {
      const { libraryCount, archiveCount } = getDocumentLibraryState();
      setDocumentCounts({ libraryCount, archiveCount });
    };

    syncCounts();
    window.addEventListener("storage", syncCounts);
    window.addEventListener(DOCUMENT_LIBRARY_STATE_EVENT, syncCounts);
    return () => {
      window.removeEventListener("storage", syncCounts);
      window.removeEventListener(DOCUMENT_LIBRARY_STATE_EVENT, syncCounts);
    };
  }, []);

  const groups = {
    "#create-posts": {
      id: "content-subitems",
      label: "Create Posts",
      items: adminSections.flatMap(({ items }) => items).filter((item) => item.isIndented),
      isActive: isCreatePostsRoute,
      isExpanded: isContentExpanded,
      toggle: () => setIsContentExpanded((current) => !current),
    },
    "#documents": {
      id: "documents-subitems",
      label: "Documents",
      items: documentMenuItems.map((item) => ({
        ...item,
        badgeCount: item.badgeCount === undefined
          ? undefined
          : item.href.endsWith("/library") ? documentCounts.libraryCount : documentCounts.archiveCount,
      })),
      isActive: isDocumentsRoute,
      isExpanded: isDocumentsExpanded,
      toggle: () => setIsDocumentsExpanded((current) => !current),
    },
  };

  const navigateFromSidebar = (href: string) => {
    closeFlyout(false);
    onNavigate(href);
  };

  const renderGroup = (item: AdminSidebarItem, group: (typeof groups)[keyof typeof groups]) => {
    if (isMobileViewport) {
      return (
        <SidebarDropdown
          key={item.href}
          id={group.id}
          label={group.label}
          icon={item.icon}
          items={group.items}
          pathname={pathname}
          isExpanded={group.isExpanded}
          isActive={group.isActive}
          arrowNavigation={item.href === "#documents"}
          onToggle={group.toggle}
          onNavigate={navigateFromSidebar}
        />
      );
    }

    const isOpen = flyout?.id === group.id && flyout.open;
    return (
      <button
        key={item.href}
        type="button"
        className={joinClasses(styles.navLink, styles.flyoutTrigger, group.isActive && styles.navLinkActive)}
        aria-label={group.label}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={group.id}
        data-flyout-trigger
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          cancelFlyoutClose();
          if (!isOpen && !flyoutRef.current?.contains(document.activeElement)) {
            openFlyout(group.id, event.currentTarget, true);
          }
        }}
        onFocus={(event) => {
          if (!returningFocus.current && event.currentTarget.matches(":focus-visible") && !isOpen) {
            openFlyout(group.id, event.currentTarget, false);
          }
        }}
        onBlur={(event) => handleFlyoutBlur(event.relatedTarget)}
        onClick={(event) => {
          if (!isOpen) {
            openFlyout(group.id, event.currentTarget, event.detail > 0);
          } else if (event.detail === 0) {
            getFlyoutLinks(flyoutRef.current, group.id)[0]?.focus();
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowRight" &&
              (event.key !== "Tab" || event.shiftKey || !isOpen)) return;
          event.preventDefault();
          if (isOpen) {
            getFlyoutLinks(flyoutRef.current, group.id)[0]?.focus();
          } else {
            openFlyout(group.id, event.currentTarget, false);
            window.requestAnimationFrame(() => getFlyoutLinks(flyoutRef.current, group.id)[0]?.focus());
          }
        }}
      >
        <span className={styles.navIcon} aria-hidden="true">
          <item.icon size={16} strokeWidth={1.9} />
        </span>
        <span className={styles.navLabel}>{group.label}</span>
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
                <Image src="/PAGE-favicon.png" alt="" width={30} height={30} />
              </div>

              <div className={styles.identity}>
                <div className={styles.brandName}>PAGE</div>
                <div className={styles.brandTagline}>Admin</div>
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
            onPointerEnter={cancelFlyoutClose}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") scheduleFlyoutClose();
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
                <section key={section.title} className={styles.section}>
                  <div className={styles.sectionLabel}>{section.title}</div>

                  <div className={styles.sectionItems}>
                    {section.items.map((item) => {
                      const isActive = item.href === "/admin-dashboard"
                        ? pathname === "/admin-dashboard"
                        : item.href !== "#create-posts" && pathname.startsWith(item.href);

                      if (item.href === "#create-posts" || item.href === "#documents") {
                        return renderGroup(item, groups[item.href]);
                      }

                      if (item.isIndented) {
                        return null;
                      }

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
                            <item.icon size={16} strokeWidth={1.9} />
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

          <div className={styles.footer} aria-label="System version">
            <span className={styles.versionText}>
              {isCollapsed ? currentVersionShort : `Version ${currentVersion}`}
            </span>
          </div>
        </div>
      </div>
      {!isMobileViewport && (
        <div className={styles.flyoutBounds}>
          <div
            ref={flyoutRef}
            className={styles.flyoutPosition}
            data-sidebar-flyout
            data-open={flyout?.open || undefined}
            data-animate={flyout?.animate || undefined}
            data-slide={flyout?.slide || undefined}
            style={{
              transform: `translateY(${flyout?.top ?? 0}px)`,
              "--flyout-origin": `${flyout?.origin ?? 26}px`,
            } as CSSProperties}
            inert={!flyout?.open}
            onPointerEnter={cancelFlyoutClose}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") scheduleFlyoutClose();
            }}
            onBlur={(event) => handleFlyoutBlur(event.relatedTarget)}
            onKeyDown={handleFlyoutTab}
          >
            <div className={styles.flyoutCard}>
              {Object.values(groups).map((group) => (
                <section
                  key={group.id}
                  id={group.id}
                  role="dialog"
                  aria-label={group.label}
                  className={styles.flyoutPanel}
                  data-active={flyout?.id === group.id || undefined}
                  inert={!flyout?.open || flyout.id !== group.id}
                >
                  <p className={styles.flyoutLabel} aria-hidden="true">{group.label}</p>
                  {group.items.map(({ href, label, badgeCount }: SidebarDropdownItem) => (
                    <Link
                      key={href}
                      href={href}
                      className={styles.flyoutLink}
                      aria-current={pathname.startsWith(href) ? "page" : undefined}
                      onNavigate={() => navigateFromSidebar(href)}
                    >
                      <span>{label}</span>
                      {badgeCount !== undefined && <span className={styles.flyoutBadge}>{badgeCount}</span>}
                      <ChevronRight className={styles.flyoutLinkChevron} size={14} aria-hidden="true" />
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
