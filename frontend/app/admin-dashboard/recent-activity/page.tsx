"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  UserCog,
  X,
  Zap,
} from "lucide-react";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import { api } from "../../lib/api-client";
import "./recent-activity.css";

type ActivityFilter = "all" | "system" | "activity" | "admin" | "organization" | "member";

type RecentActivityItem = {
  id: string;
  title: string;
  actor: string;
  role: string;
  timestamp: string;
  rawDate: string | null;
  source: "system" | "activity";
};

type RawRecentActivity = {
  id?: string | number;
  action?: string;
  userName?: string;
  role?: string;
  userRole?: string;
  timestamp?: string;
  rawDate?: string | null;
  created_at?: string | null;
};

const FILTERS: { key: ActivityFilter; label: string }[] = [
  { key: "all", label: "All Events" },
  { key: "system", label: "System" },
  { key: "activity", label: "Activity" },
  { key: "admin", label: "Admin" },
  { key: "organization", label: "Organization" },
  { key: "member", label: "Member" },
];

function getDateBucketLabel(rawDate: string | null): string {
  if (!rawDate) return "Recent";
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return "Recent";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfItem = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfItem) / 86_400_000);

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";

  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: parsed.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function formatFullTimestamp(rawDate: string | null): string | undefined {
  if (!rawDate) return undefined;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatClockTime(rawDate: string | null): string | undefined {
  if (!rawDate) return undefined;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function RoleIcon({ role, source }: { role: string; source: "system" | "activity" }) {
  const normalized = role.toLowerCase();
  if (normalized === "admin") return <UserCog size={15} aria-hidden="true" />;
  if (normalized === "organization") return <Building2 size={15} aria-hidden="true" />;
  if (normalized === "member") return <User size={15} aria-hidden="true" />;
  if (source === "system" || normalized === "system") {
    return <ShieldCheck size={15} aria-hidden="true" />;
  }
  return <Zap size={15} aria-hidden="true" />;
}

export default function RecentActivityPage() {
  const [activities, setActivities] = useState<RecentActivityItem[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<ActivityFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadRecentActivities = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "refresh") {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);

    try {
      const response = await api.get<{ success: boolean; recentActivities: RawRecentActivity[] }>("/admin/metrics");
      if (!response?.success || !Array.isArray(response.recentActivities)) {
        throw new Error("Recent activity data is unavailable.");
      }
      const recentActivities = response.recentActivities;

      const mappedActivities: RecentActivityItem[] = [...recentActivities]
        .sort((a, b) => {
          const aTime = a?.rawDate || a?.created_at || a?.timestamp || "1970-01-01T00:00:00.000Z";
          const bTime = b?.rawDate || b?.created_at || b?.timestamp || "1970-01-01T00:00:00.000Z";
          return new Date(bTime).getTime() - new Date(aTime).getTime();
        })
        .map((act, index) => {
          const role = String(act?.role || act?.userRole || "System");
          const normalizedRole = role.toLowerCase();
          const source: "system" | "activity" =
            normalizedRole === "system" || normalizedRole === "admin" ? "system" : "activity";

          return {
            id: String(act?.id ?? `${role}-${index}`),
            title: act?.action || "System event",
            actor: act?.userName || "System",
            role,
            timestamp: act?.timestamp || "just now",
            rawDate: act?.rawDate || act?.created_at || null,
            source,
          };
        });

      setActivities(mappedActivities);
    } catch (error) {
      console.error("Failed to fetch recent activity:", error);
      setErrorMessage("Unable to load recent activity. Check your connection and try again.");
      if (mode === "initial") {
        setActivities([]);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRecentActivities("initial");
  }, [loadRecentActivities]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (event.key === "/" && !isEditable && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleCopyId = useCallback(async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1600);
    } catch {
      // Ignore clipboard permission errors silently
    }
  }, []);

  const summary = useMemo<Record<ActivityFilter, number>>(() => {
    const systemCount = activities.filter((item) => item.source === "system").length;
    const activityCount = activities.filter((item) => item.source === "activity").length;
    const adminCount = activities.filter((item) => item.role.toLowerCase() === "admin").length;
    const organizationCount = activities.filter(
      (item) => item.role.toLowerCase() === "organization",
    ).length;
    const memberCount = activities.filter((item) => item.role.toLowerCase() === "member").length;

    return {
      all: activities.length,
      system: systemCount,
      activity: activityCount,
      admin: adminCount,
      organization: organizationCount,
      member: memberCount,
    };
  }, [activities]);

  const filteredActivities = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return activities.filter((item) => {
      const matchesFilter =
        selectedFilter === "all"
          ? true
          : selectedFilter === "system" || selectedFilter === "activity"
            ? item.source === selectedFilter
            : item.role.toLowerCase() === selectedFilter;

      if (!matchesFilter) return false;
      if (!query) return true;

      return (
        item.title.toLowerCase().includes(query) ||
        item.actor.toLowerCase().includes(query) ||
        item.role.toLowerCase().includes(query)
      );
    });
  }, [activities, selectedFilter, searchQuery]);

  const filteredRatio = useMemo(() => {
    if (filteredActivities.length === 0) return { systemPct: 0, activityPct: 0 };
    const systemCount = filteredActivities.filter((item) => item.source === "system").length;
    const systemPct = Math.round((systemCount / filteredActivities.length) * 100);
    return { systemPct, activityPct: 100 - systemPct };
  }, [filteredActivities]);

  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
    setExpandedId(null);
  }, [selectedFilter, searchQuery, activities, pageSize]);

  const totalItems = filteredActivities.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  const pagedActivities = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredActivities.slice(start, start + pageSize);
  }, [filteredActivities, currentPage, pageSize]);

  const groupedActivities = useMemo(() => {
    const groups: { label: string; items: RecentActivityItem[] }[] = [];
    for (const item of pagedActivities) {
      const label = getDateBucketLabel(item.rawDate);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.label === label) {
        lastGroup.items.push(item);
      } else {
        groups.push({ label, items: [item] });
      }
    }
    return groups;
  }, [pagedActivities]);

  const paginationItems = useMemo<(number | string)[]>(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = Array.from(
      new Set(
        [1, 2, currentPage - 1, currentPage, currentPage + 1, totalPages].filter(
          (page) => page >= 1 && page <= totalPages,
        ),
      ),
    ).sort((a, b) => a - b);

    const items: (number | string)[] = [];

    pages.forEach((page, index) => {
      const prev = pages[index - 1];
      if (typeof prev === "number" && page - prev > 1) {
        items.push(`dots-${prev}-${page}`);
      }
      items.push(page);
    });

    return items;
  }, [currentPage, totalPages]);

  const hasActiveFilters = selectedFilter !== "all" || searchQuery.trim().length > 0;

  if (isLoading) {
    return (
      <AdminSidebarLayout
        pageClassName="manage-page"
        mainClassName="manage-main"
        title="Recent Activity"
        subtitle="Live platform and system events surfaced in one place"
        eyebrow="Monitoring"
      >
        <AdminTypewriterLoader label="Loading Recent Activity..." />
      </AdminSidebarLayout>
    );
  }

  return (
    <AdminSidebarLayout
      pageClassName="manage-page"
      mainClassName="manage-main"
      title="Recent Activity"
      subtitle="Live platform and system events surfaced in one place"
      eyebrow="Monitoring"
    >
      <section className="manage-content">
        <div className="recent-activity-page">
          <div className="recent-activity-toolbar">
            <div className="recent-activity-toolbar__top">
              <div className="recent-activity-search">
                <Search size={16} className="recent-activity-search__icon" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      if (searchQuery) {
                        setSearchQuery("");
                      } else {
                        searchInputRef.current?.blur();
                      }
                    }
                  }}
                  placeholder="Search by action, actor, or role..."
                  aria-label="Search recent activity"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    className="recent-activity-search__clear"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                ) : (
                  <kbd className="recent-activity-search__kbd" aria-hidden="true">
                    /
                  </kbd>
                )}
              </div>

              <button
                type="button"
                className="recent-activity-refresh"
                onClick={() => loadRecentActivities("refresh")}
                disabled={isRefreshing}
              >
                <RefreshCw
                  size={15}
                  className={isRefreshing ? "recent-activity-spin" : ""}
                  aria-hidden="true"
                />
                <span>{isRefreshing ? "Refreshing" : "Refresh"}</span>
              </button>
            </div>

            <div
              className="recent-activity-filter-list"
              role="tablist"
              aria-label="Filter events by category"
            >
              {FILTERS.map((filter) => {
                const isActive = selectedFilter === filter.key;
                return (
                  <button
                    key={filter.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`recent-activity-tab ${isActive ? "is-active" : ""}`}
                    onClick={() => setSelectedFilter(filter.key)}
                  >
                    <span className="recent-activity-tab__label">{filter.label}</span>
                    <span className="recent-activity-tab__count">{summary[filter.key]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div className="recent-activity-alert" role="alert">
              <div className="recent-activity-alert__body">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                className="recent-activity-alert__retry"
                onClick={() => loadRecentActivities("refresh")}
                disabled={isRefreshing}
              >
                Retry
              </button>
            </div>
          )}

          <div
            className={`recent-activity-ledger ${isRefreshing ? "is-refreshing" : ""}`}
            aria-busy={isRefreshing}
          >
            {isRefreshing && <div className="recent-activity-ledger__progress" aria-hidden="true" />}

            {filteredActivities.length > 0 && (
              <div
                className="recent-activity-ratio"
                title={`System ${filteredRatio.systemPct}% · Activity ${filteredRatio.activityPct}%`}
                aria-hidden="true"
              >
                <span
                  className="recent-activity-ratio__system"
                  style={{ width: `${filteredRatio.systemPct}%` }}
                />
                <span
                  className="recent-activity-ratio__activity"
                  style={{ width: `${filteredRatio.activityPct}%` }}
                />
              </div>
            )}

            {filteredActivities.length === 0 ? (
              <div className="recent-activity-empty">
                <div className="recent-activity-empty__icon" aria-hidden="true">
                  <Activity size={22} />
                </div>
                <h3>
                  {hasActiveFilters
                    ? "No matching activity found"
                    : "No recent activity recorded yet"}
                </h3>
                <p>
                  {hasActiveFilters
                    ? "Try adjusting your search query or switching back to all events."
                    : "Platform, admin, organization, and member events will appear here as they happen."}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="recent-activity-empty__reset"
                    onClick={() => {
                      setSelectedFilter("all");
                      setSearchQuery("");
                    }}
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              groupedActivities.map((group) => (
                <div key={group.label} className="recent-activity-group">
                  <div className="recent-activity-group__header">
                    <span>{group.label}</span>
                  </div>

                  <div className="recent-activity-group__rows">
                    {group.items.map((activity) => {
                      const fullDate = formatFullTimestamp(activity.rawDate);
                      const clockTime = formatClockTime(activity.rawDate);
                      const isExpanded = expandedId === activity.id;

                      return (
                        <article
                          key={activity.id}
                          className={`recent-activity-row ${isExpanded ? "is-expanded" : ""}`}
                        >
                          <button
                            type="button"
                            className="recent-activity-row__trigger"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpandedId((current) =>
                                current === activity.id ? null : activity.id,
                              )
                            }
                          >
                            <div className="recent-activity-row__main">
                              <div className="recent-activity-row__badge">
                                <RoleIcon role={activity.role} source={activity.source} />
                              </div>

                              <div className="recent-activity-row__copy">
                                <h3>{activity.title}</h3>
                                <p>
                                  <span className="recent-activity-row__actor">
                                    {activity.actor}
                                  </span>
                                  <span className="recent-activity-row__sep" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="recent-activity-row__role">{activity.role}</span>
                                </p>
                              </div>
                            </div>

                            <div className="recent-activity-row__meta">
                              <span
                                className={`recent-activity-pill recent-activity-pill--${activity.source}`}
                              >
                                {activity.source === "system" ? "System" : "Activity"}
                              </span>
                              <time
                                className="recent-activity-time"
                                dateTime={activity.rawDate ?? undefined}
                                title={fullDate}
                              >
                                <Clock size={12} aria-hidden="true" />
                                <span>{activity.timestamp}</span>
                                {clockTime && (
                                  <span className="recent-activity-time__clock">{clockTime}</span>
                                )}
                              </time>
                              <ChevronDown
                                size={15}
                                className="recent-activity-row__chevron"
                                aria-hidden="true"
                              />
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="recent-activity-row__detail">
                              <dl className="recent-activity-detail-grid">
                                <div>
                                  <dt>Event</dt>
                                  <dd>{activity.title}</dd>
                                </div>
                                <div>
                                  <dt>Actor</dt>
                                  <dd>
                                    {activity.actor} ({activity.role})
                                  </dd>
                                </div>
                                <div>
                                  <dt>Recorded</dt>
                                  <dd>{fullDate ?? activity.timestamp}</dd>
                                </div>
                                <div>
                                  <dt>Event ID</dt>
                                  <dd className="recent-activity-detail-id">
                                    <code>{activity.id}</code>
                                    <button
                                      type="button"
                                      className="recent-activity-copy-btn"
                                      onClick={() => handleCopyId(activity.id)}
                                      aria-label="Copy event ID"
                                    >
                                      {copiedId === activity.id ? (
                                        <>
                                          <Check size={12} aria-hidden="true" />
                                          <span>Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy size={12} aria-hidden="true" />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                  </dd>
                                </div>
                              </dl>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {totalItems > 0 && (
            <nav className="pagination" role="navigation" aria-label="Recent activity pagination">
              <span className="pagination__summary">
                Showing <strong>{(currentPage - 1) * pageSize + 1}</strong>–
                <strong>{Math.min(currentPage * pageSize, totalItems)}</strong> of{" "}
                <strong>{totalItems}</strong> records (Page <strong>{currentPage}</strong> of{" "}
                <strong>{totalPages}</strong>)
              </span>

              <button
                type="button"
                className="pagination__nav"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
              >
                <ChevronLeft size={15} aria-hidden="true" />
                <span>Prev</span>
              </button>

              <ul className="pagination__list">
                {paginationItems.map((item) => {
                  if (typeof item === "string") {
                    return (
                      <li
                        key={item}
                        className="pagination__item pagination__item--dots"
                        aria-hidden="true"
                      >
                        …
                      </li>
                    );
                  }

                  return (
                    <li key={item} className="pagination__item">
                      <button
                        type="button"
                        className={`pagination__link ${
                          item === currentPage ? "pagination__link--active" : ""
                        }`}
                        onClick={() => setCurrentPage(item)}
                        aria-current={item === currentPage ? "page" : undefined}
                      >
                        {item}
                      </button>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                className="pagination__nav"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={currentPage === totalPages}
                aria-label="Next page"
              >
                <span>Next</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>

              <label className="pagination__limit">
                Per page
                <select
                  value={pageSize}
                  onChange={(event) => setPageSize(Number(event.target.value))}
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </label>
            </nav>
          )}
        </div>
      </section>
    </AdminSidebarLayout>
  );
}
