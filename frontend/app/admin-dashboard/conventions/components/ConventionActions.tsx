import { EyeOff, Globe, Pencil, Trash2 } from "lucide-react";
import type { Convention } from "../types";

export type ConventionActionsProps = {
  convention: Convention;
  onEdit: (convention: Convention) => void;
  onDelete: (convention: Convention) => void;
  onTogglePublish: (convention: Convention) => void;
};

export default function ConventionActions({ convention, onEdit, onDelete, onTogglePublish }: ConventionActionsProps) {
  const published = convention.status === "published";
  const PublishIcon = published ? EyeOff : Globe;
  const publishLabel = published ? "Unpublish" : "Publish";

  return (
    <div className="edition-actions" role="group" aria-label={`Actions for ${convention.title}`}>
      <button type="button" onClick={() => onEdit(convention)} aria-label={`Edit ${convention.title}`}>
        <Pencil size={15} aria-hidden="true" /> Edit
      </button>
      <button type="button" onClick={() => onTogglePublish(convention)} aria-label={`${publishLabel} ${convention.title}`}>
        <PublishIcon size={15} aria-hidden="true" /> {publishLabel}
      </button>
      <button type="button" className="edition-delete" title="Delete convention" onClick={() => onDelete(convention)} aria-label={`Delete ${convention.title}`}>
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
