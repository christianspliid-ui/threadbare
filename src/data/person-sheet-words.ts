/**
 * The person page's words (THR-1909, Inspector S2a — plan
 * `Docs/plans/2026-10-14-thr-1876-the-inspector.md` § D7.1).
 *
 * Words at the source (UI Laws 13/14): every label, sentence and ladder the person
 * rows say lives here, and the retiring profile tabs read the same copies until S4
 * deletes them — one wording, two readers, no drift (Law 27).
 */
import type { CohesionState } from '../engine/groups/groupQueries';

/** Section labels of the person page, sentence case (THR-1833 label rule). */
export const PERSON_ROW_LABELS = {
  fate: 'Fate',
  storySoFar: 'The story so far',
  revealedNotices: 'Word of them',
  underYourHand: 'Under your hand',
  intention: 'On their mind',
  currentWork: 'Their work',
  leadingAmbition: 'What they want most',
  whoTheyAre: 'Who they are',
  allegiance: 'Allegiance',
  nature: 'Nature',
  core: 'Core',
  personality: 'Personality',
  reputation: 'Reputation',
  words: 'Words',
  origin: 'Origin',
  domains: 'Domains',
  conditions: 'Conditions',
  bestowedPowers: 'Bestowed powers',
  slots: 'What they carry',
  knows: 'Knows',
  inactive: 'Inactive',
  disposition: 'Disposition',
  // THR-1992 — BondsTab's Blood section, moved word for word.
  blood: 'Blood',
  theWork: 'The work',
  designs: 'Designs',
  ambitions: 'Ambitions',
  arcSoFar: 'The arc so far',
  theirStory: 'Their story',
  timeline: 'Timeline',
  fullAccount: 'Full account',
  interactionRecord: 'Interaction record',
  // THR-2283 — both outcomes now show, so the label no longer says "Completed".
  completedAmbitions: 'Ambitions, and how they ended',
  intelligence: 'Intelligence',
  chapters: 'Chapters',
} as const;

/** THR-1992 — one Blood line per grudge, BondsTab's words: "There is blood between them and {name} — {cause}." */
export const BLOOD_LINE = { lead: 'There is blood between them and ', joiner: ' — ', tail: '.' } as const;

/**
 * THR-2072 — one Blood line per faction with an open price on this mortal: "{faction} has
 * put a price on their head." The faction name leads verbatim (faction names carry their
 * own "The"), so `lead` is empty.
 */
export const BOUNTY_BLOOD_LINE = { lead: '', tail: ' has put a price on their head.' } as const;

/** Facts-row left words (the `panel` shape's `left`). */
export const PERSON_FACT_WORDS = {
  archetype: 'Archetype',
  trade: 'Trade',
  calling: 'Calling',
  means: 'Means',
  godMark: "The god's mark",
  /** THR-1988 — the path the god chose for The First at the bond. */
  path: 'Path',
  rite: 'Rite',
  knowsTheWayTo: 'Knows the way to',
  keeps: 'Keeps',
  keepsFor: 'For',
  grip: 'Grip',
  rank: 'Rank',
  standingWith: 'Standing with {faction}',
  natureFirst: 'Most of all',
  natureNext: 'Also',
  reputation: 'Reputation',
  strategy: 'Strategy',
  becoming: 'Becoming',
  origin: 'Born to it',
  mark: 'Marked by',
  balanced: 'Balanced',
  primaryAmbition: 'Leading ambition',
  secondaryAmbition: 'Ambition',
  /** THR-2285: a minted want its holder carries but does not decide on — a mood. */
  moodAmbition: 'Carried, not pursued',
  reach: 'Reach',
  work: 'Work',
  control: 'Holds',
  spellKind: 'Spell',
} as const;

/** THR-2097 — a section label that carries its count: "What they carry · 4". */
export const PERSON_COUNTED_LABEL = '{label} · {n}';

/**
 * THR-2284: the hover on a want's heat word — a vendetta's "Against …" line and a soft
 * event-born want's "Born of …" line carry the same one, because they cool on one curve.
 */
