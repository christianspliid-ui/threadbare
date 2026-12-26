/**
 * Milestone Beat content — god-side breadth beats (THR-613, plan §4.2, Slice 2b).
 *
 * Where a Deepening beat marks **Axis A** (your reach got *deeper* — a Domain Capability
 * tier crossing, `ascendant-deepening-beats.ts`), a Milestone beat marks **Axis B**: your
 * palette got *wider*. It fires when the god's holdings in the world cross a threshold
 * worth naming, and — unlike a Deepening — it **grants a card**, because breadth is
 * exactly the axis where a new verb is the honest reward.
 *
 * The one milestone in v1 is the essence-source milestone: it hooks THR-611's shipped
 * source model (`essenceSources.ts`) rather than inventing a trigger system, firing at
 * `MILESTONE_SOURCES_FOR_BEAT` controlled sources **or** the first `flowering` source
 * (`MILESTONE_FLOWERING_FOR_BEAT`) — whichever the god reaches first. Detection and
 * enqueue live in `phaseAscendantProgression`, which already owns the Director's
 * `pending` slot and runs immediately before it (so the beat preempts the cadence draw
 * with zero Director change — the mutex-safe seam).
 *
 * GRANT NOTE — why `loc.open_markets`, and why this is not a fake reveal.
 * Slice 2's Deepening beats deliberately grant nothing: the only reach-gated cards are the
 * eight signatures, already handed out by the acquisition beats, so re-offering one would
 * lie about a card the god already holds. The milestone does not have that problem. The
 * five source verbs are all granted together by the Wellspring (THR-1747: now
 * `beat.milestone.the_wellspring`; formerly the pool beat), so they
 * are out — but `loc.open_markets` is a shipped, fully-implemented, ascendant-facing,
 * Gold-reach economy card (prosperity up, unrest down; real prose; real cost) that **no
 * beat grants and no starter floor reveals** (the floor is empty since THR-501). It is
 * therefore unreachable today: a real capability the player can never fire. Granting it
 * here is a genuine widening of the palette, thematically exact (you have made the world
 * yield to you; now you can make it *trade*), and reuses shipped content rather than
 * authoring a new verb. See `ASCENDANT_ACTION_BUCKETS` for its `unlockable-generic`
 * bucket: `reach: 'gold'` is the card's cosmic-energy axis, not a `requiresReach` gate,
 * so it surfaces for every run once unlocked — correct for a breadth card, which by
 * definition reaches *outside* the two permanent domains.
 *
 * VOICE (THR-609 plain register). Second-person, player-as-god, indirect intervention.
 * Deterministic and identical every run, so the prose carries no `enrichProse`
 * placeholders and never counts ("three sources", "+1 card") — the growth is narrated.
 */

import type { BeatDefinition } from '../types/ascendantBeat';
import {
  MILESTONE_SOURCE_BEAT_ID,
  MILESTONE_COMPANY_BEAT_ID,
  MILESTONE_GATHERING_BEAT_ID,
  MILESTONE_EMPTY_ROAD_BEAT_ID,
  MILESTONE_GUTTERING_THREAD_BEAT_ID,
  WELLSPRING_MILESTONE_BEAT_ID,
  MILESTONE_HELD_GROUND_BEAT_ID,
  MILESTONE_FIRST_STAGE_BEAT_ID,
  MILESTONE_FIRST_REBUKE_BEAT_ID,
} from './player-progression';
import { DOOM_STAY_TEMPLATE_ID } from './doom-stay-content';
import { RIVAL_REBUKE_TEMPLATE_ID } from './rival-rebuke-content';
import type { SpineBeatPresentation } from './ascendant-beat-content';
import {
  LESSON_TABLE, LESSON_MOVE_BEAT_ID, LESSON_CLAIM_BEAT_ID, LESSON_TEND_BEAT_ID, LESSON_SEEK_BEAT_ID, LESSON_BIND_BEAT_ID,
} from './lessons-content';

