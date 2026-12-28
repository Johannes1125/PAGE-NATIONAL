import type { Chapter } from "../types";

export function chapterDirectoryCsv(chapters: Chapter[]) {
  const rows = chapters.map((chapter) => [
    chapter.name, chapter.islandGroup, chapter.region, chapter.status,
    chapter.description, chapter.createdAt, chapter.updatedAt,
  ]);

  return [
    ["Chapter", "Island group", "Region", "Status", "Description", "Created", "Updated"],
    ...rows,
  ].map((row) => row.map((value) => {
    const text = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
    return `"${text.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
}
