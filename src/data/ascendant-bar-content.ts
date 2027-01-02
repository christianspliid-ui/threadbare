/**
 * Ascendant Bar — prose tables and content constants.
 *
 * All prose lives here; components must never inline copy.
 * Content lifted from prototype `Design/Claudedesignhandooffs/ascendant-bar/project/lib/AscendantBar.jsx`
 * and the authoritative spec `Design/Claudedesignhandooffs/ascendant-bar-prompt.md`.
 *
 * THR-184: Ascendant Bar
 */

import type { QuintessenceBand } from '../types/quintessence';
import type { SphereName } from '../types';
import type { EssenceMovementCause } from '../types/influence';

// ─── Archetype copy — retired (THR-1118) ─────────────────────────────────────
//
// `ARCHETYPE_COPY` lived here keyed on `Witness` / `Shaper` / `Keeper` / `Breaker`
// and was looked up by `IdentityStrip` as `ARCHETYPE_COPY[identity.archetypeTitle]`.
// It could never hit: an ascendant's `archetypeTitle` comes from `ARCHETYPE_TITLES`
// in `ascendant-content.ts` — 96 generated, sphere-keyed flavour strings, every one
// of them prefixed "The " ('The Unblinking', 'The Thread-Singer'), and none of them
// one of those four words. So the lookup returned `undefined` on every run the game
// has ever had, and the component silently rendered its generic fallback instead.
//
// A per-title registry entry is not the fix either: the title is procedurally picked
// flavour, not a concept with authored meaning. The *concept* is "archetype", and it
// now lives in the one tooltip registry as `ui.ascendant_archetype` (Law 17), with the
// generated title carried as the hover trigger's own text.

// ─── Sphere copy ─────────────────────────────────────────────────────────────

export interface SphereCopy {
  label: string;
  role: string;
}

export const SPHERE_COPY: Partial<Record<SphereName, SphereCopy>> = {
  force:    { label: 'Force',    role: 'The weight of motion. Sphere of impact, inertia, and the push of one thing against another.' },
  matter:   { label: 'Matter',   role: "The substance of things. Sphere of earth, stone, and the world's physical weight." },
  energy:   { label: 'Energy',   role: 'The current that moves through all things. Sphere of heat, lightning, and momentum.' },
  life:     { label: 'Life',     role: 'The quickening in flesh. Sphere of growth, blood, and the urgency of living things.' },
  mind:     { label: 'Mind',     role: 'The inward eye. Sphere of thought, memory, intent. What it sees, it keeps; what it keeps, it carries.' },
  spirit:   { label: 'Spirit',   role: 'The still flame. Sphere of conviction, of what endures when the body does not.' },
  time:     { label: 'Time',     role: 'The current beneath all currents. Sphere of sequence, of before and after, of what cannot be taken back.' },
  entropy:  { label: 'Entropy',  role: 'The great loosening. Sphere of dissolution, decay, and the freedom that comes from letting go.' },
  chaos:    { label: 'Chaos',    role: 'The untranslated. Sphere of the unexpected, the discontinuous, the rupture that precedes new form.' },
  order:    { label: 'Order',    role: 'The shape that holds. Sphere of structure, law, and the scaffolding that makes meaning legible.' },
  light:    { label: 'Light',    role: 'The revealing. Sphere of clarity, truth, and the cost of being seen.' },
  darkness: { label: 'Darkness', role: 'The unlit places. Sphere of concealment, potential, and what waits when no one is watching.' },
};

// ─── Quintessence band tooltips ──────────────────────────────────────────────

/**
 * The six quintessence bands, as tooltip content.
 *
 * This is the content package behind the tooltip registry's `quintessence.*` prefix
 * (`tooltipResolver.ts`) — the band is a game concept, so per Law 17 the surface passes
 * `quintessence.<band>` as an id and never reaches in here for copy of its own.
 *
 * `label` is the display label the registry hands to `Tooltip`, so it is written
 * Title-cased and carries its own concept name; the resolver is a pure passthrough
 * rather than a place where labels get assembled. It used to be the bare lowercase
 * band word, read only by `IdentityStrip`'s hand-rolled tooltip eyebrow — the eyebrow
 * that rendered `Sphere · mind` beside it and cost the surface its Law 14 conformance
 * (THR-1118). Bodies stay ≤200 chars for Law 18 / `tooltipValidation.test.ts`.
 */
