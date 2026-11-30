/**
 * The word-pair registry — game word beside code word, for every term where the two
 * differ and the term is *not* a kind of thing (THR-2272, ontology loops 2/3).
 *
 * Kinds of things already carry their pair in `WORLD_OBJECT_KINDS.gameWord`
 * (`src/data/world-objects.ts` — Place / sublocation, Mortal / agent, Company / group).
 * This registry holds the rest: quantities, literals, aliases and band ladders, whose
 * pairing lived only as prose in the UL shards, where nothing could check it. A test
 * pins that no code word sits in both registries.
 *
 * **What it is for.** `playerFacing: 'never'` marks a code word the player must not
 * read; `src/data/__tests__/word-pairs.test.ts` scans the covered player-facing string
 * sources for those words against a shrinking baseline (`word-pair-leak-baseline.json`,
 * count via `npm run check:word-pairs`). `'allowed'` marks a code word that is also
 * ordinary English with another legitimate sense on screen, so a literal scan would
 * only report noise (impediment #556).
 *
 * **Band ladders are imported or derived, never restated.** Where a ladder exists as a
 * typed constant it is imported; where it exists only as a classifier function, the
 * ladder is read by calling that classifier at its own threshold constants, so moving
 * a threshold or renaming a word moves the registry with it (NFP 1).
 *
 * **Adding a pair** is a row here in the same PR as its UL entry. Nothing reads this
 * file at runtime.
 */
import { DOMINION_BANDS, DOMINION_BAND_WORDS } from './dominion-content';
import {
  getWealthTier,
  WEALTH_TIER_MAGNATE,
  WEALTH_TIER_WEALTHY,
  WEALTH_TIER_COMFORTABLE,
  WEALTH_TIER_GETTING_BY,
} from '../engine/wealth';
import { getGrievanceHeatWord } from './grievance-prose';
import { GRIEVANCE_HEAT_BAND_BURNING, GRIEVANCE_HEAT_BAND_HOT } from './grievance-constants';
import { getCohesionState } from '../engine/groups/groupQueries';
import {
  GROUP_COHESION_BOUND_THRESHOLD,
  GROUP_FRAY_THRESHOLD,
  GROUP_DISSOLUTION_THRESHOLD,
} from './group-constants';
import { memoryWord, MEMORY_WORD_THRESHOLDS } from './account-content';

// ─── Shape ──────────────────────────────────────────────────────────

export type WordPairPlayerFacing =
  /** The code word must never reach the player. Scanned by the leak check. */
  | 'never'
  /** The code word is also ordinary English (or another seated game word) and may appear in its other sense. Not scanned. */
  | 'allowed';

export type WordPairId =
  | 'means' | 'congregation' | 'run' | 'freehold' | 'realm'
  | 'dissolution_threshold' | 'dominion' | 'pulling_seat'
  | 'heat' | 'group_cohesion' | 'memory_word';

export interface WordPair {
  readonly id: WordPairId;
  /** What the player reads. */
  readonly gameWord: string;
  /** The engine identifier(s) or literal(s) that name the same thing in code. */
  readonly codeWords: readonly string[];
  /** The UL entry (`<Shard>.md#<anchor>`), same convention as `world-objects.ts`. */
  readonly ulTerm: string;
  readonly playerFacing: WordPairPlayerFacing;
  /** For a term the player only ever reads as a band, never a number: the ladder, best to worst. */
  readonly bandWords?: readonly string[];
  /** One line: why the pair is split, and what a writer must not do. */
  readonly note: string;
}

// ─── Ladders read off their classifiers ─────────────────────────────

/** Call a classifier at each probe (best to worst) and keep the distinct words it returns. */
function ladderOf<T>(classify: (value: number) => T | null, probes: readonly number[]): readonly string[] {
  const words: string[] = [];
  for (const probe of probes) {
    const word = classify(probe);
    if (typeof word === 'string' && !words.includes(word)) words.push(word);
  }
  return words;
}

const MEANS_TIERS = ladderOf(getWealthTier, [
  WEALTH_TIER_MAGNATE, WEALTH_TIER_WEALTHY, WEALTH_TIER_COMFORTABLE, WEALTH_TIER_GETTING_BY, 0,
]);

const HEAT_WORDS = ladderOf(getGrievanceHeatWord, [GRIEVANCE_HEAT_BAND_BURNING, GRIEVANCE_HEAT_BAND_HOT, 0]);

const COHESION_WORDS = ladderOf(getCohesionState, [
  GROUP_COHESION_BOUND_THRESHOLD, GROUP_FRAY_THRESHOLD, GROUP_DISSOLUTION_THRESHOLD, -1,
]);

