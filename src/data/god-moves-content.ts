/**
 * The god's moves: what the map offers between two stories (2026-12-27).
 *
 * Three rounds of agent players said the same thing: "I never did anything on the map
 * except wait." The loop was built (claim, tend, defend, walk) but the map never showed
 * where a card could land or what it would give, and nothing ever asked. Christian chose
 * "One real decision per chapter" for map time (2026-12-17), and: "Explanatory text
 * should be tooltips" (2026-12-17), "use the icon in the UI" (2026-12-11).
 *
 * So: every move open right now stands on its hex as a small card-shaped mark with its
 * price, the words in its hover, and a press aims the card there. A few times a season,
 * when a chapter closes on a move that is new or that matters, the clock is held once.
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | GOD_MOVES_ENABLED            | true | Master switch: false draws no marks and never holds the clock |
 * | GOD_MOVES_SHOWN              | 3    | Marks on the map at once (the cap keeps this short of a strategy layer) |
 * | GOD_MOVE_CLAIMS_SHOWN        | 2    | Places to claim marked at once, nearest first |
 * | GOD_MOVE_ASKS_ENABLED        | true | Whether a closed chapter may hold the clock for a move |
 * | GOD_MOVE_ASKS_PER_SEASON     | 2    | Holds a season at most: eight an age, about eight minutes of the four hours |
 * | GOD_MOVE_SCORE               | …    | Ranking: a rival at your place, then her next story, then ground that pays, then tending, then ground held for reach |
 * | GOD_MOVE_WALK_TO_CLAIM_HEXES | 6    | How far a known place may lie to be marked as worth walking to (half a day's walk; farther is the atlas's business) |
 * | GOD_MOVE_PAYING_PLACES       | 2    | The first places pay for themselves at once (`model:economy`); later ones are held for the circle and Dominion |
 */
import type { IconName } from './icons/iconRegistry';

export const GOD_MOVES_ENABLED: boolean = true;
export const GOD_MOVES_SHOWN = 3;
export const GOD_MOVE_CLAIMS_SHOWN = 2;
export const GOD_MOVE_ASKS_ENABLED: boolean = true;
/**
 * The ask for a move waits until the closed chapter's ending has been read (agent round 22:
 * after "Let the world turn" a move banner stopped the clock before the chapter's answer).
 * `false` asks the moment a chapter closes, as before.
 */
export const GOD_MOVE_ASK_WAITS_FOR_THE_ENDING: boolean = true;
/** Ticks an unread ending holds the ask back; an ending left unread longer no longer silences the map. */
export const GOD_MOVE_ASK_ENDING_WAIT_TICKS = 12;
/**
 * Holds a season. The loop model counts each as a stop of about a minute
 * (`npm run model:loops`, row "The map move"): at 2 an age gains eight minutes; a hold
 * after every chapter would add twenty-eight and agent players already say Play pauses too often.
 */
export const GOD_MOVE_ASKS_PER_SEASON = 2;
/**
 * From the economy model (`npm run model:economy -- --set places=N`): places one and two
 * return 262 essence for 45 spent, places three and four about what they cost, and from
 * the fifth a place costs cards. So the first two are ranked as income and the rest as reach.
 */
export const GOD_MOVE_PAYING_PLACES = 2;

/**
 * The claim card lands only inside the circle, one hex wide at first, so a place to claim
 * was marked only for a god already standing beside it (the first played run of this
 * build offered no claim in 150 ticks). A known place this near is marked as a walk.
 */
export const GOD_MOVE_WALK_TO_CLAIM_HEXES = 6;

export type GodMoveKind = 'defend' | 'walk' | 'claim' | 'tend';

/** The cards behind each kind of move. Walk is the Move verb and has no card. */
export const GOD_MOVE_CARD: Readonly<Record<Exclude<GodMoveKind, 'walk'>, string>> = {
  claim: 'loc.consecrate_source',
  tend: 'loc.sanctify_source',
  defend: 'loc.defend_source',
};

/** Higher goes first. `claimReach` is a place held for the circle and Dominion, not for pay. */
/**
 * A place the claim card reaches where a held mortal stands, or where her road ends, is
 * ranked above everything but a defence, and its hover names her: held ground is the one
 * thing done on the map that a story feels (`heldGround.ts`). Agent round 21: all three
 * players acted on the map only when told to, and none could say what a claim was for.
 */
export const GOD_MOVE_CLAIM_NAMES_THE_STORY: boolean = true;

export const GOD_MOVE_SCORE = {
  defend: 100,
  claimForStory: 90,
  walk: 80,
  claim: 70,
  walkToClaim: 65,
  tend: 50,
  walkStands: 45,
  claimReach: 40,
  walkToClaimReach: 35,
} as const;

