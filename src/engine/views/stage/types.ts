import type { IconName } from '../../../data/icons/iconRegistry';
import type { CourtPosition } from '../../../types/influence';
import type { ReachDomain } from '../../../types/traits';
import type { StepOutcome } from '../../../types/unifiedAction';
import type { SphereName } from '../../../types/index';
import type { ResolutionInput } from '../../../types/resolution';
import type { ForecastTier } from '../../../types/traces/encounter-traces';
import type { NudgeBlockedCode } from '../../encounters/nudges';
import type { NudgeCostChannelId } from '../../../data/nudge-card-display';
import type { MotiveSource } from '../../encounters/motiveClassifier';
import { isForceFullEncounterVisibility } from '../../debugVisibilityOverride';

export type ThreadTier = 'strong' | 'light' | 'watched';

/**
 * Map engine CourtPosition to UI thread tier.
 *
 * THR-880: while the force-full-visibility debug override is active, a
 * Watched agent's encounter renders through the same 'strong' path as The
 * First — otherwise the veil would still show the stripped-down Watched
 * screen even after the notification/choices override gave it full prose.
 */
export function courtPositionToThreadTier(pos: CourtPosition | null): ThreadTier {
  if (isForceFullEncounterVisibility() && pos && pos !== 'dormant') return 'strong';
  switch (pos) {
    case 'the_first': return 'strong';
    case 'retinue': return 'light';
    case 'watched': return 'watched';
    default: return 'watched';
  }
}

export type EncounterCastRole =
  | 'authority'
  | 'subject'
  | 'witness'
  | 'support'
  | 'location';

export type EncounterSignalVisibility = 'known' | 'hidden' | 'revealed';

/**
 * THR-1727 — the encounter's stakes line, as the veil renders it: the text plus
 * the two names in it that link (the acting mortal, the place the lead names).
 */
export interface EncounterStageStakesLineModel {
  /** Enriched line: `[lead], [actor] must [goal] — or [risk].` */
  text: string;
  actorId: string;
  actorName: string;
  locationId?: string;
  locationName?: string;
  leadSource: import('../../encounters/motiveClassifier').MotiveSource | 'none';
  fallback: import('../../encounters/stakesLine').StakesFallbackReason;
}

export interface EncounterStageHeaderModel {
  title: string;
  /**
   * The premise of the sequel this scene is, when a seed planted by an earlier
   * ending spawned it (`spawnedFromSeedLabel`). Absent on every scene that arrived
   * by itself, and when the label carries a token this view cannot fill.
   */
  followsFrom?: string;
  /** The lead before `followsFrom`; absent reads "An earlier choice comes due". */
  followsFromLead?: string;
  /**
   * The template's hand-written summary. THR-1727: rendered only when the
   * template authors no `stakes` — `stakesLine` takes the slot otherwise.
   */
  subtitle?: string;
  /** THR-1727 — the stakes line, present when the template authors `stakes`. */
  stakesLine?: EncounterStageStakesLineModel;
  locationLabel: string;
  urgencyLabel?: string;
  /**
   * The step whisper's threat word. THR-1551: optional — a fight step omits it,
   * because the opponent header's card sentence is the fight's one statement of
   * how hard it is (Law 10: one magnitude language per quantity). Both render
   * sites print the whisper only when it is present.
   */
  threatLabel?: string;
  /**
   * THR-1551 — the watched view's one opponent line on a fight step
   * (`Facing {name} — {clockWord}`), in place of the threat word.
   */
  opponentLine?: { readonly text: string; readonly name: string; readonly opponentId: string | null; readonly clockWord: string };
  threadTier: ThreadTier;
  /**
   * THR-2178 — "Waits for you" / "Theirs alone" after the title, on an "Asks you"
   * thread only (`chapterWaitWord`). Absent ⇒ no word.
   */
  waitWord?: import('../../playerStepHold').ChapterWaitWord;
  familyLabel?: string;
  // ─── Context strip (THR-636) — additive, all optional ───
  /** Focal agent name, promoted from a ghost subtitle to a primary element. */
  agentName?: string;
  /** Focal agent id — makes the character chip clickable to their detail surface. */
  focalActorId?: string;
  /** Portrait for the focal agent (null = gradient silhouette fallback). */
  portraitUrl?: string | null;
  /** Encounter hex — enables the "Show on map" camera-focus link; absent → link hidden. */
  hexCol?: number;
  hexRow?: number;
  /** Current step's reach, shown as a plain keyword chip. */
  reachLabel?: string;
}

export interface EncounterStageIllustrationModel {
  src: string;
  alt: string;
  caption?: string;
}

export interface EncounterStageSceneModel {
  situationProse: string;
  pressureProse: string;
  noticeLines: string[];
  stakesProse?: string;
  momentLine?: string;
}

export interface EncounterStageCastModel {
  id: string;
  name: string;
  role: EncounterCastRole;
  roleLabel?: string;
  description?: string;
  reused?: boolean;
  /**
   * THR-1041 — the graph node the support binding resolved to. Absent when the
   * bundle spec never bound (the world had nobody to reuse and nothing spawned),
   * in which case the chip renders as an unlinked name: the actor is still in
   * the prose, so hiding it would be worse than showing it inert.
   *
   * THR-1465 narrowed *which* unbound specs reach this model at all. The reason
   * above holds for an **authored** spec, whose encounter wrote the person into
   * its own prose. It does not hold for a **default** spec, which
   * `withDefaultSupportBundle` attaches bind-only to a template that never
   * mentioned it — so an unbound default is dropped in `buildCast` rather than
   * rendered, and an absent `nodeId` here now always means an authored promise
   * the world could not keep.
   */
  nodeId?: string;
  /**
   * THR-1041 — portrait resolved by `resolveEntityVisual` **through the viewer's
   * knowledge gate** (Law 8). A stranger's face is withheld the same way it is
   * on every other surface; the chip falls back to the authored tile, never a
   * blank. Absent ⇒ no art tier resolved, which `EntityVisual` already handles.
   */
  portraitUrl?: string;
  /** She came out of an earlier scene and walks with the mortal (`walksWithHer.ts`): the hover's line. */
  walksWith?: string;
}

