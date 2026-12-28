"use client";

import type { Chapter } from "../types";
import { formatDateLabel } from "../utils/formatters";
import ChapterActions from "./ChapterActions";
import StatusBadge from "./StatusBadge";
import ChapterCover from "../../../components/chapter-cover/ChapterCover";

type ChapterCardProps = {
  chapter: Chapter;
  onEdit?: (chapter: Chapter) => void;
  onTogglePublish?: (chapter: Chapter) => void;
  onViewAllOfficers?: (chapter: Chapter) => void;
  onDelete?: (chapter: Chapter) => void;
};

export default function ChapterCard({
  chapter,
  onEdit,
  onTogglePublish,
  onViewAllOfficers,
  onDelete,
}: ChapterCardProps) {
  const officerCount = chapter.officers.length;
  const officersLabel = `${officerCount} ${officerCount === 1 ? "officer" : "officers"}`;

  return (
    <article className="chapters-card-v2">
      <ChapterCover src={chapter.coverUrl} className="chapters-cover" />
      <header className="chapters-card-v2__header">
        <div className="chapters-card-v2__location">
          <strong>{chapter.region}</strong>
          <span>{chapter.islandGroup}</span>
        </div>
        <StatusBadge status={chapter.status} size="sm" />
      </header>
      <h3 className="chapters-card-v2__title">{chapter.name}</h3>
      {chapter.description && <p className="chapters-card-v2__desc-text">{chapter.description}</p>}

      <footer className="chapters-card-v2__footer">
        <div className="chapters-card-v2__metadata">
          <time dateTime={chapter.updatedAt}>
            <span className="sr-only">Last updated </span>
            {formatDateLabel(chapter.updatedAt)}
          </time>
          {onViewAllOfficers && officerCount > 0 ? (
            <button
              type="button"
              aria-label={`View ${officersLabel} for ${chapter.name}`}
              onClick={() => onViewAllOfficers(chapter)}
            >
              {officersLabel}
            </button>
          ) : <span>{officersLabel}</span>}
        </div>
        <ChapterActions
          chapter={chapter}
          onEdit={onEdit}
          onViewOfficers={onViewAllOfficers}
          onTogglePublish={onTogglePublish}
          onDelete={onDelete}
        />
      </footer>
    </article>
  );
}