/**
 * The milestone (breadth) beats. `kind: 'milestone'`; enqueued directly by
 * `phaseAscendantProgression` on a holdings threshold, never drawn from the cadence pool
 * (hence no `weight` and no `BEAT_KIND_WEIGHTS` entry — that map is `Partial`). No
 * `templateId`: the presentation is the authored map below, not an `enrichProse`
 * template. `trigger` is `{ kind: 'turn' }` so a `__DEBUG.fireBeat` force-offer is
 * unconditional. `identity.sphere: 'order'` matches the granted card's `sphereAffinity`.
 */
export const ASCENDANT_MILESTONE_BEATS: readonly BeatDefinition[] = [
  {
    // THR-1747: the Wellspring milestone. Enqueued by `phaseAscendantProgression` at
    // bond + WELLSPRING_MILESTONE_TICKS_AFTER_BOND — the five source verbs used to be a
    // cadence-pool lottery (`beat.pool.invest.the_wellspring`, kept as a template only so
    // old histories resolve). Grants the whole find→claim→build→defend loop together,
    // because the verbs are useless apart.
    beatId: WELLSPRING_MILESTONE_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'star', sphere: 'spirit' },
    grantsActionIds: [
      'loc.find_source', 'loc.claim_source',
      'loc.consecrate_source', 'loc.sanctify_source', 'loc.defend_source',
    ],
  },
  {
    beatId: MILESTONE_SOURCE_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'gold', sphere: 'order' },
    // THR-616 P2: the same milestone that hands over `loc.open_markets` also
    // grants the two first divine *economic* verbs — Bless the Harvest and Blight
    // — because this is the moment the world's livelihoods enter the player's
    // hands ("a god who holds ground can lean on the ground"), for good or ill.
    // Both were shipped-but-unreachable (no beat granted them, the THR-501 floor
    // is empty), exactly the orphan case the open_markets grant note describes.
    // NOTE (design): a dedicated economy-onset beat — e.g. keyed to the P1
    // livelihood tug (a threaded agent's home crossing into Famine/Glut) — would
    // frame these more precisely than the order-themed source milestone; folding
    // them in here is the additive reachability fix, re-homing is a later refinement.
    grantsActionIds: [
      'loc.open_markets', 'loc.bless_harvest', 'loc.blight',
      // THR-618 P4: the remaining divine economic verbs ride the same
      // livelihoods-in-hand moment (beat grants, never starter:true).
      'loc.reveal_vein', 'loc.guide_caravan', 'loc.sour_mine',
    ],
  },
  {
    // THR-74: the company milestone. Enqueued by `phaseAscendantProgression` the first
    // time a threaded company exists — the moment loose bonded mortals gather into a
    // band. `identity.sphere: 'spirit'` matches `company.bless`'s sphereAffinity, so the
    // beat and its granted card share a register. `trigger` is `{ kind: 'turn' }` so a
    // `__DEBUG.fireBeat` force-offer is unconditional, like the source milestone.
    beatId: MILESTONE_COMPANY_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'heart', sphere: 'spirit' },
    grantsActionIds: ['company.bless'],
  },
  {
    // THR-74: the gathering-bonds milestone. Enqueued by `phaseAscendantProgression` the
    // first time the ascendant threads DRAW_TOGETHER_MIN_THREADED_FOR_UNLOCK living mortals
    // — the moment "draw them together" first has raw material. Unlocks the formation tool
    // *before* any company exists, so the player can gather their first band deliberately.
    // `identity.sphere: 'spirit'` matches `company.draw_together`'s sphereAffinity, so the
    // beat and its granted card share a register. `trigger: { kind: 'turn' }` keeps a
    // `__DEBUG.fireBeat` force-offer unconditional, like the other milestones.
    beatId: MILESTONE_GATHERING_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'heart', sphere: 'spirit' },
    grantsActionIds: ['company.draw_together'],
  },
  {
    // THR-732: the empty-road milestone. Enqueued by `phaseAscendantProgression` the
    // first time a company the ascendant was bound to has disbanded — which is also
    // Reunite's own precondition, so the card arrives with something to target.
    // Grants both remaining company verbs at once; see MILESTONE_EMPTY_ROAD_BEAT_ID.
    // `identity.sphere: 'spirit'` matches Reunite's sphereAffinity (Sunder's is
    // 'dusk' — the beat takes the register of the verb it is actually *about*, since
    // the beat's subject is the loss, not the breaking). `trigger: { kind: 'turn' }`
    // keeps a `__DEBUG.fireBeat` force-offer unconditional, like the other milestones.
    beatId: MILESTONE_EMPTY_ROAD_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'heart', sphere: 'spirit' },
    grantsActionIds: ['company.reunite', 'company.sunder'],
  },
  {
    // THR-773: the guttering-thread milestone. Enqueued by `phaseAscendantProgression`
    // the first time a mortal the ascendant is threaded to falls into the broken
    // state — which is also Rekindle's own precondition, so the card arrives with
    // someone to point it at. See MILESTONE_GUTTERING_THREAD_BEAT_ID for why the
    // consequence must land before the answer to it.
    // `identity.sphere: 'spirit'` matches `divine.rekindle_thread`'s sphereAffinity,
    // so the beat and its granted card share a register. `trigger: { kind: 'turn' }`
    // keeps a `__DEBUG.fireBeat` force-offer unconditional, like the other milestones.
    beatId: MILESTONE_GUTTERING_THREAD_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'heart', sphere: 'spirit' },
    grantsActionIds: ['divine.rekindle_thread'],
  },
  {
    // THR-1747: the held-ground milestone. Enqueued by `phaseAscendantProgression` at
    // MILESTONE_HELD_GROUND_FLOWERING flowering sources. Grants the four held-ground
    // income cards that shipped with no grant path. `loc.place_of_power` is granted as
    // it is; making it actually create a place of power is THR-1751.
    beatId: MILESTONE_HELD_GROUND_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'star', sphere: 'spirit' },
    grantsActionIds: [
      'hex.tap_source', 'hex.claim_resource', 'hex.claim_dominion', 'loc.place_of_power',
    ],
  },
  {
    // THR-2207: the first-stage milestone. Enqueued by `phaseAscendantProgression` the
    // first tick the Doom clock stands past its opening stage after the bond. Grants Stay
    // the Unmaking, the god's one answer to the clock, the moment the clock first bites.
    beatId: MILESTONE_FIRST_STAGE_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'star', sphere: 'time' },
    grantsActionIds: [DOOM_STAY_TEMPLATE_ID],
  },
  {
    // THR-2209: the first-rebuke milestone. Enqueued by `phaseAscendantProgression` the
    // first tick a rival's hand has landed unabsorbed on the god's ground since the bond.
    // Grants Rebuke, the god's answer to that hand, while the place can still be rebuked.
    beatId: MILESTONE_FIRST_REBUKE_BEAT_ID,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'star', sphere: 'force' },
    grantsActionIds: [RIVAL_REBUKE_TEMPLATE_ID],
  },
  // 2026-12-22: the lessons (`lessons-content.ts`, `engine/lessons.ts`). The five place
  // cards the Wellspring handed over together now arrive as the player does each step.
  ...LESSON_TABLE.filter(row => row.beatId).map((row): BeatDefinition => ({
    beatId: row.beatId!,
    kind: 'milestone',
    trigger: { kind: 'turn' },
    identity: { reach: 'star', sphere: 'spirit' },
    grantsActionIds: [...row.grants],
  })),
];

