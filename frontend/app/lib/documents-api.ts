import { api } from "./api-client";

export const publicationTypeCodes = {
  "Journal": "JOURNAL",
  "Research paper": "RESEARCH_PAPER",
  "Report": "REPORT",
  "Conference paper": "CONFERENCE_PAPER",
} as const;

export type PublicationType = keyof typeof publicationTypeCodes;
type PublicationTypeCode = (typeof publicationTypeCodes)[PublicationType];

const publicationTypes: Record<PublicationTypeCode, PublicationType> = {
  JOURNAL: "Journal",
  RESEARCH_PAPER: "Research paper",
  REPORT: "Report",
  CONFERENCE_PAPER: "Conference paper",
};

export type DocumentMetadata = {
  title: string;
  author: string;
  type: PublicationType | "";
  year: string;
};

type PublicRecord = {
  id: string;
  title: string;
  author: string;
  type: PublicationTypeCode;
  year: number | null;
  fileSize: number;
  publishedAt: string;
};

type AdminRecord = PublicRecord & {
  status: "PUBLISHED" | "ARCHIVED";
  createdAt: string;
  archivedAt: string | null;
  archivedBy: string | null;
};

export type LibraryRecord = Omit<PublicRecord, "type" | "year"> & {
  type: PublicationType;
  year: string;
  size: string;
};

export type AdminLibraryRecord = LibraryRecord & {
  status: AdminRecord["status"];
  createdAt: string;
  archivedTimestamp: string;
  uploadedIso: string;
  uploaded: string;
  archiveDay: string;
  archivedAt: string;
  archivedBy: string;
};

type DraftRecord = {
  id: string;
  fileName: string;
  fileSize: number;
  title: string | null;
  author: string | null;
  type: PublicationTypeCode | null;
  year: number | null;
};

const baseUrl = process.env.NEXT_PUBLIC_API_URL || "/api";
const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric",
});
const dateKeyFormat = new Intl.DateTimeFormat("en", {
  timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit",
});

function manilaDateKey(date: string) {
  const parts = dateKeyFormat.formatToParts(new Date(date));
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export class UnconfirmedDocumentUploadError extends Error {}

export function pdfUrl(id: string) {
  return `${baseUrl}/documents/${encodeURIComponent(id)}/pdf`;
}

export function formatDocumentSize(bytes: number) {
  if (bytes < 1024 * 1024 / 10) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatRecord(record: PublicRecord): LibraryRecord {
  return {
    ...record,
    type: publicationTypes[record.type],
    year: record.year === null ? "" : String(record.year),
    size: formatDocumentSize(record.fileSize),
  };
}

export function documentMetadataErrors(record: DocumentMetadata) {
  const errors: Partial<Record<keyof DocumentMetadata, string>> = {};
  const title = record.title.trim();
  const author = record.author.trim();
  if (!title) errors.title = "Enter a title.";
  else if (title.length > 200) errors.title = "Use 200 characters or fewer for the title.";
  if (!author) errors.author = "Enter an author.";
  else if (author.length > 200) errors.author = "Use 200 characters or fewer for the author.";
  if (!record.type) errors.type = "Choose a publication type.";
  if (record.year && !/^[1-9]\d{3}$/.test(record.year)) errors.year = "Enter a four-digit year, such as 2026.";
  return errors;
}

export function validateDocumentMetadata(record: DocumentMetadata) {
  return Object.keys(documentMetadataErrors(record)).length === 0;
}

function metadataPayload(record: DocumentMetadata) {
  return {
    title: record.title.trim(),
    author: record.author.trim(),
    type: record.type ? publicationTypeCodes[record.type] : null,
    year: record.year ? Number(record.year) : null,
  };
}

function uploadPdf(
  id: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<DraftRecord> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(Math.floor(event.loaded * 100 / event.total));
    });
    request.open("POST", `${baseUrl}/documents/uploads/${encodeURIComponent(id)}`);
    request.responseType = "json";
    request.timeout = 5 * 60 * 1000;
    const token = window.localStorage.getItem("page_user_token");
    if (token) request.setRequestHeader("Authorization", `Bearer ${token}`);
    request.addEventListener("load", () => {
      const response = request.response as DraftRecord & { message?: string } | null;
      if (request.status >= 200 && request.status < 300 && response?.id === id) resolve(response);
      else if (request.status === 401) reject(new Error("Your session expired. Sign in and retry."));
      else if (request.status >= 500 || request.status < 400) reject(new UnconfirmedDocumentUploadError(response?.message || "Upload not confirmed. Retry to check the server."));
      else reject(new Error(response?.message || "Could not upload the PDF. Please retry."));
    });
    request.addEventListener("error", () => reject(new UnconfirmedDocumentUploadError("The connection was interrupted. Retry to check whether the PDF reached the server.")));
    request.addEventListener("timeout", () => reject(new UnconfirmedDocumentUploadError("The upload timed out. Retry to check whether the PDF reached the server.")));
    const body = new FormData();
    const pdf = file.type === "application/pdf" ? file : new File([file], file.name, { type: "application/pdf" });
    body.append("file", pdf);
    request.send(body);
  });
}

export const documentsApi = {
  async listPublic() {
    const response = await fetch(`${baseUrl}/documents`, { cache: "no-store", credentials: "omit" });
    if (!response.ok) throw new Error("Could not load the document library.");
    const records: PublicRecord[] = await response.json();
    return records.map(formatRecord);
  },
  async listAdmin(): Promise<AdminLibraryRecord[]> {
    const records = await api.get<AdminRecord[]>("/documents/admin");
    return records.map((record) => ({
      ...formatRecord(record),
      status: record.status,
      createdAt: record.createdAt,
      archivedTimestamp: record.archivedAt ?? "",
      uploadedIso: manilaDateKey(record.createdAt),
      uploaded: dateFormat.format(new Date(record.createdAt)),
      archiveDay: record.archivedAt ? manilaDateKey(record.archivedAt) : "",
      archivedAt: record.archivedAt ? dateFormat.format(new Date(record.archivedAt)) : "",
      archivedBy: record.archivedBy ?? "",
    }));
  },
  counts: () => api.get<{ libraryCount: number; archiveCount: number }>("/documents/counts"),
  async listDrafts() {
    const records = await api.get<DraftRecord[]>("/documents/drafts");
    return records.map((record) => ({
      ...record,
      type: record.type ? publicationTypes[record.type] : ("" as const),
      year: record.year === null ? "" : String(record.year),
    }));
  },
  uploadPdf,
  saveDraft: (id: string, metadata: DocumentMetadata) => {
    const fields = metadataPayload(metadata);
    return api.patch<void>(`/documents/drafts/${encodeURIComponent(id)}`, {
      ...fields,
      title: fields.title || null,
      author: fields.author || null,
    });
  },
  removeDraft: (id: string) => api.delete<void>(`/documents/drafts/${encodeURIComponent(id)}`),
  publish: (documents: (DocumentMetadata & { id: string })[]) =>
    api.post<{ count: number }>("/documents/publish", {
      documents: documents.map((record) => ({ id: record.id, ...metadataPayload(record) })),
    }),
  edit: (id: string, metadata: DocumentMetadata) =>
    api.patch<void>(`/documents/metadata/${encodeURIComponent(id)}`, metadataPayload(metadata)),
  archive: (ids: string[]) => api.post<{ count: number }>("/documents/archive", { ids }),
  restore: (ids: string[]) => api.post<{ count: number }>("/documents/restore", { ids }),
};
