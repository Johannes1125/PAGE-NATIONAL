const eventDate = new Intl.DateTimeFormat("en-PH", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

const updatedDate = new Intl.DateTimeFormat("en-PH", {
  month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila",
});

export function conventionDates(start: string, end: string) {
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (!Number.isFinite(from)) return Number.isFinite(to) ? eventDate.format(to) : "Dates to be confirmed";
  if (!Number.isFinite(to) || to <= from) return eventDate.format(from);
  return eventDate.formatRange(from, to);
}

export function lastUpdated(value: string) {
  const date = Date.parse(value);
  return Number.isFinite(date) ? updatedDate.format(date) : "Unknown";
}