/** Look a milestone beat up by id. Null when the id is not a milestone beat. */
export function getMilestoneBeatById(beatId: string): BeatDefinition | null {
  return ASCENDANT_MILESTONE_BEATS.find(b => b.beatId === beatId) ?? null;
}

/**
 * Authored presentation per milestone beat, keyed by `beatId`. Slice 3's modal wiring
 * reads this in place of the generic `KIND_PRESENTATION.milestone` copy (the same
 * arrangement `DEEPENING_BEAT_PRESENTATION` has). Plain register: the vignette names what
 * the god's sources have *become* and hands over the market verb as its consequence.
 */
export const MILESTONE_BEAT_PRESENTATION: Readonly<Record<string, SpineBeatPresentation>> = {
  [LESSON_MOVE_BEAT_ID]: {
    eyebrow: 'The God Walks',
    title: 'You Need Not Stay Beside Your First',
    prose:
      'Until now you have stood where your First stands. You can walk the land yourself. Where you go, the dark draws back and you see what is there. Your cards fall where you stand, and those you play for a mortal bite deeper while that mortal is near you. Walking costs you nothing but the time it takes.',
    cta: 'Walk',
  },
  [LESSON_CLAIM_BEAT_ID]: {
    eyebrow: 'First Ground',
    title: 'A Place of Your Own',
    prose:
      'A town or a shrine near you can be made yours. Claim it and its people turn a little toward you, and what they give comes to you as essence each day. Go and stand near one, then play the card on it.',
    cta: 'Receive',
  },
  [LESSON_TEND_BEAT_ID]: {
    eyebrow: 'Tended Ground',
    title: 'What You Hold Can Grow',
    prose:
      'The place is yours, and it gives little yet. Tend it and it gives more. Tend it enough and it flowers, and pays you double. A place you hold keeps the dark back around it, and cards that need you on the spot can fall there while you are far away. Tending and defending it still need you near. Each place you hold costs a little to keep, and each further place costs more than the last.',
    cta: 'Receive',
  },
  [LESSON_SEEK_BEAT_ID]: {
    eyebrow: 'Further Ground',
    title: 'More Than Is in Sight',
    prose:
      'There is more ground worth holding than the towns and shrines you can see. Power lies unclaimed in springs, hollows and old stones. Search the land around you for such a place. Once you have found one, you can take it for your own.',
    cta: 'Receive',
  },
  [LESSON_BIND_BEAT_ID]: {
    eyebrow: 'Another Thread',
    title: 'More Than One Mortal',
    prose:
      'You have followed one mortal through her first stories. Your thread can hold others. Mortal Thread is in your hand again. Stand where a mortal stands, or find one where a mortal you hold already is, and play it on them. They are then yours to watch over as she is. Each one you hold brings you essence, and each has stories that will ask for your cards. You see the land around a mortal you hold, and your cards can fall where they stand.',
    cta: 'Receive',
  },
  [WELLSPRING_MILESTONE_BEAT_ID]: {
    eyebrow: 'The Wellspring',
    title: 'Ground That Could Feed You',
    prose:
      'There is ground in the world that could be made to feed you: places where the devotion of mortals pools instead of draining away. Claimed and named, such a place becomes a source of your own, and it gives you strength of its particular kind, tide after patient tide. A source left untended stays shallow, and one left unguarded can be bled by hands that are not yours. Learn the whole of it now: to find such a place, to claim it and turn it toward you, to deepen what it gives until it flowers, and to hold it fast when something comes to drain it.',
    cta: 'Receive',
  },
  [MILESTONE_HELD_GROUND_BEAT_ID]: {
    eyebrow: 'Held Ground',
    title: 'The Land Has Learned Your Shape',
    prose:
      'Your wellsprings have flowered, and more than one of them. The land around them has learned your shape: roads bend toward them, and the earth answers when you press on it. A god this rooted can do more than tend. You can sink a claim into the land and hold it as yours, bind a vein of the world\'s wealth to your will, draw a steady siphon from a source, and wake the deep lines under a place until power gathers there.',
    cta: 'Receive',
  },
  [MILESTONE_FIRST_STAGE_BEAT_ID]: {
    eyebrow: 'The First Stage',
    title: 'The Ending Has Begun to Move',
    prose:
      'The Unmaking has taken its first real step. It will take the next one whether you watch or not, and nothing you hold will turn it back. But you are not nothing. You can set your will against it and hold the hour: while you hold, the ending comes slower. Holding costs you every day, from the same essence that moves your mortals, so every day you hold it is a day you chose the world over them. It is yours now as Stay the Unmaking. You will find it on the Doom panel, and on your own page.',
    cta: 'Receive',
  },
  [MILESTONE_FIRST_REBUKE_BEAT_ID]: {
    eyebrow: "A Rival's Hand",
    title: 'Another God Has Touched What Is Yours',
    prose:
      'A rival god has pressed its will on a place of yours, and the place gave ground. It will come again where you are not watching. But a god can answer a god. Go to the place it pressed and rebuke it there: the place will hold against it for a few days, and some of what it took comes back. The rival will remember that you did.',
    cta: 'Receive',
  },
  [MILESTONE_SOURCE_BEAT_ID]: {
    eyebrow: 'A Wellspring',
    title: 'What Your Freeholds Have Become',
    prose:
      'The places you took have stopped merely belonging to you and started paying you back. Pilgrims wear a path to them; keepers argue over who tends them; the roads between them are busier than the roads around them. A god who holds ground can lean on the ground. A god whose ground is wanted can lean on everyone who wants it — and there is a square, in some town below, that has been waiting for you to notice what it could be.',
    cta: 'Receive',
  },
  [MILESTONE_COMPANY_BEAT_ID]: {
    eyebrow: 'A Company',
    title: 'The Bonds You Followed Have Gathered',
    prose:
      'Somewhere on the road below, mortals you have watched found each other and chose to travel as one. They share a fire now, and a name, and the small quarrels of people who have thrown their lots together. A band is a fragile thing — one bitter league can scatter it — but it is also a thing a god can bless, and a blessing on a company is a blessing on every road they will walk while it holds.',
    cta: 'Receive',
  },
  [MILESTONE_GATHERING_BEAT_ID]: {
    eyebrow: 'Scattered Threads',
    title: 'The Bonds You Hold Are More Than One',
    prose:
      'You have reached into more than a single life now. Threads run from you to mortals scattered across the world, each walking their own road, none yet knowing the others exist. A god cannot march them into ranks — but a god can pull, gently, on the threads themselves, and let those you have touched feel the tug toward one another. Draw them together, and where their roads cross a company may yet be born.',
    cta: 'Receive',
  },
  [MILESTONE_EMPTY_ROAD_BEAT_ID]: {
    eyebrow: 'An Empty Road',
    title: 'One of Yours Has Come Apart',
    prose:
      'A company you had a hand in is finished. They divided what there was to divide, and made the promises people make when they know they will not keep them, and walked out in different directions. None of them are dead. That is the part worth sitting with: every one of those roads still leads somewhere, and they all still remember the fire. A god who can see all of them at once can put a name back into their dreams — or, knowing now exactly how a band comes apart, do it deliberately to somebody else\'s.',
    cta: 'Receive',
  },
  [MILESTONE_GUTTERING_THREAD_BEAT_ID]: {
    eyebrow: 'A Guttering Thread',
    title: 'One of Yours Has Nothing Left',
    prose:
      'Someone you are bound to has been worn down past the point where they answer anything. They are not dead. They are not even injured, exactly — they have simply stopped, the way a fire stops without ever deciding to, and the road they were walking goes on without them. You could wait. People do come back from this, slowly, if the world is kind and nothing else asks anything of them. Or you could spend something of yourself — not a blessing, not a nudge, the real thing — and put your own fire in them where theirs went out. They will know it is yours. That is not a side effect.',
    cta: 'Receive',
  },
};

