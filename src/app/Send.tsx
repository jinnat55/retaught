import { useState } from 'react';

export default function Send({ waiting, onLinks, onReplies }:
  { waiting: number; onLinks: () => void; onReplies: (text: string) => string }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  return (
    <div className="send">
      <h3>Send the question to people</h3>
      <p className="muted">Download one private link for each person, then mail them from your own email. A link holds no name. Each person sends back a short code.</p>
      <button onClick={onLinks} disabled={!waiting}>Download {waiting} links</button>
      <form onSubmit={e => { e.preventDefault(); setResult(onReplies(text)); setText(''); }}>
        <label htmlFor="replies">Paste the replies here</label>
        <textarea id="replies" rows={3} value={text} onChange={e => setText(e.target.value)} placeholder="One code, or a whole email" />
        <button disabled={!text.trim()}>Record the answers</button>
      </form>
      {result && <p role="status">{result}</p>}
    </div>
  );
}