export interface EncounterStageFactionModel {
  id: string;
  label: string;
  pressure?: string;
}

export interface EncounterStageShellStateModel {
  shellType: string;
  state: string;
  stateLabel: string;
  stateHint?: string;
}

export interface EncounterStageSignalModel {
  id: string;
  label: string;
  visibility: EncounterSignalVisibility;
  observation: string;
  visibilityLabel?: string;
}

export interface EncounterStageNarrativeReference {
  id: string;
  label: string;
  detail: string;
  tone?: 'default' | 'accent' | 'warning';
}

export interface EncounterStageNarrativeSegment {
  text: string;
  referenceId?: string;
  emphasis?: 'default' | 'strong' | 'accent';
  /**
   * THR-971 — graph node id behind this segment's text, when one is known.
   * Present only on a linked segment whose entity resolved to a real node;
   * a renderer without it emphasises the name but does not make it clickable.
   */
  entityId?: string;
  /**
   * THR-1004 — tooltip concept id for this segment (`reach.star`, `ui.standing`).
   * The UI Law says a game concept carries its explanation where it is named;
   * a renderer without it draws plain text, never a dead affordance.
   */
  tooltipId?: string;
  /**
   * THR-1004 — what kind of thing `entityId` names, so the surface routes the
   * click to the right sheet. **Absent means "a person" for backward
   * compatibility**: every pre-THR-1004 `entityId` came from the narrative
   * linker's cast scan and was opened through the agent handler, so an absent
   * kind must keep meaning exactly that.
   *
   * THR-1120 — `attachment` names a granted condition/blessing/curse/power by
   * its **template** node id. See `EncounterAftermathConceptRef.visualKind` for
   * why a template rather than the granted instance.
   *
   * THR-1172 — `location` names a place by its location node id, routed to the
   * location sheet. Distinct from `referenceId`'s `location:<key>` grammar,
   * which is scene bookkeeping and opens nothing.
   */
  entityKind?: 'agent' | 'faction' | 'artifact' | 'companion' | 'attachment' | 'location' | 'area';
}

export interface EncounterStageNarrativeParagraph {
  id: string;
  segments: EncounterStageNarrativeSegment[];
}

export interface EncounterStageChoiceModel {
  id: string;
  label: string;
  intent: string;
  targetLabel?: string;
  essenceCost: number;
  affordable: boolean;
  costLabel?: string;
  /**
   * THR-1706 — the sphere this choice's essence is taken from, named on its
   * cost line. Absent ⇒ no sphere identity; the line shows the price alone.
   */
  payingSphere?: SphereName;
  likelyBurden?: string;
  /**
   * Intervention type — supportive, coercive, or withdrawn. Drives choice glow
   * color **only**. THR-1048: never render this; it is an engine enum, and Law
   * 14 forbids it reaching the DOM. Read {@link stanceLabel} for the words.
   */
  interventionType?: 'supportive' | 'coercive' | 'withdrawn';
  /**
   * THR-1048 — what the god does, in words, for {@link interventionType}.
   *
   * Banded at the source by `engine/interventionStanceWords`, the way
   * `roleLabel` bands a cast member's `supportRole`, so a surface never has to
   * remember to resolve the enum. Absent means the producer tagged no stance
   * and the meta row renders nothing — a designed empty, not a missing value.
   *
   * THR-1411 — this used to read "authored choice cards carry their own prose
   * instead", describing the one producer that dropped the field as though it
   * had chosen to. The retired authored card (`authoredChoices`, gone since
   * THR-2161) always carried a stance to band; the attended adapter just never
   * copied it, and the comment made that omission read as intent. An authored
   * card is now the same as any other: it has a stance, so it shows one.
   */
  stanceLabel?: string;
  /** God-voice quote revealed when choice is selected. */
  godVoice?: string;
  /** Probability boost (0.0–1.0) shown in choice meta. */
  probabilityBoost?: number;
}

export interface EncounterStageResolutionCheckModel {
  id: string;
  stepId: string;
  stepLabel: string;
  state: 'pending' | 'resolved';
  reach: ReachDomain;
  reachLabel: string;
  difficulty: number;
  difficultyLabel: string;
  capability: number;
  modifierTotal: number;
  probability: number;
  threshold: number;
  forecastLabel?: string;
  roll?: number;
  margin?: number;
  outcomeLabel?: string;
  nearMiss?: boolean;
  critLabel?: string;
}

export interface EncounterStageResolutionReadoutModel {
  heading: string;
  current?: EncounterStageResolutionCheckModel;
  previous: EncounterStageResolutionCheckModel[];
}