/**
 * THR-2237 — the "A Rival's Hand" gift, named. When a rival's landing can still be
 * rebuked, the gift says who pressed which place and its button takes the god there
 * ("Go to {place}"). `{rival}` / `{place}` are names. With nothing left to rebuke the
 * gift falls back to its authored copy and "Receive" (Law 43: never a raw token).
 */
export const FIRST_REBUKE_FILLED = {
  prose:
    '{rival} has pressed its will on {place}, and the place gave ground. It will come again where you are not watching. But a god can answer a god. Go there and rebuke it: the place will hold against it for a few days, and some of what it took comes back. The rival will remember that you did.',
  cta: 'Go to {place}',
} as const;

/** The gift's title, prose and button for a named landing, or null to keep the authored copy. */
export function firstRebukeGiftCopy(
  landing: { rivalName: string; placeName: string } | null,
): { title: string; prose: string; cta: string } | null {
  const rival = landing?.rivalName?.trim();
  const place = landing?.placeName?.trim();
  if (!rival || !place) return null;
  const authored = MILESTONE_BEAT_PRESENTATION[MILESTONE_FIRST_REBUKE_BEAT_ID];
  return {
    title: authored.title,
    prose: FIRST_REBUKE_FILLED.prose.replace('{rival}', rival).replace('{place}', place),
    cta: FIRST_REBUKE_FILLED.cta.replace('{place}', place),
  };
}

