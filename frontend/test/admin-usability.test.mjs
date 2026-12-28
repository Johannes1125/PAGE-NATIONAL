import assert from "node:assert/strict";
import test from "node:test";
import { eventTimestamp, relativeEventTime } from "../app/admin-dashboard/admin-dates.ts";
import { integerTicks } from "../app/admin-dashboard/components/chart-scale.ts";
import { fileProblem } from "../app/admin-dashboard/create-new-post/file-rules.ts";
import { educationFields, experienceFields, missingReviewItems, reviewQueue } from "../app/admin-dashboard/membership-applications/review.ts";

test("activity details use Manila calendar days and relative times never invent dates", () => {
  const recorded = "2026-12-19T16:02:08Z";
  const time = Date.parse(recorded);
  assert.match(eventTimestamp(recorded), /Dec 20, 2026.*12:02:08.*PHT.*UTC\+8/);
  assert.equal(relativeEventTime(recorded, time + 59000), "Just now");
  assert.equal(relativeEventTime(recorded, time + 60000), "1 minute ago");
  assert.equal(relativeEventTime(recorded, time + 7200000), "2 hours ago");
  assert.equal(relativeEventTime(recorded, time - 1), "Future timestamp");
  assert.equal(relativeEventTime(null, time), "Not recorded");
  assert.equal(relativeEventTime("unknown", time), "Invalid date");
});

test("count axes use unique whole numbers from zero through the peak", () => {
  for (const peak of [0, 1, 2, 3, 5, 27, 999999]) {
    const ticks = integerTicks(peak);
    assert.equal(ticks[0], 0);
    assert.ok(ticks.at(-1) >= peak && ticks.length <= 5);
    assert.ok(ticks.every((t, i) => Number.isInteger(t) && (!i || t > ticks[i - 1])));
  }
});

test("featured images and supporting PDFs report invalid format, empty and oversized files", () => {
  const mb = 1024 * 1024;
  const image = { type: "image/webp", size: 10 * mb };
  assert.equal(fileProblem(image, true), "");
  assert.match(fileProblem({ ...image, size: 10 * mb + 1 }, true), /10 MB/);
  assert.match(fileProblem({ ...image, size: 0 }, true), /empty/);
  const pdf = { type: "application/pdf", size: 50 * mb };
  assert.match(fileProblem(pdf, true), /JPG/);
  assert.equal(fileProblem(pdf, false), "");
  assert.match(fileProblem({ ...pdf, size: 50 * mb + 1 }, false), /50 MB/);
});

const regular = {
  membershipType: "REGULAR", status: "submitted", submittedAt: "2026-12-18T00:00:00Z",
  profileData: { fullName: "María Cruz", email: "maria@example.test" },
};
const school = {
  membershipType: "institutional", status: "under_review", submittedAt: "2026-12-19T00:00:00Z",
  profileData: { collegeUniversityName: "Test College", emailAddress: "office@example.test" },
};

test("queue search covers individuals and institutions, combines filters and sorts missing dates last", () => {
  const undated = { ...regular, submittedAt: null, profileData: null };
  const apps = [undated, school, regular, { ...regular, status: "draft" }];
  assert.deepEqual(reviewQueue(apps, "all", "all", "", true), [regular, school, undated]);
  assert.deepEqual(reviewQueue(apps, "all", "all", "", false), [school, regular, undated]);
  assert.deepEqual(reviewQueue(apps, "submitted", "regular", " MARÍA ", false), [regular]);
  assert.deepEqual(reviewQueue(apps, "all", "all", "OFFICE@", false), [school]);
  assert.deepEqual(reviewQueue(apps, "submitted", "all", "college", false), []);
});

test("review warnings follow classification-specific document requirements", () => {
  assert.ok(missingReviewItems(regular).includes("1×1 photo"));
  assert.ok(missingReviewItems(school).some(label => label.includes("Registrar")));
  assert.ok(!missingReviewItems(school).includes("1×1 photo"));
  assert.ok(missingReviewItems({ ...regular, membershipType: "life" }).some(label => label.includes("Active-member")));
  assert.ok(missingReviewItems({ ...regular, membershipType: "associate" }).some(label => label.includes("enrollment")));
});

test("review separates current and legacy employment and degree fields, keeping actual zero values", () => {
  const current = { ...regular, educationJobData: { whereEmployed: "Employer", institution: "University" } };
  const legacy = { ...regular, educationJobData: { institution: "Employer", degreeInstitution: "University" } };
  for (const app of [current, legacy]) {
    const fields = Object.fromEntries(educationFields(app));
    assert.equal(fields.Employer, "Employer");
    assert.equal(fields["Degree-granting institution"], "University");
  }
  assert.equal(Object.fromEntries(educationFields({ ...school, educationJobData: { currentEnrollmentCount: 0 } }))["Current enrollment"], 0);
  assert.equal(Object.fromEntries(educationFields(school))["Current enrollment"], undefined);
  assert.equal(Object.fromEntries(experienceFields({ ...regular, experienceData: { recentPublications: ["A", "B"] } })).Publications, "A\nB");
});