export interface EncounterStageHistoryModel {
  stepId: string;
  stepLabel: string;
  /**
   * THR-1551 — a fight step's own title ("Facing it", "First exchange" …). The
   * step navigator names the dot with it in place of the generic "Step N".
   */
  stepTitle?: string;
  status: 'resolved' | 'current' | 'future';
  afterimage?: string;
  /** Complication prose and metadata for failure-tier steps (THR-20) */
  complication?: {
    prose: string;
    name: string;
    severity: 'minor' | 'standard' | 'severe';
    category: string;
  };
  /**
   * THR-1670 — the spell the mortal cast on this step, and what the step's roll
   * did with it: the cast line (landed or fizzled) and the backlash line when the
   * price bit. Frozen at resolution; absent on every step with no cast.
   */
  cast?: EncounterStageStepCastModel;
  // ─── Step-navigator replay (THR-636) — additive, resolved steps only ───
  /** Resolved-step outcome — drives the step-dot colour and replay verdict. */
  outcome?: StepOutcome;
  /** Plain band word for the outcome (e.g. "held", "broke"). */
  outcomeWord?: string;
  /** Reach tested on this step, plain keyword. */
  reachLabel?: string;
  /** Enriched narrative the player saw at this step's resolution (frozen replay record). */
  replayNarrative?: string;
  /** The god-action the player took on this step, if any. */
  choiceText?: string;
  /**
   * THR-2052 — true when `choiceText` is the mortal's own decision on a
   * branching step (`agent_decided`), not a play of the god's; the last-step
   * answer must not credit it to the player.
   */
  choiceDecided?: boolean;
  /**
   * THR-2180 — "It looked Fated, but fate rolled against it." when the step's
   * frozen odds word was Favorable or Fated and it missed. Every resolved-step
   * reader (last-step answer, step-navigator replay) uses this one field.
   */
  oddsMissedLine?: string;
  /** The step belongs to the god's own cast, whose priced ending reads as won. */
  godsOwnCast?: boolean;
  /** The step played out alone on the Fated fuse, with no hand from the god (`FATED_FUSE_PLAYED_ALONE_LINE`). */
  playedAloneLine?: string;
  /**
   * THR-2187 — what the god's played cards did on this step, frozen at the roll
   * ("<card name> — <band line>"). Rendered under the afterimage; the Ledger
   * reads the same strings from the chapter archive.
   */
  cardLines?: readonly string[];
  /** What the god's cards did to a choice the mortal made themselves (`CARD_SWAY_LINES`). */
  cardSwayLine?: string;
  /**
   * Where fate landed on this step, frozen at the roll, for the fate needle:
   * the d100 against the chance it met, the chance without the cards, and
   * whether the cards turned it. Absent on old saves and no-roll steps.
   */
  fate?: StepFateView;
}

/** The fate needle's input for one resolved step. */
export interface StepFateView {
  readonly roll: number;
  readonly probability: number;
  readonly cardFreeProbability?: number;
  readonly outcome: StepOutcome;
  readonly cardSwing?: 'turned' | 'cost';
}

/** THR-1670 — one step's cast, as the step history renders it. */
export interface EncounterStageStepCastModel {
  /** The spell's display name ("Pact of the Hollow Crown"). */
  spellName: string;
  /** The spell's shared definition node — the name links to its Power page (Law 4). */
  spellNodeId: string;
  /** The caster's name, for the header line. */
  casterName: string;
  landed: boolean;
  /** `castProse.landed` / `.fizzled`, frozen at resolution. */
  prose: string;
  /** The backlash narrative, when the spell's price bit. */
  backlashProse?: string;
}

export interface EncounterStageFalloutModel {
  /** `story`: losing this scene could end the mortal's story (`storyRiskOf`). */
  kind: 'reputation' | 'faction' | 'suspicion' | 'burden' | 'future_hook' | 'story';
  label: string;
  /** The line in words, for the hover; the label itself is the stat and its marks. */
  hover?: string;
  /** `story` only: the mortal's quintessence, 0 to 1, for the meter drawn before the number. */
  quintessenceRatio?: number;
}

export interface EncounterStageAftermathChangeModel {
  id: string;
  kind: 'growth' | 'trait' | 'item' | 'reputation' | 'faction_reputation' | 'reputation_tally' | 'shell_state' | 'future_hook' | 'economy';
  title: string;
  detail: string;
  polarity: 'gain' | 'loss' | 'mixed' | 'info';
}

export interface EncounterStageAftermathMarkModel {
  id: string;
  label: string;
  iconGlyph?: string;
  tooltipLabel?: string;
  tooltipDesc?: string;
  tone?: 'gain' | 'loss' | 'warning' | 'info';
}

export interface EncounterStageAftermathActorModel {
  id: string;
  actorName: string;
  portraitUrl?: string | null;
  summaryLines: string[];
  marks?: EncounterStageAftermathMarkModel[];
}

export interface EncounterStageAftermathHighlightModel {
  id: string;
  title: string;
  detail: string;
  tone?: 'gain' | 'loss' | 'mixed' | 'info';
}

export interface EncounterStageAftermathReactionModel {
  id: string;
  label: string;
  intent?: string;
  disabled?: boolean;
  /**
   * THR-1084 — the label pre-segmented so any named entity in it links to its
   * page, exactly as the consequence chips beside it already do. Additive on
   * purpose (NFP #6): `label` stays the plain string, so the Gate Duty adapter
   * and the debug-bridge reaction listing keep working untouched, and a
   * renderer without segments draws the string as before.
   *
   * Absent ⇒ render `label`. A sentence naming nothing linkable still arrives
   * as a single plain segment — fail-open, never a dead link.
   */
  labelSegments?: EncounterStageNarrativeParagraph;
  /** As `labelSegments`, for `intent`. Absent ⇒ render `intent`. */
  intentSegments?: EncounterStageNarrativeParagraph;
}

/**
 * The consequence taxonomy the ending renders in (THR-971) — what you got, what
 * it cost, what it planted.
 *
 * These are **presentation** classes, not a new engine vocabulary: every kind
 * maps from an `EncounterAftermathChange.kind` that already exists, or from an
 * `encounter_seed` effect the encounter already declares. Authors never write a
 * consequence twice — see `buildAftermathConsequences.ts` for the mapping table
 * and why `toll` does not read the source the ticket originally named.
 *
 * `mark` is the fail-soft bucket: an unrecognised change kind lands here rather
 * than being dropped, because a consequence the screen does not admit is the
 * defect this taxonomy exists to kill.
 */
export type EncounterStageConsequenceKind =
  | 'prize'
  | 'standing'
  | 'toll'
  | 'wound'
  | 'seed'
  | 'mark';

export type EncounterStageConsequenceTone = 'gain' | 'loss' | 'seed' | 'info';

