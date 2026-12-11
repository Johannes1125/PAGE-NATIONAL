"use client";

import { Building2, Plus, Search } from "lucide-react";

type EmptyStateProps = {
  onCreateChapter: () => void;
  hasFilters: boolean;
  hasResultsOnOtherPages: boolean;
  onClearFilters: () => void;
};

export default function EmptyState({
  onCreateChapter,
  hasFilters,
  hasResultsOnOtherPages,
  onClearFilters,
}: EmptyStateProps) {
  const Icon = hasFilters || hasResultsOnOtherPages ? Search : Building2;

  return (
    <div className="chapters-empty">
      <span className="chapters-empty__icon" aria-hidden="true"><Icon size={24} /></span>
      <h3 className="chapters-empty__title">
        {hasResultsOnOtherPages ? "No chapters on this page" : hasFilters ? "No matching chapters" : "No chapters yet"}
      </h3>
      <p className="chapters-empty__subtitle">
        {hasResultsOnOtherPages
          ? "Choose another page to see more chapters."
          : hasFilters
            ? "Try a different search or clear your filters."
            : "Create a regional chapter to start managing its profile and officers."}
      </p>

      {!hasResultsOnOtherPages && (hasFilters ? (
        <button type="button" onClick={onClearFilters} className="chapters-btn chapters-btn--secondary">
          Clear filters
        </button>
      ) : (
        <button type="button" onClick={onCreateChapter} className="chapters-btn chapters-btn--primary">
          <Plus size={18} aria-hidden="true" />
          Create Chapter
        </button>
      ))}
    </div>
  );
}
