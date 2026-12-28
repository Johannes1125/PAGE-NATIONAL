"use client";

import { useEffect, useLayoutEffect, useOptimistic, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import AdminHeader from "./components/AdminHeader";
import AdminSidebar from "./components/AdminSidebar";
import layoutStyles from "./components/AdminSidebarLayout.module.css";
import { ADMIN_MOBILE_BREAKPOINT_PX } from "./components/AdminSidebarLayout";
import { AdminLayoutProvider, useAdminLayout } from "./components/AdminLayoutContext";
import AdminTypewriterLoader from "../lib/admin-loader/AdminTypewriterLoader";
import "./admin-dashboard.css"; // Ensure CSS variables are loaded

function joinClasses(...parts: Array<string | false | undefined>) {
  return parts.filter(Boolean).join(" ");
}

const mobileViewportQuery = `(max-width: ${ADMIN_MOBILE_BREAKPOINT_PX}px)`;

// The session is checked on hydration and navigation.
function subscribeToSessionSnapshot() {
  return () => {};
}

function getAdminSessionSnapshot() {
  try {
    const payload = window.localStorage.getItem("page_user_payload");
    const user: unknown = payload ? JSON.parse(payload) : null;
    return !!user && typeof user === "object" && "role" in user && user.role === "admin";
  } catch {
    return false;
  }
}

function getServerSessionSnapshot() {
  return null;
}

function AdminSidebarLayoutShell({ children, pathname }: { children: ReactNode; pathname: string }) {
  const { headerConfig } = useAdminLayout();
  
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() =>
    window.localStorage.getItem("admin-sidebar-collapsed") === "true",
  );
  const [isMobileViewport, setIsMobileViewport] = useState(() => window.matchMedia(mobileViewportQuery).matches);
  const [drawer, setDrawer] = useState<{
    pathname: string;
    open: boolean;
    animate: boolean;
    focusAfterClose: "toggle" | "heading" | null;
  }>({ pathname, open: false, animate: false, focusAfterClose: null });
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [isNavigating, showNavigationLoader] = useOptimistic(false);

  useLayoutEffect(() => {
    function beginNavigation(event: Event) {
      const { href } = (event as CustomEvent<{ href: string }>).detail;
      const destination = new URL(href, window.location.href);
      if (destination.origin === window.location.origin && destination.pathname !== pathname) {
        showNavigationLoader(true);
      }
    }

    window.addEventListener("page:navigate", beginNavigation);
    return () => window.removeEventListener("page:navigate", beginNavigation);
  }, [pathname, showNavigationLoader]);

  if (drawer.pathname !== pathname) {
    setDrawer({
      pathname,
      open: false,
      animate: false,
      focusAfterClose: drawer.open ? "heading" : null,
    });
  }

  const isMobileNavOpen = drawer.open;

  useEffect(() => {
    window.localStorage.setItem("admin-sidebar-collapsed", String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(mobileViewportQuery);

    const syncViewport = () => {
      setIsMobileViewport(mediaQuery.matches);
      setDrawer((current) => current.open
        ? { ...current, open: false, animate: false, focusAfterClose: "toggle" }
        : current);
    };

    syncViewport();
    mediaQuery.addEventListener("change", syncViewport);

    return () => mediaQuery.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    if (!isMobileViewport || !isMobileNavOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileViewport, isMobileNavOpen]);

  useLayoutEffect(() => {
    if (isMobileNavOpen) return;
    if (drawer.focusAfterClose === "heading") {
      // Let the destination register its title before focusing the shared heading.
      const frame = window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
      return () => window.cancelAnimationFrame(frame);
    }
    if (drawer.focusAfterClose === "toggle") sidebarToggleRef.current?.focus({ preventScroll: true });
  }, [drawer.focusAfterClose, isMobileNavOpen, pathname]);

  const isDesktopCollapsed = !isMobileViewport && isSidebarCollapsed;
  const desktopSidebarWidth = isDesktopCollapsed ? "88px" : "248px";

  const rootStyle: CSSProperties & Record<"--admin-sidebar-width" | "--admin-sidebar-collapsed-width", string> = {
    "--admin-sidebar-width": isMobileViewport ? "0px" : desktopSidebarWidth,
    "--admin-sidebar-collapsed-width": "88px",
  };

  const shellClassName = joinClasses(
    headerConfig.pageClassName,
    layoutStyles.shell,
    isDesktopCollapsed && layoutStyles.shellCollapsed,
  );

  const handleSidebarToggle = (animate: boolean) => {
    if (isMobileViewport) {
      setDrawer({ pathname, open: true, animate, focusAfterClose: null });
      return;
    }

    setIsSidebarCollapsed((current) => !current);
  };

  const closeMobileNav = (animate: boolean) => {
    setDrawer({ pathname, open: false, animate, focusAfterClose: "toggle" });
  };

  const handleSidebarNavigate = () => {
    if (isMobileNavOpen) {
      setDrawer({ pathname, open: false, animate: false, focusAfterClose: "heading" });
    }
  };

  return (
    <main className={shellClassName} style={rootStyle}>
      <AdminSidebar
        isCollapsed={isDesktopCollapsed}
        isMobileViewport={isMobileViewport}
        isMobileNavOpen={isMobileNavOpen}
        animateMobileNav={drawer.animate}
        onCloseMobileNav={closeMobileNav}
        onNavigate={handleSidebarNavigate}
      />

      <section
        className={joinClasses(headerConfig.mainClassName, layoutStyles.content)}
        style={{ paddingTop: "var(--admin-header-height)" }}
        inert={isMobileViewport && isMobileNavOpen}
      >
        <AdminHeader
          isSidebarCollapsed={isSidebarCollapsed}
          isDesktopCollapsed={isDesktopCollapsed}
          isMobileViewport={isMobileViewport}
          isMobileNavOpen={isMobileNavOpen}
          onSidebarToggle={handleSidebarToggle}
          sidebarToggleRef={sidebarToggleRef}
          headingRef={headingRef}
          title={headerConfig.title}
          subtitle={headerConfig.subtitle}
          seniorFriendlyHeader={headerConfig.seniorFriendlyHeader}
          headerActions={headerConfig.headerActions}
          centerHeaderActions={headerConfig.centerHeaderActions}
          titleIcon={headerConfig.titleIcon}
          premiumHeader={headerConfig.premiumHeader}
        />

        {children}
        {isNavigating && (
          <div className={layoutStyles.navigationLoader}>
            <AdminTypewriterLoader />
          </div>
        )}
      </section>
    </main>
  );
}

export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAuthVerified = useSyncExternalStore(
    subscribeToSessionSnapshot,
    getAdminSessionSnapshot,
    getServerSessionSnapshot,
  );

  useEffect(() => {
    if (isAuthVerified === false) window.location.href = "/admin-login";
  }, [isAuthVerified, pathname]);

  if (!isAuthVerified) {
    return <AdminTypewriterLoader label="Verifying admin session..." />;
  }

  return (
    <AdminLayoutProvider>
      <AdminSidebarLayoutShell pathname={pathname}>{children}</AdminSidebarLayoutShell>
    </AdminLayoutProvider>
  );
}