/**
 * THR-1082 — the four story-first categories the player actually reads.
 *
 * This is the *display* truth; `EncounterStageConsequenceKind` above stays the
 * wire truth and keeps its six members. Both survive on the model on purpose:
 * renaming the wire kinds would mean a big-bang sweep of every test fixture in
 * the aftermath suite for no gain, since the surface reads `category` and
 * nothing reads `mark` any more.
 *
 * Mirrors `EncounterAftermathCategory` (`types/unifiedAction.ts`), which is what
 * a producer declares. The adapter derives one when a producer declared none.
 */
export type EncounterStageConsequenceCategory = 'scar' | 'bond' | 'boon' | 'path';

/**
 * THR-1082 — the magnitude idiom: a small run of triangles, right-aligned.
 *
 * Replaces the adverb ("grew steadily") as the *headline* reading of how much
 * changed. The adverb is not deleted — it moves into `sentenceText`, which
 * becomes the chip's tooltip and aria text, so the word ladder still explains
 * itself on hover while the glance-level answer is visual.
 */
export interface EncounterStageConsequenceDeltaModel {
  /** `gain`/`loss` draw triangles; `opens` draws the scale-less PATH marker. */
  direction: 'gain' | 'loss' | 'opens';
  /** Triangles drawn — 1..`DELTA_CLUSTER_MAX`. Never 0: a change that happened draws at least one. */
  count: number;
  /**
   * The whole reading in words, for `aria-label` and the hover tier — "Stone
   * grew, a clear amount". Law 11: shape is the accessibility channel, colour
   * the secondary one, and every glyph row states its reading in words.
   */
  label: string;
  /**
   * THR-1553 — a PATH marker's own word, drawn visibly beside the ◆ ("slain",
   * "cleared", "half-broken"). Absent, the marker draws alone as it always has.
   */
  word?: string;
  /**
   * The size in two or three plain words ("fell a little", "much stronger"), drawn on a
   * row that has no sentence, so the triangles are never the only reading on screen.
   * Absent for the PATH marker, which carries its own word.
   */
  reading?: string;
}

export interface EncounterStageConsequenceChipModel {
  id: string;
  kind: EncounterStageConsequenceKind;
  /** Short kind tag drawn on the chip (PRIZE / TOLL / STANDING / WOUND / SEED). */
  kindLabel: string;
  /** THR-1082 — the story-first category the chip renders under. */
  category: EncounterStageConsequenceCategory;
  /** The category word drawn on the tag (SCAR / BOND / BOON / PATH). */
  categoryLabel: string;
  /**
   * THR-1136 — the registry id that explains `categoryLabel`.
   *
   * The four category words were explained only by the first-contact legend,
   * whose dismissal persists across sessions (Law 51) — so after "got it" there
   * was no way left to ask what BOON meant, on any ending, ever. Law 17's hover
   * tier is the standing answer; the legend teaches once, the tooltip explains
   * forever, and both read the same registry entry so there is no second copy
   * of the words.
   */
  categoryTooltipId: string;
  /**
   * THR-1082 — the changed state, named. `SCAR · TWISTED ANKLE`. Absent when no
   * producer declared a state noun, in which case the tag shows the category
   * alone — the designed fallback, never a blank and never "something".
   */
  nounLabel?: string;
  /**
   * THR-1122 — the registry id that explains `nounLabel`, when one exists.
   *
   * The noun is the chip's most concentrated concept word — `SCAR · WOUNDED`
   * names a condition and nothing else — and until this field it carried
   * neither its tooltip nor its link, because the sentence-decoration path only
   * ever reached words inside the prose. Law 17 holds on the surface as
   * composed, not on the prose alone.
   *
   * Carries whatever the producer declared (`ui.standing`) or, for a concept
   * naming an attachment template, the derived `attachment.*` id. The surface
   * still gates on `tooltipResolves` before drawing anything, so an id the
   * registry cannot answer stays plain text rather than becoming a dead
   * underline (Law 21).
   */
  nounTooltipId?: string;
  /**
   * THR-1153 — the graph object the noun *is*, so the noun can be reached and not
   * merely explained.
   *
   * Law 56's second clause requires a chip's referent to be an existing graph
   * object and the prose to name that object. THR-1122 gave the noun its hover
   * tier and stopped there, so a chip could declare `entityId` on its
   * `stateNoun` — twelve in the corpus do — and the noun still rendered as text
   * that goes nowhere, while a *decorated word inside the same sentence* clicked
   * through. The chip's most concentrated referent was its least reachable one.
   *
   * Carries the declaration verbatim: `entityId` is the node id the producer
   * named (an attachment's **template** node id for `attachment`, per THR-1120)
   * and `nounEntityKind` is its `visualKind`. Both optional and additive — a
   * chip that declares no anchor renders exactly as before (NFP #6) — and the
   * surface still routes through `openEntity`, so a kind this host cannot open
   * stays emphasised text rather than becoming a link to the wrong sheet
   * (Law 21).
   */
  nounEntityId?: string;
  /**
   * THR-1153 — kind of {@link nounEntityId}, routed by `openEntity`.
   *
   * Spelled as the same inline union the segment's `entityKind` uses rather than
   * imported from `NarrativeSegments`: this module is types-only and stays free
   * of component imports.
   */
  nounEntityKind?: 'agent' | 'faction' | 'artifact' | 'companion' | 'attachment' | 'location' | 'area';
  /**
   * THR-1082 — the reach whose glyph tiles this chip, when the changed state is
   * a reach. Drawn with `ReachIcon`, the encounter surface's own reach
   * vocabulary (Law 9: one icon vocabulary per element class).
   */
  reachDomain?: string;
  /**
   * One sentence, pre-segmented so any named entity in it links to its page.
   * A sentence naming nothing linkable is a single plain segment — fail-open,
   * never a dead link.
   *
   * The chip surface never prints a magnitude: a toll is stated in words, per
   * the nudge-model surface rules.
   */
  sentence: EncounterStageNarrativeParagraph;
  /**
   * THR-1082 — plain text of `sentence`, for the compact chip's hover tier and
   * aria text. The sentence is never destroyed, only demoted.
   */
  sentenceText: string;
  /**
   * THR-1082 — true when this change is incidental drift the engine noticed
   * rather than a beat the encounter meant. Compact chips draw the tag and the
   * cluster and *no sentence*, because "Vara's Stone grew steadily" on every
   * ending is what pushed the actual story off the screen (Christian, 2026-08-10).
   */
  compact: boolean;
  delta?: EncounterStageConsequenceDeltaModel;
  tone: EncounterStageConsequenceTone;
  /**
   * THR-1004 — the chip's entity image, per the UI Law. Present when the chip
   * names an entity the visual resolver could resolve (an item, a faction, an
   * agent); absent chips draw their kind tag alone, exactly as before.
   */
  icon?: EncounterStageConsequenceIconModel;
}

