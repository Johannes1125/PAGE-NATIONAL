import assert from 'node:assert/strict';
import test from 'node:test';
import { chapterDirectoryCsv } from '../app/admin-dashboard/chapters/utils/chapter-export.ts';

test('Regional Chapter exports preserve CSV punctuation, Unicode, and spreadsheet text', () => {
  const csv = chapterDirectoryCsv([
    { name: 'PAGE “Luzon”, North', islandGroup: 'Luzon', region: 'NCR', status: 'draft', description: 'First line\n"Second line"', createdAt: '2025-01-01', updatedAt: '2025-02-02' },
    { name: '=chapter', islandGroup: 'Visayas', region: 'Central Visayas', status: 'published', description: '  +description', createdAt: '2025-01-01', updatedAt: '2025-02-02' },
  ]);
  assert.equal(csv, [
    '"Chapter","Island group","Region","Status","Description","Created","Updated"',
    '"PAGE “Luzon”, North","Luzon","NCR","draft","First line\n""Second line""","2025-01-01","2025-02-02"',
    '"\'=chapter","Visayas","Central Visayas","published","\'  +description","2025-01-01","2025-02-02"',
  ].join('\r\n'));
});
