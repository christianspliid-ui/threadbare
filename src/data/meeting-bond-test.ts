/**
 * The bond test — Meet The First's climax. THR-868 (WS6).
 *
 * One universal template, not a pool. This beat happens exactly once per run and
 * closes the meeting, so its variety comes from the sphere-flavored hand and the
 * per-hunger god-voice line rather than from template selection.
 *
 * **The bond always forms** (Christian, grill verdict 5). Fate decides only how
 * the mortal receives it. A defiant First still bonds, and defies you — failure
 * writes the relationship's character, it never denies the relationship.
 *
 * Register: plain and descriptive — events, people, motivations. No lyrical
 * abstraction. The prose says what the person does and why.
 *
 * Plan: `Docs/plans/2026-07-30-thr-868-meet-the-first-nudge-conversion.md`
 * Authoring spec: `.claude/skills/encounter-pipeline/reference/` (nudge authoring)
 */

import type { BondTest } from '../types/meetingEncounter';

/**
 * Hand of 8. Sphere coverage: mind, spirit, light, darkness, life, time — six
 * spheres, above the ≥4 authoring floor — plus two sphere-less common cards so
 * no god can be priced or gated out of the climax.
 *
 * No `poleLean` on any card: the bond resolves a *reception*, not a value pole.
 * A lean here would be inert, and an inert authored field is how dead content
 * starts. Cards move the odds; the band names how the mortal takes it.
 *
 * Costs run 0–4 against a 35-per-sphere starting pool, under the
 * `meetingNudgeCostCap` ceiling of about 5.8 (THR-2216).
 */
const BOND_NUDGES: BondTest['nudges'] = [
  {
    id: 'bond.steady_the_room',
    imageTag: 'generic.ward',
    name: 'Still the room',
    essenceCost: 0,
    forecastDelta: 0.06,
    effectLine: 'A quiet room is easier to be spoken to in.',
    bandProse: {
      critical_success: 'In the quiet they hear you clearly, and do not mistake it for their own thought.',
      failure: 'The quiet only makes them aware that something has arranged it.',
    },
  },
  {
    id: 'bond.name_them',
    imageTag: 'generic.focus',
    name: 'Say {their} name',
    sphere: 'mind',
    essenceCost: 3,
    forecastDelta: 0.14,
    effectLine: 'Being known by name is hard to argue with.',
    bandProse: {
      critical_success: 'They answer the name before they think to be frightened of who used it.',
      success: 'They turn toward the name like it was a hand on their shoulder.',
      critical_failure: 'Hearing that name from nowhere is the worst thing that has happened to them.',
    },
  },
  {
    id: 'bond.show_the_debt',
    imageTag: 'generic.memory',
    name: 'Show the old debt',
    sphere: 'time',
    essenceCost: 4,
    forecastDelta: 0.16,
    effectLine: '{They} already owe{s} you. This is the reminder.',
    bandProse: {
      critical_success: 'They understand they have been carried before, and that they never asked why.',
      success: 'The old night comes back with a witness in it.',
      failure: 'They resent the debt more than they are grateful for the survival.',
    },
  },
  {
    id: 'bond.warmth',
    imageTag: 'generic.warmth',
    name: 'Warm {their} hands',
    sphere: 'life',
    essenceCost: 2,
    forecastDelta: 0.10,
    effectLine: 'A body that is not braced listens better.',
    bandProse: {
      success: 'They notice their hands are warm and decide not to question it yet.',
      near_miss: 'The warmth arrives and they wait for the price of it.',
    },
  },
  {
    id: 'bond.lamp',
    imageTag: 'generic.light',
    name: 'Light the lamp',
    sphere: 'light',
    essenceCost: 2,
    forecastDelta: 0.11,
    effectLine: 'Something small goes right, in front of {them}.',
    bandProse: {
      critical_success: 'A lamp lighting itself is a small miracle, and they take it as one.',
      failure: 'They put the lamp out and stand in the dark on purpose.',
    },
  },
  {
    id: 'bond.long_shadow',
    imageTag: 'generic.dark',
    name: 'Stand in the doorway',
    sphere: 'darkness',
    essenceCost: 2,
    forecastDelta: 0.11,
    effectLine: 'Some people need to be certain something is there.',
    bandProse: {
      success: 'They look at the shape in the doorway and stay where they are.',
      failure: 'They have seen enough of what stands in doorways.',
    },
  },
  {
    id: 'bond.old_prayer',
    imageTag: 'generic.blessing',
    name: 'Answer an old prayer',
    sphere: 'spirit',
    essenceCost: 3,
    forecastDelta: 0.15,
    effectLine: 'A late answer still counts as an answer.',
    bandProse: {
      critical_success: 'They had stopped believing anyone was counting. Someone was.',
      success: 'The answer comes late, and they take it anyway.',
      critical_failure: 'The answer comes far too late to be a kindness.',
    },
  },
  {
    id: 'bond.say_nothing',
    imageTag: 'generic.mercy',
    name: 'Say nothing',
    essenceCost: 0,
    forecastDelta: 0.04,
    effectLine: 'Some people decide better without being pushed.',
    bandProse: {
      success: 'They speak first, which means the choice was theirs.',
      near_miss: 'They speak first, and what they say is a question you do not answer.',
    },
  },
];