/**
 * THR-1004 — the entity a consequence chip names, in the shape `EntityVisual`
 * takes as its `entity` prop. Built by the adapter (which has the graph) so the
 * veil stays graph-free, the way it already resolves its illustration.
 */
export interface EncounterStageConsequenceIconModel {
  /** Stable id — graph lookup key when the entity is a node, gradient seed always. */
  entityId: string;
  /**
   * THR-1172 — `location` joins the tiled kinds, and `attachment` still does not.
   * The split is `EntityVisualKind`: a place has an entity-visual family (its
   * concept art) so a chip naming one draws the place; an attachment's art lives
   * on its own template node and `AttachmentDetailView` draws it, so it takes the
   * link tier and no tile. The resolver's `attachment` guard is what keeps that
   * true, and the union is what makes removing the guard a type error.
   *
   * THR-1550 — `monster` is a *tile* refinement of `agent`: the adapter draws a
   * lair's beast with the monster portrait, but it is still an actor with a sheet,
   * so the veil routes its link as an agent.
   */
  kind: 'agent' | 'faction' | 'artifact' | 'companion' | 'location' | 'monster';
  name: string;
  /** Art the adapter resolved, when any exists. Absent ⇒ the designed fallback tile. */
  src?: string;
  /**
   * THR-2100 (S4.3) — where the tile's click routes, when it is not `kind`: a relic
   * tiles with its painting as an `artifact` and opens the attachment's page.
   */
  routeKind?: 'attachment';
}

export interface EncounterStageAftermathModel {
  title: string;
  overview: string;
  /**
   * The result on its own: who won or lost and what decided it. When present the
   * screen shows `overviewStory` first, then this line, then what changed.
   * `overview` always holds the result and the written ending together.
   */
  resultLine?: string;
  /** The ending as a headline ("Won, at a price") and how to colour it. */
  verdict?: { readonly word: string; readonly tone: 'gain' | 'cost' | 'loss' };
  /** The scene ended this mortal's story: the line that says how, and what the god keeps. */
  storyEnding?: { readonly line: string; readonly kept: string };
  /** The ending's story: the overview after `resultLine`, or the last step's account when no ending was written. Present exactly when `resultLine` is. */
  overviewStory?: string;
  /**
   * THR-2178 — the plain opening line on a chapter no step of which offered the god
   * a move ("This chapter was {name}'s alone…"). Rendered above the overview.
   */
  aloneLine?: string;
  actorMoments?: EncounterStageAftermathActorModel[];
  highlights?: EncounterStageAftermathHighlightModel[];
  changes?: EncounterStageAftermathChangeModel[];
  /**
   * THR-971 — the mockup's chip taxonomy. When present the stage renders these
   * *instead of* `highlights` + `changes`: all three are built from the same
   * authored change set, so drawing them together would say everything twice.
   */
  consequences?: EncounterStageConsequenceChipModel[];
  reactionPrompt?: string;
  reactions?: EncounterStageAftermathReactionModel[];
}

// ─── Nudge phase (THR-775 / WS2) ──────────────────────────────────
//
// The nudge stage is opt-in per template: `nudgePhase` is present only when the
// action's current step carries an authored `nudges` hand. (The legacy
// `authoredChoices` screen it rolled out against was retired by THR-2161.)

/**
 * How a nudge card renders, per the WS2 per-`NudgeBlockedCode` policy.
 *
 * - `playable` — affordable and unlocked; toggling it moves the forecast.
 * - `dimmed` — visible with its reason. **Only** `essence_unavailable` lands
 *   here: the player's budget changes inside one encounter as they toggle
 *   spends, so hiding unaffordable cards would make them flicker in and out.
 *
 * `sphere_locked` / `unlock_missing` are withheld from the player stage
 * entirely (ruling 4 — the replayability pool) and surface only in the
 * designer view. `trait_missing` is never rendered anywhere in the stage.
 */
export type NudgeCardState = 'playable' | 'dimmed';

/**
 * A non-essence price this card charges (THR-885 cost channels), already read
 * into display form by the adapter (THR-890). The magnitude renders as penalty
 * pips; the label states the price in words.
 */
export interface EncounterStageCostChannelModel {
  id: NudgeCostChannelId;
  icon: string;
  /** Plain-language price — never a numeral. */
  label: string;
  /**
   * Raw signed delta, for the penalty-pip row. Negative deltas are *relief*
   * (a card that calms the doom clock), which is why the label carries the
   * direction rather than the sign alone.
   */
  delta: number;
}

