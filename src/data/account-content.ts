/**
 * THR-1813 — the account record's constants and words (slice 1).
 *
 * Plan: `Docs/plans/2026-10-14-thr-1813-the-world-remembers.md` § Constants table
 * and § Player-facing text. Christian's ruling (THR-1773, chat 2026-10-11): the
 * world remembers and the choices widen; the god never grows stronger.
 */
import type { EchoDefinition } from '../types/echo';

// ─── Storage ─────────────────────────────────────────────────────────

/** The one storage key (Decided 9). */
export const ACCOUNT_STORAGE_KEY = 'threadbare.account.v1';
/** Where an unreadable record is kept rather than overwritten (fail-soft row). */
export const ACCOUNT_UNREADABLE_KEY = `${ACCOUNT_STORAGE_KEY}.unreadable`;
/** Record shape version; `migrateAccount` reads it. */
export const ACCOUNT_VERSION = 1;

// ─── The next world ──────────────────────────────────────────────────

/** Derives the next world's seed from the last (Decided 10). */
export const ACCOUNT_SEED_PRIME = 70001;
/** Live map echoes seeded into one world (THR-1773; slice 2 reads it). */
export const MAX_SEEDED_ECHOES = 6;
/** How far each run tilts the World-Soul toward the god's earned spheres (THR-1773). */
export const FUNDAMENT_BLEND_PER_RUN = 0.1;
/** How far it relaxes back toward even each run (THR-1773). */
export const FUNDAMENT_REVERT = 0.05;
/**
 * How strongly the account's tilt bends the next world's cosmology profile
 * (Decided 8): each sphere is multiplied by `1 + gain × (12 × weight − 1)`, so an
 * even fundament multiplies by 1.
 */
export const WORLD_TILT_GAIN = 1;
/**
 * THR-2028 — how much of the world tilt reaches each place's seeded scores: a
 * place multiplies each score by `1 + gain × (factor − 1)` and returns to whole
 * points by seeded rounding, so the lift grows smoothly with the tilt. Tuned
 * against the THR-1843 census kill criterion: a kin god gains at most 5
 * Touched-or-better places at tick 0 after 5 runs of tilt (seed 99 sits at 5).
 */
export const PLACE_TILT_GAIN = 0.02;

// ─── Echoes stand in the new world (THR-1843, slice 2) ───────────────

/**
 * Mean lift per echo sphere per imprint step (Decided 1). Sphere scores are whole
 * numbers (the triangle scale neglect walks down a point at a time), so a step
 * deals `step × sphere count` whole points round-robin to the least-lifted echo
 * sphere, primary first: two spheres take one point a step between them.
 */
export const MONUMENT_IMPRINT_STEP = 0.5;
/** Most mean lift a monument may add (measured: opposed → Hostile within 6 in 8 of 9 cells). */
export const MONUMENT_IMPRINT_MAX = 6;
/** Target band for a kin god by memory word (THR-1773); `almost gone` lifts nothing. */
export const MONUMENT_KIN_BANDS = { stillWarm: 'held', fading: 'touched' } as const;
/** Target band for an opposed god at any memory. */
export const MONUMENT_OPPOSED_BAND = 'hostile' as const;
/** Lift on the heir's echo-sphere scores, × the echo's strength (1 − degradation), rounded. */
export const LEGACY_SPHERE_LIFT = 2;
/** The Legacy hydration stream (`hydrateToTier`'s draws only). */
export const ECHO_SEEDING_PRIME = 70003;
/** Place subtypes no echo stands in: a monster's home is not ordinary ground (Decided 3). */
export const ECHO_EXCLUDED_SUBTYPES: ReadonlySet<string> = new Set(['lair', 'nest']);
/** The monument sublocation's type id (a Place's `sublocationTypeId`, as `ruins.scar` is). */
export const ECHO_MONUMENT_SUBLOCATION_TYPE_ID = 'echo.monument';
/**
 * What an echo heir carries in `notableOrigin`. Its kin tie is stamped `origin: 'worldgen'`
 * instead, so it never counts as a tie earned in play (THR-2029).
 */
export const ECHO_ORIGIN = 'echo';

/**
 * One line per seeded echo in the chronicle's *Before you woke* (plan § Content ›
 * Words): text around the echo's name and the place or heir it links. Group title:
 * `BEFORE_YOU_WOKE_GROUP_TITLES.echoes`.
 */
export const ECHO_CHRONICLE_LINES = {
  monument: { joiner: ' still stands near ', end: '.' },
  legacy: { joiner: ' lives on in ', end: '.' },
  relic: { joiner: ' lies somewhere near ', end: ', unclaimed.' },
  // THR-2031 — once a mortal has taken it up, the line names who carries it.
  relicHeld: { joiner: ' is carried now by ', end: '.' },
} as const;

/** The relic line once a mortal has taken the relic up (THR-2031): it no longer lies there. */
export const ECHO_RELIC_TAKEN_LINE = { joiner: ' was taken up from near ', end: '.' } as const;

/** The heir's sheet line under their name. */
export const echoLineageLine = (name: string): string => `Of the line of ${name}`;

// ─── Unlocks ─────────────────────────────────────────────────────────

