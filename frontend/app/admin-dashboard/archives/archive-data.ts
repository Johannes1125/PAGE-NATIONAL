import { api } from "../../lib/api-client";

export type Collection = "cbl" | "history" | "officers" | "logos" | "compliance";

interface RecordFields {
  title: string;
  subtitle?: string;
  description?: string | null;
  imageUrl?: string | null;
}

export interface ArchivedRecord extends RecordFields {
  endpoint: string;
  collection: Collection;
  kind: string;
  updated: string | null;
}

interface SourceRecord {
  id: number | string;
  updatedAt?: string | null;
  createdAt?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

function source<T extends SourceRecord>(
  path: string,
  collection: Collection,
  kind: string,
  fields: (row: T) => RecordFields,
) {
  return {
    collection,
    kind,
    async load(): Promise<ArchivedRecord[]> {
      const response = await api.get<{ success: boolean; data: T[] }>(`${path}/archived`);
      if (!response.success || !Array.isArray(response.data)) throw new Error(kind);
      return response.data.map((row) => ({
        ...fields(row),
        collection,
        kind,
        endpoint: `${path}/${row.id}/unarchive`,
        updated: row.updatedAt || row.updated_at || row.createdAt || row.created_at || null,
      }));
    },
  };
}

type Article = SourceRecord & { article_name: string; article_number: string; article_description?: string };
type Governance = SourceRecord & { title?: string; general_description?: string };
type Milestone = SourceRecord & { title: string; yearStart: number; programType: string; description?: string };
type Logo = SourceRecord & { title: string; sequenceNumber: string; description?: string; imageUrl?: string };
type Officer = SourceRecord & { memberName: string; role: string; positionCategory?: string; description?: string; imageUrl?: string };
type BoardMember = SourceRecord & { name: string; position: string; chapter?: string; term_start?: string; term_end?: string; photo_url?: string };
type Filing = SourceRecord & { registrationName?: string; exemptionCategory?: string; imageUrl?: string };

const sources = [
  source<Article>("/about-page/cbl/articles", "cbl", "CBL article", (r) => ({
    title: r.article_name || "Untitled article",
    subtitle: [r.article_number, "Constitution and By-Laws"].filter(Boolean).join(" · "),
    description: r.article_description?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
  })),
  source<Governance>("/about-page/cbl/governance", "cbl", "Governance document", (r) => ({
    title: r.title || "Constitution and By-Laws",
    description: r.general_description?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
  })),
  source<Milestone>("/historical-records", "history", "Historical record", (r) => ({
    title: r.title,
    subtitle: [r.yearStart, r.programType].filter(Boolean).join(" · "),
    description: r.description,
  })),
  source<Officer>("/national-officers", "officers", "National officer", (r) => ({
    title: r.memberName,
    subtitle: [r.role, r.positionCategory].filter(Boolean).join(" · "),
    description: r.description,
    imageUrl: r.imageUrl,
  })),
  source<BoardMember>("/about-page/officers", "officers", "About page officer", (r) => ({
    title: r.name,
    subtitle: [r.position, r.chapter].filter(Boolean).join(" · "),
    description: r.term_start ? `Term of office · ${r.term_start} – ${r.term_end || "present"}` : undefined,
    imageUrl: r.photo_url,
  })),
  source<Logo>("/page-logo", "logos", "PAGE logo", (r) => ({
    title: r.title,
    subtitle: r.sequenceNumber,
    description: r.description,
    imageUrl: r.imageUrl,
  })),
  source<Filing & { registrationNumber?: string }>("/sec-registrations", "compliance", "SEC registration", (r) => ({
    title: r.registrationName || "SEC registration",
    subtitle: r.registrationNumber ? `Registration no. ${r.registrationNumber}` : undefined,
    description: r.exemptionCategory,
    imageUrl: r.imageUrl,
  })),
  source<Filing & { certificationNumber?: string; tinNumber?: string }>("/bir-certifications", "compliance", "BIR certification", (r) => ({
    title: r.registrationName || "BIR certification",
    subtitle: r.certificationNumber ? `Certificate no. ${r.certificationNumber}` : undefined,
    description: [r.tinNumber && `TIN ${r.tinNumber}`, r.exemptionCategory].filter(Boolean).join(" · "),
    imageUrl: r.imageUrl,
  })),
];

export async function loadArchive() {
  const results = await Promise.allSettled(sources.map((s) => s.load()));
  const records: ArchivedRecord[] = [];
  const unavailable: { collection: Collection; kind: string }[] = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") records.push(...result.value);
    else unavailable.push({ collection: sources[i].collection, kind: sources[i].kind });
  });
  return { records, unavailable };
}