export const PERSON_HEAT_HOVER = {
  label: 'How fresh this is',
  // THR-2291 adds the last sentence: the one place the aim's grip is explained.
  desc: 'Burning, then hot, then cooling; when it cools with nothing done, it ends. While it burns or runs hot, it decides where they go.',
} as const;

/**
 * THR-2285: the hover on a mood's kind word ("Carried, not pursued"). `{name}` is the
 * holder's name, filled by `personLine`.
 */
export const PERSON_MOOD_HOVER = {
  label: 'Carried, not pursued',
  desc: '{name} feels this but does not act on it. A mortal who makes their own choices would.',
} as const;

/**
 * THR-2097 (rule R6) — Who they are, told as one or two sentences instead of label-and-value
 * rows. One clause per fact, in this order; a missing fact drops its clause. `{x}` is the
 * fact's own word, drawn as a linked or tooltipped term; `{name}` is the person's name.
 * `opener` replaces the archetype clause when there is no archetype ("Kael works as…").
 */
export const WHO_THEY_ARE_CLAUSES = {
  archetype: '{A} {x}',
  trade: ' who works as {a} {x}',
  /** Trade with no archetype before it: the sentence opens on the name. */
  tradeOpener: '{name} works as {a} {x}',
  calling: ', and {a} {x} by calling.',
  /** Calling with nothing before it. */
  callingOpener: '{name} is {a} {x} by calling.',
  means: ' {name} {x}.',
  godMark: ' Your mark is on them: {x} — {line}',
  path: ' {name} walks {x}.',
  /** The rite line is already a whole sentence ("Bound in spring, … ."). */
  rite: ' {x}',
  knowsTheWayTo: ' {name} knows the way to {x}.',
  knowsTheWayToLead: ' {name} knows the way to {x} — {lead}.',
} as const;

/** THR-2097 — the means clause's verb phrase per wealth tier ("Kael earns enough to live on."). */
export const WHO_THEY_ARE_MEANS: Readonly<Record<'Destitute' | 'Getting by' | 'Comfortable' | 'Wealthy' | 'Magnate', string>> = {
  Destitute: 'has no money',
  'Getting by': 'earns enough to live on',
  Comfortable: 'lives in comfort',
  Wealthy: 'is wealthy',
  Magnate: 'is rich beyond counting',
};

/** "a" or "an" before a word — the clause templates' `{a}` / `{A}`. */
export function personArticle(word: string, capital = false): string {
  const a = /^[aeiou]/i.test(word) ? 'an' : 'a';
  return capital ? a.charAt(0).toUpperCase() + a.slice(1) : a;
}

/** THR-2097 (rule R7) — the leading nature chip: "{word} above all". */
export const NATURE_LEAD = '{word} above all';

/** THR-2149 — a lean the threading meeting wrote, as its own Nature chip. Never takes a prefix. */
export const NATURE_LEAN_CHIP = 'leaning {word}';

/**
 * THR-2149 — the hover on a reach tile's ▲ mark after a recent gain. `{band}` is
 * slightly / clearly / greatly (the Aftermath legend's slight · clear · great),
 * `{elapsed}` an `elapsedLabel` reading. The second form is for a gain with no band.
 * The closing clause states the rule, never whether this gain moved the word: the
 * growth change's tier flag is on the reach-share scale, not the word's own five
 * capability tiers, so it cannot tell.
 */
export const SHEET_GAIN_MARK_HEADING = '{reach} grew';
export const SHEET_GAIN_MARK_HOVER = 'Grew {band} {elapsed} ago, in {chapter}. A word spans a wide range, so it can hold through a gain.';
export const SHEET_GAIN_MARK_HOVER_NO_BAND = 'Grew {elapsed} ago, in {chapter}. A word spans a wide range, so it can hold through a gain.';

/**
 * THR-2182 — where a reach tile's rank word sits on its five-word ladder, in words
 * (Law 13: no "3 of 5"). Indexed by tier 0–4. Never "rung": the UL gives that word
 * to the god's card ladder (`Cosmology.md` § Rung).
 */
