"use client";

import { Chapter } from "../types";
import ChapterActions from "./ChapterActions";
import StatusBadge from "./StatusBadge";
import ChapterCover from "../../../components/chapter-cover/ChapterCover";

type ChapterTableProps = {
  chapters: Chapter[];
  onEdit?: (chapter: Chapter) => void;
  onTogglePublish?: (chapter: Chapter) => void;
  onDelete?: (chapter: Chapter) => void;
  onViewOfficers?: (chapter: Chapter) => void;
};

export default function ChapterTable({
  chapters,
  onEdit,
  onTogglePublish,
  onDelete,
  onViewOfficers,
}: ChapterTableProps) {
  return (
    <div className="chapters-table-wrap">
      <table className="chapters-table" role="table" aria-label="Regional chapters">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Chapter</th>
            <th role="columnheader" scope="col">Location</th>
            <th role="columnheader" scope="col">Status</th>
            <th role="columnheader" scope="col">Last updated</th>
            <th role="columnheader" scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {chapters.map((chapter) => (
            <tr key={chapter.id} role="row">
              <th role="rowheader" scope="row" className="chapters-table__identity">
                <div className="chapters-table__record">
                  <ChapterCover src={chapter.coverUrl} className="chapters-cover" />
                  <div className="min-w-0">
                    <div className="chapters-table__chapter-name">{chapter.name}</div>
                    {chapter.description && <div className="chapters-table__chapter-desc" title={chapter.description}>{chapter.description}</div>}
                  </div>
                </div>
              </th>
              <td role="cell" className="chapters-table__location">
                <span>{chapter.region}</span>
                <span className="chapters-table__detail">{chapter.islandGroup}</span>
              </td>
              <td role="cell" className="chapters-table__status">
                <StatusBadge status={chapter.status} size="sm" />
              </td>
              <td role="cell" className="chapters-table__date">
                <span className="chapters-table__date-label">Updated </span>
                {new Date(chapter.updatedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </td>
              <td role="cell" className="chapters-table__action-cell">
                <ChapterActions
                  chapter={chapter}
                  onEdit={onEdit}
                  onViewOfficers={onViewOfficers}
                  onTogglePublish={onTogglePublish}
                  onDelete={onDelete}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
