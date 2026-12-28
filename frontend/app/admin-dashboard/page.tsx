"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowRight, Building2, ChevronRight, ClipboardList, FileText,
  Newspaper, Plus, RefreshCw, ShieldCheck, Users, type LucideIcon,
} from "lucide-react";
import { api } from "../lib/api-client";
import { adminDate, eventTimestamp } from "./admin-dates";
import { getPostStatusLabel } from "./audit-log/post-directory";
import AdminSidebarLayout from "./components/AdminSidebarLayout";
import AdminTypewriterLoader from "../lib/admin-loader/AdminTypewriterLoader";
import ChartCard from "./components/ChartCard";
import ActivityHeatMap from "./components/ActivityHeatMap";
import styles from "./Overview.module.css";

type PeriodFilter = "day" | "month" | "year";

type CategoryItem = { name: string; count: number };
type StatusItem = { name: string; count: number };
type RoleItem = { role: string; count: number };
type TopUser = {
  userId: string;
  name: string;
  role: string;
  email: string;
  activityCount: number;
};
type SecurityEvent = {
  id: string;
  action: string;
  ip: string;
  user: string;
  time: string;
};

type PeriodTrends = {
  daily: { day: string; count: number }[];
  monthly: { month: string; year: number; count: number }[];
  yearly: { year: string; count: number }[];
};

type MembershipStats = { refreshedAt: string; pending: number; approved: number; rejected: number; total: number };

type DashboardMetricsResponse = {
  success: boolean;
  metrics: {
    totalUsers: number;
    totalOrgs: number;
    totalAdmins: number;
    totalMembers: number;
    pendingPosts: number;
    publishedPosts: number;
  };
  recentActivities?: { id: string; action: string; userName: string; role: string; rawDate: string | null; timestamp: string }[];
  contentAnalytics: {
    categoryBreakdown: CategoryItem[];
    statusBreakdown: StatusItem[];
    periodTrends: PeriodTrends;
  };
  userActivityAnalytics: {
    activeSessions: number;
    totalSessions: number;
    heatMapData: number[][];
    topActiveUsers: TopUser[];
    totalActivitiesLast7Days: number;
  };
  userGrowthAnalytics: {
    roleDistribution: RoleItem[];
    membershipStats: MembershipStats | null;
    totalNewUsersLast30Days: number;
    periodTrends: PeriodTrends;
  };
  systemAnalytics: {
    securityScore: number;
    deactivatedUsers: number;
    failedLoginsLast7Days: number;
    uniqueIPsLast7Days: number;
    recentSecurityEvents: SecurityEvent[];
  };
};

const periods = { day: "7 days", month: "6 months", year: "4 years" } as const;
const number = new Intl.NumberFormat("en-PH");
const format = (value: number) => number.format(value);
const capitalize = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

function points(trends: PeriodTrends, period: PeriodFilter) {
  if (period === "day") return trends.daily.map(d => ({ label: d.day, value: d.count }));
  if (period === "year") return trends.yearly.map(y => ({ label: y.year, value: y.count }));
  return trends.monthly.map(m => ({ label: m.month + " " + m.year, value: m.count }));
}

function QueueLink({ href, title, description, count, icon: Icon }: {
  href: string; title: string; description: string; count?: number; icon: LucideIcon;
}) {
  return (
    <Link href={href} className={styles.queueRow}>
      <span className={styles.queueIcon}><Icon aria-hidden size={22} /></span>
      <span>
        <strong>{title}</strong>
        <small>{count === undefined ? "Count unavailable" : description}</small>
      </span>
      <b>{count === undefined ? "—" : format(count)}</b>
      <ChevronRight size={20} aria-hidden />
    </Link>
  );
}

