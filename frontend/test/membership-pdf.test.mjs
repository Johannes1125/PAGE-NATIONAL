import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PDFDocument, decodePDFRawStream } from 'pdf-lib';
import { generateAcroform } from '../app/lib/acroform-helper.ts';

test('the name field and printed signature accept names outside WinAnsi', async (t) => {
  const bytes = await readFile(new URL('../public/forms/New REGULAR-ASSOCIATE Membership Form Acroform copy.pdf', import.meta.url));
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  const rendered = [];
  const applicant = '王 Mei';
  let output;
  t.mock.method(URL, 'createObjectURL', blob => {
    output = blob;
    return 'blob:test';
  });
  globalThis.document = {
    createElement: tag => tag === 'canvas' ? {
      getContext: () => ({ scale() {}, fillText: text => rendered.push(text) }),
      toDataURL: () => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    } : { click() {} },
    body: { appendChild() {}, removeChild() {} },
  };
  t.after(() => { delete globalThis.document; });
  await generateAcroform({ membershipType: 'REGULAR', profileData: { fullName: applicant } });
  assert.deepEqual(rendered, [applicant, applicant]);
  const pdf = await PDFDocument.load(await output.arrayBuffer());
  assert.equal(pdf.getPageCount(), 1);
});

for (const membershipType of ['REGULAR', 'LIFE', 'ASSOCIATE']) {
  test(`official ${membershipType} form gives each experience its own end year`, async (t) => {
    const template = membershipType === 'LIFE'
      ? 'New LIFE Membership Form Acroform copy.pdf'
      : 'New REGULAR-ASSOCIATE Membership Form Acroform copy.pdf';
    const bytes = await readFile(new URL('../public/forms/' + template, import.meta.url));
    t.mock.method(globalThis, 'fetch', async (path) => {
      assert.equal(path, '/forms/' + template);
      return new Response(bytes);
    });
    let output;
    t.mock.method(URL, 'createObjectURL', blob => {
      output = blob;
      return 'blob:test';
    });
    globalThis.document = {
      createElement: () => ({ click() {} }),
      body: { appendChild() {}, removeChild() {} },
    };
    t.after(() => { delete globalThis.document; });
    const experienceData = membershipType === 'ASSOCIATE'
      ? { teachingTo: '2016', adminTo: '2025' }
      : { teachingExperience: [{ toYear: '2016' }], administrativeExperience: [{ toYear: '2025' }] };
    await generateAcroform({ membershipType, profileData: { fullName: 'Example Applicant' }, experienceData });
    const pdf = await PDFDocument.load(await output.arrayBuffer());
    const streams = pdf.getPage(0).node.Contents().asArray();
    const content = streams.map(ref => Buffer.from(decodePDFRawStream(pdf.context.lookup(ref)).decode()).toString('latin1')).join('\n');
    const position = year => {
      const hex = Buffer.from(year).toString('hex');
      const matches = content.split('BT').filter(block => block.includes('<' + hex + '> Tj'));
      assert.equal(matches.length, 1, year);
      return Number(matches[0].match(/([\d.]+) Tm/)[1]);
    };
    assert.ok(position('2016') > position('2025'));
  });
}
