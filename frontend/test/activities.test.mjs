import assert from 'node:assert/strict';
import test from 'node:test';
import { findActivity, listActivities, listLandingEvents } from '../app/(landing-page)/activities/catalog.ts';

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

test('home events open their public detail pages and include events happening today in Manila', () => {
  const conventions = [
    { id: 'past', title: 'Past Convention', start_date: '2026-06-21T00:00:00.000Z', location: 'Manila' },
    { id: 'today', title: 'National Convention', start_date: '2026-06-22T00:00:00.000Z', location: 'Manila' },
  ];
  const events = listLandingEvents(conventions, new Date('2026-06-21T16:01:00.000Z'));
  const activity = events.find(event => event.href.startsWith('/activities/'));
  assert.equal(findActivity(activity.href.split('/').at(-1)).date, activity.date);
  assert.ok(events.some(event => event.href === '/convention/today' && event.date === '2026-06-22'));
  assert.ok(events.every(event => event.date >= '2026-06-22'));
});
