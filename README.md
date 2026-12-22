# Retaught

**Cars get recalled. What people were taught does not. We fix that.**

When a guideline changes, teams fix the slide. The people who already passed the old course keep the old fact.
Retaught finds the sentence that teaches it, works out who was taught that sentence, and asks each of them one question.
Only those who answer with the old fact, or are unsure, see the correction.

**Live demo:** https://jinnat55.github.io/retaught/

![The certificate wall during a recall](docs/wall.png)

## How it works

1. **Change.** A person approves a change card: old fact, new fact, date and source.
2. **Sentences.** Keyword rules suggest sentences in PowerPoint, SCORM or Markdown courses. A person confirms or rejects each one, and can add missed ones.
3. **Recall.** Confirmed sentences are joined to completion records. "Learned before it changed" and "taught after it had changed" are kept apart. Someone who later completed a version that was checked and found clean is not recalled; an unchecked version clears nobody.
4. **Question.** One scenario question, then the correction with its source.
5. **Send.** Download one private link per person, or copy a single one. The learner answers on their own phone and sends back a short code. Paste the codes, or a whole email, to record them.
6. **Record.** Every decision goes into a hash-chained log that can be downloaded.

No account, no API key, no server of our own. Course files and learner lists stay in the browser.

## Run it

Needs Node 22.6 or newer.

```bash
npm ci
npm run dev        # open the address it prints
npm test
npm run build
```

`npm run dev` opens with the sample loaded. To use your own data, choose **Use my own files**. The completion list is a CSV with `learner_id,course_id,version,completed_at`.

## Sample data

The company and all 240 learners are made up. The course decks are our own text, built by `scripts/make_sample.py`.
The guideline change is real: on 22 October 2025 the American Heart Association replaced abdominal thrusts alone with alternating back blows and abdominal thrusts for a conscious choking child
([source](https://newsroom.heart.org/news/updated-cpr-guidelines-tackle-choking-response-opioid-related-emergencies-and-a-revised-chain-of-survival)).
This is not first aid instruction. Take an accredited course.

## How good are the suggestions?

Checked on 22 December 2026 against sentences from search excerpts of public choking handouts and policies, for the sample change only. The sentences were labelled by an AI assistant, not by a first aid trainer.

| Set | Sentences that teach the old step: found | Suggestions that were right |
|---|---|---|
| Used to adjust the rules (7 sources) | 7 of 7 | 7 of 11 |
| Held back, not used for adjusting (8 sources) | 4 of 4 | 4 of 11 |

So expect to reject more suggestions than you confirm on some material. Most wrong ones are a single step inside a correct procedure, or a warning such as "do not use abdominal thrusts on babies". A suggestion with back blows mentioned just before it is marked and listed last (on the held-back set all 3 marked ones were wrong). Both sets are small, and whole documents were not tested.

## Limits

- Suggestions come from keyword rules. They can miss a sentence or flag a correct one, which is why a person decides.
- You send the links from your own email or chat. Retaught does not send mail.
- A link carries the question in the part after `#`, which is not sent to a web server. It holds a random ticket, not a name.
- A reply code has a check digit against typing mistakes, not a signature. It does not prove who answered, and someone who reads the link's contents could make one.
- Replies must be pasted into the same browser that made the links.
- The log reveals partial edits. It is not tamper-proof: someone who rewrites the whole chain will not be detected.
- SCORM packages that build their text with JavaScript cannot be read, because course scripts are never run.
- A person counts as answered after one question. There is no later re-check yet.
- A version of a course that was not loaded is listed as "not checked".

## Business model (assumptions, not yet tested with buyers)

For companies with 200 to 5,000 frontline staff who must show their training is current. It sits beside the learning system they already use.
Starter $99 a month up to 100 learners, Growth $1 per learner per month, and, as a planned product, maintained change-card libraries at $2,000 a year per industry.

## Built with

React, TypeScript, Vite, three.js, JSZip, Archivo and Source Serif 4 fonts (SIL Open Font License), python-pptx for the sample decks. Built with the help of AI coding assistants.

MIT License.
