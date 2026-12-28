import type { ChapterStatsData } from "../types";

const groups = [
  { name: "All", count: "total" },
  { name: "Luzon", count: "luzon" },
  { name: "Visayas", count: "visayas" },
  { name: "Mindanao", count: "mindanao" },
] as const;

export default function ChapterIslandFilters({ stats, selected, onChange }: {
  stats?: ChapterStatsData;
  selected: string;
  onChange: (group: string) => void;
}) {
  return (
    <div className="chapters-island-filters" role="group" aria-label="Island group">
      {groups.map(({ name, count }) => (
        <button
          key={name}
          type="button"
          aria-pressed={selected === name}
          onClick={() => onChange(name)}
        >
          {name}
          {stats && <span>{stats[count].toLocaleString()}</span>}
        </button>
      ))}
    </div>
  );
}
