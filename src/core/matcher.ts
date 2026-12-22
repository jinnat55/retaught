import type { ChangeCard, CourseVersion, Finding } from './types.ts';
const re = (s: string) => new RegExp(s, 'i');

/** Suggest statements that teach a card's old claim. Pure and offline. Output is always 'suggested'. */
export function suggest(card: ChangeCard, course: CourseVersion): Finding[] {
  const r = card.rule;
  if (!r) return [];
  const any = r.any.map(re), ctx = r.context ? re(r.context) : null, ex = r.exclude ? re(r.exclude) : null;
  const near = r.nearby ? re(r.nearby) : null;
  return course.statements
    .filter(s => s.text.length <= (r.maxLength ?? 600)
      && !(ex && ex.test(s.text))
      && !s.text.trim().endsWith('?') // a question does not teach a step
      && any.some(p => p.test(s.text))
      && (!ctx || ctx.test(s.text) || ctx.test(s.context)))
    .map(s => ({ cardId: card.id, courseId: course.courseId, version: course.version, statementId: s.id,
      location: s.location, quote: s.text, by: 'rule' as const, status: 'suggested' as const,
      nearNew: !!near && near.test(s.context) }))
    .sort((a, b) => Number(a.nearNew) - Number(b.nearNew));
}
