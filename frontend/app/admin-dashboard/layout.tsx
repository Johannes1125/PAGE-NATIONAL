"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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

function AdminSidebarLayoutShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { headerConfig } = useAdminLayout();
  
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [hasLoadedConfig, setHasLoadedConfig] = useState(false);
  const [drawer, setDrawer] = useState<{
    pathname: string;
    open: boolean;
    animate: boolean;
    focusAfterClose: "toggle" | "heading" | null;
  }>({ pathname, open: false, animate: false, focusAfterClose: null });
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [isAuthVerified, setIsAuthVerified] = useState(false);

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
    const userStr = localStorage.getItem("page_user_payload");
    if (!userStr) {
      window.location.href = "/admin-login";
      return;
    }
    try {
      const user = JSON.parse(userStr);
      if (user.role !== "admin") {
        window.location.href = "/admin-login";
        return;
      }
      setIsAuthVerified(true);
    } catch {
      window.location.href = "/admin-login";
    }
  }, [pathname]);

  useEffect(() => {
    const collapsed = window.localStorage.getItem("admin-sidebar-collapsed") === "true";
    setIsSidebarCollapsed(collapsed);
    setHasLoadedConfig(true);
  }, []);

  useEffect(() => {
    if (hasLoadedConfig) {
      window.localStorage.setItem("admin-sidebar-collapsed", String(isSidebarCollapsed));
    }
  }, [isSidebarCollapsed, hasLoadedConfig]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(`(max-width: ${ADMIN_MOBILE_BREAKPOINT_PX}px)`);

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
  const desktopSidebarWidth = isDesktopCollapsed ? "88px" : "260px";

  const rootStyle = {
    ["--admin-sidebar-width" as never]: isMobileViewport ? "0px" : desktopSidebarWidth,
    ["--admin-sidebar-collapsed-width" as never]: "88px",
  } as CSSProperties;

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

  const handleSidebarNavigate = (href: string) => {
    if (isMobileNavOpen && href === pathname) {
      setDrawer({ pathname, open: false, animate: false, focusAfterClose: "heading" });
    }
  };

  if (!isAuthVerified) {
    return <AdminTypewriterLoader label="Verifying admin session..." />;
  }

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
      </section>
    </main>
  );
}

export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AdminLayoutProvider>
      <AdminSidebarLayoutShell>{children}</AdminSidebarLayoutShell>
    </AdminLayoutProvider>
  );
}
