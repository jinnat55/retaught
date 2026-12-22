import type { ChangeCard, CourseVersion, Finding } from './types.ts';
const re = (s: string) => new RegExp(s, 'i');

/** Suggest statements that teach a card's old claim. Pure and offline. Output is always 'suggested'. */
export function suggest(card: ChangeCard, course: CourseVersion): Finding[] {
  const r = card.rule;
  if (!r) return [];
  const any = r.any.map(re), ctx = r.context ? re(r.context) : null, ex = r.exclude ? re(r.exclude) : null;
  return course.statements
    .filter(s => s.text.length <= (r.maxLength ?? 600)
      && !(ex && ex.test(s.text))
      && any.some(p => p.test(s.text))
      && (!ctx || ctx.test(s.text) || ctx.test(s.context)))
    .map(s => ({ cardId: card.id, courseId: course.courseId, version: course.version, statementId: s.id,
      location: s.location, quote: s.text, by: 'rule', status: 'suggested' }));
}