export interface EncounterStageNudgeCardModel {
  id: string;
  /**
   * Library card this option instances (THR-887). Carried so the commit path can
   * tally it for the twilight echo card, and — since THR-890 — so the card row
   * can print the family's keyword. Absent on a one-off authored option, which
   * renders chipless rather than inventing a type.
   */
  libraryCardId?: string;
  /**
   * Player-facing library keyword ("Boost", "Gambit"), derived from
   * {@link libraryCardId}. Absent ⇒ no chip.
   */
  keyword?: string;
  /** The carved icon the keyword chip draws (THR-1906). Present whenever `keyword` is. */
  keywordIconName?: IconName;
  /**
   * The library type behind {@link keyword} (THR-1713) — keys the chip's
   * `ui.card.keyword.<typeId>` hover. Present whenever `keyword` is.
   */
  keywordTypeId?: string;
  /**
   * What the card does for the player (`cardJob`): keys the job mark on the face and
   * its `ui.card.job.<job>` hover. Set on every card, authored one-offs included;
   * absent only for a card that does nothing a mark can name.
   */
  job?: string;
  /** The job mark's icon. Present whenever `job` is. */
  jobIconName?: IconName;
  /** The job mark's word, read by the hover and by assistive tech. Present whenever `job` is. */
  jobLabel?: string;
  name: string;
  /*
   * The `fiction` carrier is **gone** (THR-1225), together with
   * `StepNudge.fiction` it was built from. No card face has drawn it since
   * THR-1224. Do not add it back.
   */
  /** Player guidance, words only — never a number. */
  effectLine: string;
  /**
   * THR-1714 — which way this card argues, as a sheet word ("Leans Brave").
   * Filled only by the meeting adapter, whose tests name one value axis; an
   * in-world card leaves it unset and renders exactly as before. Neutral, never
   * polarity-coloured: a lean is not good or bad (Law 31).
   */
  leanLabel?: string;
  /**
   * **Effective** essence price — after any sphere discount (THR-885).
   *
   * This is deliberately the discounted number rather than the authored one:
   * `buildNudgeHand` prices affordability off it and `totalNudgeCost` charges it,
   * so quoting the authored cost here would show a card dear and bill it cheap.
   */
  essenceCost: number;
  /** True when a sphere alignment brought {@link essenceCost} below the authored price. */
  discounted?: boolean;
  /** Cost rendered in words; absent on a free (trait) option. */
  costLabel?: string;
  /** Prices charged outside the essence pool. Empty ⇒ essence is the whole price. */
  costChannels?: EncounterStageCostChannelModel[];
  sphere?: SphereName;
  /**
   * THR-1706 — the sphere whose pool this card's essence is taken from. A
   * sphere-gated card pays from `sphere`; a sphere-less one from the phase's
   * `budgetSphere`. The cost row names it, so a Gold card that bills Life says
   * so before it is played. Absent ⇒ unknown payer (no identity); the row
   * shows the price alone.
   */
  payingSphere?: SphereName;
  /** WS4 image-library tag. Absent ⇒ the fallback chain ends at EntityVisual. */
  imageTag?: string;
  state: NudgeCardState;
  /** Present only on a dimmed card. */
  blockedCode?: NudgeBlockedCode;
  /** Plain-language reason shown on a dimmed card. */
  blockedReason?: string;
  /**
   * THR-2206 — on a card dimmed for want of essence, the pool its reason names:
   * the card's own sphere, or the god's primary for a sphere-less card. Absent
   * on any other card, and on a legacy run with no identity (the reason then
   * reads the generic "Not enough essence").
   */
  shortSphere?: SphereName;
  /**
   * THR-2206 — the reason this card would read if the hand's live remainder
   * dimmed it ("Not enough Mind — refills slowly"). Precomputed for every card
   * with a known payer so `useNudgeHand`'s live dimming names the same pool the
   * engine would. Absent ⇒ the generic reason.
   */
  essenceShortReason?: string;
  /**
   * THR-2206 — the line the price hover adds under the price: where a sphere-less
   * card is paid from, or why a home-sphere card is one cheaper. Words only.
   */
  costNote?: string;
  /**
   * THR-2208 — "Counts toward Remembrance.", set only when the card is paid in one of
   * the Mandate's spheres and the chapter's mortal is bound to the god by a thread, so
   * the close will credit it (Law 56). Absent otherwise.
   */
  mandateHint?: string;
  /**
   * THR-1247 — where this card came from, when it came from the god rather than
   * the scene.
   *
   * Present only on a **dealt** card, and phrased as provenance rather than as a
   * mechanic ("From your repertoire — Darkness signature"). A player needs to be
   * able to tell the god's own cards from the ones this encounter wrote: one is
   * who you are, the other is where you are. An authored card carries no line at
   * all rather than a line announcing that it is ordinary.
   *
   * **Delivered in parts, not as a sentence, because of UI Law 2** — the surface
   * never guesses which words are concepts; the producer declares them. "Darkness"
   * here is a *sphere*, a first-class game concept that Law 1 says must carry its
   * tooltip, and Law 17 says that tooltip comes from the one registry. Shipping
   * this as one string would have forced the shell to find the sphere word inside
   * English prose, which is precisely the parse Law 2 exists to forbid.
   *
   * Words only, never a numeral — Law 13 applies here as everywhere on the face.
   */
  provenance?: {
    /** Leading clause, always present. */
    readonly prefix: string;
    /** The concept named in the line, if one is. Rendered with its tooltip. */
    readonly conceptLabel?: string;
    /** Registry id for {@link conceptLabel} (e.g. `sphere.darkness`). */
    readonly conceptTooltipId?: string;
    /** Trailing clause after the concept. Empty when the line ends on it. */
    readonly suffix?: string;
    /**
     * The whole line as flat text, for any surface that cannot render a nested
     * tooltip (the encounter package view, an accessible name, a test). Kept in
     * sync with the parts by construction — it is assembled from them.
     */
    readonly text: string;
  };
  /** Rider name, when this card carries one — designer view only. */
  riderLabel?: string;
  /** Named forecast contribution. Designer view only; never rendered as a numeral. */
  forecastDelta: number;
  /**
   * THR-2147 — what a card that does not move the odds does to the world, in
   * words: "Ends Elara's Wounded." Drawn in the odds slot, where the pips would
   * be. Present only when `forecastDelta` is 0 and the card carries a grant with
   * a result line (`NUDGE_GRANT_RESULT_LINES`).
   */
  resultLine?: string;
  /**
   * 2026-12-27 — the card does more than move the odds: it leans the mortal's
   * choice, drifts a value, reveals, grants, carries a rider or a cost of its own.
   * `oddsCardAtCeiling` never withholds such a card.
   */
  otherWork?: true;
  /** Takes one of the step's slots (`STEP_PLAY_LIMIT`): any card that is not free. */
  takesSlot?: true;
  /** A trade: it fills every slot of the step (`TRADE_TAKES_THE_STEP`), so only free cards sit beside it. */
  takesStep?: true;
  /** What the card puts at stake, in two or three words on its face (`CARD_JOB_STAKE_TAGS`). */
  stakeTag?: string;
}