/**
 * Per-hunger god-voice framing, one line each for all ten hungers.
 *
 * Diegetic teaching only (grill verdict 10): the line frames *why this god is
 * reaching*, in the god's own terms. It never explains the interface.
 */
const GOD_VOICE_BY_HUNGER: Record<string, string> = {
  gather: 'You have collected many things. This is the first one that will collect back.',
  witness: 'You have watched thousands of these. This is the first one you want to be seen by.',
  preserve: 'Everything you have held onto was already finished. This one is not.',
  reshape: 'You have bent stone and weather. A person bends differently, and knows it is happening.',
  reclaim: 'Something was taken from you. This is the hand you get to take back with.',
  consume: 'You are hungry, and this one is offering. Notice that you want them whole.',
  sever: 'You have cut everything loose. Here is the one tie you are choosing to make.',
  kindle: 'You have set fires in dry country. This one will burn on its own once lit.',
  bind: 'You have bound rivers and roads to their courses. This is the first that can refuse.',
  wander: 'You have never stayed anywhere. This is the first thing you would come back for.',
  // THR-891 — the two hungers this table was missing when `HungerId` still
  // said ten. Keyed bare, like every line above; `BondBeat` narrows the
  // stored dotted id before the lookup.
  haunt: 'You have sat at the edge of a thousand sleeps and never been named. This is the first one you want awake.',
  illuminate: 'You have burned the shadows out of whole houses. This is the first thing you are slow to look straight at.',
};

/** Used for any hunger with no authored variant — never a blank beat. */
const GOD_VOICE_FALLBACK =
  'You have reached for a great many things. This is the first one that can reach back.';

/**
 * The bond test.
 *
 * THR-2057: lines carry `{name}` and pronoun tokens; every renderer passes the
 * test through `personalizeBondTest` (engine/bondTestVoice.ts) for the mortal.
 *
 * Difficulty sits at `fair` — the climax should usually land well, because the
 * lesson is "you shift the odds", not "the game punishes you at the door". The
 * two worst bands stay reachable, which is what makes `awe` mean anything.
 */
export const MEETING_BOND_TEST: BondTest = {
  id: 'meeting.bond_test',
  setup:
    '{name} is alone, doing something ordinary — and stops, because {they} can tell {they} {is} being looked at. '
    + 'Not by anyone in the room. {They} stand{s} very still and wait{s} to find out what is looking.',
  purposeLine: 'How {name} takes you',
  difficulty: 0.35,
  factorLines: [
    { text: '{name} has wanted something to be out there for a long time.', polarity: 'for' },
    { text: 'The last person who watched {them} this closely wanted something.', polarity: 'against' },
    { text: 'Nobody has come looking for {them} before.', polarity: 'for' },
  ],
  nudges: BOND_NUDGES,
  godVoiceByHunger: GOD_VOICE_BY_HUNGER,
  godVoiceFallback: GOD_VOICE_FALLBACK,
  receptions: {
    awe: {
      prose:
        '{name} goes down on the floor where {they} stand{s}, not to worship — {their} legs simply stop holding {them}. '
        + 'When {they} can speak, {they} ask{s} what you want {them} to do. {They} mean{s} it as a real question.',
      traitSeed: 'struck_by_the_first_sight',
    },
    devotion: {
      prose:
        '{name} straightens up and says yes before you have asked anything. '
        + '{They} spend{s} the rest of the night deciding what {they} will have to give up, and {is} calm about it.',
      traitSeed: 'gave_the_answer_first',
    },
    bargain: {
      prose:
        '{name} asks what this costs. When you do not answer, {they} name{s} {their} own terms out loud, '
        + 'to the empty room, so that both of you have heard them.',
      traitSeed: 'named_their_own_terms',
    },
    doubt: {
      prose:
        '{name} agrees, and does not believe it. {They} check{s} the room twice for someone playing a trick, '
        + 'and {is} back at work in the morning as if nothing happened, waiting to be proven a fool.',
      traitSeed: 'waiting_to_be_fooled',
    },
    defiance: {
      prose:
        '{name} tells you no, out loud, to the ceiling. Then {they} feel{s} the tie hold anyway, '
        + 'and understand{s} that refusing was never one of the options. {They} will not forgive that.',
      traitSeed: 'bound_against_their_word',
    },
  },
};
