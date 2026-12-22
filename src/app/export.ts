/** Spreadsheet apps run cells that start with = + - @ as formulas, so those are prefixed. */
export const csv = (rows: (string | number)[][]) => rows.map(r => r.map(v => {
  const s = String(v); const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}).join(',')).join('\n');

export function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
