import { useEffect, useRef, useState } from 'react';
import type { ChangeCard, Outcome } from '../core/types.ts';
import { grade, nextStep, refutation } from '../core/correction.ts';

/** What the recalled person sees: one question, then the correction with its source. */
export default function Learner({ card, name, done, getLink, onAnswer, onClose }:
  { card: ChangeCard; name: string; done?: Outcome; getLink: () => string | undefined; onAnswer: (o: Outcome) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [outcome, setOutcome] = useState(done);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const result = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (outcome) result.current?.focus(); }, [outcome]);
  const fix = refutation(card);
  const [link, setLink] = useState('');
  return (
    <dialog ref={dialog} className="phone" onClose={onClose} aria-label={`Recall question for ${name}`}>
      <div className="phone-top"><span>{name}</span><button className="link" onClick={() => dialog.current?.close()}>Close</button></div>
      <div className="phone-body" aria-live="polite">
        {!outcome ? <>
          <p className="muted">Something you learned has changed. One question.</p>
          <h2>{card.probe.question}</h2>
          {card.probe.options.map((o, i) => (
            <button key={o.text} className="option" onClick={() => { const r = grade(card, i); setOutcome(r); onAnswer(r); }}>{o.text}</button>
          ))}
          <button className="link" onClick={() => { const l = getLink(); if (l) { setLink(l); void navigator.clipboard?.writeText(l).catch(() => {}); } }}>Get this person's link to send</button>
          {link && <p><input className="linkbox" readOnly value={link} aria-label="Link for this person" onFocus={e => e.target.select()} /><a href={link} target="_blank" rel="noreferrer">Open it as the learner</a></p>}
        </> : nextStep(outcome) === 'release' ? <>
          <h2 className="ok" ref={result} tabIndex={-1}>You already know the new step.</h2>
          <p>{fix.now}</p>
          <p className="muted">Nothing else to do.</p>
        </> : <>
          <h2 ref={result} tabIndex={-1}>This has changed.</h2>
          <p className="muted">What you may have learned</p><p className="old">{fix.old}</p>
          <p className="muted">What to do now. {fix.change}</p><p className="new">{fix.now}</p>
          <p><a href={fix.source.url} target="_blank" rel="noreferrer">{fix.source.name}</a></p>
        </>}
      </div>
    </dialog>
  );
}
