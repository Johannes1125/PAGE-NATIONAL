import type { ChapterFull, WizardFormData } from "../types";

export const EDIT_SECTIONS = [
  { step: 1, label: "Basic Information", fields: ["title", "short_description", "island_group", "region", "images", "documents"] },
  { step: 2, label: "Overview", fields: ["overview", "mission", "vision"] },
  { step: 3, label: "Officers", fields: ["officers"] },
  { step: 4, label: "Activities & Announcements", fields: ["activities", "announcements"] },
] as const;

export function chapterToWizardData(chapter: ChapterFull): WizardFormData {
  return {
    step1: {
      title: chapter.title,
      short_description: chapter.short_description,
      island_group: chapter.island_group,
      region: chapter.region,
      images: chapter.images.map(({ file_url, file_name }) => ({ file_url, file_name })),
      documents: chapter.documents.map(({ file_url, file_name, file_type }) => ({ file_url, file_name, file_type })),
    },
    step2: {
      overview: chapter.overview,
      mission: chapter.mission ?? "",
      vision: chapter.vision ?? "",
    },
    step3: {
      officers: chapter.officers.map((officer) => ({
        _key: officer.id,
        name: officer.name,
        category_type: officer.category_type,
        year_joined: officer.year_joined,
        year_end: officer.year_end ?? "",
        sort_order: officer.sort_order,
        image_url: officer.image_url ?? undefined,
      })),
    },
    step4: {
      activities: chapter.activities.map((activity) => ({
        _key: activity.id,
        title: activity.title,
        description: activity.description,
        date: activity.date.slice(0, 10),
        image_url: activity.image_url ?? "",
      })),
      announcements: chapter.announcements.map((announcement) => ({
        _key: announcement.id,
        title: announcement.title,
        content: announcement.content,
        date: announcement.date.slice(0, 10),
      })),
    },
  };
}

export function wizardToPayload(data: WizardFormData) {
  return {
    title: data.step1.title,
    short_description: data.step1.short_description,
    island_group: data.step1.island_group,
    region: data.step1.region,
    overview: data.step2.overview,
    mission: data.step2.mission || null,
    vision: data.step2.vision || null,
    images: data.step1.images.map(({ file_url, file_name }, sort_order) => ({ file_url, file_name, sort_order })),
    documents: data.step1.documents.map(({ file_url, file_name, file_type }) => ({ file_url, file_name, file_type })),
    officers: data.step3.officers.map((officer, sort_order) => ({
      name: officer.name,
      category_type: officer.category_type,
      year_joined: Number(officer.year_joined),
      year_end: officer.year_end ? Number(officer.year_end) : null,
      sort_order,
      image_url: officer.image_url || null,
    })),
    activities: data.step4.activities.map(({ title, description, date, image_url }) => ({
      title, description, date, image_url: image_url || undefined,
    })),
    announcements: data.step4.announcements.map(({ title, content, date }) => ({ title, content, date })),
  };
}

export type ChapterChanges = Partial<ReturnType<typeof wizardToPayload>>;
export type ChapterField = keyof ChapterChanges;

export function getChapterChanges(initial: ReturnType<typeof wizardToPayload>, current: WizardFormData): ChapterChanges {
  const fields = Object.entries(wizardToPayload(current)) as [ChapterField, unknown][];
  return Object.fromEntries(fields.filter(([key, value]) => JSON.stringify(initial[key]) !== JSON.stringify(value)));
}

export function sectionChanged(changes: ChapterChanges, section: (typeof EDIT_SECTIONS)[number]) {
  return section.fields.some((field) => field in changes);
}

export function getSaveErrors(error: unknown) {
  if (!(error instanceof Error)) return [];
  const { errors } = error as Error & { errors?: Record<string, string[]> };
  if (!errors) return [];

  return EDIT_SECTIONS.flatMap(({ label, fields }) => {
    const messages = Object.entries(errors).flatMap(([path, messages]) =>
      fields.some((field) => path === field || path.startsWith(`${field}.`)) ? messages : [],
    );
    return messages.length ? [{ label, messages }] : [];
  });
}
