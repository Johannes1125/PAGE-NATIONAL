import { api, type PaginatedResponse } from "../../lib/api-client";
import type { Milestone } from "./history/MilestoneDialog";

export async function readActiveMilestones(view: "count" | "timeline") {
  // The default list excludes archives. A one-row page still reports the full total.
  const query = view === "count" ? "?page=1&limit=1" : "";
  const response = await api.get<PaginatedResponse<Milestone>>(`/historical-records${query}`);
  if (
    !response?.success || !Array.isArray(response.data) ||
    !Number.isSafeInteger(response.meta?.totalItems) || response.meta.totalItems < 0 ||
    (view === "timeline" && response.meta.totalItems !== response.data.length)
  ) {
    throw new Error("Couldn’t load active milestones.");
  }
  return response;
}
