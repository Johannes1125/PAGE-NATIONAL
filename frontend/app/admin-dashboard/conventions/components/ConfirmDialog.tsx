"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  icon?: ReactNode;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  icon,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Focus the cancel button when opened
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    cancelRef.current?.focus();
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus(); };
  }, [open]);

  // Handle Escape
  useEffect(() => {
    if (!open) return;
    if (busy) dialogRef.current?.focus();
    else if (document.activeElement === dialogRef.current) cancelRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
      if (e.key !== "Tab") return;
      if (busy) {
        e.preventDefault();
        return;
      }
      const first = e.shiftKey ? confirmRef.current : cancelRef.current;
      const last = e.shiftKey ? cancelRef.current : confirmRef.current;
      if (document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const isPrimary = variant === "primary";

  return (
    <div
      className="conv-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
      aria-busy={busy}
      tabIndex={-1}
      ref={dialogRef}
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="conv-modal conv-confirm">
        <div
          className="conv-confirm__icon"
          style={
            isPrimary
              ? { background: "#e8f1fb", color: "#1e538e" }
              : { background: "#ffe4e9", color: "#e11d48" }
          }
        >
          {icon || <AlertTriangle size={28} strokeWidth={2} />}
        </div>

        <h2 id="confirm-dialog-title" className="conv-confirm__title">
          {title}
        </h2>

        <p id="confirm-dialog-description" className="conv-confirm__message">{message}</p>

        <div className="conv-confirm__actions">
          <button
            ref={cancelRef}
            type="button"
            className="conv-btn conv-btn--secondary"
            onClick={onCancel}
            disabled={busy}
            style={{ minHeight: "48px", padding: "0 28px" }}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={`conv-btn ${isPrimary ? "conv-btn--primary" : "conv-btn--danger"}`}
            onClick={onConfirm}
            disabled={busy}
            style={{ minHeight: "48px", padding: "0 28px" }}
          >
            {busy ? "Saving…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
