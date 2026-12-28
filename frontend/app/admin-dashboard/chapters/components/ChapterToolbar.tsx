"use client";

import { Search, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useId, useRef, useState } from "react";

type ChapterToolbarProps = {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedIslandGroup: string;
  selectedRegion: string;
  setSelectedRegion: (r: string) => void;
  selectedStatus: string;
  setSelectedStatus: (s: string) => void;
  sortBy: string;
  setSortBy: (s: string) => void;
  hasResettableControls: boolean;
  onClearFilters: () => void;
};

const REGIONS_MAP: Record<string, string[]> = {
  Luzon: [
    "NCR",
    "CAR",
    "Ilocos Region",
    "Cagayan Valley",
    "Central Luzon",
    "CALABARZON",
    "MIMAROPA",
    "Bicol Region",
  ],
  Visayas: ["Western Visayas", "Central Visayas", "Eastern Visayas"],
  Mindanao: [
    "Zamboanga Peninsula",
    "Northern Mindanao",
    "Davao Region",
    "SOCCSKSARGEN",
    "Caraga",
    "BARMM",
  ],
};

function FilterSelect({
  id,
  label,
  value,
  isActive = false,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  isActive?: boolean;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="chapters-toolbar__field-group chapters-toolbar__filter">
      <label htmlFor={id} className="chapters-toolbar__field-label">{label}</label>
      <div className="chapters-toolbar__select-wrap">
        <select
          id={id}
          className={`chapters-toolbar__control ${isActive ? "chapters-toolbar__control--active" : ""}`}
          value={value}
          onChange={onChange}
        >
          {children}
        </select>
        <ChevronDown
          size={16}
          strokeWidth={2.5}
          className="chapters-toolbar__chevron"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

export default function ChapterToolbar({
  children,
  searchQuery,
  setSearchQuery,
  selectedIslandGroup,
  selectedRegion,
  setSelectedRegion,
  selectedStatus,
  setSelectedStatus,
  sortBy,
  setSortBy,
  hasResettableControls,
  onClearFilters,
}: React.PropsWithChildren<ChapterToolbarProps>) {
  const searchInput = useRef<HTMLInputElement>(null);
  const filterId = useId();
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const activeFilters = [selectedRegion !== "All", selectedStatus !== "All", sortBy !== "updated-desc"].filter(Boolean).length;
  const regions = selectedIslandGroup === "All"
    ? Object.values(REGIONS_MAP).flat()
    : REGIONS_MAP[selectedIslandGroup] ?? [];

  return (
    <div className="chapters-toolbar-panel" role="search" aria-label="Chapter search and filters">
      <div className="chapters-toolbar-layout" data-filters-expanded={filtersExpanded}>
        {children}
        <div className="chapters-toolbar__search-group">
          <label htmlFor="search-chapters" className="chapters-toolbar__field-label">Search chapters</label>
          <div className="chapters-toolbar__search-wrap">
            <Search size={18} className="chapters-toolbar__search-icon" aria-hidden="true" />
            <input
              ref={searchInput}
              id="search-chapters"
              type="text"
              className="chapters-toolbar__search-input"
              placeholder="Name, region, or officer"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && searchQuery && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  setSearchQuery("");
                }
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="chapters-toolbar__clear-search"
                onClick={() => {
                  setSearchQuery("");
                  searchInput.current?.focus();
                }}
                aria-label="Clear search"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          className="chapters-toolbar__filters-toggle"
          aria-expanded={filtersExpanded}
          aria-controls={filterId}
          onClick={() => setFiltersExpanded((expanded) => !expanded)}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filters
          {activeFilters > 0 && <span>{activeFilters}<span className="sr-only"> active</span></span>}
        </button>

        <div id={filterId} className="chapters-toolbar__filter-row">
          <FilterSelect
            id="filter-region"
            label="Region"
            isActive={selectedRegion !== "All"}
            value={selectedRegion}
            onChange={(e) => setSelectedRegion(e.target.value)}
          >
            <option value="All">All regions</option>
            {regions.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </FilterSelect>

          <FilterSelect
            id="filter-status"
            label="Publication status"
            isActive={selectedStatus !== "All"}
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </FilterSelect>

          <FilterSelect
            id="filter-sort"
            label="Sort by"
            isActive={sortBy !== "updated-desc"}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="updated-desc">Recently updated</option>
            <option value="updated-asc">Oldest Updated</option>
            <option value="name-asc">Alphabetical (A–Z)</option>
            <option value="name-desc">Alphabetical (Z–A)</option>
            <option value="island-asc">Island Group (A–Z)</option>
            <option value="island-desc">Island Group (Z–A)</option>
            <option value="region-asc">Region (A–Z)</option>
            <option value="region-desc">Region (Z–A)</option>
            <option value="officers-desc">Officer Count (High–Low)</option>
            <option value="officers-asc">Officer Count (Low–High)</option>
            <option value="status-asc">Status (A–Z)</option>
            <option value="status-desc">Status (Z–A)</option>
          </FilterSelect>
          {hasResettableControls && (
            <button
              type="button"
              className="chapters-toolbar__reset-btn"
              onClick={() => {
                onClearFilters();
                searchInput.current?.focus();
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