/** A card the player stage withholds — designer view only. */
export interface EncounterStageWithheldNudgeModel {
  id: string;
  name: string;
  blockedCode: NudgeBlockedCode;
}

export interface EncounterStageMotiveModel {
  source: MotiveSource;
  /** Display chip — BY CHOICE / A MISSION / CHANCE / THE GOD'S HAND. */
  chipLabel: string;
  /** One authored sentence naming why this mortal is here. */
  sentence: string;
  /*
   * THR-972's `introLine` lived here until THR-1727 folded "why is this mortal
   * here" into the lead clause of the encounter's stakes line
   * (`header.stakesLine`). The chip label and sentence remain for the motive
   * explainer.
   */
}

/**
 * Which way a factor line cuts.
 *
 * `neutral` is not a hedge — it is the honest reading of a line drawn from the
 * contract's `beat.forecast_factors`, a bare string tuple with no declared
 * sign, so claiming a polarity there would invent information the encounter
 * never stated. Two sources *do* carry a sign and never render neutral:
 * `ActionStep.factorLines`, where the author declares it (THR-820), and live
 * modifier-derived lines (`trait:*`, `nudge:*`), whose delta has one.
 */
export type FactorPolarity = 'for' | 'against' | 'neutral';

export interface EncounterStageFactorLineModel {
  id: string;
  text: string;
  polarity: FactorPolarity;
  /** Named modifier source (`trait:*` / `nudge:*`) when the line is live-derived. */
  source?: string;
  /**
   * THR-892 — the line's raw 0–1 forecast contribution, signed, for the pip row.
   *
   * Absent on any line with no measurable contribution: an authored static line,
   * a contract `forecast_factors` string, a carryover line the author declared
   * without a delta, the Whisper reveal (which shifts no odds by construction),
   * or the derived skill line (THR-977 — capability is not an odds effect at
   * all, so it has no contribution to state rather than a zero one). Absent
   * means "draw no pips", never "draw zero pips" — a row of empty slots would
   * promise a magnitude the line does not have.
   */
  delta?: number;
  /**
   * THR-1670 — a named entity inside `text` that opens its page (Law 4). Set on the
   * step cast's line: the spell's name links to its Power page. `text` is the exact
   * substring of the line it occupies.
   */
  link?: { text: string; entityId: string; kind: 'attachment' };
}

export interface EncounterStageTestPanelModel {
  reach: ReachDomain;
  /**
   * Reach name, title-cased.
   *
   * THR-972 moved the panel's reach chip to the shared `ReachIcon` (the SVG icon
   * set), which draws the reach's own heraldic charge from {@link reach} alone —
   * so this label no longer renders as text beside it. It survives as the chip's
   * accessible name and title, which is what a glyph-only affordance owes.
   *
   * The tiered PNG (`/assets/reaches/iron-3.png`) this replaced carried a second
   * signal the SVG does not: the acting agent's *capability tier*. That is not
   * lost — the panel states it in words on its own derived factor line
   * ("Vara is skilled in iron"), which is where a capability claim belongs.
   */
  reachLabel: string;
  /**
   * ≤`REACH_PURPOSE_MAX_WORDS` (4) words, plain — what this step is testing.
   * Produced from `ActionStep.purposeLine` (THR-820). Absent on any step that
   * does not author one, which is every pre-nudge template.
   */
  purposeLine?: string;
  /** Difficulty as a word. The numeral never renders outside the designer view. */
  difficultyWord: string;
  /** Raw 0–1 difficulty — designer view only. */
  difficultyValue: number;
  factors: EncounterStageFactorLineModel[];
  /**
   * THR-1724 — the acting mortal's standing in this step's reach, shown in the
   * title row as the character sheet's readout ("STONE · Skilled ●●●○○").
   * It replaced the "{actor} is {word} in {reach}." factor line; `sentence` is
   * that line's text, kept as the chip's tooltip so the actor is still named.
   * Absent when the producer has no actor capability (the meeting's tests).
   */
  skill?: EncounterStageSkillModel;
}

export interface EncounterStageSkillModel {
  /** 0-indexed tier (0–4) on `DOMAIN_WORD_SCALES`, the sheet's own scale. */
  tier: number;
  /** "Vara is skilled in Stone." */
  sentence: string;
}

export interface EncounterStageForecastModel {
  tier: ForecastTier;
  /** The tier word — the only probability surface the player ever sees. */
  word: string;
  /** Raw probability — designer view only. */
  probability: number;
}

