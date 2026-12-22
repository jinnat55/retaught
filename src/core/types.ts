// Shared contracts. UI, API route and tests all import from here. Dates are ISO yyyy-mm-dd.
export type Severity = 'critical' | 'major' | 'minor'; // set by a human on the change card, never by the model

export interface ChangeCard {
  id: string;
  title: string;
  oldClaim: string;          // what used to be taught
  newClaim: string;          // what the source says now
  effectiveAt: string;       // day the new claim became true
  severity: Severity;
  source: { name: string; url: string; checkedAt: string };
  /** Deterministic matcher. Omit for cards typed in by a user: those need the LLM judge or manual marking. */
  /** `nearby`: words of the new step. A match near them is still suggested, but marked and listed last. */
  rule?: { any: string[]; context?: string; exclude?: string; maxLength?: number; nearby?: string };
  probe: Probe;
  approvedBy: string | null; // no card can start a recall until a person approves it
}
export interface Probe { question: string; options: { text: string; kind: 'old' | 'new' | 'other' }[] }

export interface Statement { id: string; location: string; text: string; context: string }
export interface CourseVersion { courseId: string; version: string; publishedAt: string; minutes: number; statements: Statement[] }

export interface Finding {
  cardId: string; courseId: string; version: string; statementId: string; location: string; quote: string;
  by: 'rule' | 'llm' | 'human';
  nearNew?: boolean; // the new step is mentioned close by, so this may be part of correct text
  status: 'suggested' | 'confirmed' | 'rejected'; // only 'confirmed' findings may expose learners
}
export interface Completion { learnerId: string; courseId: string; version: string; completedAt: string }

export interface Exposure {
  learnerId: string; cardId: string; courseId: string; version: string; completedAt: string;
  kind: 'superseded-since' | 'already-outdated'; // true when taught, or already outdated on the day it was taught
  daysExposed: number;
  findings: string[]; // statementIds
}
export type Outcome = 'held-old-belief' | 'unsure' | 'already-knew';
export interface Receipt { seq: number; at: string; type: string; data: unknown; prev: string; hash: string }
