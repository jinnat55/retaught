import { useMemo, useState } from 'react';
import Wall, { type Cert } from './Wall.tsx';
import Learner from './Learner.tsx';
import { OwnChange, OwnFiles } from './Own.tsx';
import { PACKS, today, useRecall } from './useRecall.ts';
import { minutesSaved } from '../core/exposure.ts';
import { nextStep } from '../core/correction.ts';
import { csv, download } from './export.ts';
import Send from './Send.tsx';

const nice = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function App() {
  const { state, exposed, error, logOk, actions } = useRecall();
  const [name, setName] = useState('');
  const [open, setOpen] = useState<string>();
  const [view, setView] = useState<'wall' | 'list'>('wall');
  const [own, setOwn] = useState<'' | 'files' | 'change'>('');

  const certs = useMemo<Cert[]>(() => {
    if (!state) return [];
    const hit = new Map(exposed.map(e => [e.learnerId, e]));
    const latest = new Map<string, (typeof state.data.completions)[number]>();
    for (const c of state.data.completions) {
      const k = JSON.stringify([c.learnerId, c.courseId]); const p = latest.get(k);
      if (!p || c.completedAt >= p.completedAt) latest.set(k, c);
    }
    return [...latest.values()].sort((a, b) => a.completedAt.localeCompare(b.completedAt)).map(c => {
      const e = hit.get(c.learnerId);
      const status = !state.recalled || !e || e.courseId !== c.courseId ? 'clear'
        : state.outcomes[c.learnerId] ? 'updated' : e.kind === 'already-outdated' ? 'recalled-outdated' : 'recalled-since';
      return { id: JSON.stringify([c.learnerId, c.courseId]), name: c.learnerId, course: c.courseId.replace(/-/g, ' '), date: nice(c.completedAt), status };
    });
  }, [state, exposed]);

  if (!state) return <main className="boot">{error ? <p className="error" role="alert">{error}</p> : <p>Loading the sample course</p>}</main>;

  const { card, findings, data, recalled, outcomes } = state;
  const approved = !!card.approvedBy;
  const waitingFindings = findings.filter(f => f.status === 'suggested').length;
  const confirmed = findings.filter(f => f.status === 'confirmed').length;
  const people = [...new Set(exposed.map(e => e.learnerId))];
  const since = exposed.filter(e => e.kind === 'superseded-since').length;
  const answered = people.filter(p => outcomes[p]);
  const released = answered.filter(p => nextStep(outcomes[p]) === 'release').length;
  const time = minutesSaved(people.length, data.courses[0]?.minutes ?? 45, 2);
  const unchecked = [...new Set(data.completions.filter(c => !data.courses.some(k => k.courseId === c.courseId && k.version === c.version)).map(c => `${c.courseId} version ${c.version}`))];
  const nextUp = people.find(p => !outcomes[p]);

  const exportList = () => download('recall-list.csv', csv([
    ['learner_id', 'course_id', 'version', 'completed_at', 'why', 'days_exposed', 'answer'],
    ...exposed.map(e => [e.learnerId, e.courseId, e.version, e.completedAt, e.kind, e.daysExposed, outcomes[e.learnerId] ?? 'waiting']),
  ]), 'text/csv');

  return (
    <div className="shell">
      <header>
        <h1>Retaught</h1>
        <p>Cars get recalled. What people were taught does not. We fix that.</p>
        <nav>
          <button className="link" onClick={() => setOwn(own === 'files' ? '' : 'files')}>Use my own files</button>
          <button className="link" onClick={() => { if (state.log.length && !confirm('Reset clears the sample and its record. Continue?')) return; setOwn(''); setName(''); void actions.reset(); }}>Reset the sample</button>
        </nav>
      </header>

      <aside>
        {data.sample && <p className="note">Sample company. The learners are made up. The guideline change is real.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {!!data.skipped?.length && <details className="warn"><summary>{data.skipped.length} completion rows were skipped. These people are not traced.</summary>{data.skipped.map(x => <p key={x}>{x}</p>)}</details>}
        {own === 'files' && <section><h2>Your files</h2><p className="muted">They stay in this browser.</p><OwnFiles onData={d => { actions.useData(d); setOwn(''); }} /></section>}

        <section>
          <h2><span className="num">1</span>The change</h2>
          <label className="sr" htmlFor="pack">Change to recall</label>
          <select id="pack" value={card.id} onChange={e => {
            if (e.target.value === 'write') { setOwn('change'); return; }
            const p = PACKS.find(x => x.id === e.target.value); if (p) { setOwn(''); actions.chooseCard(p); }
          }}>
            {PACKS.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
            {card.id.startsWith('own-') && <option value={card.id}>{card.title}</option>}
            <option value="write">Write my own change</option>
          </select>
          {own === 'change' && <OwnChange onCancel={() => setOwn('')} onCard={c => { actions.chooseCard(c); setOwn(''); }} />}
          <dl className="change">
            <dt>Taught before</dt><dd className="old">{card.oldClaim}</dd>
            <dt>True since {nice(card.effectiveAt)}</dt><dd className="new">{card.newClaim}</dd>
          </dl>
          <p className="muted"><a href={card.source.url} target="_blank" rel="noreferrer">{card.source.name}</a></p>
          {approved ? <p className="done">Approved by {card.approvedBy}</p> : (
            <form className="row" onSubmit={e => { e.preventDefault(); if (name.trim()) actions.approve(name.trim()); }}>
              <label className="sr" htmlFor="who">Your name</label>
              <input id="who" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
              <button className="primary" disabled={!name.trim()}>Approve change</button>
            </form>
          )}
        </section>

        <section className={approved ? '' : 'locked'} inert={!approved}>
          <h2><span className="num">2</span>Sentences that teach the old fact</h2>
          {findings.length === 0 && <p>No sentence matched. Add one by hand below if you know it is there.</p>}
          <ul className="findings">
            {findings.map(f => (
              <li key={f.statementId} className={f.status}>
                <blockquote>{f.quote}</blockquote>
                <p className="muted">Version {f.version}, {f.location}{f.by === 'human' && ', added by hand'}</p>
                {f.nearNew && <p className="warn">Back blows are mentioned just before this. It may be part of the new steps.</p>}
                <div className="row">
                  <button aria-pressed={f.status === 'confirmed'} onClick={() => actions.decide(f, 'confirmed')}>Teaches the old fact</button>
                  <button aria-pressed={f.status === 'rejected'} onClick={() => actions.decide(f, 'rejected')}>It does not</button>
                </div>
              </li>
            ))}
          </ul>
          <details>
            <summary>Read every sentence and add a missed one</summary>
            {data.courses.map(c => <div key={c.courseId + c.version} className="all">
              <h3>{c.courseId}, version {c.version}</h3>
              {c.statements.filter(s => !findings.some(f => f.statementId === s.id && f.version === c.version)).map(s =>
                <button key={s.id} onClick={() => actions.markByHand(c, s)}>{s.text}<small>{s.location}</small></button>)}
            </div>)}
          </details>
          {unchecked.length > 0 && <p className="warn">Not checked: {unchecked.join('; ')}. Add those course files to include them.</p>}
        </section>

        <section className={confirmed ? '' : 'locked'} inert={!confirmed}>
          <h2><span className="num">3</span>Recall</h2>
          {!recalled ? <>
            <p>{confirmed ? `${people.length} people were taught a confirmed sentence.` : 'Confirm a sentence to see who was taught it.'}{card.effectiveAt > today() && ` This change takes effect on ${nice(card.effectiveAt)}, so nobody is recalled yet.`}{waitingFindings > 0 && confirmed > 0 && ` ${waitingFindings} ${waitingFindings === 1 ? 'suggestion still needs' : 'suggestions still need'} your decision.`}</p>
            <button className="primary" disabled={!people.length} onClick={() => actions.recall(people.length)}>Recall {people.length || ''} people</button>
          </> : <>
            <ul className="legend">
              <li><i className="since" />{since} learned it before it changed</li>
              <li><i className="outdated" />{exposed.length - since} were taught it after it had changed</li>
              <li><i className="updated" />{answered.length} answered and turned green</li>
            </ul>
            <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={people.length} aria-valuenow={answered.length} aria-label="People reached"><b style={{ width: `${people.length ? answered.length / people.length * 100 : 0}%` }} /></div>
            <p>{answered.length} answered, {released} already knew, {answered.length - released} saw the correction, {people.length - answered.length} waiting.</p>
            <div className="row">
              <button className="primary" disabled={!nextUp} onClick={() => setOpen(nextUp)}>Open the next question</button>
              {data.sample && <button disabled={!nextUp} onClick={() => actions.simulate(people)}>Simulate the rest</button>}
            </div>
            <Send waiting={people.length - answered.length} onReplies={actions.replies} onLinks={() => download('recall-links.csv',
              csv([['learner_id', 'link', 'message'], ...actions.links(people).map(([id, link]) => [id, link, `Something you learned has changed. One question: ${link}`])]), 'text/csv')} />
            <p className="muted">A two-minute correction instead of the whole course: about {Math.round(time.saved / 60)} hours less, assuming a {data.courses[0]?.minutes ?? 45}-minute course.</p>
          </>}
        </section>

        {state.log.length > 0 && <section>
          <h2>Record</h2>
          <p>{state.log.length} entries. {logOk ? 'Each entry matches the one before it.' : 'An entry was edited after it was written.'}</p>
          <div className="row">
            <button onClick={exportList} disabled={!exposed.length}>Download recall list</button>
            <button onClick={() => download('recall-record.json', JSON.stringify(state.log, null, 2), 'application/json')}>Download record</button>
          </div>
        </section>}
      </aside>

      <main>
        <div className="toggle" role="group" aria-label="View">
          <button aria-pressed={view === 'wall'} onClick={() => setView('wall')}>Wall</button>
          <button aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
        </div>
        {view === 'wall' ? <Wall certs={certs} onPick={id => { const [who] = JSON.parse(id); if (recalled && people.includes(who)) setOpen(who); }} /> : (
          <div className="table"><table>
            <thead><tr><th>Learner</th><th>Completed</th><th>Status</th></tr></thead>
            <tbody>{certs.map(c => <tr key={c.id}><td>{c.name}</td><td>{c.date}</td><td>{
              { clear: 'Not recalled', 'recalled-since': 'Recalled: changed after they learned it', 'recalled-outdated': 'Recalled: already out of date when taught', updated: 'Answered' }[c.status]
            }{c.status.startsWith('recalled') && <button className="link" onClick={() => setOpen(c.name)}>Open question</button>}</td></tr>)}</tbody>
          </table></div>
        )}
        <p className="caption" aria-live="polite">{recalled ? `${people.length - answered.length} certificates waiting. Select a turned card to see that person's question.` : `${certs.length} certificates on the wall.`}</p>
      </main>

      {open && <Learner key={open} card={card} name={open} done={outcomes[open]} getLink={() => actions.links([open])[0]?.[1]} onAnswer={o => actions.answer(open, o)} onClose={() => setOpen(undefined)} />}
    </div>
  );
}
