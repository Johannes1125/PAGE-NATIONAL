import assert from 'node:assert/strict';
import test from 'node:test';
import { findActivity, listActivities } from '../app/(landing-page)/activities/catalog.ts';

test('the directory and detail page use the same published activities', () => {
  const { activities, years } = listActivities();
  assert.ok(activities.length > 0);
  for (const activity of activities) {
    assert.equal(activity.status, 'published');
    assert.ok(years.includes(Number(activity.date.slice(0, 4))));
    assert.deepEqual(findActivity(activity.slug), activity);
  }
  assert.equal(findActivity('unknown-activity'), undefined);
});

test('today belongs to upcoming meetings and past meetings appear newest first', () => {
  const today = new Date(2026, 5, 22, 15);
  const filters = { type: 'meeting', year: 2026 };
  const future = listActivities({ ...filters, timeframe: 'future' }, today);
  const past = listActivities({ ...filters, timeframe: 'latest' }, today);
  assert.equal(future.activities[0].date, '2026-06-22');
  assert.ok(past.activities.every(activity => activity.date < '2026-06-22'));
  const dates = listActivities(filters).activities.map(activity => activity.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('out-of-range pages are clamped even when a year has no results', () => {
  const empty = listActivities({ year: 1900, page: 99 });
  assert.equal(empty.page, 1);
  assert.equal(empty.totalPages, 0);
  assert.deepEqual(empty.activities, []);
  assert.equal(listActivities({ page: -1 }).page, 1);
  const last = listActivities({ page: 999 });
  assert.equal(last.page, last.totalPages);
});
