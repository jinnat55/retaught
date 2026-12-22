import { useEffect, useRef, useState } from 'react';
import type { Invite } from '../core/link.ts';
import { replyCode } from '../core/link.ts';
import { grade, nextStep, refutation } from '../core/correction.ts';
import type { ChangeCard } from '../core/types.ts';

/** The page a learner opens from their link. It saves nothing and sends nothing. */
export default function Answer({ invite }: { invite: Invite | null }) {
  const [picked, setPicked] = useState<number>();
  const [copied, setCopied] = useState(false);
  const result = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (picked !== undefined) result.current?.focus(); }, [picked]);
  if (!invite) return <main className="answer"><h1>This link does not work.</h1><p>Part of it may be missing. Ask the person who sent it to send it again.</p></main>;
  const card = { ...invite.card, title: '', severity: 'major', approvedBy: null } as ChangeCard;
  const fix = refutation(card);
  const code = picked === undefined ? '' : replyCode(invite.ticket, picked);
  return (
    <main className="answer">
      <p className="muted">Retaught</p>
      {picked === undefined ? <>
        <p>Something you learned has changed. One question.</p>
        <h1>{card.probe.question}</h1>
        {card.probe.options.map((o, i) => <button key={i} className="option" onClick={() => setPicked(i)}>{o.text}</button>)}
      </> : <>
        {nextStep(grade(card, picked)) === 'release'
          ? <><h1 className="ok" ref={result} tabIndex={-1}>You already know the new step.</h1><p>{fix.now}</p></>
          : <><h1 ref={result} tabIndex={-1}>This has changed.</h1>
              <p className="muted">What you may have learned</p><p className="old">{fix.old}</p>
              <p className="muted">What to do now. {fix.change}</p><p className="new">{fix.now}</p></>}
        <p><a href={fix.source.url} target="_blank" rel="noreferrer">{fix.source.name}</a> ({new URL(fix.source.url).hostname})</p>
        <section>
          <h2>Send this code back</h2>
          <p>Reply to the message that brought you here with this code, so your record can be updated.</p>
          <p className="code">{code}</p>
          <button onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Copied' : 'Copy the code'}</button>
        </section>
      </>}
    </main>
  );
}
