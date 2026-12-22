import type { ChangeCard, Outcome } from './types.ts';
export function grade(card: ChangeCard, optionIndex: number): Outcome {
  const o = card.probe.options[optionIndex];
  if (!o) throw new RangeError('No such option');
  return o.kind === 'new' ? 'already-knew' : o.kind === 'old' ? 'held-old-belief' : 'unsure';
}
/** Refutation structure: name the old idea, say it is superseded, give the new one with its source. Same for everyone. */
export function refutation(card: ChangeCard) {
  return { old: card.oldClaim, change: `This changed on ${new Date(card.effectiveAt + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.`, now: card.newClaim, source: card.source };
}
/** People who already know the new fact are released at once; the others are asked again after a delay. */
export const nextStep = (o: Outcome) => (o === 'already-knew' ? 'release' : 'teach-then-recheck') as 'release' | 'teach-then-recheck';
