/**
 * The First's own thread: the shared shape of a thread scene.
 *
 * Every opening vignette leaves a question open (who believed the wall-watcher, who
 * was behind the saboteur's wall). A thread answers it in scenes that return through
 * the age, with the same named people each time. All thread scenes share one shape:
 *
 * - **Seed-only** (`drawable: false`): `firstThread.ts` plants the opener once after
 *   the bond, and each scene plants the next.
 * - **Starts from the opening scene.** The cold-open scene (`cold-open-scenes.ts`) ends
 *   on one of two poles, and a thread has a return for each, so the choice the god
 *   leaned on is the thing that comes back. Names and facts follow that scene.
 * - **About elsewhere**: a scene fires wherever the mortal stands, so the people in it
 *   have travelled, the prose never names the place, and no effect targets `$here`.
 * - **One step, with its own cards.** The cards are the god's acts and each answers in
 *   the prose (`won` / `lost` on the card).
 * - **A cast with names.** A person from the mortal's past is minted once with a fixed
 *   name under a `supportRole` nobody else holds, and carried to the later scenes by
 *   `inheritContext`. No `reuseNpcRoles`: a bystander is never cast into her past.
 * - **Three chapters.** A return, a close, and a scene a season after the close that
 *   holds whichever way the close went (`THREAD_AFTER_DELAY_TICKS`).
 * - **A loss with its own ending**: its own closing paragraph, its own changes, and at
 *   least one change that opens something (`future_hook` or `shell_state`).
 *
 * `threadScene` builds the template from the parts an author writes.
 */

import type {
  ActionStepOutcomeMetadata,
  DealContextTag,
  EncounterAftermathChange,
  HiddenMarkCategory,
  StepNudge,
  UnifiedActionTemplate,
} from '../../types/unifiedAction';
import type { EncounterSupportActorSpec } from '../../types/encounter';
import type { ReachDomain } from '../../types/traits';
import type { SphereName } from '../../types/index';

/**
 * From a thread's return to the scene that answers it, in a thread that has a middle.
 * The return comes about tick 45 and a season is 90, so the answer lands in the first summer.
 * Was 150 until 2026-12-16: see `THREAD_CLOSE_DELAY_TICKS`. Was 70 until 2026-12-22, when the
 * age became one year: her Return comes about tick 290, and return, answer, close and the
 * scene after (45, 100, 180, 250) must all be told before it.
 * @range 40–320
 */
export const THREAD_ANSWER_DELAY_TICKS = 55;
/**
 * From a thread's return (or its middle) to its close: about a season. Was 260 (near the end
 * of the first year) until 2026-12-16, when an agent player followed the saboteur's return,
 * waited for his sister's story through two seasons of unrelated scenes, and gave up before
 * the close arrived. Her own story now comes back while the player still remembers it.
 * Was 100 until 2026-12-22 (the one-year age, see `THREAD_ANSWER_DELAY_TICKS`).
 * @range 60–400
 */
export const THREAD_CLOSE_DELAY_TICKS = 80;
/**
 * From a thread's close to the scene a year on: about a season, so it lands in the autumn
 * or winter of the first year. Added 2026-12-16 after an agent player said he would quit
 * where her own story ran dry behind its close. Was 100 until 2026-12-22: in the one-year age
 * it lands in autumn, before her Return (see `THREAD_ANSWER_DELAY_TICKS`).
 * @range 60–400
 */
export const THREAD_AFTER_DELAY_TICKS = 70;
/** Above an ordinary sequel (1.0), so her own story is not crowded out when it comes due. @range 1–3 */
export const THREAD_SEED_PRIORITY = 2;
/** What a small card and a large card add to the odds. @range 0.04–0.2 */
export const THREAD_SMALL_CARD_DELTA = 0.08;
export const THREAD_LARGE_CARD_DELTA = 0.12;
/** How far a thread scene moves the regard between the mortal and a person from her past. @range 0.05–0.4 */
export const THREAD_BOND_GAIN = 0.2;
export const THREAD_BOND_LOSS = -0.2;
/** How heavy the hidden mark of a lost thread scene is. @range 0.2–0.7 */
export const THREAD_LOSS_MARK_SEVERITY = 0.4;
/** How much the chronicle makes of a thread scene's ending. @range 0.3–0.9 */
export const THREAD_EVENT_SIGNIFICANCE = 0.6;

export type ThreadEffect = NonNullable<ActionStepOutcomeMetadata['effects']>[number];

/**
 * A person from the mortal's past: minted once, under a role specific enough that nobody
 * else holds it. `role` is shown under the name (`supportRoleWords.ts` turns
 * `dismissed_guard` into "Dismissed guard"), so write it as plain words.
 */
export function threadPerson(key: string, spawnName: string, spawnNpcRole: string, role: string): EncounterSupportActorSpec {
  return {
    kind: 'actor',
    key,
    delivery: 'lazy-materialize-on-trigger',
    persistence: 'must-persist',
    supportRole: role,
    spawnNpcRole,
    spawnName,
  };
}

/** The next scene of a thread, with the same people in it. */
export function threadSeed(templateId: string, delayTicks: number, seedLabel: string): ThreadEffect {
  return {
    kind: 'encounter_seed',
    templateId,
    targetAgentId: '$actor',
    delayTicks,
    priority: THREAD_SEED_PRIORITY,
    inheritContext: true,
    seedLabel,
  };
}

