import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeCard, Completion, CourseVersion, Finding, Outcome, Receipt, Statement } from '../core/types.ts';
import { suggest } from '../core/matcher.ts';
import { exposures } from '../core/exposure.ts';
import { append, verify } from '../core/receipt.ts';
import { inviteHash, newTicket, readReplies } from '../core/link.ts';
import { grade } from '../core/correction.ts';
import { completionsFromCsv, statementsFromPptx, statementsFromScorm, statementsFromText } from '../core/ingest.ts';
import choking from '../../packs/child-choking-2025.json';
import allergen from '../../packs/allergen-nine-us.json';
import password from '../../packs/password-rules-nist.json';

export const PACKS = [choking, allergen, password] as ChangeCard[];
const KEY = 'retaught:v1';
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

export interface Data { sample: boolean; courses: CourseVersion[]; completions: Completion[]; skipped?: string[] }
interface State {
  data: Data; card: ChangeCard; findings: Finding[]; recalled: boolean;
  outcomes: Record<string, Outcome>; log: Receipt[];
  /** Which random ticket was given to whom. It never leaves this browser. */
  tickets?: Record<string, { card: string; learnerId: string }>;
  /** Work done on other changes, so switching back restores it. */
  saved?: Record<string, Pick<State, 'card' | 'findings' | 'recalled' | 'outcomes'>>;
}

export async function readCourse(file: Blob, name: string): Promise<Statement[]> {
  if (/\.pptx$/i.test(name)) return statementsFromPptx(file, name);
  if (/\.zip$/i.test(name)) return statementsFromScorm(file, name);
  if (/\.(md|txt)$/i.test(name)) return statementsFromText(await file.text(), name);
  throw new Error(`${name}: use a .pptx, SCORM .zip, .md or .txt file`);
}

async function loadSample(): Promise<Data> {
  const get = async (f: string) => { const r = await fetch(`./sample/${f}`); if (!r.ok) throw new Error(`Could not load sample file ${f}`); return r.blob(); };
  const courses = await Promise.all(['3', '4'].map(async v => ({
    courseId: 'paediatric-first-aid', version: v, publishedAt: v === '3' ? '2024-01-08' : '2026-03-02', minutes: 45,
    statements: await readCourse(await get(`paediatric-first-aid-v${v}.pptx`), `paediatric-first-aid-v${v}.pptx`),
  })));
  const { rows } = completionsFromCsv(await (await get('completions.csv')).text());
  return { sample: true, courses, completions: rows };
}

const findAll = (card: ChangeCard, courses: CourseVersion[]) => courses.flatMap(c => suggest(card, c));
const fresh = (data: Data, card: ChangeCard): State =>
  ({ data, card: { ...card, approvedBy: null }, findings: findAll(card, data.courses), recalled: false, outcomes: {}, log: [] });

function restore(): State | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s?.data?.courses && s.card?.probe && Array.isArray(s.log) ? s : null; }
  catch { return null; }
}

