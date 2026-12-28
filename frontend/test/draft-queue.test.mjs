import assert from 'node:assert/strict';
import test from 'node:test';
import { reconcileDrafts } from '../app/admin-dashboard/documents/draft-queue.ts';

test('queue refresh reflects changes from other tabs and preserves local edits and failed files', () => {
  const draft = (id, title) => ({ id, title, status: 'uploaded' });
  const failed = { id: 'retry', status: 'failed', file: new File(['pdf'], 'paper.pdf') };
  const edited = { ...draft('edited', 'Unsaved'), dirty: true };
  const remote = [draft('edited', 'Old'), draft('updated', 'New'), draft('added', 'New')];
  const next = reconcileDrafts([draft('gone', 'Published'), edited, failed, draft('updated', 'Old')], remote);
  assert.deepEqual(next, [edited, failed, remote[1], remote[2]]);
  assert.equal(next[1].file, failed.file);
});
