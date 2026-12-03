// src/data/want-endings.ts
//
// How an event-born want ends, and what the player reads when it does (THR-2283,
// slice 1 of the THR-2281 design "a want has an end").
//
// Each template with a row here closes by exactly one named ending, chosen by the first
// trigger in authored order that holds. Its `completion` N-of-M rule no longer closes
// it (the skill milestones stay as beats, with their toasts). A template without a row
// keeps today's path unchanged — that is the fail-soft, and it is every everyday want.
//
// The chronicle line and the sheet's Story row live on the same row, so the two can
// never disagree about how a want ended. Lives outside `ambition-templates.ts` on
// purpose: that file is where the aim design's builds (THR-2280) work.
//
// Tokens: `{name}`, the pronoun tokens `resolveAmbitionProseFor` fills (`{they}`,
// `{them}`, …), `{culprit}`, `{holding}`, `{wrong}`, `{want}`, `{Want}`, `{deed}`
// (chronicle clause) and `{deedRow}` (Story-row clause), `{newCulprit}`, `{more}`.
// Every token has a worded fallback (`WANT_ENDING_TOKEN_FALLBACKS`), so no line ever
// renders a raw token or an id.
//
// Slice 1 rows: the three vengeance templates, Reclaim the Homeland. Slice 2
// (THR-2284) adds the five soft templates; ticket THR-2287 writes the variants.

import type { GraphCondition } from '../types/ambition';

export type WantEndingOutcome = 'completed' | 'abandoned';

/**
 * What closes a want by this ending.
 *
 * - `condition`: a graph condition, evaluated with the `pursues` edge as context.
 * - `template_abandonment`: any of the template's own `abandonmentTriggers` (the
 *   forgiveness or hope trait, the settled-elsewhere dwell) — one source for both.
 * - `cooling`: the edge's heat reached the floor on the milestone pass.
 * - `work`: a completed work in the want's name (the work-completion door only).
 */
export type WantEndingTrigger =
  | { readonly kind: 'condition'; readonly condition: GraphCondition }
  | { readonly kind: 'template_abandonment' }
  | { readonly kind: 'cooling' }
  | { readonly kind: 'work' };

export interface WantEnding {
  readonly id: string;
  readonly outcome: WantEndingOutcome;
  readonly trigger: WantEndingTrigger;
  /** Write the grudge edge against the culprit when this ending closes the want. */
  readonly grudge?: true;
  /** The chronicle and alert line. */
  readonly chronicle: string;
  /** The sheet's Story row and the arc strip line. */
  readonly storyRow: string;
}

export interface WantEndingRow {
  /**
   * How a line names the want itself: "vow against {culprit}". Read through `{want}`
   * (and `{Want}` at the head of a sentence) by the system endings, which belong to no
   * one template.
   */
  readonly wantPhrase: string;
  readonly endings: readonly WantEnding[];
}

/** The three endings that belong to the system, not a template. All `abandoned`. */
export type SystemWantEndingId = 'displaced' | 'replaced' | 'died';

/** Line pairs for the system endings. `died` has a second line for a holder with more than one. */
export const SYSTEM_WANT_ENDINGS: Readonly<Record<SystemWantEndingId, {
  readonly chronicle: string;
  readonly chronicleMany?: string;
  readonly storyRow: string;
  readonly grudge?: true;
}>> = {
  displaced: {
    chronicle: "What {newCulprit} did has driven all else from {name}'s mind. {Want} is set aside.",
    storyRow: 'Set {want} aside when {newCulprit} wronged {them}.',
  },
  replaced: {
    chronicle: "A worse wrong has taken the place of {name}'s {want}: it is {newCulprit} that {name} means to answer now. The grudge against {culprit} stays.",
    storyRow: 'Set {want} aside for a worse wrong, done by {newCulprit}. The grudge stays.',
    grudge: true,
  },
  died: {
    chronicle: "{name}'s {want} died with {them}, unkept.",
    chronicleMany: "{name}'s {want} died with {them}, unkept, and {more} besides.",
    storyRow: 'Died with it unkept.',
  },
};

// ─── Shared endings ───────────────────────────────────────────────

/** Killed the culprit with their own hand. Checked first: it is also a culprit dead. */
const BY_OWN_HAND: WantEnding = {
  id: 'by_own_hand',
  outcome: 'completed',
  trigger: { kind: 'condition', condition: { type: 'grievance_culprit_struck', harmClasses: ['named_death'] } },
  chronicle: "With that, {name}'s {want} is kept. Nothing is lighter for it.",
  storyRow: 'Killed {culprit}, and kept the vow.',
};

/** The culprit died by another's hand. Never kept; no grudge — there is no one to hold it against. */
const OUTLIVED: WantEnding = {
  id: 'outlived',
  outcome: 'abandoned',
  trigger: { kind: 'condition', condition: { type: 'grievance_culprit_eliminated' } },
  chronicle: "It was not {name}'s hand. The {want} has no one left to fall on.",
  storyRow: 'Outlived {culprit}. The vow was never kept.',
};

/** The holder's harm on the culprit weighs as much as the wrong. */
const ANSWERED: WantEnding = {
  id: 'answered',
  outcome: 'completed',
  trigger: { kind: 'condition', condition: { type: 'grievance_culprit_struck' } },
  chronicle: "With that, {name}'s {want} is kept. {deed}",
  storyRow: 'Kept the vow against {culprit}: {deedRow}.',
};

