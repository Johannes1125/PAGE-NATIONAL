import assert from "node:assert/strict";
import test from "node:test";
import { adminDate } from "../app/admin-dashboard/admin-dates.ts";

test("admin dates use the Manila calendar and distinguish absent from invalid timestamps", () => {
  assert.equal(adminDate("2026-12-20T16:05:00.000Z"), "Dec 21, 2026");
  assert.match(adminDate("2026-12-20T16:05:00.000Z", true), /Dec 21, 2026.*12:05.*PHT/);
  assert.equal(adminDate(null), "Not recorded");
  assert.equal(adminDate(""), "Not recorded");
  assert.equal(adminDate("invalid", true), "Invalid date");
});
