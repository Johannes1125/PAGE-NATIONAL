const manilaDate = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium", timeZone: "Asia/Manila",
});
const manilaTime = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila",
});

export function adminDate(value: string | null, withTime = false) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return withTime ? `${manilaTime.format(date)} PHT` : manilaDate.format(date);
}

const eventTime = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Manila",
});
export function eventTimestamp(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return adminDate(value);
  return eventTime.format(new Date(value)) + " PHT (UTC+8)";
}

export function relativeEventTime(value: string | null, now: number) {
  if (!value || !Number.isFinite(Date.parse(value))) return adminDate(value);
  const seconds = Math.floor((now - Date.parse(value)) / 1000);
  if (seconds < 0) return "Future timestamp";
  if (seconds < 60) return "Just now";
  const unit = seconds < 3600 ? "minute" : seconds < 86400 ? "hour" : "day";
  const count = Math.floor(seconds / { minute: 60, hour: 3600, day: 86400 }[unit]);
  return count + " " + unit + (count === 1 ? "" : "s") + " ago";
}
