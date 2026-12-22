import JSZip from 'jszip';
import type { Completion, Statement } from './types.ts';

/** Split plain text or Markdown into statements. Each one carries its heading and the lines before it as context,
 *  because the kill test showed that isolated bullets ("Contains numbers") are unmatchable without them. */
export function statementsFromText(text: string, file = 'course', window = 6): Statement[] {
  const out: Statement[] = []; let heading = ''; const recent: string[] = [];
  text.split(/\r?\n/).forEach((raw, line) => {
    const h = /^#{1,6}\s+(.*)/.exec(raw);
    if (h) { heading = h[1].trim(); recent.length = 0; }
    for (const part of (h ? h[1] : raw).split(/(?<=[.!?])\s+(?=[A-Z"])/)) {
      const t = part.replace(/^\s*(?:(?:[*\-•>|]|\d{1,3}[.)](?=\s))\s*)*/, '').replace(/\s+/g, ' ').trim();
      if (t.length < 8) continue;
      out.push({ id: `${file}:${line + 1}:${out.length}`, location: `${file}, line ${line + 1}`, text: t, context: [heading, ...recent].join('\n') });
      recent.push(t); if (recent.length > window) recent.shift();
    }
  });
  return out;
}

/** Learner completions: learner_id,course_id,version,completed_at. Rejects bad rows instead of guessing. */
export function completionsFromCsv(csv: string): { rows: Completion[]; errors: string[] } {
  const [head = [], ...lines] = parseCsv(csv); const cols = head.map(c => c.trim());
  const need = ['learner_id', 'course_id', 'version', 'completed_at'];
  const missing = need.filter(n => !cols.includes(n));
  if (missing.length) return { rows: [], errors: [`Missing column: ${missing.join(', ')}`] };
  const rows: Completion[] = [], errors: string[] = [];
  lines.forEach((l, i) => {
    const v = l.map(x => x.trim()); const g = (n: string) => v[cols.indexOf(n)] ?? '';
    const at = g('completed_at'); const d = new Date(at + 'T00:00:00Z');
    if (!g('learner_id') || !g('course_id') || !g('version') || !/^\d{4}-\d{2}-\d{2}$/.test(at) || isNaN(+d) || d.toISOString().slice(0, 10) !== at) errors.push(`Row ${i + 2}: missing learner, course or version, or invalid date "${at}"`);
    else rows.push({ learnerId: g('learner_id'), courseId: g('course_id'), version: g('version'), completedAt: at });
  });
  return { rows, errors };
}


/** RFC 4180 style: quoted fields may hold commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  const t = text.replace(/^\uFEFF/, '').trim();
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  row.push(cell); rows.push(row); return rows;
}

const MAX_ZIP = 25 * 1024 * 1024, MAX_PARTS = 400, MAX_PART_CHARS = 2_000_000;
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => {
  if (e[0] !== '#') return ENT[e] ?? m;
  const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n <= 0x10ffff ? String.fromCodePoint(n) : m;
});

async function open(file: Blob | ArrayBuffer | Uint8Array, pick: RegExp) {
  const size = file instanceof Blob ? file.size : file.byteLength;
  if (size > MAX_ZIP) throw new Error('File is larger than 25 MB');
  const zip = await JSZip.loadAsync(file instanceof Blob ? await file.arrayBuffer() : file)
    .catch(() => { throw new Error('This file is not a readable .pptx or SCORM zip'); });
  const names = Object.keys(zip.files).filter(n => pick.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  if (names.length > MAX_PARTS) throw new Error('Too many parts in this file');
  return Promise.all(names.map(async name => {
    const xml = await zip.files[name].async('string');
    if (xml.length > MAX_PART_CHARS) throw new Error(`Part is too large: ${name}`);
    return { name, xml };
  }));
}

function toStatements(blocks: { title: string; lines: string[]; where: string }[], file: string): Statement[] {
  return blocks.flatMap(b => {
    const recent: string[] = [];
    return statementsFromText(b.lines.join('\n'), file).map((s, i) => {
      const out = { ...s, id: `${file}:${b.where}:${i}`, location: b.where, context: [b.title, ...recent.slice(-6)].join('\n') };
      recent.push(s.text); return out;
    });
  });
}

/** PowerPoint: slide text, tables and speaker notes. XML is read as text only; nothing is executed. */
export async function statementsFromPptx(file: Blob | ArrayBuffer | Uint8Array, name = 'course.pptx'): Promise<Statement[]> {
  const all = await open(file, /^ppt\/(slides\/slide\d+\.xml|notesSlides\/(_rels\/)?notesSlide\d+\.xml(\.rels)?)$/);
  const rels = new Map(all.filter(p => p.name.endsWith('.rels')).map(p => [p.name.replace('_rels/', '').replace(/\.rels$/, ''), /slide(\d+)\.xml/.exec(p.xml)?.[1]]));
  const blocks = all.filter(p => !p.name.endsWith('.rels')).map(p => {
    // Splitting on the closing tag stays fast even for a hostile file with unclosed tags.
    const lines = p.xml.replace(/<a:br\b[^<>]*>/g, '<a:t> </a:t>').split('</a:p>')
      .map(chunk => [...chunk.matchAll(/<a:t(?: [^<>]*)?>([^<]*)<\/a:t>/g)].map(t => decode(t[1])).join(''))
      .filter(l => l.trim() && !/^\d+$/.test(l.trim()));
    const n = /(\d+)\.xml$/.exec(p.name)![1];
    const where = p.name.includes('notesSlide') ? `notes of slide ${rels.get(p.name) ?? n}` : `slide ${n}`;
    return { title: lines[0] ?? '', lines, where };
  });
  if (!blocks.some(b => b.lines.length)) throw new Error('No readable slide text found');
  return toStatements(blocks, name);
}

/** SCORM package: visible text of its HTML pages. Scripts and styles are removed, never run. */
export async function statementsFromScorm(file: Blob | ArrayBuffer | Uint8Array, name = 'course.zip'): Promise<Statement[]> {
  const parts = await open(file, /\.x?html?$/i);
  const blocks = parts.map(p => {
    // Line breaks in the source are only spacing in HTML, so they are collapsed before block tags become breaks.
    const text = decode(p.xml.replace(/<(script|style)\b[\s\S]*?(<\/\1\s*>|$)/gi, ' ').replace(/<!--[\s\S]*?(-->|$)/g, ' ').replace(/\s+/g, ' ')
      .replace(/<\/(p|div|li|h[1-6]|tr|title)>|<br\s*\/?>/gi, '\n').replace(/<[^<>]*>/g, ' '));
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    return { title: lines[0] ?? '', lines, where: p.name };
  });
  if (!blocks.some(b => b.lines.length)) throw new Error('No readable HTML pages found in this package');
  const words = blocks.flatMap(b => b.lines).join(' ');
  if (/enable javascript/i.test(words) || (words.length < 200 && (await open(file, /\.js$/i)).length))
    throw new Error('This package builds its text with JavaScript, which is never run, so it cannot be checked');
  return toStatements(blocks, name);
}
