import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { statementsFromPptx, statementsFromScorm, completionsFromCsv, parseCsv } from '../src/core/ingest.ts';
import { suggest } from '../src/core/matcher.ts'; import { exposures } from '../src/core/exposure.ts';
import type { ChangeCard } from '../src/core/types.ts';
const card: ChangeCard = JSON.parse(readFileSync(new URL('../packs/child-choking-2025.json', import.meta.url), 'utf8'));
const sample = (n: string) => new Uint8Array(readFileSync(new URL(`../public/sample/${n}`, import.meta.url)));

test('sample deck end to end: finds the old step and one look-alike for a person to reject', async () => {
  const statements = await statementsFromPptx(sample('paediatric-first-aid-v3.pptx'), 'v3.pptx');
  const found = suggest(card, { courseId: 'paediatric-first-aid', version: '3', publishedAt: '2024-01-01', minutes: 45, statements });
  assert.deepEqual(found.map(f => f.location), ['slide 3', 'slide 4']);
  const { rows, errors } = completionsFromCsv(readFileSync(new URL('../public/sample/completions.csv', import.meta.url), 'utf8'));
  assert.equal(errors.length, 0); assert.equal(rows.length, 240);
  const e = exposures({ ...card, approvedBy: 't' }, found.slice(1).map(f => ({ ...f, status: 'confirmed' as const })), rows, '2026-12-22');
  assert.equal(e.length, rows.filter(r => r.version === '3').length);
  assert.ok(e.some(x => x.kind === 'already-outdated') && e.some(x => x.kind === 'superseded-since'));
});
test('CSV keeps quoted commas', () => assert.deepEqual(parseCsv('a,b\n"Silva, Ana","say ""hi"""'), [['a', 'b'], ['Silva, Ana', 'say "hi"']]));
test('SCORM pages are read and scripts are not', async () => {
  const z = new JSZip(); z.file('index.html', '<h1>Choking child</h1><script>var heimlich=1</script><p>Give abdominal thrusts.</p>');
  const s = await statementsFromScorm(await z.generateAsync({ type: 'uint8array' }));
  assert.deepEqual(s.map(x => x.text), ['Choking child', 'Give abdominal thrusts.']);
});
test('a broken or oversized file is refused with a clear message', async () => {
  await assert.rejects(statementsFromPptx(new Uint8Array([1, 2, 3])), /not a readable/);
  await assert.rejects(statementsFromPptx(new Uint8Array(26 * 1024 * 1024)), /larger than 25 MB/);
});