/** Why a move ranks where it does, kept on the move so the ranking can be read (`__DEBUG.getGodMoves()`). */
export const GOD_MOVE_REASON = {
  defend: 'a rival is at a place you hold',
  walk: "a held mortal's road ends outside your circle",
  walkStands: 'a held mortal stands outside your circle',
  walkToClaim: 'a known place the claim card cannot reach from here',
  claimForStory: "a held mortal's road ends at this place, and held ground eases her stories there",
  claim: 'one of the first places, which pay for themselves',
  claimReach: 'a further place, held for the circle and for Dominion',
  tend: 'a held place not yet in flower',
} as const;

/** The mark's icon for a move with no card. A card move shows its price instead. */
export const GOD_MOVE_WALK_ICON: IconName = 'move';

/**
 * Hover words. Slots: `{card}` the card's name, `{place}`, `{mortal}`, `{price}` essence,
 * `{sphere}` the pool it pays into, `{pay}` essence a day, `{places}` and `{target}` the
 * Dominion count after the claim, `{hexes}`, `{scale}`, `{rival}`, `{tendings}`.
 */
export const GOD_MOVE_HOVER = {
  claim: '{price} essence. It would pay about {pay} {sphere} essence a day after upkeep, and double in flower. Places {places} of {target}.',
  claimReach: '{price} essence. A further place pays about what it costs to hold ({pay} a day). It counts toward Dominion: places {places} of {target}.',
  claimForStoryRoad: "{mortal}'s road ends here. On ground you hold, the steps of {mortal}'s stories are easier. ",
  claimForStoryStands: "While {mortal} is here, the steps of {mortal}'s stories would be easier on ground you hold. ",
  claimCircle: ' {more} more and your circle widens.',
  claimCircleNow: ' This one widens your circle.',
  tend: '{price} essence. In flower it pays double. About {tendings} more.',
  defend: '{price} essence. {rival} is contesting it, and it pays less than half until it is defended.',
  defendDesecrated: '{price} essence. {rival} desecrated it and it pays nothing. This takes it back.',
  walk: "Walk to {place}. {mortal}'s road ends there, {hexes} outside your circle. A priced card moves the odds {scale} times as far for a mortal inside it. You then stand with {mortal}; walking costs only time.",
  walkStands: 'Walk to {mortal}, {hexes} outside your circle. A priced card moves the odds {scale} times as far for a mortal inside it. You then stand with {mortal}; walking costs only time.',
  walkToClaim: 'Walk to {place}, {hexes} away. {card} does not reach it from here. Claimed, it would pay about {pay} {sphere} essence a day, and it would make places {places} of {target}. Walking costs only time.',
  press: ' Press to aim it.',
  pressWalk: ' Press to go.',
} as const;

/** The clock's line while it is held for a move: "paused · A move is open: First Devotion on Harrowgate, 5 essence."
 * It names the move (agent players, round eleven: "A move is open" did not say which). */
export const GOD_MOVE_ASK_LINE = 'A move is open: {what}, {price} essence.';
export const GOD_MOVE_ASK_LINE_WALK = 'A move is open: walk to {place}.';
/** After the walk line: what the walk gets the god and what it costs. Agent players, round
 * twelve: "who walks? why?"; round 25, after two lost stories: "I have a body? Why would I
 * walk there? What does either button cost me?" Slots `{mortal}`, `{card}`. */
export const GOD_MOVE_ASK_WALK_WHY = {
  walk: " {mortal}'s road ends there, and your cards help more where you stand. The walk costs only time.",
  walkStands: ' {mortal} is there, and your cards help more where you stand. The walk costs only time.',
  walkToClaim: ' {card} would claim it for daily essence, but does not reach it from here. The walk costs only time.',
} as const;

/** The mark's accessible name: "Move open: First Devotion on Harrowgate". */
export const GOD_MOVE_ARIA = 'Move open: {what}';

export const GOD_MOVE_RIVAL_FALLBACK = 'A rival god';

/** Mark sizes on the map (px). */
export const GOD_MOVE_MARK = {
  WIDTH_PX: 34,
  HEIGHT_PX: 42,
  /** How far inside the map's edge a mark for a place outside the view is held. */
  EDGE_PAD_PX: 56,
  RADIUS_PX: 4,
  /** The mark stands this share of the hex's on-screen height below its centre, clear of the place's picture and the numbered roads above it. */
  DROP_HEX_FRACTION: 0.3,
  /** Marks that share a hex stand this far apart. */
  SPREAD_PX: 38,
  /** Seconds per breath of the gold edge on the move the clock is held for. */
  ASKED_PULSE_S: 2.4,
} as const;
