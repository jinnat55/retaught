import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { suggest } from '../src/core/matcher.ts'; import { statementsFromText, completionsFromCsv } from '../src/core/ingest.ts';
import { exposures, minutesSaved } from '../src/core/exposure.ts'; import { grade, nextStep } from '../src/core/correction.ts';
import { append, verify } from '../src/core/receipt.ts'; import type { ChangeCard, CourseVersion, Finding } from '../src/core/types.ts';
const card = (id: string): ChangeCard => JSON.parse(readFileSync(new URL(`../packs/${id}.json`, import.meta.url), 'utf8'));
const course = (text: string, version = '1'): CourseVersion => ({ courseId: 'c', version, publishedAt: '2024-01-01', minutes: 40, statements: statementsFromText(text) });
const quotes = (id: string, t: string) => suggest(card(id), course(t)).map(f => f.quote);

test('choking: flags the old step, not the corrected one', () => {
  assert.equal(quotes('child-choking-2025', '# Choking child\nGive abdominal thrusts until the object comes out.').length, 1);
  assert.equal(quotes('child-choking-2025', '# Choking child\nGive 5 back blows, then 5 abdominal thrusts.').length, 0);
});
test('allergens: flags eight, not nine', () => {
  assert.equal(quotes('allergen-nine-us', 'There are eight major food allergens.').length, 1);
  assert.equal(quotes('allergen-nine-us', 'There are nine major allergens. Sesame joined the original eight allergens.').length, 0);
});
test('a bare bullet matches only through its heading', () => {
  assert.equal(quotes('password-rules-nist', '# Strong password requirements\n- Uppercase and lowercase letters').length, 1);
  assert.equal(quotes('password-rules-nist', '# Alphabet practice\n- Uppercase and lowercase letters').length, 0);
});
const c = { ...card('child-choking-2025'), approvedBy: 'owner' };
const f = (status: Finding['status']): Finding => ({ cardId: c.id, courseId: 'c', version: '1', statementId: 's', location: '', quote: '', by: 'rule', status });
const done = (learnerId: string, completedAt: string, version = '1') => ({ learnerId, courseId: 'c', version, completedAt });

test('exposure separates superseded-since from already-outdated', () => {
  const e = exposures(c, [f('confirmed')], [done('a', '2025-06-01'), done('b', '2026-06-01')], '2026-12-22');
  assert.deepEqual(e.map(x => [x.learnerId, x.kind, x.daysExposed]), [['a', 'superseded-since', 426], ['b', 'already-outdated', 204]]);
});
test('retrained on a fixed version means not exposed; unconfirmed findings expose nobody', () => {
  assert.equal(exposures(c, [f('confirmed')], [done('a', '2025-06-01'), done('a', '2026-02-01', '2')], '2026-12-22', [{ courseId: 'c', version: '2' }]).length, 0);
  assert.equal(exposures(c, [f('suggested')], [done('a', '2025-06-01')], '2026-12-22').length, 0);
});
test('an unapproved card cannot start a recall', () => assert.throws(() => exposures(card('child-choking-2025'), [], [], '2026-12-22')));
test('bad CSV rows are reported, not guessed', () => {
  const r = completionsFromCsv('learner_id,course_id,version,completed_at\na,c,1,2025-02-30\nb,c,1,2025-02-28');
  assert.equal(r.rows.length, 1); assert.equal(r.errors.length, 1);
});
test('probe releases people who already know', () => { assert.equal(nextStep(grade(c, 1)), 'release'); assert.equal(grade(c, 0), 'held-old-belief'); });
test('receipt chain finds an edited entry', async () => {
  let l = await append([], 'x', { n: 1 }, 't1'); l = await append(l, 'y', { n: 2 }, 't2'); assert.equal(await verify(l), -1);
  assert.equal(await verify([{ ...l[0], data: { n: 9 } }, l[1]]), 0);
});
test('time saved', () => assert.deepEqual(minutesSaved(10, 40, 2), { full: 400, delta: 20, saved: 380 }));
test('every pack has one old and one new answer, a source and no pre-approval', () => {
  for (const n of readdirSync(new URL('../packs/', import.meta.url))) { const p = card(n.replace('.json', ''));
    assert.equal(p.probe.options.filter(o => o.kind === 'new').length, 1); assert.equal(p.probe.options.filter(o => o.kind === 'old').length, 1);
    assert.match(p.source.url, /^https:/); assert.equal(p.approvedBy, null); }
});

test('a later version that was never checked does not clear anyone; a checked clean one does', () => {
  const later = [done('a', '2025-06-01'), done('a', '2026-02-01', '5')];
  assert.equal(exposures(c, [f('confirmed')], later, '2026-12-22', [{ courseId: 'c', version: '1' }]).length, 1);
  assert.equal(exposures(c, [f('confirmed')], later, '2026-12-22', [{ courseId: 'c', version: '5' }]).length, 0);
  assert.equal(exposures(c, [f('confirmed'), { ...f('suggested'), version: '5' }], later, '2026-12-22', [{ courseId: 'c', version: '5' }]).length, 1);
});
test('leading numbers stay; list markers go', () => {
  assert.deepEqual(statementsFromText('8 major food allergens must be listed.\n- Call 911 first\n2. Wash your hands').map(s => s.text),
    ['8 major food allergens must be listed.', 'Call 911 first', 'Wash your hands']);
});
test('rows without a course or version are reported', () => assert.equal(completionsFromCsv('learner_id,course_id,version,completed_at\na,,1,2025-01-01').errors.length, 1));