export const BAND_TOOLTIP: Record<QuintessenceBand, { label: string; body: string }> = {
  transcendent: {
    label: 'Quintessence — Transcendent',
    body: 'Your sphere holds you whole, and more. You act with uncommon clarity; essence gathers freely.',
  },
  healthy: {
    label: 'Quintessence — Healthy',
    body: 'You hold. What is you, is you; the wind has not yet found the crack. Your capacity is full.',
  },
  strained: {
    label: 'Quintessence — Strained',
    body: 'Something pulls at the seams. Not broken — but you feel the strain of holding yourself together.',
  },
  weakened: {
    label: 'Quintessence — Weakened',
    body: 'Something is loose. The inward eye is slower to turn. Some verbs cost more than they should.',
  },
  critical: {
    label: 'Quintessence — Critical',
    body: 'You are fraying. Every act bites. Without restoration you cannot long remain yourself.',
  },
  dissolving: {
    label: 'Quintessence — Dissolving',
    body: 'You are barely you. The rings of the self smear when looked at directly. Unmaking is near.',
  },
};

// ─── Quintessence poetics (per-sphere extension point) ───────────────────────

/**
 * Extension point for per-sphere quintessence poetics.
 * Placeholder: all spheres fall back to the generic ladder until authored.
 * Content authors fill sphere-specific entries without refactoring the component.
 */
export const perSpherePoetics: Partial<Record<SphereName, Partial<Record<QuintessenceBand, string>>>> = {};

/** Generic quintessence ladder — used when no sphere-specific poetic exists. */
export const GENERIC_QUINTESSENCE_LADDER: Record<QuintessenceBand, string> = {
  transcendent: 'beyond full — something has come through',
  healthy:      'whole and present',
  strained:     'holding, but the seams show',
  weakened:     'something is slipping',
  critical:     'barely keeping the shape',
  dissolving:   'unraveling at the edges',
};

/** Get the poetic line for a sphere at a given quintessence band. */
export function quintessenceLine(sphere: SphereName, band: QuintessenceBand): string {
  return perSpherePoetics[sphere]?.[band] ?? GENERIC_QUINTESSENCE_LADDER[band];
}

// ─── Mandate trend vocabulary ─────────────────────────────────────────────────

/**
 * THR-2208: the same words the inspector page uses (`INSPECTOR_WORDS.mandateTrend`),
 * read off the ledger's last day, not the run's cumulative gain.
 */
export const MANDATE_TREND_WORD: Record<string, string> = {
  rising:  'Rising',
  steady:  'Holding',
  ebbing:  'Slipping',
  failing: 'Drifting',
};

// ─── Mandate deeds — a bound mortal's chapter raised it (THR-2208) ────────────

/**
 * The aftermath row and the Mandate block's "last deeds" line. It carries the points
 * (2026-12-26): the old strong line said "raised your Mandate far" for 4 points of a
 * target of 155, and a player saw the bar unmoved beside it.
 */
export const MANDATE_DEED_LINE = "{mortal}'s deed raised Remembrance by {points} in {Sphere}.";
/** An empty `{mortal}` slot reads this (PC-3). */
export const MANDATE_DEED_MORTAL_FALLBACK = 'A mortal bound to you';
/** The aftermath row's title. */
export const MANDATE_DEED_TITLE = 'Remembrance rose';
/**
 * The way to win a deed or a place cast feeds, as the row names it. It used to say "Mandate",
 * beside a Legend row that is also the Mandate: agent round 26, "two different progress
 * things that both go up when I win, could not tell them apart".
 */