/** Degradation rises as an echo fades, so the freshest probe (0) comes first. */
const MEMORY_WORDS = ladderOf(memoryWord, [0, ...MEMORY_WORD_THRESHOLDS.slice(0, -1)]);

/** Sovereign first — the registry orders every ladder best to worst. */
const DOMINION_WORDS = [...DOMINION_BANDS].reverse().map((band) => DOMINION_BAND_WORDS[band]);

// ─── The registry ───────────────────────────────────────────────────

export const WORD_PAIRS: readonly WordPair[] = [
  {
    id: 'means', gameWord: 'Means', codeWords: ['wealth'], ulTerm: 'Agents.md#means',
    playerFacing: 'allowed', bandWords: MEANS_TIERS,
    note: 'The engine keeps a 0–100 `wealth` property; the player reads a mortal\'s Means only as a tier word (Laws 4/13). Not scanned: measured at THR-2272, all ten *wealth* hits in the covered sources were ordinary English about a land\'s or settlement\'s riches, not a mortal\'s Means.',
  },
  {
    id: 'congregation', gameWord: 'Congregation', codeWords: ['chapter'], ulTerm: 'Agents.md#congregation',
    playerFacing: 'allowed',
    note: 'A temple faction instance. Never *chapter* for it on screen — but Chapter is itself a seated player word (the encounter reading unit), so the word cannot be scanned.',
  },
  {
    id: 'run', gameWord: 'age', codeWords: ['cycle', 'cycleCount'], ulTerm: 'Cosmology.md#run',
    playerFacing: 'never',
    note: 'One god\'s life in one world. The screen says *age*, the code keeps `GameState.cycle` / `AccountRecord.cycleCount`.',
  },
  {
    id: 'freehold', gameWord: 'freehold', codeWords: ['holding'], ulTerm: 'Agents.md#freehold',
    playerFacing: 'allowed',
    note: 'The `\'holding\'` AttachmentCategory literal. *holding* is a six-way player word as a participle (cohesion band, mandate trend, army stance…), so only the ownership noun moved; not scannable.',
  },
  {
    id: 'realm', gameWord: 'Realm', codeWords: ['nation'], ulTerm: 'Agents.md#realm',
    playerFacing: 'allowed',
    note: 'A faction of class `realm`. *nation* is the alias agents reach for; the player surface says Realm, but *nation* stays ordinary English in prose.',
  },
  {
    id: 'dissolution_threshold', gameWord: 'Dissolution threshold', codeWords: ['broken'], ulTerm: 'Agents.md#dissolution-threshold',
    playerFacing: 'allowed',
    note: 'The `\'broken\'` QuintessenceThresholdState literal (ratio zero). Broken is a different, seated player word (a worn-out mortal), so the literal cannot be scanned; prose says *dissolution*.',
  },
  {
    id: 'dominion', gameWord: 'Dominion', codeWords: ['dominionOf'], ulTerm: 'Cosmology.md#dominion',
    playerFacing: 'never', bandWords: DOMINION_WORDS,
    note: 'How much a world object is the god\'s, read through `dominionOf`; the player sees only the band. Never *reach* for the god\'s hold — Reach is the action-domain word.',
  },
  {
    id: 'pulling_seat', gameWord: 'seat', codeWords: ['seatPulls'], ulTerm: 'Agents.md#pulling-seat',
    playerFacing: 'never',
    note: 'A faction seat that draws resources in (`seatPulls`, THR-1923). The player words are *seat* or *court*; "pulling" is the engine\'s word for it.',
  },
  {
    id: 'heat', gameWord: 'Heat', codeWords: ['heat'], ulTerm: 'Agents.md#heat',
    playerFacing: 'allowed', bandWords: HEAT_WORDS,
    note: 'A grievance\'s decaying urgency. The player only reads the word, never the number; *heat* itself is ordinary English.',
  },
  {
    id: 'group_cohesion', gameWord: 'Group Cohesion', codeWords: ['cohesion'], ulTerm: 'Agents.md#group-cohesion',
    playerFacing: 'allowed', bandWords: COHESION_WORDS,
    note: 'A 0–1 aggregate on a company; the UI renders the band word, never the number. *cohesion* is ordinary English.',
  },
  {
    id: 'memory_word', gameWord: 'Memory Word', codeWords: ['degradation'], ulTerm: 'Cosmology.md#memory-word',
    playerFacing: 'never', bandWords: MEMORY_WORDS,
    note: 'How faded an echo is. The engine counts `degradation` up to `ECHO_FADE_THRESHOLD`; the player reads the word.',
  },
];

/** Every code word the leak check hunts. */
export const NEVER_PLAYER_FACING_CODE_WORDS: readonly string[] = WORD_PAIRS
  .filter((pair) => pair.playerFacing === 'never')
  .flatMap((pair) => pair.codeWords);
