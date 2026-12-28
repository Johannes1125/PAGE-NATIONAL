import type { ReactNode } from "react";
import { adminDate } from "../../admin-dates";
import ChapterCover from "../../../components/chapter-cover/ChapterCover";
import type { ChapterFull, WizardFormData } from "../types";
import type { ChapterChanges } from "../utils/chapter-edit";
import ChapterCoverPreview from "./ChapterCoverPreview";
import StatusBadge from "./StatusBadge";

function ReviewField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="wizard-review__row">
      <span className="wizard-review__key">{label}</span>
      <div className="wizard-review__value chapter-edit-value">{children}</div>
    </div>
  );
}

type ChapterEditReviewProps = {
  data: WizardFormData;
  changes: ChapterChanges;
  publication?: ChapterFull;
  checkingPublication: boolean;
  children: ReactNode;
};

export default function ChapterEditReview({ data, changes, publication, checkingPublication, children }: ChapterEditReviewProps) {
  const descriptions = [
    ["Official Chapter Name", changes.title],
    ["Short Description", changes.short_description],
    ["Island Group", changes.island_group],
    ["Region", changes.region],
    ["Overview", changes.overview],
    ["Mission", changes.mission],
    ["Vision", changes.vision],
  ] as const;

  return (
    <div className="wizard-panel">
      <h2 className="wizard-panel__title">Review Changes</h2>
      <div className="chapter-edit-publication" aria-label="Publication status" role="group" aria-live="polite">
        <ReviewField label="Current publication status">
          {checkingPublication && "Checking publication status…"}
          {!checkingPublication && (publication ? <StatusBadge status={publication.status} /> : "Unavailable")}
        </ReviewField>
        {!checkingPublication && publication?.status === "published" && (
          <ReviewField label="Chapter Publication Date">{adminDate(publication.published_at ?? null, true)}</ReviewField>
        )}
        <p>Save Changes keeps the publication status and date in effect when the save reaches the server.</p>
        <p>Save &amp; Publish makes the chapter public and starts a publication date if the chapter is currently hidden.</p>
      </div>
      {children}
      {Object.keys(changes).length === 0 && <p>No content changes to save.</p>}
      <div className="wizard-review">
        {descriptions.map(([label, value]) => value !== undefined && (
          <ReviewField key={label} label={label}>{value ?? "Removed"}</ReviewField>
        ))}
        {changes.images && (
          <>
            <ReviewField label="Public Cover"><ChapterCoverPreview image={data.step1.images[0]} /></ReviewField>
            <ReviewField label="Gallery images">
              {changes.images.slice(1).map((image) => image.file_name).join(", ") || "None"}
            </ReviewField>
          </>
        )}
        {changes.documents && <ReviewField label="Documents">{changes.documents.map((document) => document.file_name).join(", ")}</ReviewField>}
        {changes.officers && (
          <ReviewField label="Officers">
            {changes.officers.length ? <ul>{data.step3.officers.map((officer) => (
              <li key={officer._key}>
                <strong>{officer.name}</strong> — {officer.category_type} ({officer.year_joined}–{officer.year_end || "Present"})
                {officer.image_url && <ChapterCover className="wizard-review__thumb" src={officer.image_url} />}
              </li>
            ))}</ul> : "All officers removed."}
          </ReviewField>
        )}
        {changes.activities && (
          <ReviewField label="Activities">
            {changes.activities.length ? <ul>{data.step4.activities.map((activity) => (
              <li key={activity._key}>
                <strong>{activity.title}</strong> — {activity.date}
                <p>{activity.description}</p>
                {activity.image_url && <ChapterCover className="wizard-review__thumb" src={activity.image_url} />}
              </li>
            ))}</ul> : "All activities removed."}
          </ReviewField>
        )}
        {changes.announcements && (
          <ReviewField label="Announcements">
            {changes.announcements.length ? <ul>{data.step4.announcements.map((announcement) => (
              <li key={announcement._key}>
                <strong>{announcement.title}</strong> — {announcement.date}
                <p>{announcement.content}</p>
              </li>
            ))}</ul> : "All announcements removed."}
          </ReviewField>
        )}
      </div>
    </div>
  );
}
