"use client";

import { useLayoutEffect, useOptimistic, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { restorePosition } from "./restore-position";
import styles from "./NavigationFeedback.module.css";

type Destination = { href: string; trigger: Element | null };

function entryKey() {
  // Older browsers lack per-entry keys. Keep their results and filters separate by URL.
  const browser = window as Window & { navigation?: { currentEntry?: { key: string } } };
  return browser.navigation?.currentEntry?.key || location.pathname + location.search;
}

export default function NavigationFeedback() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  // Optimistic state is discarded with the transition, including errors and cancellations.
  const [pending, announce] = useOptimistic<Destination | null>(null);
  const positions = useRef(new Map<string, number>());
  const previous = useRef<{ key: string; path: string } | null>(null);
  const traversing = useRef(false);

  useLayoutEffect(() => {
    let trigger: Element | null = null;
    function rememberTrigger(event: MouseEvent) {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      trigger = event.target instanceof Element ? event.target.closest("a[href],button") : null;
      // Native clicks can run microtasks between capture and React's onClick.
      window.setTimeout(() => { trigger = null; }, 0);
      if (!pending || !trigger) return;
      const repeated = trigger instanceof HTMLAnchorElement
        ? trigger.href === pending.href && !trigger.hasAttribute("download") && !trigger.target
        : trigger === pending.trigger;
      if (repeated) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function begin(event: Event) {
      const { href, type } = (event as CustomEvent<{ href: string; type: string }>).detail;
      const url = new URL(href, location.href);
      const current = previous.current;
      if (!current || url.origin !== location.origin) return;
      traversing.current = type === "traverse";
      if (current.path === url.pathname) return;
      positions.current.set(current.key, window.scrollY);
      announce({ href: url.href, trigger });
    }
    document.addEventListener("click", rememberTrigger, { capture: true });
    window.addEventListener("page:navigate", begin);
    return () => {
      document.removeEventListener("click", rememberTrigger, { capture: true });
      window.removeEventListener("page:navigate", begin);
    };
  }, [announce, pending]);

  useLayoutEffect(() => {
    const source = previous.current;
    const key = entryKey();
    previous.current = { key, path: pathname };
    if (!source || source.path === pathname || location.hash) return;
    const top = traversing.current ? positions.current.get(key) : 0;
    if (top !== undefined) return restorePosition(top);
  }, [pathname, search]);

  const isAdminDashboard = pathname === "/admin-dashboard" || pathname.startsWith("/admin-dashboard/");
  if (isAdminDashboard) return null;

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className={styles.status}>
      {pending && <span>Loading page…</span>}
    </div>
  );
}