/**
 * The chronicle line written when the essence-source milestone fires (plan §4.3).
 * One sentence, plain register. Consumed by `phaseAscendantProgression` at the enqueue
 * point, so chronicle ↔ milestone beat stay 1:1.
 */
export function milestoneChronicleProse(beatId: string): string {
  // Lesson gifts write their own Chronicle line (`engine/lessons.ts`).
  if (beatId === WELLSPRING_MILESTONE_BEAT_ID) {
    return 'You learned where devotion pools in the world, and how to make such ground your own.';
  }
  if (beatId === MILESTONE_HELD_GROUND_BEAT_ID) {
    return 'Your wellsprings flowered and the land learned your shape. You learned to hold ground outright, and to draw on it.';
  }
  if (beatId === MILESTONE_FIRST_STAGE_BEAT_ID) {
    return 'The Unmaking took its first step, and you learned to stand against it. It cannot be stopped, but it can be slowed, for as long as you pay to hold it.';
  }
  if (beatId === MILESTONE_FIRST_REBUKE_BEAT_ID) {
    return 'A rival god pressed on a place of yours, and you learned to answer it there.';
  }
  if (beatId === MILESTONE_SOURCE_BEAT_ID) {
    return 'Your wellsprings came into their own. What you had only held, you now draw upon — and the world began to trade on the strength of it.';
  }
  if (beatId === MILESTONE_COMPANY_BEAT_ID) {
    return 'The mortals you followed gathered into a company and took to the road as one. What binds them is yours to steady now, for as long as the band holds together.';
  }
  if (beatId === MILESTONE_GATHERING_BEAT_ID) {
    return 'Your threads reached into more than one life at last, and you learned to pull them gently toward each other — scattered souls drawn to gather where their roads cross.';
  }
  if (beatId === MILESTONE_EMPTY_ROAD_BEAT_ID) {
    return 'A company of yours came apart on the road, and its people scattered without dying. You learned that an ending is not always final — and that you now know precisely where the seams of a fellowship lie.';
  }
  if (beatId === MILESTONE_GUTTERING_THREAD_BEAT_ID) {
    return 'One of the mortals you hold was worn down until nothing in the world could move them. You learned that a life can stop without ending — and that yours is a fire that can be lent.';
  }
  // Fail-soft (NFP #4): an un-authored milestone still writes an honest line rather
  // than crashing the phase or printing an id at the player.
  return 'Something you built in the world came into its own.';
}