function Applications({ stats }: { stats: MembershipStats | null }) {
  if (!stats) return (
    <section className={styles.panel}>
      <h2>Application status</h2>
      <p role="status">Application counts are unavailable. Refresh the dashboard to try again.</p>
    </section>
  );
  const segments = [
    { label: "Pending", count: stats.pending, color: "#3268b0" },
    { label: "Approved", count: stats.approved, color: "#199681" },
    { label: "Rejected", count: stats.rejected, color: "#c85755" },
  ];
  let offset = 0;
  const slices = segments.filter(s => s.count).map(segment => {
    const start = offset;
    offset += segment.count / stats.total * 100;
    return `${segment.color} ${start}% ${offset}%`;
  });
  return (
    <section className={styles.panel}>
      <h2>Application status</h2>
      <p>All time, excluding drafts</p>
      <div className={styles.applicationBody}>
        <div className={styles.ring} style={{
          background: slices.length ? `conic-gradient(${slices.join(", ")})` : "var(--line)",
        }}>
          <div><b data-large={stats.total >= 10000}>{format(stats.total)}</b>Total</div>
        </div>
        <dl className={styles.legend}>
          {segments.map(({ label, count, color }) => (
            <div key={label}>
              <dt><i style={{ backgroundColor: color }} />{label}</dt>
              <dd>{format(count)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Breakdown({ title, items }: { title: string; items: { name: string; count: number }[] }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return (
    <section>
      <h3>{title}</h3>
      {!total ? <p>No records yet.</p> : (
        <ul className={styles.breakdown}>
          {items.map(({ name, count }) => (
            <li key={name}>
              <span>{capitalize(name)}</span>
              <b>{format(count)}</b>
              <div aria-hidden className={styles.track}><span style={{width: count / total * 100 + "%"}} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Overview({ data }: { data: DashboardMetricsResponse }) {
  const [period, setPeriod] = useState<PeriodFilter>("month");
  const { metrics, recentActivities, contentAnalytics: content, userGrowthAnalytics: growth,
    userActivityAnalytics: activity, systemAnalytics: system } = data;
  const apps = growth.membershipStats;
  const pending = apps ? apps.pending + metrics.pendingPosts : null;
  const totals = [
    { label: "Registered users", value: metrics.totalUsers, icon: Users },
    { label: "Organizations", value: metrics.totalOrgs, icon: Building2 },
    { label: "Published posts", value: metrics.publishedPosts, icon: Newspaper },
    { label: "Active users", scope: "30 min", value: activity.activeSessions, icon: Activity },
    { label: "Security score", value: system.securityScore, icon: ShieldCheck, suffix: " / 100" },
  ];
  const roles = growth.roleDistribution.map(({ role, count }) => ({ name: role, count }));
  const otherRoles = metrics.totalUsers - roles.reduce((sum, role) => sum + role.count, 0);
  if (otherRoles > 0) roles.push({ name: "Other roles", count: otherRoles });
  const periodHint = "Last " + periods[period];

  return (
    <>
      <div className={styles.grid}>
        <section className={styles.queue}>
          <div className={styles.heading}>
            <h2>Review queue</h2>
            {pending !== null && (
              <span className={styles.pending} data-empty={pending === 0}>
                {pending ? `${format(pending)} pending` : "All caught up"}
              </span>
            )}
          </div>
          <QueueLink title="Membership applications" description="Submitted or under review"
            count={apps?.pending} icon={ClipboardList} href="/admin-dashboard/membership-applications" />
          <QueueLink title="Approve posts" description="Awaiting approval"
            count={metrics.pendingPosts} icon={FileText} href="/admin-dashboard/approve-post" />
        </section>

        <Applications stats={apps} />

        <section className={styles.panel}>
          <div className={styles.heading}>
            <h2>Recent activity</h2>
            <Link className={styles.link} href="/admin-dashboard/recent-activity">View all <ArrowRight size={16} aria-hidden /></Link>
          </div>
          {!recentActivities?.length ? <p>No activity recorded yet.</p> : (
            <ol className={styles.feed}>
              {recentActivities.slice(0, 5).map(event => (
                <li key={event.id}>
                  <span className={styles.avatar} aria-hidden>{Array.from(event.userName.trim())[0]?.toUpperCase() || "?"}</span>
                  <div>
                    <strong>{event.action}</strong>
                    <span>{event.userName} · {event.role}</span>
                  </div>
                  <time dateTime={event.rawDate ?? undefined} title={eventTimestamp(event.rawDate)}>
                    {adminDate(event.rawDate, true)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={styles.panel}>
          <h2>Platform totals</h2>
          <dl className={styles.totals}>
            {totals.map(({ label, icon: Icon, value, scope, suffix }) => (
              <div key={label}>
                <dt><Icon size={18} aria-hidden />{label}{scope && <small>{scope}</small>}</dt>
                <dd>{format(value)}{suffix && <small>{suffix}</small>}</dd>
              </div>
            ))}
          </dl>
          <div className={styles.shortcuts}>
            <Link className={styles.link} href="/admin-dashboard/manage-users">Manage users <ArrowRight size={16} aria-hidden /></Link>
            <Link className={styles.link} href="/admin-dashboard/audit-log">Post directory <ArrowRight size={16} aria-hidden /></Link>
          </div>
        </section>
      </div>

      <section className={styles.group}>
        <div className={styles.heading}>
          <h2>Growth trends</h2>
          <div className={styles.period} role="group" aria-label="Period for both charts">
            {(Object.keys(periods) as PeriodFilter[]).map(key => (
              <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}>{periods[key]}</button>
            ))}
          </div>
        </div>
        <div className={styles.pair}>
          <div className={styles.panel}>
            <ChartCard title="Post creation" unit="posts created (all statuses)" period={periodHint}
              data={points(content.periodTrends, period)} bars />
          </div>
          <div className={styles.panel}>
            <ChartCard title="User growth" unit="new accounts" period={periodHint} data={points(growth.periodTrends, period)} />
          </div>
        </div>
        <div className={styles.panel}>
          <h2>Posts and accounts</h2>
          <p>All time · {format(growth.totalNewUsersLast30Days)} new {growth.totalNewUsersLast30Days === 1 ? "account" : "accounts"} in the last 30 days</p>
          <div className={styles.distributions}>
            <Breakdown title="Post status" items={content.statusBreakdown.map(item => ({ ...item, name: getPostStatusLabel(item.name) }))} />
            <Breakdown title="Post categories" items={content.categoryBreakdown} />
            <Breakdown title="User roles" items={roles} />
          </div>
        </div>
      </section>

      <section className={styles.group}>
        <h2>Activity and security</h2>
        <section className={styles.panel}>
          <ActivityHeatMap data={activity.heatMapData} days={growth.periodTrends.daily.map(row => row.day)}
            total={activity.totalActivitiesLast7Days} />
        </section>
        <div className={styles.pair}>
          <section className={styles.panel}>
            <h3>Most active users</h3>
            <p>Actions in the last 30 days</p>
            <ol className={styles.list}>
              {activity.topActiveUsers.map(user => (
                <li key={user.userId}>
                  <div><strong>{user.name}</strong><span>{capitalize(user.role)}</span></div>
                  <b>{format(user.activityCount)}</b>
                </li>
              ))}
            </ol>
            {!activity.topActiveUsers.length && <p>No activity recorded in this period.</p>}
          </section>
          <section className={styles.panel}>
            <h3>Sign-ins and access</h3>
            <p>Active users recorded activity in the last 30 minutes. Open sessions aren’t tracked.</p>
            <dl className={styles.access}>
              <div><dt>Successful logins · All time</dt><dd>{format(activity.totalSessions)}</dd></div>
              <div><dt>Recorded failed logins · 7 days</dt><dd>{format(system.failedLoginsLast7Days)}</dd></div>
              <div><dt>Unique IPs · 7 days</dt><dd>{format(system.uniqueIPsLast7Days)}</dd></div>
              <div><dt>Security score</dt><dd>{system.securityScore} / 100</dd></div>
            </dl>
            <details className={styles.explanation}>
              <summary>How the score works</summary>
              <p>Start at 95. Each recorded failed login in the last 7 days costs 3 points, capped at 15.
                For 11–20 failures the deduction is 20, and above 20 it is 30.</p>
              <p>Each deactivated account costs 2 points, capped at 10. The current calculation includes {format(system.deactivatedUsers)}.
                The minimum score is 50.
                Only logged events count. Some failed attempts may be missing.</p>
            </details>
          </section>
        </div>
        <section className={styles.panel}>
          <div className={styles.heading}><h3>Security events</h3><span>Last 7 days</span></div>
          {!system.recentSecurityEvents.length ? <p>No matching events recorded.</p> : (
            <ul className={styles.list}>
              {system.recentSecurityEvents.map(event => (
                <li key={event.id}>
                  <div><strong>{event.action}</strong><span>{event.user} · {event.ip}</span></div>
                  <span>{event.time}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>
    </>
  );
}

export default function AdminDashboardPage() {
  const [snapshot, setSnapshot] = useState<{ data: DashboardMetricsResponse; updated: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let active = true;
    api.get<DashboardMetricsResponse>("/admin/metrics").then(data => {
      if (!active) return;
      if (!data?.success || !data.metrics || !data.systemAnalytics || !data.userActivityAnalytics ||
        !data.userGrowthAnalytics || !data.contentAnalytics) {
        throw new Error("Incomplete dashboard data");
      }
      setSnapshot({ data, updated: data.userGrowthAnalytics.membershipStats?.refreshedAt ?? new Date().toISOString() });
      setState("ready");
    }).catch(() => { if (active) setState("failed"); });
    return () => { active = false; };
  }, [attempt]);

  function refresh() {
    setState("loading");
    setAttempt(current => current + 1);
  }

  const actions = useMemo(() => (
    <div className={styles.actions}>
      <button type="button" aria-label="Refresh dashboard" title="Refresh dashboard"
        onClick={refresh} disabled={state === "loading"}>
        <RefreshCw size={17} aria-hidden /><span>Refresh</span>
      </button>
      <Link href="/admin-dashboard/create-new-post"><Plus size={19} aria-hidden />Create post</Link>
    </div>
  ), [state]);

  return (
    <AdminSidebarLayout pageClassName="admin-dashboard" mainClassName={`admin-main overview-main ${styles.main}`}
      title="Dashboard overview" headerActions={actions}
      subtitle={snapshot ? `Updated ${adminDate(snapshot.updated, true)}` : "PAGE National administration"}>
      {state === "loading" && !snapshot ? (
        <AdminTypewriterLoader label="Loading dashboard overview..." />
      ) : (
        <div className={styles.overview}>
          {state === "failed" && (
            <div className={styles.error} role="alert">
              <p>{snapshot ? "Refresh failed. Showing the last available data." : "Couldn’t load dashboard statistics."}</p>
              <button type="button" onClick={refresh}>Try again</button>
            </div>
          )}
          <span role="status" className="sr-only">
            {snapshot && (state === "loading" ? "Refreshing dashboard…" : state === "ready" ? "Dashboard updated" : "")}
          </span>
          {snapshot && <Overview data={snapshot.data} />}
        </div>
      )}
    </AdminSidebarLayout>
  );
}