export interface EncounterStageNudgePhaseModel {
  actionId: string;
  /**
   * The god's circle of influence (`godsCircle.ts`): whether this mortal stands inside it, and the
   * hover that says what that does to the hand. Absent when there is no circle, or the step keeps
   * its own numbers.
   */
  godsCircle?: { readonly inside: boolean; readonly tooltip: string; /** Outside only: points the strongest card on the tray would give more inside. */ readonly missedPoints?: number };
  /** Held ground (`heldGround.ts`): whether this mortal is within reach of a place held for the god, and the hover. Absent while nothing is held. */
  heldGround?: { readonly on: boolean; readonly tooltip: string };
  templateId: string;
  stepIndex: number;
  /**
   * THR-2227 — the climax step's line above the hand, state-backed (Law 56):
   * `arrival` only when earned cards made the hand larger than any other chapter's
   * (`DEAL_HAND_MAX`); `empty_purse` when no card on the step can be paid for.
   * Absent on every other step.
   */
  climaxLine?: { readonly kind: 'arrival' | 'empty_purse'; readonly text: string };
  motive?: EncounterStageMotiveModel;
  testPanel: EncounterStageTestPanelModel;
  /** Forecast with no nudges committed — the hand recomputes from here. */
  baseForecast: EncounterStageForecastModel;
  /**
   * Exact `forecastAction` inputs for the current step, with `actionModifiers`
   * holding everything *except* the nudge contribution. The hand adds the
   * selected deltas onto this and recomputes — the same pure engine call
   * resolution makes, so the word the player reads is the word they get.
   */
  forecastInput: ResolutionInput;
  /**
   * THR-1543 (fight block §3b) — the scale this step resolves at, when the roll
   * applies one the plain forecast does not (a fight step's `FIGHT_STEP_SCALE`).
   * Present ⇒ the hand forecasts through `forecastActionAtScale`, the core's scale
   * step and post-roll floor, after the selected cards' deltas are summed. Absent
   * ⇒ `forecastAction`, exactly as before.
   */
  forecastScale?: import('../../../types/unifiedAction').ActionScale;
  /** Standing trait-variant contribution, already inside `forecastInput`. */
  traitModifierTotal: number;
  cards: EncounterStageNudgeCardModel[];
  /** Withheld by ruling 4 or trait gate — designer view only. */
  withheld: EncounterStageWithheldNudgeModel[];
  /** Points in 100 the bare chance stands below the lowest chance (`pointsBelowFloor`); absent when none. */
  baseShortfall?: number;
  /** The sum behind the bare chance, as the wedge's hover says it (`forecastSumLine`); absent on a fight step or at a limit. */
  baseSumLine?: string;
  /** Priced cards this step takes at most (`stepPlayLimitFor`); absent → no limit. */
  playLimit?: number;
  /** Ids already committed on this step (a re-opened stage restores them). */
  committedIds: string[];
  /** Essence the ascendant can spend right now. */
  availableEssence: number;
  /** Total essence the committed hand costs. */
  committedCost: number;
  /**
   * THR-1706 — the sphere a sphere-less card bills first: the god's primary.
   * The commit path spends with it, each card's `payingSphere` names it, and
   * the hand's "essence left" line counts down *its* pool rather than the
   * grand total, so the line, the card and the bar all tell one story.
   * Absent on a run with no sphere identity — the line falls back to the pooled
   * total and the commit to the archetype's primary, exactly as before.
   */
  /** 2026-12-18: the god's deck this hand was dealt from: how many cards, and their names for the hover. */
  deck?: { readonly count: number; readonly names: readonly string[] };
  budgetSphere?: SphereName;
  /** THR-1706 — `budgetSphere`'s own pool right now. Present iff `budgetSphere` is. */
  budgetSphereEssence?: number;
  /**
   * THR-1858 — every sphere a card in the hand pays from, with its pool right
   * now. The footer lists each one, so a Chaos card's price lands on a number
   * the player can see rather than a pool hidden behind the budget line.
   */
  payingSphereEssence?: Partial<Record<SphereName, number>>;
  /**
   * THR-2201 — the god's own (bought) spheres, primary first: the only pools a
   * sphere-less card may be paid from. The commit passes them to
   * `spendNudgeEssence`; `buildNudgeHand` prices a sphere-less card against the
   * same list, so the hand prices what the commit charges. (`availableEssence`
   * stays the pooled total — the hook's overall guard.) Absent on a run with no sphere identity ⇒
   * the commit spills across the whole pool, as before.
   */
  payableSpheres?: SphereName[];
}

export interface EncounterStageModel {
  header: EncounterStageHeaderModel;
  illustration?: EncounterStageIllustrationModel;
  scene: EncounterStageSceneModel;
  narrative: {
    paragraphs: EncounterStageNarrativeParagraph[];
    references: EncounterStageNarrativeReference[];
  };
  cast: EncounterStageCastModel[];
  factions: EncounterStageFactionModel[];
  shellState?: EncounterStageShellStateModel;
  signals: EncounterStageSignalModel[];
  choices: EncounterStageChoiceModel[];
  falloutPreview: EncounterStageFalloutModel[];
  history: EncounterStageHistoryModel[];
  resourceSummary?: {
    quintessence?: number;
  };
  resolutionReadout?: EncounterStageResolutionReadoutModel;
  aftermath?: EncounterStageAftermathModel;
  /**
   * THR-1551 (fight on screen F2) — the opponent header, present only on a fight
   * step (`fightRole`) of a live action. Absent on every other step and on the
   * aftermath, so no other screen changes.
   */
  opponentHeader?: import('../../../components/Game/encounter-stage/adapters/buildOpponentHeaderModel').OpponentHeaderModel;
  /**
   * THR-775 — present when the current step carries an authored nudge hand.
   * The stage branches on its presence: absent ⇒ the legacy choice screen
   * (whose `authoredChoices` producer THR-2161 retired).
   *
   * THR-1121 — **also present, with an empty `cards` array, when the step
   * authored neither a hand nor choices.** That is the fate-alone screen:
   * `Nothing here answers to you. Let it play out.` over the usual motive/test
   * framing, with `Play no card, let fate answer` as the only move. It exists because the
   * generic supportive/coercive/withdrawn stance triple that used to carry such
   * steps is retired, so `choices` is now empty for every unauthored step and
   * the absent branch would render a scene with nothing to do on it.
   *
   * So `nudgePhase` present no longer implies an authored hand — read `cards`
   * for that, not presence.
   */
  nudgePhase?: EncounterStageNudgePhaseModel;
}
