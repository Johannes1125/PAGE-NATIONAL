"use client";

import { useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import styles from "./ArchiveFolderShelf.module.css";

type Folder<Key extends string> = {
  key: Key;
  label: string;
  icon: LucideIcon;
  count: number | null;
};

type Props<Key extends string> = {
  folders: Folder<Key>[];
  selected: Key;
  onSelect: (key: Key) => void;
  label: string;
  unit: "record" | "document";
};

export default function ArchiveFolderShelf<Key extends string>({ folders, selected, onSelect, label, unit }: Props<Key>) {
  const shelfRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const shelf = shelfRef.current;
    const folder = selectedRef.current;
    if (!shelf || !folder) return;
    const bounds = shelf.getBoundingClientRect();
    const active = folder.getBoundingClientRect();
    if (active.left < bounds.left || active.right > bounds.right) {
      shelf.scrollLeft += active.left - bounds.left - (bounds.width - active.width) / 2;
    }
  }, [selected]);

  return (
    <div className={styles.shelf} ref={shelfRef} role="group" aria-label={label}>
      {folders.map(({ key, label: name, icon: Icon, count }) => (
        <button key={key} type="button" ref={selected === key ? selectedRef : undefined}
          aria-pressed={selected === key} onClick={() => onSelect(key)}
          aria-label={count === null ? `${name}, count unavailable` : `${name}, ${count} ${unit}${count === 1 ? "" : "s"}`}>
          <span className={styles.back} aria-hidden="true" />
          <span className={styles.paper} aria-hidden="true" />
          <span className={styles.cover}>
            <span className={styles.symbol}><Icon size={21} strokeWidth={1.6} aria-hidden="true" /><span className={styles.count}>{count ?? "—"}</span></span>
            <span className={styles.label}>{name}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
