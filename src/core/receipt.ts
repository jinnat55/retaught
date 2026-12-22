import type { Receipt } from './types.ts';
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const digest = async (r: Omit<Receipt, 'hash'>) =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([r.seq, r.at, r.type, r.data, r.prev]))));

/** Hash-chained log. It shows accidental or partial edits. It does not stop someone who rewrites the whole chain; do not call it tamper-proof. */
export async function append(log: Receipt[], type: string, data: unknown, at: string): Promise<Receipt[]> {
  const base = { seq: log.length, at, type, data, prev: log.at(-1)?.hash ?? '' };
  return [...log, { ...base, hash: await digest(base) }];
}
export async function verify(log: Receipt[]): Promise<number> { // index of the first bad entry, or -1
  for (let i = 0; i < log.length; i++) {
    const { hash, ...b } = log[i];
    if (b.seq !== i || b.prev !== (log[i - 1]?.hash ?? '') || (await digest(b)) !== hash) return i;
  }
  return -1;
}
