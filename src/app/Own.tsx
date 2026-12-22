import { useState } from 'react';
import type { ChangeCard, CourseVersion } from '../core/types.ts';
import { completionsFromCsv } from '../core/ingest.ts';
import { readCourse, today, type Data } from './useRecall.ts';

/** Load the user's own course files and completion list. Nothing leaves the browser. */
export function OwnFiles({ onData }: { onData: (d: Data) => void }) {
  const [courses, setCourses] = useState<File[]>([]);
  const [list, setList] = useState<File>();
  const [versions, setVersions] = useState<string[]>([]);
  const [courseId, setCourseId] = useState('');
  const [problem, setProblem] = useState<string[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function pickList(f?: File) {
    setList(f); setProblem([]);
    if (!f) return;
    const r = completionsFromCsv(await f.text());
    const found = [...new Set(r.rows.map(x => x.courseId))];
    setIds(found); setCourseId(found[0] ?? ''); setProblem(r.errors.slice(0, 5));
  }
  async function load() {
    setBusy(true); setProblem([]);
    try {
      const loaded: CourseVersion[] = [];
      for (const [i, f] of courses.entries()) loaded.push({ courseId, version: versions[i]?.trim() ?? '', publishedAt: today(), minutes: 45, statements: await readCourse(f, f.name) });
      const { rows, errors } = completionsFromCsv(await list!.text());
      if (!rows.length) throw new Error(errors[0] ?? 'The completion list has no usable rows');
      onData({ sample: false, courses: loaded, completions: rows, skipped: errors });
    } catch (e) { setProblem([(e as Error).message]); }
    setBusy(false);
  }
  const ready = courses.length > 0 && list && courseId && courses.every((_, i) => versions[i]?.trim());
  return (
    <form className="stack" onSubmit={e => { e.preventDefault(); if (ready) void load(); }}>
      <label>Course files (.pptx, SCORM .zip, .md)
        <input type="file" multiple accept=".pptx,.zip,.md,.txt" onChange={e => {
          const f = [...e.target.files ?? []]; setCourses(f); setVersions(f.map(x => /v(\d+(\.\d+)*)/i.exec(x.name)?.[1] ?? ''));
        }} />
      </label>
      {courses.map((f, i) => (
        <label key={f.name}>Version of {f.name}
          <input value={versions[i] ?? ''} required onChange={e => setVersions(versions.map((v, j) => j === i ? e.target.value : v))} />
        </label>
      ))}
      <label>Completion list (.csv)
        <input type="file" accept=".csv" onChange={e => void pickList(e.target.files?.[0])} />
      </label>
      <p className="muted">Columns: learner_id, course_id, version, completed_at (year-month-day).</p>
      {ids.length > 1 && <label>These files are versions of
        <select value={courseId} onChange={e => setCourseId(e.target.value)}>{ids.map(i => <option key={i}>{i}</option>)}</select>
      </label>}
      {problem.map(p => <p key={p} className="error" role="alert">{p}</p>)}
      <button className="primary" disabled={!ready || busy}>{busy ? 'Reading files' : 'Read my files'}</button>
    </form>
  );
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A change typed in by the user. Its keywords drive the sentence search. */
export function OwnChange({ onCard, onCancel }: { onCard: (c: ChangeCard) => void; onCancel: () => void }) {
  return (
    <form className="stack" onSubmit={e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
      const words = f.words.split(',').map(w => w.trim()).filter(Boolean);
      if (!words.length) return;
      onCard({
        id: `own-${Date.now()}`, title: f.title, oldClaim: f.old, newClaim: f.now, effectiveAt: f.date, severity: 'major',
        source: { name: f.source, url: f.url, checkedAt: today() }, rule: { any: words.map(esc) }, approvedBy: null,
        probe: { question: f.question, options: [{ text: f.old, kind: 'old' }, { text: f.now, kind: 'new' }, { text: 'I am not sure', kind: 'other' }] },
      });
    }}>
      <label>What changed<input name="title" required /></label>
      <label>What used to be taught<textarea name="old" required /></label>
      <label>What is true now<textarea name="now" required /></label>
      <label>Date it changed<input name="date" type="date" required /></label>
      <label>Source name<input name="source" required /></label>
      <label>Source link<input name="url" type="url" pattern="https://.*" title="An https:// link" required /></label>
      <label>Words in the old lesson, separated by commas<input name="words" required /></label>
      <label>Question to ask each person<input name="question" required /></label>
      <div className="row"><button className="primary">Use this change</button><button type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
