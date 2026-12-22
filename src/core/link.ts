import type { ChangeCard } from './types.ts';
/**
 * Sending a question without a server. The question travels in the part of the link after "#", which browsers
 * never send to a web server. The link holds a random ticket, never the learner's name or ID.
 * The learner gets a short reply code to send back. A check digit catches typing mistakes; it is not a signature,
 * so a reply code is as trustworthy as an email that says "I answered".
 */
export interface Invite { ticket: string; card: Pick<ChangeCard, 'id' | 'oldClaim' | 'newClaim' | 'effectiveAt' | 'source' | 'probe'> }

const toB64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

export function newTicket(): string {
  return [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function inviteHash({ ticket, card }: Invite): string {
  const { id, oldClaim, newClaim, effectiveAt, source, probe } = card;
  return '#q=' + toB64(JSON.stringify({ v: 1, ticket, card: { id, oldClaim, newClaim, effectiveAt, source, probe } }));
}

const str = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 600;

/** Anyone can write a link, so every field is checked before it reaches the page. */
export function readInvite(hash: string): Invite | null {
  if (!hash.startsWith('#q=') || hash.length > 12000) return null;
  try {
    const x = JSON.parse(fromB64(hash.slice(3)));
    const c = x?.card;
    if (x.v !== 1 || !/^[0-9A-F]{10}$/.test(x.ticket)) return null;
    if (![c.id, c.oldClaim, c.newClaim, c.probe.question, c.source.name, c.source.url].every(str)) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.effectiveAt) || Number.isNaN(Date.parse(c.effectiveAt))) return null;
    if (!['http:', 'https:'].includes(new URL(c.source.url).protocol)) return null;
    const o = c.probe.options;
    if (!Array.isArray(o) || o.length < 2 || o.length > 6 || !o.every(p => str(p.text) && ['old', 'new', 'other'].includes(p.kind))) return null;
    return x as Invite;
  } catch { return null; }
}

const check = (s: string) => ([...s].reduce((n, ch, i) => (n + ch.charCodeAt(0) * (i + 1)) % 97, 0)).toString().padStart(2, '0');
export const replyCode = (ticket: string, option: number) => `${ticket}-${option}-${check(`${ticket}-${option}`)}`;

/** Finds every reply code in pasted text, such as a whole email thread. */
export function readReplies(text: string): { ticket: string; option: number }[] {
  const found = new Map<string, number>();
  for (const m of text.toUpperCase().matchAll(/\b([0-9A-F]{10})-([0-5])-(\d{2})\b/g))
    if (check(`${m[1]}-${m[2]}`) === m[3] && !found.has(m[1])) found.set(m[1], Number(m[2]));
  return [...found].map(([ticket, option]) => ({ ticket, option }));
}