/** The regard between the mortal and a cast member moves. */
export function threadBond(castKey: string, won: boolean): ThreadEffect {
  const delta = won ? THREAD_BOND_GAIN : THREAD_BOND_LOSS;
  return { kind: 'bond_change', withAgentId: `$cast:${castKey}`, sentimentDelta: delta, trustDelta: delta };
}

/** A line for the chronicle. */
export function threadEvent(message: string): ThreadEffect {
  return { kind: 'recent_event', eventType: 'narrative', message, significance: THREAD_EVENT_SIGNIFICANCE };
}

/** What a lost thread scene leaves on the mortal, for a later scene to find. */
export function threadMark(category: HiddenMarkCategory, label: string): ThreadEffect {
  return { kind: 'hidden_mark', category, severity: THREAD_LOSS_MARK_SEVERITY, label, revealFamilies: ['investigation'] };
}

/** One card written for the scene: something the god does, and how the prose answers it. */
export interface ThreadCard {
  readonly id: string;
  readonly name: string;
  readonly sphere: SphereName;
  /** 1 is a small card, 2 a large one. */
  readonly cost: 1 | 2;
  readonly picture: string;
  readonly effect: string;
  readonly won: string;
  readonly lost: string;
}

export interface ThreadEnding {
  /** The closing paragraph. */
  readonly overview: string;
  readonly changes: readonly EncounterAftermathChange[];
}

export interface ThreadSceneSpec {
  readonly id: string;
  readonly name: string;
  readonly reach: ReachDomain;
  readonly difficulty: number;
  readonly stakes: { readonly goal: string; readonly risk: string; readonly won: string; readonly lost: string };
  readonly description: string;
  readonly purposeLine: string;
  /** What the player reads when the scene opens. */
  readonly scene: string;
  /** What happened, one sentence each, shown when the step is decided. */
  readonly won: string;
  readonly lost: string;
  readonly dealTags: readonly [DealContextTag, DealContextTag];
  readonly cards: readonly ThreadCard[];
  readonly cast?: readonly EncounterSupportActorSpec[];
  /** One line each for the chronicle and the ending. */
  readonly told: { readonly initiation: string; readonly success: string; readonly failure: string };
  readonly wonEnding: ThreadEnding;
  readonly lostEnding: ThreadEnding;
  readonly onWon?: readonly ThreadEffect[];
  readonly onLost?: readonly ThreadEffect[];
}

function toNudge(card: ThreadCard): StepNudge {
  return {
    id: card.id,
    name: card.name,
    sphere: card.sphere,
    essenceCost: card.cost,
    forecastDelta: card.cost === 2 ? THREAD_LARGE_CARD_DELTA : THREAD_SMALL_CARD_DELTA,
    imageTag: card.picture,
    effectLine: card.effect,
    bandProse: { success: card.won, failure: card.lost },
  };
}

/** Build a thread scene from its authored parts. */
export function threadScene(spec: ThreadSceneSpec): UnifiedActionTemplate {
  const lost = { overview: spec.lostEnding.overview, changes: spec.lostEnding.changes };
  return {
    id: spec.id,
    stakes: spec.stakes,
    drawable: false,
    aboutElsewhere: true,
    name: spec.name,
    description: spec.description,
    rarityTier: 2,
    intrinsicTier: 'shaping',
    reach: spec.reach,
    crudType: 'read',
    scale: 'local',
    apCost: 1,
    actorAffinities: ['individual'],
    motivations: ['preservation_transformation'],
    ...(spec.cast && spec.cast.length > 0 ? { supportBundle: spec.cast } : {}),
    steps: [
      {
        reach: spec.reach,
        duration: { min: 1, max: 2 },
        difficulty: spec.difficulty,
        failBehavior: 'fail_action',
        onSuccess: [],
        onFailure: [],
        purposeLine: spec.purposeLine,
        narrativeTemplate: spec.scene,
        successAfterimage: spec.won,
        failureAfterimage: spec.lost,
        deal: { count: 3, tags: [...spec.dealTags] },
        nudges: spec.cards.map(toNudge),
        successMetadata: { effects: [...(spec.onWon ?? [])] },
        failureMetadata: { effects: [...(spec.onLost ?? [])] },
      },
    ],
    narrativeTemplates: spec.told,
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview: spec.wonEnding.overview,
        changes: spec.wonEnding.changes,
        // A disaster reads as the loss does: a thread scene has one way to go wrong.
        byOutcome: { failure: lost, critical_failure: lost },
      },
    },
  };
}

/**
 * An ending's change about a person from the mortal's past. `word` is the exact words
 * of `detail` the person's link sits on.
 */
export function personChange(
  id: string,
  castKey: string,
  word: string,
  detail: string,
  polarity: EncounterAftermathChange['polarity'],
): EncounterAftermathChange {
  return {
    id,
    kind: 'shell_state',
    title: `{cast:${castKey}}`,
    detail,
    polarity,
    concepts: [{ text: word, entityId: `$cast:${castKey}`, visualKind: 'agent' }],
  };
}

/** An ending's change that leaves something open for a later scene. `word` as in `personChange`. */
export function hookChange(
  id: string,
  title: string,
  word: string,
  detail: string,
  polarity: EncounterAftermathChange['polarity'],
): EncounterAftermathChange {
  return { id, kind: 'future_hook', title, detail, polarity, concepts: [{ text: word, tooltipId: 'ui.aftermath_seed' }] };
}
