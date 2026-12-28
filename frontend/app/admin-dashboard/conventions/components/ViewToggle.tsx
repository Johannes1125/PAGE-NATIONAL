import { LayoutGrid, List } from "lucide-react";

type ViewToggleProps = {
  viewMode: "card" | "list";
  onChange: (mode: "card" | "list") => void;
};

export default function ViewToggle({ viewMode, onChange }: ViewToggleProps) {
  return (
    <div className="edition-toggle" role="group" aria-label="Directory view">
      <button type="button" aria-pressed={viewMode === "card"} onClick={() => onChange("card")}>
        <LayoutGrid size={16} aria-hidden="true" /> Cards
      </button>
      <button type="button" aria-pressed={viewMode === "list"} onClick={() => onChange("list")}>
        <List size={17} aria-hidden="true" /> List
      </button>
    </div>
  );
}
