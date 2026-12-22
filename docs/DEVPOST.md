# Devpost form text

## Project name
Retaught

## Tagline
Cars get recalled. What people were taught does not. We fix that.

## Inspiration
In October 2025 the American Heart Association changed what to do when a conscious child is choking. Courses can be edited in a day. The people who already passed the old course are still holding the old step.

## What it does
Retaught takes one approved change, finds the sentences in your courses that teach the old fact, traces them to the people who completed that version, and gives each of them a private link with one question. They answer on their own phone and send back a short code. Only those who answer with the old fact, or are unsure, see the correction. Every decision goes into a record you can download.

## How we built it
React, TypeScript and Vite, with a three.js certificate wall. PowerPoint and SCORM files are read in the browser with JSZip. Keyword rules suggest sentences and a person decides. Exposure is computed by plain, tested code. The log is hash-chained with Web Crypto. No server of ours, account or API key: the question travels in the link.

## Challenges
Telling a sentence that teaches the old step from one that only mentions it. In the sample course, "Do not give abdominal thrusts while a choking child can still cough forcefully" is correct, yet it matches. That is why nothing is recalled until a person confirms the sentence.

## Accomplishments
The whole flow runs end to end at laptop and phone widths with no key.

## What we learned
Change-only training is not new. The useful part is the link from one sentence to the people who were taught it.

## What is next
Automatic email and reply collection, signed replies, learning system connectors, and a pilot with a childcare provider.

## Business model (assumptions)
Buyer: the training or compliance lead at a company with 200 to 5,000 frontline staff. Starter $99 a month up to 100 learners; Growth $1 per learner per month; planned change-card libraries $2,000 a year per industry.

## Built with
react, typescript, vite, three.js, jszip, web-crypto, python-pptx

## Third-party acknowledgements
React, Vite, three.js, JSZip, Archivo and Source Serif 4 (SIL OFL), python-pptx, Playwright, Kokoro text-to-speech (video voice), the American Heart Association guideline release (source of the change). Built with AI coding assistants. Sample learners are made up.

## Links
- Code: https://github.com/jinnat55/retaught
- Live demo: https://jinnat55.github.io/retaught/