export const MANDATE_DEED_WAY = 'Remembrance';
/** The opened Mandate block's heading over the last deeds. */
export const MANDATE_RECENT_DEEDS_HEADING = 'Last deeds';

/** One small line on a nudge card's face, shown only when the card's spend will credit the Mandate. */
export const MANDATE_CARD_HINT = 'Counts toward your Mandate.';

// THR-2249 — the god's own cast on a place in a Mandate sphere. No strong form: a place
// cast is one fixed-cost act (plan 2026-11-19-thr-2245 § Player-facing text).
/** The aftermath row and the "last deeds" line for a place cast. */
export const MANDATE_CAST_DEED_LINE = 'Your hand on {place} raised Remembrance in {Sphere}.';
/** An empty `{place}` slot reads this. */
export const MANDATE_CAST_PLACE_FALLBACK = 'a place you hold';

/** Render a place-cast deed line. `sphereWord` is the display word ("Order"). */
export function mandateCastDeedLine(placeName: string | undefined, sphereWord: string): string {
  const place = placeName && placeName.trim() ? placeName.trim() : MANDATE_CAST_PLACE_FALLBACK;
  return MANDATE_CAST_DEED_LINE
    .replace('{place}', () => place)
    .replace('{Sphere}', () => sphereWord);
}

