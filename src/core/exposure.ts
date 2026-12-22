import type { ChangeCard, Completion, Exposure, Finding } from './types.ts';
const days = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 864e5));
const later = (a: string, b: string) => (a > b ? a : b);

/** Who was taught the old claim? Joins confirmed findings to completions of that exact course version. */
export function exposures(card: ChangeCard, findings: Finding[], completions: Completion[], today: string): Exposure[] {
  if (!card.approvedBy) throw new Error('Change card is not approved');
  if (today < card.effectiveAt) return [];
  const hit = new Map<string, string[]>();
  for (const f of findings) if (f.cardId === card.id && f.status === 'confirmed') {
    const k = JSON.stringify([f.courseId, f.version]); hit.set(k, [...(hit.get(k) ?? []), f.statementId]);
  }
  // Latest completion per learner and course wins: someone retrained on a fixed version is no longer exposed.
  const last = new Map<string, Completion>();
  for (const c of completions) {
    if (c.completedAt > today) continue;
    const k = JSON.stringify([c.learnerId, c.courseId]); const p = last.get(k);
    if (!p || c.completedAt >= p.completedAt) last.set(k, c);
  }
  return [...last.values()].flatMap(c => {
    const found = hit.get(JSON.stringify([c.courseId, c.version]));
    return found ? [{ learnerId: c.learnerId, cardId: card.id, courseId: c.courseId, version: c.version, completedAt: c.completedAt,
      kind: c.completedAt >= card.effectiveAt ? 'already-outdated' as const : 'superseded-since' as const,
      daysExposed: days(later(c.completedAt, card.effectiveAt), today), findings: found }] : [];
  }).sort((a, b) => b.daysExposed - a.daysExposed);
}

/** Time comparison shown in the product. Every input is visible to the user; nothing is assumed silently. */
export function minutesSaved(people: number, courseMinutes: number, correctionMinutes: number) {
  const full = people * courseMinutes, delta = people * correctionMinutes;
  return { full, delta, saved: full - delta };
}
