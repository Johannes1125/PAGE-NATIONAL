import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Archive, X } from "lucide-react";
import { gooeyToast } from "goey-toast";
import { api } from "../../../lib/api-client";
import styles from "./history.module.css";

export const PROGRAM_TYPES = ["Initiative", "Conference", "Seminar", "Convention", "Other"] as const;

export interface Milestone {
  id: string;
  title: string;
  yearStart: number;
  programType: typeof PROGRAM_TYPES[number];
  description: string;
}

export type DialogAction =
  | { mode: "create"; record?: never }
  | { mode: "edit" | "archive"; record: Milestone };

interface DialogProps {
  action: DialogAction;
  onClose: () => void;
  onSaved: (milestone: Milestone) => void;
}

interface SaveResponse {
  success: boolean;
  data: Milestone;
  message?: string;
}

const currentYear = new Date().getFullYear();
const labels = { create: "Add milestone", edit: "Save changes", archive: "Archive milestone" };

export function MilestoneDialog({ action, onClose, onSaved }: DialogProps) {
  const { mode, record } = action;
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const archiving = mode === "archive";

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector<HTMLElement>(archiving ? "#modal-cancel-btn" : "#modal-title")?.focus();
    return () => element.close();
  }, [archiving]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const payload = {
      title: String(fields.get("title") ?? "").trim(),
      yearStart: Number(fields.get("yearStart")),
      programType: fields.get("programType"),
      description: String(fields.get("description") ?? "").trim(),
    };

    if (!archiving && (!payload.title || payload.description.length < 10)) {
      setError(!payload.title ? "Enter a title." : "Enter at least 10 characters for the description.");
      form.querySelector<HTMLElement>(!payload.title ? "#modal-title" : "#modal-description")?.focus();
      return;
    }

    setSaving(true);
    setError("");
    try {
      const result = mode === "create"
        ? await api.post<SaveResponse>("/historical-records", payload)
        : await api.patch<SaveResponse>(`/historical-records/${record.id}${archiving ? "/archive" : ""}`, archiving ? {} : payload);
      if (!result.success) throw new Error(result.message);
      gooeyToast.success(archiving ? "Milestone archived" : mode === "create" ? "Milestone added" : "Changes saved");
      onSaved(result.data);
    } catch (reason) {
      setError(reason instanceof Error && reason.message ? reason.message : "Couldn’t save the change. Please try again.");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog} className={styles.dialog} aria-labelledby="milestone-dialog-title"
      onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}
      onClick={event => { if (!saving && event.target === event.currentTarget) onClose(); }}
    >
      <form onSubmit={submit} onInput={() => setError("")}>
        <header>
          <h2 id="milestone-dialog-title">
            {archiving ? "Archive milestone?" : mode === "create" ? "Add milestone" : "Edit milestone"}
          </h2>
          <button type="button" aria-label="Close" onClick={onClose} disabled={saving}><X size={20} /></button>
        </header>
        {archiving ? (
          <div className={styles.confirm}>
            <strong>{record.yearStart} · {record.title}</strong>
            <p>This milestone will leave the public timeline. You can restore it from System Archives.</p>
          </div>
        ) : (
          <fieldset disabled={saving} className={styles.fields}>
            <label>Title
              <input id="modal-title" name="title" required maxLength={255}
                defaultValue={record?.title} placeholder="e.g. First national convention" />
            </label>
            <label>Year
              <select id="modal-year" name="yearStart" required defaultValue={record?.yearStart ?? ""}>
                <option value="" disabled>Select year</option>
                {Array.from({ length: currentYear - 1899 }, (_, i) => <option key={i}>{currentYear - i}</option>)}
              </select>
            </label>
            <label>Program type
              <select id="modal-program-type" name="programType" required defaultValue={record?.programType}>
                {PROGRAM_TYPES.map(type => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label>Description
              <textarea id="modal-description" name="description" required rows={5} minLength={10}
                defaultValue={record?.description} aria-describedby="description-help" />
              <span id="description-help">At least 10 characters</span>
            </label>
          </fieldset>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <footer>
          <button id="modal-cancel-btn" type="button" className={styles.secondary} disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button id={archiving ? "confirm-delete-btn" : "modal-submit-btn"} type="submit"
            className={archiving ? styles.archive : styles.primary} disabled={saving}>
            {archiving && <Archive size={16} />}
            {saving ? (archiving ? "Archiving…" : "Saving…") : labels[mode]}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
