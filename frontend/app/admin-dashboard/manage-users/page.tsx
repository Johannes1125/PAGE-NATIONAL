"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import AccountDialog, { type ManagedUser } from "./AccountDialog";
import { adminDate } from "../admin-dates";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import { api } from "../../lib/api-client";
import { gooeyToast } from "goey-toast";
import "goey-toast/styles.css";
import "./manage-users.css";
import "../admin-dashboard.css";

export default function ManageUsersPage() {
  const [usersState, setUsersState] = useState<ManagedUser[]>([]);
  const [account, setAccount] = useState<ManagedUser | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const [isLoading, setIsLoading] = useState(true);
  const [page, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    let active = true;
    api.get<{ users: ManagedUser[] }>("/admin/users").then(
      ({ users }) => {
        if (active) setUsersState(users);
      },
      () => { if (active) setLoadError(true); },
    ).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [loadAttempt]);

  function reloadUsers() {
    setAccount(null);
    setLoadError(false);
    setIsLoading(true);
    setLoadAttempt(attempt => attempt + 1);
  }

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return usersState.filter((user) => {
      const matchesQuery =
        query.length === 0 ||
        user.email.toLowerCase().includes(query) ||
        user.name.toLowerCase().includes(query) ||
        user.university?.toLowerCase().includes(query) ||
        user.position?.toLowerCase().includes(query);
      const matchesRole = roleFilter === "all" || user.role.toLowerCase() === roleFilter.toLowerCase();
      return matchesQuery && matchesRole;
    });
  }, [roleFilter, searchQuery, usersState]);

  const totalItems = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  const currentPage = Math.min(page, totalPages);

  const paginationItems = useMemo<(number | string)[]>(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = Array.from(new Set([1, currentPage, totalPages])).sort((a, b) => a - b);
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

  const pagedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, currentPage, pageSize]);

  // Compute Stats for sidebar
  const stats = useMemo(() => {
    const total = usersState.length;
    const active = usersState.filter((u) => u.status === "active").length;
    const admins = usersState.filter((u) => u.role.toLowerCase() === "admin").length;
    const reviewers = usersState.filter((u) => u.role.toLowerCase() === "reviewer").length;
    const orgs = usersState.filter((u) => u.role.toLowerCase() === "organization").length;
    const members = usersState.filter((u) => u.role.toLowerCase() === "member").length;

    return { total, active, admins, reviewers, orgs, members };
  }, [usersState]);

  if (isLoading || loadError) {
    return (
      <AdminSidebarLayout
        pageClassName="manage-page"
        mainClassName="manage-main"
        title="User Management"
        subtitle="Manage general users and organization members"
      >
        {loadError ? (
          <div className="manage-content" role="alert">
            Couldn’t load the directory. <button className="manage-btn manage-btn--secondary" onClick={reloadUsers}>Try again</button>
          </div>
        ) : <AdminTypewriterLoader label="Loading user directory..." />}
      </AdminSidebarLayout>
    );
  }

  return (
    <AdminSidebarLayout
      pageClassName="manage-page"
      mainClassName="manage-main"
      title="User Management"
      subtitle="Manage general users and organization members"
    >
      <>
        <section className="manage-content admin-records">
          <section className="manage-layout">
            <article className="manage-card">
              <div className="manage-card__section-title">
                <span className="manage-eyebrow">User Management</span>
                <h2>Member Directory</h2>
                <p>Search, filter, and manage every registered account on the platform.</p>
              </div>

              <div className="manage-toolbar">
                <label className="manage-search">
                  <span className="sr-only">Search users</span>
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Search users…"
                    value={searchQuery}
                    onChange={(event) => { setSearchQuery(event.target.value); setCurrentPage(1); }}
                  />
                </label>

                <select
                  className="manage-role-filter"
                  value={roleFilter}
                  aria-label="Role filter"
                  onChange={(event) => { setRoleFilter(event.target.value); setCurrentPage(1); }}
                >
                  <option value="all">All Roles</option>
                  <option value="organization">Organization</option>
                  <option value="member">Member</option>
                  <option value="reviewer">Reviewer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="manage-table-wrap">
                <table className="manage-table" role="table" aria-label="Member Directory">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">User</th>
                      <th scope="col" role="columnheader">Role</th>
                      <th scope="col" role="columnheader">University</th>
                      <th scope="col" role="columnheader">Position</th>
                      <th scope="col" role="columnheader">Join Date</th>
                      <th scope="col" role="columnheader">Status</th>
                      <th scope="col" role="columnheader">Actions</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {pagedUsers.map((user) => (
                      <tr key={user.id} role="row" className={account?.id === user.id ? "manage-row-selected" : ""}>
                        <th scope="row" role="rowheader" data-label="User">{user.name}</th>
                        <td role="cell" data-label="Role">
                          <span className="manage-chip">{user.role.charAt(0).toUpperCase() + user.role.slice(1)}</span>
                        </td>
                        <td role="cell" data-label="University">{user.university || "—"}</td>
                        <td role="cell" data-label="Position">{user.position || "—"}</td>
                        <td role="cell" data-label="Join Date">{adminDate(user.created_at)}</td>
                        <td role="cell" data-label="Status">
                          <span className={`manage-status manage-status--${user.status}`}>{user.status}</span>
                        </td>
                        <td role="cell" className="manage-actions-cell">
                          <button
                            type="button"
                            className="manage-account-btn"
                            aria-haspopup="dialog"
                            aria-label={`Manage ${user.name} (${user.email})`}
                            onClick={() => setAccount(user)}
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}

                    {filteredUsers.length === 0 && (
                      <tr role="row">
                        <td colSpan={7} role="cell" className="manage-empty-cell">No users match your filters.</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                <div className="manage-table-footer">
                  <div className="manage-table-footer__meta">
                    <div className="manage-page-size">
                      <span>Rows per page</span>
                      <select
                        className="manage-page-size__select"
                        value={pageSize}
                        onChange={(event) => {
                          setPageSize(Number(event.target.value));
                          setCurrentPage(1);
                        }}
                        aria-label="Rows per page"
                      >
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                    </div>

                    <p className="manage-table-footer__summary" aria-live="polite">
                      {totalItems === 0
                        ? "No users to display"
                        : `Showing ${(currentPage - 1) * pageSize + 1} - ${Math.min(currentPage * pageSize, totalItems)} of ${totalItems}`}
                    </p>
                  </div>

                  <nav className="pagination" role="navigation" aria-label="User list pagination">
                    <button
                      type="button"
                      className="pagination__nav"
                      onClick={() => setCurrentPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      aria-label="Previous page"
                    >
                      ‹
                    </button>

                    <ul className="pagination__list">
                      {paginationItems.map((item) => {
                        if (typeof item === "string") {
                          return (
                            <li key={item} className="pagination__item pagination__item--dots" aria-hidden="true">
                              …
                            </li>
                          );
                        }

                        return (
                          <li key={item} className="pagination__item">
                            <button
                              type="button"
                              className={`pagination__link ${item === currentPage ? "pagination__link--active" : ""}`}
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
                      onClick={() => setCurrentPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      aria-label="Next page"
                    >
                      ›
                    </button>
                  </nav>
                </div>
              </div>
            </article>

            <aside className="manage-side">
              <section className="manage-side-block">
                <span className="manage-eyebrow">Overview</span>
                <h3>Overview Statistics</h3>
                <div className="manage-stats-grid">
                  <div className="manage-stat-box">
                    <span>Total Accounts</span>
                    <strong>{stats.total}</strong>
                  </div>
                  <div className="manage-stat-box">
                    <span>Active Accounts</span>
                    <strong className="manage-stat-box__value--positive">{stats.active}</strong>
                  </div>
                </div>
              </section>

              <section className="manage-side-block">
                <span className="manage-eyebrow">Composition</span>
                <h3>Roles Breakdown</h3>
                <div className="manage-records">
                  <div className="manage-record-item">
                    <p>Administrators</p>
                    <span className="manage-record-item__value">{stats.admins}</span>
                  </div>
                  <div className="manage-record-item">
                    <p>Reviewer Committee</p>
                    <span className="manage-record-item__value">{stats.reviewers}</span>
                  </div>
                  <div className="manage-record-item">
                    <p>Institutional Orgs</p>
                    <span className="manage-record-item__value">{stats.orgs}</span>
                  </div>
                  <div className="manage-record-item">
                    <p>General Members</p>
                    <span className="manage-record-item__value">{stats.members}</span>
                  </div>
                </div>
              </section>

              <section className="manage-side-block manage-side-block--info">
                <span className="manage-eyebrow">Guide</span>
                <h3>Quick Admin Guide</h3>
                <p>Choose Manage to edit a role, review account history or change sign-in access.</p>
                <p>Join dates show when accounts were created. “Not recorded” means the account has no saved creation date.</p>
              </section>
            </aside>
          </section>
        </section>

        {account && (
          <AccountDialog
            user={account}
            onClose={() => setAccount(null)}
            onRefresh={reloadUsers}
            onSaved={(updated) => {
              setUsersState(current => current.map(user =>
                user.id === updated.id ? { ...user, ...updated } : user
              ));
              setAccount(null);
              gooeyToast.success(`Account updated for ${updated.name}.`);
            }}
          />
        )}
      </>
    </AdminSidebarLayout>
  );
}