export function useRecall() {
  const [state, setState] = useState<State | null>(restore);
  const [error, setError] = useState('');
  const [logOk, setLogOk] = useState(true);
  const ref = useRef(state); ref.current = state;
  const queue = useRef(Promise.resolve());
  const generation = useRef(0);

  const reset = useCallback(async () => {
    try { const next = fresh(await loadSample(), PACKS[0]); generation.current++; ref.current = next; setState(next); setError(''); }
    catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { if (!ref.current) void reset(); }, [reset]);
  useEffect(() => {
    if (!state) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked: the session still works */ }
  }, [state]);
  useEffect(() => { if (state) void verify(state.log).then(i => setLogOk(i === -1)); }, [state?.log]);

  /** Log entries are appended one at a time so each one hashes the one before it. */
  const record = useCallback((type: string, data: unknown) => {
    const born = generation.current;
    queue.current = queue.current.then(async () => {
      if (born !== generation.current) return; // the sample was reset after this was queued
      const log = await append(ref.current!.log, type, data, new Date().toISOString());
      ref.current = { ...ref.current!, log };
      setState(s => s && { ...s, log });
    });
  }, []);
  const patch = useCallback((p: Partial<State>) => { ref.current = { ...ref.current!, ...p }; setState(ref.current); }, []);

  const exposed = useMemo(() => state?.card.approvedBy ? exposures(state.card, state.findings, state.data.completions, today(), state.data.courses) : [], [state?.card, state?.findings, state?.data]);

  const actions = {
    reset,
    setError,
    /** New files mean new findings, but the record of earlier decisions is kept. */
    useData: (data: Data) => {
      const prev = ref.current!;
      const next = { ...fresh(data, prev.card), log: prev.log };
      ref.current = next; setState(next); setError('');
      record('files-loaded', { sample: data.sample, courses: data.courses.map(c => `${c.courseId} ${c.version}`), completions: data.completions.length, skippedRows: data.skipped?.length ?? 0 });
    },
    chooseCard: (card: ChangeCard) => {
      const prev = ref.current!;
      const saved = { ...prev.saved, [prev.card.id]: { card: prev.card, findings: prev.findings, recalled: prev.recalled, outcomes: prev.outcomes } };
      const next = { ...fresh(prev.data, card), ...saved[card.id], log: prev.log, saved, tickets: prev.tickets };
      ref.current = next; setState(next);
      record('change-selected', { card: card.id });
    },
    approve: (name: string) => { const card = { ...ref.current!.card, approvedBy: name }; patch({ card }); record('change-approved', card); },
    decide: (f: Finding, status: Finding['status']) => {
      if (ref.current!.recalled) record('recall-withdrawn', { card: f.cardId, reason: 'a sentence decision changed' });
      patch({ findings: ref.current!.findings.map(x => x === f ? { ...x, status } : x), recalled: false });
      record(`sentence-${status}`, { course: f.courseId, version: f.version, location: f.location, quote: f.quote, by: f.by });
    },
    markByHand: (c: CourseVersion, s: Statement) => {
      const f: Finding = { cardId: ref.current!.card.id, courseId: c.courseId, version: c.version, statementId: s.id, location: s.location, quote: s.text, by: 'human', status: 'confirmed' };
      if (ref.current!.recalled) record('recall-withdrawn', { card: f.cardId, reason: 'a sentence was added' });
      patch({ findings: [...ref.current!.findings, f], recalled: false });
      record('sentence-confirmed', { course: c.courseId, version: c.version, location: s.location, quote: s.text, by: 'human' });
    },
    recall: (people: number) => { patch({ recalled: true }); record('recall-started', { card: ref.current!.card.id, people }); },
    answer: (learnerId: string, outcome: Outcome) => {
      patch({ outcomes: { ...ref.current!.outcomes, [learnerId]: outcome } });
      record('answer', { learnerId, outcome });
    },
    /** One link per person who has not answered. A person keeps the same ticket if asked again. */
    links: (ids: string[]): [string, string][] => {
      const { card, outcomes, tickets = {} } = ref.current!;
      const next = { ...tickets };
      const mine = new Map(Object.entries(next).filter(([, v]) => v.card === card.id).map(([t, v]) => [v.learnerId, t]));
      const base = location.origin + location.pathname;
      const rows = ids.filter(id => !outcomes[id]).map(id => {
        const ticket = mine.get(id) ?? newTicket();
        next[ticket] = { card: card.id, learnerId: id };
        return [id, base + inviteHash({ ticket, card })] as [string, string];
      });
      patch({ tickets: next }); record('links-prepared', { card: card.id, count: rows.length });
      return rows;
    },
    replies: (text: string): string => {
      const { card, tickets = {} } = ref.current!;
      const outcomes = { ...ref.current!.outcomes };
      const read = readReplies(text);
      let added = 0, seen = 0, unknown = 0;
      const answers: { learnerId: string; outcome: Outcome }[] = [];
      for (const { ticket, option } of read) {
        const who = tickets[ticket];
        if (!who || who.card !== card.id || !card.probe.options[option]) { unknown++; continue; }
        if (outcomes[who.learnerId]) { seen++; continue; }
        const outcome = grade(card, option);
        outcomes[who.learnerId] = outcome; answers.push({ learnerId: who.learnerId, outcome }); added++;
      }
      patch({ outcomes });
      for (const a of answers) record('answer', { ...a, via: 'reply-code' });
      if (!read.length) return 'No valid code found. Check that the whole code was pasted.';
      return [`${added} recorded.`, seen && `${seen} already answered.`, unknown && `${unknown} not from this change or this browser.`].filter(Boolean).join(' ');
    },
    /** Sample data only. The log says these were simulated. */
    simulate: (ids: string[]) => {
      const outcomes = { ...ref.current!.outcomes };
      let count = 0;
      ids.forEach((id, i) => { if (!outcomes[id]) count++; outcomes[id] ??= i % 5 === 0 ? 'unsure' : i % 3 === 0 ? 'already-knew' : 'held-old-belief'; });
      patch({ outcomes }); record('answers-simulated-sample-data', { count });
    },
  };
  return { state, exposed, error, logOk, actions };
}
export type Recall = ReturnType<typeof useRecall>;