const VENGEANCE_FORGAVE: WantEnding = {
  id: 'forgave',
  outcome: 'abandoned',
  trigger: { kind: 'template_abandonment' },
  chronicle: '{name} has let go of what {culprit} did. There is no vow now, and no grudge.',
  storyRow: 'Forgave {culprit}.',
};

const VENGEANCE_WENT_COLD: WantEnding = {
  id: 'went_cold',
  outcome: 'abandoned',
  trigger: { kind: 'cooling' },
  grudge: true,
  chronicle: "{name}'s {want} has gone cold with nothing done. The grudge stays.",
  storyRow: 'Let the vow against {culprit} go cold. The grudge stays.',
};

const VENGEANCE: WantEndingRow = {
  wantPhrase: 'vow against {culprit}',
  endings: [BY_OWN_HAND, OUTLIVED, ANSWERED, VENGEANCE_FORGAVE, VENGEANCE_WENT_COLD],
};

/**
 * The table. Template id → its ordered endings. A template absent here keeps the
 * N-of-M path and its own completion and abandonment prose.
 */
export const WANT_ENDINGS: Readonly<Record<string, WantEndingRow>> = {
  ambition_seek_revenge: VENGEANCE,
  ambition_avenge_fallen: VENGEANCE,

  // Encounter-born: its edge names nobody today, so only **forgave** and **went_cold**
  // are reachable (plan § Where this must agree with the aim design, item 2). Its two
  // lines name the wrong instead of a culprit; if the aim design gives it one, the
  // vengeance endings above apply with no change here.
  ambition_avenge_the_wrong: {
    wantPhrase: 'anger over {wrong}',
    endings: [
      BY_OWN_HAND,
      OUTLIVED,
      ANSWERED,
      {
        id: 'forgave',
        outcome: 'abandoned',
        trigger: { kind: 'template_abandonment' },
        chronicle: '{name} has let go of {wrong}. There is no vow now.',
        storyRow: 'Let go of {wrong}.',
      },
      {
        id: 'went_cold',
        outcome: 'abandoned',
        trigger: { kind: 'cooling' },
        grudge: true,
        chronicle: "{name}'s {want} has gone cold with nothing done.",
        storyRow: 'Let the anger over {wrong} go cold.',
      },
    ],
  },

  ambition_reclaim_homeland: {
    wantPhrase: 'vow to take back {holding}',
    endings: [
      {
        id: 'retaken',
        outcome: 'completed',
        trigger: { kind: 'condition', condition: { type: 'grievance_holding_retaken' } },
        chronicle: '{name} has taken {holding} back from {culprit}.',
        storyRow: 'Took {holding} back.',
      },
      {
        id: 'settled_elsewhere',
        outcome: 'abandoned',
        trigger: { kind: 'template_abandonment' },
        chronicle: '{name} has made a home far from {holding}, and no longer means to take it back.',
        storyRow: 'Made a home elsewhere and let {holding} go.',
      },
      {
        id: 'went_cold',
        outcome: 'abandoned',
        trigger: { kind: 'cooling' },
        grudge: true,
        chronicle: "{name}'s {want} has gone cold with nothing done. The grudge against {culprit} stays.",
        storyRow: 'Never took {holding} back. The grudge stays.',
      },
    ],
  },
};

/**
 * Worded fallbacks, one per token, used when the world cannot supply a value — a
 * culprit node gone, an event with no target. Never an id, never a raw token.
 */
export const WANT_ENDING_TOKEN_FALLBACKS: Readonly<Record<string, string>> = {
  name: 'Someone',
  culprit: 'the one who wronged them',
  newCulprit: 'another',
  holding: 'what was taken',
  wrong: 'what was done',
  deed: 'It is done.',
  deedRow: 'it is done',
  more: 'one thing more',
};

/**
 * What a deed did, by harm class: a chronicle sentence and a Story-row clause. `{target}`
 * is the deed's target node (the razed hall, the seized mill), else the culprit.
 * Ticket THR-2287 writes the variants; these are the working set.
 */
export const WANT_ENDING_DEED_CLAUSES: Readonly<Record<string, { readonly chronicle: string; readonly storyRow: string }>> = {
  property_destroyed: { chronicle: '{target} lies razed.', storyRow: 'razed {target}' },
  holding_seized: { chronicle: '{target} answers to {name} now.', storyRow: 'took {target}' },
  network_severed: { chronicle: "The ties {culprit} worked through are cut.", storyRow: "cut {culprit}'s ties" },
  afflicted: { chronicle: '{culprit} wears the mark of it.', storyRow: 'laid a curse on {culprit}' },
  named_death: { chronicle: 'Nothing is lighter for it.', storyRow: 'killed {culprit}' },
};

/** The ending row for a template, or undefined (fail-soft: today's path). */
export function getWantEndingRow(templateId: string | undefined): WantEndingRow | undefined {
  return templateId ? WANT_ENDINGS[templateId] : undefined;
}

/** Whether a template's wants close by named ending rather than by N-of-M. */
export function hasWantEndings(templateId: string | undefined): boolean {
  return getWantEndingRow(templateId) !== undefined;
}
