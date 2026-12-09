"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Ellipsis, Eye, EyeOff, Globe, Trash2 } from "lucide-react";
import type { Chapter } from "../types";

type ChapterActionsProps = {
  chapter: Chapter;
  onEdit?: (chapter: Chapter) => void;
  onViewOfficers?: (chapter: Chapter) => void;
  onTogglePublish?: (chapter: Chapter) => void;
  onDelete?: (chapter: Chapter) => void;
};

export default function ChapterActions({
  chapter,
  onEdit,
  onViewOfficers,
  onTogglePublish,
  onDelete,
}: ChapterActionsProps) {
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusLastItem = useRef(false);
  const [open, setOpen] = useState(false);
  const isPublished = chapter.status === "published";
  const PublicationIcon = isPublished ? EyeOff : Globe;

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!open || !trigger || !menu) return;

    const positionMenu = () => {
      const anchor = trigger.getBoundingClientRect();
      const margin = 8;
      const gap = 6;
      const below = window.innerHeight - anchor.bottom - gap - margin;
      const above = anchor.top - gap - margin;
      const openAbove = below < menu.scrollHeight && above > below;
      menu.style.maxHeight = `${Math.max(0, openAbove ? above : below)}px`;
      menu.style.top = `${openAbove ? Math.max(margin, anchor.top - menu.offsetHeight - gap) : anchor.bottom + gap}px`;
      const menuWidth = menu.offsetWidth;
      const left = Math.max(margin, Math.min(anchor.right - menuWidth, window.innerWidth - menuWidth - margin));
      menu.style.left = `${left}px`;
    };

    function closeOnOutsidePress(event: PointerEvent) {
      const target = event.target as Node;
      if (!menu?.contains(target) && !trigger?.contains(target)) setOpen(false);
    }

    positionMenu();
    const items = menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    items[focusLastItem.current ? items.length - 1 : 0]?.focus();
    document.addEventListener("pointerdown", closeOnOutsidePress);
    window.addEventListener("scroll", positionMenu, true);
    window.addEventListener("resize", positionMenu);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      window.removeEventListener("scroll", positionMenu, true);
      window.removeEventListener("resize", positionMenu);
    };
  }, [open]);

  function closeMenu() {
    triggerRef.current?.focus({ preventScroll: true });
    setOpen(false);
  }

  return (
    <div className="chapters-row-actions">
      {onEdit && (
        <button
          type="button"
          className="chapters-row-action chapters-row-action--manage"
          onClick={() => onEdit(chapter)}
          aria-label={`Manage ${chapter.name}`}
        >
          Manage
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      )}
      {(onViewOfficers || onTogglePublish || onDelete) && (
        <button
          ref={triggerRef}
          type="button"
          className="chapters-row-action chapters-row-action--more"
          aria-label={`More actions for ${chapter.name}`}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={() => {
            if (open) closeMenu();
            else {
              focusLastItem.current = false;
              setOpen(true);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              focusLastItem.current = event.key === "ArrowUp";
              setOpen(true);
            }
          }}
        >
          <Ellipsis size={18} aria-hidden="true" />
        </button>
      )}
      {open && createPortal(
        <div
          id={menuId}
          ref={menuRef}
          className="chapters-card__dropdown chapters-actions-menu"
          role="menu"
          aria-label={`Actions for ${chapter.name}`}
          onKeyDown={(event) => {
            if (event.key === "Escape" || event.key === "Tab") {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
              }
              closeMenu();
              return;
            }
            if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const items = Array.from(event.currentTarget.querySelectorAll("button"));
            const index = items.indexOf(document.activeElement as HTMLButtonElement);
            const next = {
              ArrowDown: (index + 1) % items.length,
              ArrowUp: (index - 1 + items.length) % items.length,
              Home: 0,
              End: items.length - 1,
            }[event.key];
            if (next !== undefined) items[next]?.focus();
          }}
        >
          {onViewOfficers && (
            <button type="button" role="menuitem" tabIndex={-1} className="chapters-card__dropdown-item" onClick={() => {
              closeMenu();
              onViewOfficers(chapter);
            }}>
              <Eye size={16} aria-hidden="true" />
              View officers
            </button>
          )}
          {onTogglePublish && (
            <button type="button" role="menuitem" tabIndex={-1} className="chapters-card__dropdown-item" onClick={() => {
              closeMenu();
              onTogglePublish(chapter);
            }}>
              <PublicationIcon size={16} aria-hidden="true" />
              {isPublished ? "Unpublish" : "Publish"}
            </button>
          )}
          {onDelete && (
            <button type="button" role="menuitem" tabIndex={-1} className="chapters-card__dropdown-item chapters-card__dropdown-item--danger" onClick={() => {
              closeMenu();
              onDelete(chapter);
            }}>
              <Trash2 size={16} aria-hidden="true" />
              Delete
            </button>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
