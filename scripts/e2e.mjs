// Whole flow at laptop and phone width, no key set. Exits non-zero on any failure or console error.
import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:4173/';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('dialog', d => d.accept());
  const errors = [];
  p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', e => errors.push(e.message));
  const shot = async n => { await p.waitForTimeout(2500); await p.screenshot({ path: `shots/${w}-${n}.png` }); };
  await p.goto(url); await p.getByText('240 certificates on the wall').waitFor(); await shot('1-start');
  await p.getByLabel('Your name').fill('Training lead'); await p.getByRole('button', { name: 'Approve change' }).click();
  const cards = p.locator('.findings li');
  for (const c of await cards.filter({ hasText: 'still cough' }).all()) await c.getByRole('button', { name: 'It does not' }).click();
  await cards.filter({ hasText: 'navel' }).getByRole('button', { name: 'Teaches the old fact' }).click();
  await p.getByRole('button', { name: /Recall 162 people/ }).click(); await shot('2-recalled');
  // Send one person their link, answer it on a separate page, and paste the code back.
  await p.getByRole('button', { name: 'Open the next question' }).click();
  await p.getByRole('button', { name: "Get this person's link to send" }).click();
  const link = await p.getByLabel('Link for this person').inputValue();
  await p.getByRole('button', { name: 'Close' }).click();
  const who = await b.newPage({ viewport: { width: w, height: h } });
  who.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await who.goto(link); await who.getByRole('button', { name: /Abdominal thrusts, repeated/ }).click();
  const code = await who.locator('.code').innerText();
  await who.screenshot({ path: `shots/${w}-answer.png`, fullPage: true });
  if (await who.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('answer page overflows');
  await who.close();
  await p.getByLabel('Paste the replies here').fill(`Done. ${code}`);
  await p.getByRole('button', { name: 'Record the answers' }).click();
  await p.getByText('1 recorded.').waitFor();
  const dl = p.waitForEvent('download');
  await p.getByRole('button', { name: 'Download 161 links' }).click(); await dl;
  await p.getByRole('button', { name: 'Open the next question' }).click();
  await p.getByRole('button', { name: /Abdominal thrusts, repeated/ }).click(); await shot('3-learner');
  await p.getByRole('button', { name: 'Close' }).click();
  await p.getByRole('button', { name: 'Simulate the rest' }).click(); await shot('4-done');
  await p.getByText('162 answered, ').waitFor();
  await p.getByText('Each entry matches').waitFor();
  // Switching to another change and back must keep the work and the record.
  await p.getByLabel('Change to recall').selectOption('allergen-nine-us');
  await p.getByLabel('Change to recall').selectOption('child-choking-2025');
  await p.getByText('162 answered, ').waitFor();
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (overflow || errors.length) { failed = true; console.log(w, { overflow, errors }); }
  await p.getByRole('button', { name: 'Reset the sample' }).click();
  await p.getByRole('button', { name: 'Use my own files' }).click();
  await p.getByLabel('Course files').setInputFiles('public/sample/paediatric-first-aid-v3.pptx');
  await p.getByLabel('Completion list').setInputFiles('public/sample/completions.csv');
  await p.getByRole('button', { name: 'Read my files' }).click();
  await p.getByText('Not checked: paediatric-first-aid version 4').waitFor();
  console.log(w, 'flow ok');
  await p.close();
}
await b.close(); process.exit(failed ? 1 : 0);
