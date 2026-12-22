import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { inviteHash, newTicket, readInvite, readReplies, replyCode } from '../src/core/link.ts';
import type { ChangeCard } from '../src/core/types.ts';
const c: ChangeCard = JSON.parse(readFileSync(new URL('../packs/child-choking-2025.json', import.meta.url), 'utf8'));

test('a link round-trips the question, including non-Latin text', () => {
  const ticket = newTicket();
  const got = readInvite(inviteHash({ ticket, card: { ...c, newClaim: 'নতুন নিয়ম' } }));
  assert.equal(got?.ticket, ticket); assert.equal(got?.card.newClaim, 'নতুন নিয়ম');
});
test('broken links and script links are refused', () => {
  const good = inviteHash({ ticket: newTicket(), card: c });
  assert.equal(readInvite('#q=%%%'), null);
  assert.equal(readInvite(good.slice(0, 80)), null);
  assert.equal(readInvite(inviteHash({ ticket: newTicket(), card: { ...c, source: { ...c.source, url: 'javascript:alert(1)' } } })), null);
});
test('codes are read out of an email and mistyped ones ignored', () => {
  const a = replyCode('0A1B2C3D4E', 1), b = replyCode('FFFFFFFFFF', 0);
  assert.deepEqual(readReplies(`Hi, my code is ${a.toLowerCase()}\n> ${b}\n${a}`), [{ ticket: '0A1B2C3D4E', option: 1 }, { ticket: 'FFFFFFFFFF', option: 0 }]);
  assert.deepEqual(readReplies(a.replace('-1-', '-2-')), []);
});