export const RANK_PLACE_WORDS: readonly [string, string, string, string, string] = [
  'Bottom of the ladder',
  'Low on the ladder',
  'Middle of the ladder',
  'High on the ladder',
  'Top of the ladder',
];
/** The tile's second line below the top: "Middle of the ladder · next Fearsome". */
export const RANK_PLACE_LINE = '{place} · next {next}';
/** The tile's second line at the top of the ladder. */
export const RANK_TOP_LINE = 'Top of the ladder';
/** The rank word's hover: the whole ladder, low to high. */
export const RANK_LADDER_HOVER = '{reach}, low to high: {ladder}.';

/** The empty and gated lines a row says instead of going blank (Law 4). */
export const PERSON_EMPTY_LINES = {
  natureHidden: "You haven't observed {name} closely enough to read their character.",
  reputationUnheard: "No one has spoken of {name}'s reputation to you.",
  originHidden: "The story of {name}'s origins remains unknown to you.",
  storyTooThin: "You sense there is more to {name}'s story, but the threads between you are too thin to read it.",
  noWork: 'No long work under way.',
  ambitionsHidden: "You don't yet know what drives {name}.",
  arcEmpty: 'Nothing yet worth the telling.',
  completedNone: '{name} has no ambition behind them yet.',
  completedHidden: "You don't yet know what {name} has accomplished.",
  chaptersNone: 'No chapter has named them yet.',
} as const;

/**
 * Company cohesion as a sentence (THR-74) — never `Cohesion: 0.62` (the raw number
 * lives in the DebugPanel Companies tab). Moved from `OverviewTab.tsx`.
 */
export const COHESION_SENTENCE: Record<CohesionState, string> = {
  bound: 'Their bond holds fast — they move as one.',
  holding: 'They hold together, for now.',
  frayed: 'The bonds between them are beginning to fray.',
  breaking: 'They are on the verge of parting ways.',
};

/**
 * Standing rivalries as one sentence (THR-731). Never "Rivals: 2" and never the `since`
 * tick. Beyond two names the list stops naming and counts *in words*. Moved from
 * `OverviewTab.tsx`.
 */
export function rivalsSentence(rivals: readonly string[]): string {
  if (rivals.length === 1) return `There is blood between them and ${rivals[0]}.`;
  if (rivals.length === 2) return `There is blood between them and both ${rivals[0]} and ${rivals[1]}.`;
  return `There is blood between them and ${rivals[0]}, ${rivals[1]}, and others besides.`;
}

/** Cooperation strategy keys as the words the Bonds tab shows (moved from `BondsTab.tsx`). */
export const DISPOSITION_LABEL_MAP: Record<string, string> = {
  'tit-for-tat': 'Repays in kind',
  'grudger': 'Forgives slowly',
  'pavlov': 'Learns from pain',
  'always-cooperate': 'Trusting soul',
  'always-defect': 'Looks out for themselves',
};

/** Locked backstory strata (moved from `ChronicleTab.tsx`). */
export const LOCKED_STRATUM_TEXT: Record<2 | 3 | 4, string> = {
  2: 'There are stories {name} shares only with those who have proven their devotion.',
  3: 'The fears and contradictions within {name} are visible only to a true champion of the divine.',
  4: 'Only when {name} becomes an aspect of the divine can the full truth be read in their threads.',
};

/** A strategic history outcome, worded (the Designs row; was a ✓ / ✕ glyph). */
export const DESIGN_OUTCOME_WORD: Record<'completed' | 'failed' | 'stalled', string> = {
  completed: 'finished',
  failed: 'failed',
  stalled: 'stalled',
};

/** An intelligence record's reliability, worded. */
export const RELIABILITY_WORD: Record<'reliable' | 'uncertain' | 'dubious', string> = {
  reliable: 'Reliable',
  uncertain: 'Uncertain',
  dubious: 'Dubious',
};

/** A chapter still being told (was "active · step N"). */
export const CHAPTER_UNDER_WAY = 'under way';

/** `{name}` substitution for the lines above. */
export function personLine(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);
}
