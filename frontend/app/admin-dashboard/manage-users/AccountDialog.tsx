"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { History, Shield, X } from "lucide-react";
import { api } from "../../lib/api-client";
import { adminDate } from "../admin-dates";

export type ManagedUser = {
  id: string | number;
  name: string;
  email: string;
  role: string;
  university: string | null;
  position: string | null;
  created_at: string | null;
  status: "active" | "inactive";
  isCurrentUser?: boolean;
};

type Activity = {
  id: string | number;
  timestamp: string | null;
  action: string;
  actor: string;
};

const titles = {
  actions: "Manage account",
  role: "Edit role",
  history: "Account history",
  deactivate: "Deactivate account?",
  reactivate: "Reactivate account?",
};

function AccountHistory({ id }: { id: ManagedUser["id"] }) {
  const [events, setEvents] = useState<Activity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    api.get<{ activities: Activity[] }>(`/admin/users/${id}/activities`).then(
      ({ activities }) => { if (active) setEvents(activities); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [id, attempt]);

  if (failed) return (
    <div role="alert">
      Couldn’t load history. <button className="manage-account-btn" onClick={() => {
        setFailed(false);
        setAttempt(current => current + 1);
      }}>Retry</button>
    </div>
  );
  if (!events) return <p role="status">Loading history…</p>;
  if (!events.length) return <p>No activity recorded for this account.</p>;
  return (
    <ul className="manage-history" tabIndex={0} aria-label="Activity and access changes">
      {events.map(event => (
        <li key={event.id}>
          <p>{event.action}</p>
          <span>{event.actor} · {adminDate(event.timestamp, true)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function AccountDialog({ user, onClose, onRefresh, onSaved }: {
  user: ManagedUser;
  onClose: () => void;
  onRefresh: () => void;
  onSaved: (updated: ManagedUser) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<keyof typeof titles>("actions");
  const [role, setRole] = useState(user.role);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<"changed" | "failed" | null>(null);
  const active = user.status === "active";

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useLayoutEffect(() => {
    heading.current?.focus();
  }, [view]);

  function back() {
    if (saving) return;
    if (view === "actions") return onClose();
    setView("actions");
    setError(null);
    setRole(user.role);
  }

  async function save() {
    if (saving || user.isCurrentUser || view === "actions" || view === "history") return;
    setSaving(true);
    setError(null);
    try {
      const result = await api.patch<{ user: ManagedUser }>(`/admin/users/${user.id}`, {
        expectedRole: user.role,
        expectedStatus: user.status,
        ...(view === "role" ? { role } : { status: active ? "inactive" : "active" }),
      });
      onSaved(result.user);
    } catch (err) {
      setError(err instanceof Error && "status" in err && err.status === 409 ? "changed" : "failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      className="manage-edit-modal admin-records"
      ref={dialog}
      aria-labelledby="account-title"
      aria-describedby="account-subject"
      onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}
    >
      <div className="manage-edit-modal__header">
        <div>
          <h2 ref={heading} id="account-title" tabIndex={-1}>{titles[view]}</h2>
          <p id="account-subject" className="manage-edit-modal__subtitle">
            <strong>{user.name}</strong> · {user.email}<br />
            {user.role} · {user.status}
          </p>
        </div>
        <button type="button" className="manage-close-btn" disabled={saving} onClick={onClose} aria-label="Close account dialog">
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="manage-form">
        {view === "actions" ? (
          <>
            <button className="manage-option" onClick={() => setView("history")}>
              <History size={17} aria-hidden="true" /> View history
            </button>
            {user.isCurrentUser ? (
              <p>Another administrator can change your own role or access.</p>
            ) : (
              <>
                <button className="manage-option" onClick={() => setView("role")}>
                  <Shield size={17} aria-hidden="true" /> Edit role
                </button>
                <div className="manage-access">
                  <button className={active ? "manage-option manage-option--danger" : "manage-option"}
                    onClick={() => setView(active ? "deactivate" : "reactivate")}>
                    {active ? "Deactivate account" : "Reactivate account"}
                  </button>
                </div>
              </>
            )}
          </>
        ) : view === "history" ? <AccountHistory id={user.id} /> : view === "role" ? (
          <>
            <label className="manage-field">
              <span>New role</span>
              <select value={role} disabled={saving} onChange={event => setRole(event.target.value)}>
                <option value="organization">Organization</option>
                <option value="member">Member</option>
                <option value="reviewer">Reviewer</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            {role !== user.role && (
              <p role="status">
                Changing the role from <strong>{user.role}</strong> to <strong>{role}</strong> replaces this account’s permissions immediately.
                {role === "admin" && " This grants administrator access."}
                {!active && " The account stays inactive."}
              </p>
            )}
          </>
        ) : (
          <p>{active
            ? "This ends the current session and blocks sign-in. Records are kept. Choose Reactivate account in Manage to restore access."
            : `This restores sign-in with the ${user.role} role. The user must sign in again.`}
          </p>
        )}
        {error && <p role="alert">{error === "changed"
          ? "The account changed. Refresh the directory and review it again."
          : "Couldn’t confirm the change. Refresh the directory to check the account."}</p>}
        {view !== "actions" && (
          <div className="manage-edit-modal__actions">
            <button className="manage-btn manage-btn--secondary" disabled={saving} onClick={back}>
              {view === "history" ? "Back" : "Cancel"}
            </button>
            {error ? (
              <button className="manage-btn manage-btn--primary" onClick={onRefresh}>Refresh directory</button>
            ) : view !== "history" && (
              <button className={`manage-btn manage-btn--${view === "deactivate" ? "danger" : "primary"}`}
                disabled={saving || (view === "role" && role === user.role)} onClick={save}>
                {saving ? "Saving…" : view === "role" ? "Change role" : active ? "Deactivate" : "Reactivate"}
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