/** Render a deed line. `sphereWord` is the display word ("Mind"); `strong` picks the "far" line. */
/** Deed points as a player reads them: whole when whole, one decimal otherwise, never "0". */
export function mandateDeedPointsWord(points: number): string {
  const safe = Number.isFinite(points) && points > 0 ? points : 0;
  const rounded = Math.round(safe * 10) / 10;
  if (rounded < 0.1) return '0.1';
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function mandateDeedLine(mortalName: string | undefined, sphereWord: string, points: number): string {
  const mortal = mortalName && mortalName.trim() ? mortalName.trim() : MANDATE_DEED_MORTAL_FALLBACK;
  return MANDATE_DEED_LINE
    .replace('{points}', () => mandateDeedPointsWord(points))
    .replace('{mortal}', () => mortal)
    .replace('{Sphere}', () => sphereWord);
}

export const MANDATE_TREND_COLOR: Record<string, string> = {
  rising:  'var(--positive)',
  steady:  'var(--text-secondary)',
  ebbing:  'var(--negative)',
  failing: 'var(--text-muted)',
};

export const MANDATE_TREND_ARROW: Record<string, string> = {
  rising:  '▲',
  steady:  '—',
  ebbing:  '▼',
  failing: '↓',
};

// ─── Mandate fill line — what fills the goal (THR-2154) ──────────────────────

/**
 * THR-2154 named who raises the Mandate; THR-2236 names the act. The ledger credits
 * essence spent in the Mandate's spheres on a bound mortal's chapter or on a place
 * (THR-2208) — a chapter with no card on it credits nothing, so the line says "spend",
 * not "deeds". `countWord` is the caller's spelled-out count ("three"), never a numeral
 * (Laws 13/14). `{mortal}` is the one bound mortal's name.
 */
export const MANDATE_FILL_LINE = {
  none: 'Rises when you spend {spheres} essence on places.',
  one: "Rises when you spend {spheres} essence on {mortal}'s chapters, or on places.",
  oneUnnamed: 'Rises when you spend {spheres} essence on the chapters of {mortal}, or on places.',
  many: 'Rises when you spend {spheres} essence on the chapters of the {count} mortals bound to you, or on places.',
} as const;

/** The Mandate detail's line under a sphere bar the god's cards can raise (THR-2154, THR-2236). */
export const MANDATE_RAISED_BY_LINE = "Raised when you spend this essence on a bound mortal's chapter, or on a place.";

/** Join the hunger's sphere words: "Life or Spirit", "Life", or "your spheres'". Either sphere counts. */
function mandateSpherePhrase(words: readonly string[]): string {
  if (words.length === 0) return "your spheres'";
  if (words.length === 1) return words[0];
  return `${words[0]} or ${words[1]}`;
}

export function mandateFillLine(
  boundCount: number,
  countWord: string,
  sphereWords: readonly string[],
  mortalName?: string,
): string {
  const spheres = mandateSpherePhrase(sphereWords);
  const named = !!(mortalName && mortalName.trim());
  // A nameless mortal reads the deed line's fallback, mid-sentence and without the
  // possessive ("on the chapters of a mortal bound to you") — PC-3.
  const mortal = named
    ? mortalName!.trim()
    : MANDATE_DEED_MORTAL_FALLBACK.charAt(0).toLowerCase() + MANDATE_DEED_MORTAL_FALLBACK.slice(1);
  const template = boundCount <= 0 ? MANDATE_FILL_LINE.none
    : boundCount === 1 ? (named ? MANDATE_FILL_LINE.one : MANDATE_FILL_LINE.oneUnnamed)
    : MANDATE_FILL_LINE.many;
  return template
    .replace('{count}', () => countWord)
    .replace('{spheres}', () => spheres)
    .replace('{mortal}', () => mortal);
}

// ─── Reach copy — the two permanent domains (THR-613 §5.D) ────────────────────

/**
 * Per-reach display name + tooltip body for the bar's Reaches readout.
 *
 * An ascendant has exactly one primary and one secondary reach, fixed for the run.
 * The bar names both so the player's identity and its depth are legible at a glance —
 * the anchor the progression curve hangs off. The body says what the reach *is*, in
 * plain register; the tier word beside it (from `NARRATIVE_LEXICON`) says how deep the
 * god currently runs in it.
 */
export interface ReachCopy {
  label: string;
  body: string;
}

export const REACH_COPY: Record<string, ReachCopy> = {
  iron:   { label: 'Iron',   body: 'War, force, and the holding of ground — what you can make the world do by strength.' },
  gold:   { label: 'Gold',   body: 'Trade, debt, and appetite — what you can make the world do by what it wants.' },
  shadow: { label: 'Shadow', body: 'Secrets, rumor, and the unseen hand — what you can make the world do without being seen doing it.' },
  veil:   { label: 'Veil',   body: 'The threshold between the seen world and the other, and what crosses it when you press.' },
  heart:  { label: 'Heart',  body: 'Devotion, grief, and loyalty — what you can make the world do by being loved or mourned.' },
  eye:    { label: 'Eye',    body: 'Sight, knowing, and foretelling — what the world cannot keep from you.' },
  stone:  { label: 'Stone',  body: 'Roots, endurance, and what outlasts — what you can make the world keep.' },
  star:   { label: 'Star',   body: 'Faith, rite, and the naming of the sacred — what you can make the world hold holy.' },
};

/**
 * The disclosure that folds the four Foundation spheres on the essence block
 * (THR-1607). Foundation spheres are elder magic — discovered, not selected — so a
 * god whose identity holds none meets them folded away.
 */
export const ESSENCE_ELDER_FOLD_LABEL = 'Elder powers';

/**
 * The concept name printed beside the god's quintessence word (THR-1607). Round-1
 * testers read "ABSOLUTE" under the god's name as a boast, not a measure; naming
 * the measure beside its reading is what makes it one.
 */
export const QUINTESSENCE_CONCEPT_LABEL = 'Quintessence';

/**
 * Ratio below which the identity strip shows the god's quintessence (THR-1713
 * D8). At the top word (Absolute, ≥ 0.9) it never moves on a fresh run, and
 * round-2 testers listed "Absolute / whole and present" as never understood —
 * a persistent datum that never changes is HUD budget spent on nothing (Law 53).
 * The ascendant sheet keeps it at all times (Law 13 visibility parity).
 */
export const ASCENDANT_QUINTESSENCE_STRIP_SHOW_BELOW = 0.9;

// ─── Essence movement — why a pool moved (THR-1713 D2) ──────────────────────

/** The trend word an essence row's hover leads with. No rates, no numbers (Law 13). */
export const ESSENCE_TREND_WORDS: Record<'rising' | 'steady' | 'ebbing', string> = {
  rising: 'Rising',
  steady: 'Steady',
  ebbing: 'Ebbing',
};

/**
 * What fed or drew a pool, by cause — the phrases an essence row's hover joins
 * after "Fed by" / "Drawn by". Keyed on the engine's `EssenceMovementCause`, so a
 * new cause without a phrase is a type error, not a blank.
 */
export const ESSENCE_CAUSE_PHRASES: Record<EssenceMovementCause, { fed: string; drawn: string }> = {
  // A negative `income` is the essence phase clamping a pool back to its cap,
  // so its "drawn" phrase names the limit, not an ebb that never happened.
  income:      { fed: "the cosmos's flow",           drawn: 'the limit of what you can hold' },
  places:      { fed: 'your places of power',        drawn: 'your places of power' },
  upkeep:      { fed: 'threads released',            drawn: "your threads' upkeep" },
  sustained:   { fed: 'your sustained workings',     drawn: 'your sustained workings' },
  premonition: { fed: 'your premonitions',          drawn: 'your premonitions' },
  acts:        { fed: 'your workings resolving',     drawn: 'your workings resolving' },
  ruins:       { fed: 'what the ruins gave up',      drawn: 'the ruins' },
  spend_nudge: { fed: 'a hand returned',             drawn: 'the hands you played' },
  spend_cast:  { fed: 'a cast returned',             drawn: 'your casts' },
  spend_other: { fed: 'a spend returned',            drawn: 'what you chose to spend' },
  crossroads:  { fed: 'a lean returned',             drawn: 'your leans at the crossroads' },
  other:       { fed: 'other currents',              drawn: 'other costs' },
};

/** Lead words for the cause clauses: "Fed by …" / "Drawn by …". */
export const ESSENCE_FED_LEAD = 'Fed by';
export const ESSENCE_DRAWN_LEAD = 'Drawn by';

/** THR-1792 — the lead word of the god's seat line on the bar: "Seat: <settlement>". */
export const HOME_SEAT_LABEL = 'Seat';

/** Eyebrow labels for the two permanent domains. */
export const REACH_RANK_LABEL = {
  primary: 'Primary',
  secondary: 'Secondary',
} as const;

/** Shown when a Deepening beat is waiting in this reach — "not yet", never "+1". */
export const REACH_DEEPENING_PENDING_COPY = 'Something has shifted here. Attend the beat.';

/** Placeholder when the ascendant's reaches cannot be read (legacy save / no ascendant). */
export const REACH_EMPTY_COPY = 'Your domains are not yet settled.';

// ─── Reach-signature paths — three-state legibility (THR-613 §5.B) ─────────────

/**
 * The eight reach signatures are the identity-defining headline powers, one per
 * Reach. The Signatures readout partitions them into the three states the plan
 * requires the player to be able to tell apart (§5.B):
 *
 *   - `available`          — a signature in one of your reaches you have already
 *                            earned this run.
 *   - `acquirable`         — a signature in one of your reaches, not yet earned
 *                            ("not *yet*").
 *   - `locked_incarnation` — a signature of a reach outside your permanent domains
 *                            ("not *this run*"): a path only another incarnation
 *                            would walk. The reach gate keeps these out of the live
 *                            drawer; the readout is where their permanence is legible.
 *
 * Prose-first, no numbers — the permanence reads without a stat sheet.
 */
export type SignaturePathState = 'available' | 'acquirable' | 'locked_incarnation';

/** One-line hint shown beneath a signature's name, keyed by its state. Plain register. */
export const SIGNATURE_STATE_COPY: Record<SignaturePathState, string> = {
  available: 'Yours to call.',
  acquirable: 'Open to you — not yet earned.',
  locked_incarnation: 'Not this incarnation.',
};

/** Group headers for the two partitions the readout shows. */
export const SIGNATURE_GROUP_COPY = {
  yours: 'Your paths',
  other: 'Not this incarnation',
} as const;

/** Placeholder when the ascendant's paths cannot be read (legacy save / no ascendant). */
export const SIGNATURE_EMPTY_COPY = 'Your paths of power are not yet settled.';

// ─── Covenants — sustained-control surface (THR-613 §5.A) ──────────────────────

/**
 * A covenant is a sustained control: something the god *holds* rather than *does*,
 * draining (or feeding) essence every tick until it lapses or is released. The
 * Covenants panel is where the player sees what they are holding and can let it go.
 * Prose-first, no raw floats — the upkeep reads as a phrase, never a number.
 */

/** Placeholder when the god holds no sustained controls. */
export const COVENANT_EMPTY_COPY = 'You hold nothing in a lasting grip.';

/** The Release control's label + hover title. */
export const COVENANT_RELEASE_LABEL = 'Release';
export const COVENANT_RELEASE_TITLE =
  'Let this covenant lapse — the hold ends and its upkeep stops. Nothing is refunded.';

/** Badge shown when a rival is contesting the covenant. */
export const COVENANT_CONTESTED_COPY = 'Contested';

// ─── Hooks block — chip label fallbacks (THR-1118) ────────────────────────────

/**
 * What a conditions/clues/vows chip is called when its attachment node carries no
 * readable name.
 *
 * Law 14 — no raw internal keys, ever: "a key the vocabulary cannot resolve renders as
 * its best plain-English fallback and warns once, never as the key". `HooksBlock` used
 * to fall through `name ?? label ?? node.id`, so an unnamed attachment put a node id
 * (`mark.hollow_touched.7f3a`) straight onto the bar as its visible label, silently.
 *
 * Keyed by the chip's own bucket so the fallback still says *what kind of thing* it is
 * — a fallback that reads as an authored state rather than a broken one (Law 4). The
 * bucket is always known: it is what routed the chip into its row.
 */
export const HOOK_LABEL_FALLBACK = {
  condition: 'An unnamed mark',
  clue: 'An unnamed clue',
  vow: 'An unnamed vow',
} as const;

export type HookBucket = keyof typeof HOOK_LABEL_FALLBACK;

/** Shown in the chip's tooltip when the attachment node carries no description. */
export const HOOK_DEF_FALLBACK = 'Nothing is recorded of this yet.';

/**
 * Covenants copy for a controlled essence source (THR-1747). Sources join the list
 * as rows without a Release control; their upkeep (`SOURCE_CONTROL_SUSTAIN`, from the
 * primary sphere) reads as essence a day (`upkeepPaidSum`).
 */
export const COVENANT_SOURCE_COPY = {
  /** Title for a source not yet flowering. */
  titleDormant: 'A wellspring you hold',
  /** Title for a flowering source. */
  titleFlowering: 'A wellspring in flower',
  /** Upkeep line when the god paid this tick. */
  upkeepPaid: 'Costs a little of your essence to keep, and gives back more.',
  /** The paid line with its sum: `{cost}` essence a day (the veteran of agent round 14 looked for the sum and found an adjective). */
  upkeepPaidSum: 'Costs {cost} essence a day to keep. Each further place costs more.',
  /** Upkeep line when the primary sphere could not cover it. */
  upkeepUnpaid: 'Unpaid. It will not grow until you can keep it.',
  /** A desecrated source: it pays nothing, so it is charged nothing. */
  upkeepDesecrated: 'Desecrated. It gives you nothing now, and asks nothing to keep.',
} as const;

/** Upkeep lines, keyed by whether the covenant costs, earns, or sustains itself. */
export const COVENANT_UPKEEP_COPY = {
  /** Drains essence each tick. */
  cost: 'Draws on your essence, moment to moment.',
  /** Net-generates essence each tick. */
  income: 'Feeds essence back to you as it holds.',
  /** No per-tick drain (threshold-only or relic-sustained). */
  free: 'Sustains itself — it asks nothing of you.',
} as const;