/** Run 1's awake hungers, one per court shape (THR-1773). */
export const RUN_ONE_AWAKE_HUNGERS: readonly string[] = ['gather', 'witness', 'reclaim', 'sever'];
/** Hungers offered to wake each run (THR-1773). */
export const STIRRING_HUNGER_COUNT = 2;
/** Cards unsealed per run (THR-1773; the draw lands with slice 3). */
export const ACCOUNT_CARD_UNLOCKS_PER_RUN = 2;
/** Unseal weight for the god's primary sphere (slice 3). */
export const ACCOUNT_UNSEAL_PRIMARY_WEIGHT = 3;
/** Unseal weight for the god's secondary sphere (slice 3). */
export const ACCOUNT_UNSEAL_SECONDARY_WEIGHT = 2;
/** The unseal draw's stream (slice 3). */
export const ACCOUNT_UNSEAL_PRIME = 70007;

// ─── Memory words ────────────────────────────────────────────────────

/** still warm / fading / almost gone (0.9 = `ECHO_FADE_THRESHOLD`). */
export const MEMORY_WORD_THRESHOLDS: readonly [number, number, number] = [0.3, 0.6, 0.9];

/** The memory word for an echo's degradation; `null` once it has faded. */
export function memoryWord(degradation: number): 'still warm' | 'fading' | 'almost gone' | null {
  const [warm, fading, gone] = MEMORY_WORD_THRESHOLDS;
  if (degradation < warm) return 'still warm';
  if (degradation < fading) return 'fading';
  if (degradation < gone) return 'almost gone';
  return null;
}

// ─── One name everywhere (PC-6) ──────────────────────────────────────

/**
 * The one formatter for an echo's name: *The Long Barrow*, *the line of Maren
 * Ashfold*, *the Hollow Bell*. Every surface that names an echo goes through it.
 */
export function echoDisplayName(def: Pick<EchoDefinition, 'echoType' | 'name'>): string {
  const name = def.name?.trim() || 'a nameless thing';
  if (def.echoType === 'legacy') return `the line of ${name}`;
  return name;
}

/** Joins names as prose: "A", "A and B", "A, B and C". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// ─── Harvest words (slice 1) ─────────────────────────────────────────

export const ACCOUNT_WORDS = {
  harvestWakeButton: 'Wake in a new world',
  /** Leads the list of divine echoes; names follow from `echoDisplayName`. */
  harvestLeavesBehind: (names: readonly string[]) => `Your age leaves behind: ${joinNames(names)}.`,
  harvestLeavesLittle: 'Your age leaves little the next world will remember.',
  /** Heads the echo cards on the harvest: what the count is a count of. */
  harvestEchoesHeading: (count: string) => `What the next world will remember — ${count}`,
  /** What each kind of echo becomes in the next world, in place of a stored key line. */
  harvestEchoStory: {
    monument: 'It will still stand when the next world wakes.',
    legacy: 'Their descendants will walk the next world.',
    relic: 'It will lie somewhere in the next world, waiting for a hand.',
  } as Readonly<Record<string, string>>,
  /** The Advanced path: its world was not shaped by the record, so its run is not carried. */
  harvestNotCarried: 'This world was set up by hand, so the next world will not remember it.',
  harvestSaveFailed:
    "This world's memory could not be kept on this device. The next world will wake as if for the first time.",
  remembranceUnreadable:
    'The memory of earlier worlds could not be read on this device. This world wakes as if for the first time.',
} as const;

// ─── The world remembers (THR-1844, slice 3) ─────────────────────────

/**
 * The words of *The world remembers*, the first Remembrance step from run 2 on
 * (plan § UI pillar › Player-facing text). No number anywhere (Law 13): memory and
 * the tilt are words.
 */
export const WORLD_REMEMBERS_WORDS = {
  heading: 'The world remembers',
  lead: 'Before you wake, a new world settles around what the old ones left behind.',
  /** `spheres` is already prose ("Life and Spirit"). */
  tiltLine: (spheres: string) => `This world leans a little toward ${spheres}, the spheres the last god drew on most.`,
  standsHeading: 'What still stands',
  standsEmpty: 'Nothing of the old worlds still stands. This one begins clean.',
  kindLabel: { monument: 'Monument', legacy: 'Legacy', relic: 'Relic' } as const,
  memoryLabel: (word: string) => `Memory: ${word}`,
  /** One story line per kind; names come from `echoDisplayName`. */
  story: {
    monument: 'Raised by a god who came before you.',
    legacy: 'Their descendants walk this world, and they remember a voice in the dark.',
    relic: 'It lies unclaimed somewhere in this world, waiting for a hand.',
  } as const,
  /** A monument's two stakes, shown before the god is chosen (plan § UI pillar). */
  monumentKin: (spheres: string) =>
    `To a god of ${spheres} it wakes as ground already theirs. Left untended, it fades.`,
  monumentAgainst: (sphere: string) => `It will stand against a god of ${sphere}.`,
  /** THR-1971: the carried World-Soul memories; each line is the memory's stored summary. */
  soulHeading: 'What the World-Soul remembers',
  hungersHeading: 'Gods who may wake',
  chip: { awake: 'awake', stirs: 'stirs', asleep: 'asleep' } as const,
  stirPrompt: "Two hungers stir. The old god's echoes favour one; you choose which wakes.",
  favoured: (name: string) => `The old god's echoes favour ${name}.`,
  wakeButton: (name: string) => `Let ${name} wake`,
  woken: (name: string) => `${name} wakes.`,
  allAwake: 'Every hunger is awake.',
  noneStirs: 'No hunger stirs this age.',
  powersHeading: 'Powers that may now rise among the omens',
  /** `sphere` is the capitalised sphere name. */
  powersLine: (sphere: string) =>
    `Because the last god drew on ${sphere}, more of ${sphere}'s powers can rise for whoever comes next.`,
  closing: 'The kind of god you were is part of this world now.',
  goOn: 'Go on to the stirring',
  goOnBlocked: 'Choose which hunger wakes',
} as const;
