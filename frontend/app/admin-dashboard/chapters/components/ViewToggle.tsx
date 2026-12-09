"use client";

import { LayoutGrid, List } from "lucide-react";
import { useId } from "react";

type ViewToggleProps = {
  viewMode: "card" | "list";
  onChange: (mode: "card" | "list") => void;
};

const views = [
  { mode: "list", label: "List", icon: List },
  { mode: "card", label: "Cards", icon: LayoutGrid },
] as const;

export default function ViewToggle({ viewMode, onChange }: ViewToggleProps) {
  const name = useId();

  return (
    <div className="chapters-view-toggle" role="radiogroup" aria-label="Chapter view">
      {views.map(({ mode, label, icon: Icon }) => (
        <label key={mode} className="chapters-view-toggle__option">
          <input
            className="sr-only"
            type="radio"
            name={name}
            value={mode}
            checked={viewMode === mode}
            onChange={() => onChange(mode)}
          />
          <span className="chapters-view-toggle__btn">
            <Icon size={16} aria-hidden="true" />
            {label}
          </span>
        </label>
      ))}
    </div>
  );
}
