/**
 * Nudge card display vocabulary — THR-890 (UI pillar of the locked card format).
 *
 * The keyword chip's icons, the essence pip glyph, and the alternate-cost
 * channel icons. Every player-facing glyph and word the card row draws that is
 * not already owned by `nudge-stage-content.ts` (prose) or
 * `nudge-pip-vocabulary.ts` (odds) lives here (NFP #1).
 *
 * **No parallel type field.** The keyword a card prints is derived from its
 * `libraryCardId` through `NUDGE_CARD_LIBRARY` — the card type union is the
 * library's, and this file only decorates it. Adding a `typeId` to `StepNudge`
 * would mint a second authority on what a card *is*, which is exactly the drift
 * the library exists to prevent; an authored one-off with no `libraryCardId`
 * simply prints no chip.
 *
 * Spec: `Docs/plans/2026-07-30-nudge-card-repertoire.md` § Decision 4.
 */

import {
  NUDGE_CARD_TYPES,
  nudgeCardMember,
  type NudgeCardTypeId,
} from './nudge-card-library';
import type { IconName } from './icons/iconRegistry';
import type { CardJob } from '../engine/encounters/cardJob';
import type { ArtifactCategory } from '../types/unifiedAction';
import type { EncounterType } from '../types/encounter';
import { PIP_ODDS_TIERS, PIP_PENALTY_TIER, oddsPips } from './nudge-pip-vocabulary';

/** One essence pip. Cost is drawn, never counted out in digits. */
export const ESSENCE_PIP_GLYPH = '✦';

/**
 * Most essence pips drawn before the row collapses to a glyph and an overflow
 * mark. Authored nudge costs run 0–3, so this is headroom rather than a limit
 * anything hits today — it exists so a future 12-cost card degrades to a
 * readable row instead of a wall of glyphs.
 */
export const MAX_COST_PIPS = 6;

/**
 * Rows a cost may wrap onto before it collapses to the overflow glyph. THR-2261:
 * a price past `MAX_COST_PIPS` used to collapse at once to six pips and "⋯", so
 * the number lived only in the aria-label and a title the cost tooltip suppresses —
 * a player paid for a card whose price they could not read (cold playtest round
 * 8). A second row keeps every pip countable up to twelve, with no numeral on the
 * card face (Law 13).
 */
export const COST_PIP_ROWS = 2;

/** Drawn once after the last pip row when even the wrapped rows cannot hold the price. */
export const COST_OVERFLOW_GLYPH = '⋯';

/**
 * The carved icon per card type (THR-1904, plan THR-1879 Appendix B). The keyword chip draws it
 * (THR-1906) and so does the picture band's fallback tile; the text-glyph column it replaced is
 * gone (THR-1907). Keyed on the live {@link NudgeCardTypeId} union, so a type added to the library
 * without an icon here is a type error rather than a blank chip.
 * Several types draw an idea another class shares (`kindled_ambition` → `ambition`, `whisper` →
 * `reveal`): one meaning, one shape.
 */
export const NUDGE_CARD_TYPE_ICON_NAMES: Readonly<Record<NudgeCardTypeId, IconName>> = {
  boost: 'boost',
  heavy_hand: 'heavy-hand',
  insurance: 'insurance',
  mercy: 'mercy',
  gambit: 'gambit',
  side_bet: 'side-bet',
  long_game: 'long-game',
  whisper: 'reveal',
  trait_card: 'trait',
  signature: 'signature',
  bargain: 'bargain',
  undertow: 'undertow',
  stumble: 'stumble',
  kindled_ambition: 'ambition',
  omen: 'omen',
  cache: 'cache',
  balm: 'balm',
  veil: 'veil',
  favor: 'favour',
  fellowship: 'company',
  compulsion: 'compel',
};

/**
 * The job mark: what a card does for the player, drawn as one icon on the card with
 * its words in the hover (`ui.card.job.<job>`). Christian, 2026-12-18: a scene's choices
 * "all need to be distinct"; 2026-12-11: "move the concept word to the tooltip, use the
 * icon in the UI". A hand holds one card per job (`DEAL_ONE_CARD_PER_JOB`), so each mark
 * appears once in a hand. Keyed on `cardJob`, never on the card's type: a Boost and a
 * Stumble do one job and wear one mark. `'other'` has no mark.
 */
/** Added to the hover of every trade card's job mark (`TRADE_TAKES_THE_STEP`). */
export const TRADE_PLAYED_ALONE_SENTENCE = 'Played alone: no other priced card on this step.';

export const CARD_JOB_DISPLAY: Readonly<Record<Exclude<CardJob, 'other'>, { readonly label: string; readonly desc: string; readonly iconName: IconName }>> = {
  odds: { label: 'Better odds', desc: 'Raises the chance this step goes well. Nothing else.', iconName: 'boost' },
  character: { label: 'Their own nature', desc: 'Raises the chance a little, for free. It comes from a trait this mortal has.', iconName: 'trait' },
  floor: { label: 'Floor', desc: 'This step cannot end worse than a win at a price.', iconName: 'insurance' },
  spare: { label: 'No disaster', desc: 'The worst ending cannot happen on this step. An ordinary loss still can.', iconName: 'mercy' },
  swing: { label: 'All or nothing', desc: 'Removes the middle endings. The step ends very well or very badly.', iconName: 'gambit' },
  loud: { label: 'In the open', desc: 'Raises the chance a lot and adds to the rival gods\' notice of this land, which fades over days. At 100 a rival strikes at this mortal and the notice falls to 50.', iconName: 'heavy-hand' },
  quiet: { label: 'Unseen', desc: 'Raises the chance a little and takes a quarter off the rival gods\' notice in this land. At 100 a rival strikes at this mortal.', iconName: 'veil' },
  doom: { label: 'Paid in Doom', desc: 'Raises the chance for no essence. The Doom\'s clock jumps on by about half a day, once, so the age ends that much sooner.', iconName: 'bargain' },
  wear: { label: 'Wears on them', desc: 'Raises the chance a lot. It wears the mortal as half a lost story does: if this story is lost, it is likelier to be their last. A win lifts half of it.', iconName: 'undertow' },
  debt: { label: 'A debt', desc: 'Raises the chance a little. The mortal then owes someone a favor.', iconName: 'favour' },
  knowledge: { label: 'A secret learned', desc: 'Raises the chance a little. The mortal learns a secret and keeps it.', iconName: 'reveal' },
  gift: { label: 'A keepsake', desc: 'Leaves the mortal an item or a spell to keep.', iconName: 'cache' },
  heal: { label: 'Healing', desc: 'Lifts a wound or weariness the mortal carries.', iconName: 'balm' },
  drive: { label: 'An urge', desc: 'Changes what the mortal wants or does next.', iconName: 'compel' },
  omen: { label: 'An omen', desc: 'Changes which stories the world offers next.', iconName: 'omen' },
  mark: { label: 'For later', desc: 'Plants something hidden that comes out in a later story.', iconName: 'long-game' },
};

/**
 * What a card puts at stake, in a few words on its face, keyed by job. A card that only
 * raises the odds has its "+N" and needs none; a card with a plus and a price (loud, Doom,
 * wear) shows both. Written 2026-12-29: three of the six cards a
 * starter hand deals (Soft Landing, Sudden Urge, a mercy) showed a picture, a price and
 * nothing else, so the only readable choice was the biggest plus. `CARDS_SHOW_THEIR_STAKE`
 * turns the tags off.
 */
export const CARDS_SHOW_THEIR_STAKE = true;
/** A card whose price has a number shows the number in place of the words (`cardStakeTag`). */
export const CARD_STAKE_NUMBERS = true;
export const CARD_JOB_STAKE_TAGS: Readonly<Partial<Record<CardJob, string>>> = {
  floor: 'No loss this step',
  spare: 'No disaster',
  swing: 'All or nothing',
  loud: 'Rivals notice',
  quiet: 'Rivals notice less',
  doom: 'Doom comes sooner',
  wear: 'Wears on them',  // a number when the mortal is held: "Story ends +12 if lost"
  debt: 'Owes a favor',
  knowledge: 'Learns a secret',
  gift: 'Leaves a keepsake',
  heal: 'Heals a hurt',
  drive: 'Changes what they do next',
  omen: 'Changes what comes next',
  mark: 'Comes back later',
};

/**
 * The picture a card wears when its scene gave it none: one per job, from the
 * generic card pictures (`public/concept-art/nudge/`). A hand holds one card per
 * job, so no two dealt cards share a picture. A card with its own `imageTag` keeps it.
 */
export const CARD_JOB_PICTURE_TAGS: Readonly<Record<Exclude<CardJob, 'other'>, string>> = {
  odds: 'generic.focus',
  character: 'generic.vigor',
  floor: 'generic.ward',
  spare: 'generic.mercy',
  swing: 'generic.luck',
  loud: 'generic.light',
  quiet: 'generic.dark',
  doom: 'generic.decay',
  wear: 'generic.blade',
  debt: 'generic.oath',
  knowledge: 'generic.rumor',
  gift: 'generic.blessing',
  heal: 'generic.warmth',
  drive: 'generic.energy',
  omen: 'generic.time-slow',
  mark: 'generic.memory',
};

export interface NudgeCardKeyword {
  readonly typeId: NudgeCardTypeId;
  /** Player-facing keyword, as printed on the card. */
  readonly keyword: string;
  /** The carved icon for the card type (THR-1906). */
  readonly iconName: IconName;
}

/**
 * The keyword a library-backed card prints, or `undefined` for a one-off
 * authored option that is not in the library.
 *
 * Fail-soft (NFP #4): an id that names no library member — a retired card an old
 * template still deals — yields `undefined` and the card renders chipless rather
 * than throwing on the encounter stage.
 */
export function nudgeCardKeyword(libraryCardId: string | undefined): NudgeCardKeyword | undefined {
  if (!libraryCardId) return undefined;
  const member = nudgeCardMember(libraryCardId);
  if (!member) return undefined;
  const type = NUDGE_CARD_TYPES.find((t) => t.id === member.typeId);
  if (!type) return undefined;
  return {
    typeId: member.typeId,
    keyword: type.keyword,
    iconName: NUDGE_CARD_TYPE_ICON_NAMES[member.typeId],
  };
}

// ─── Glyph legend (THR-972) ─────────────────────────────────────────

/**
 * The three glyph vocabularies a card draws, named.
 *
 * The director's find, 2026-08-02: *"on the cards there are three different icon
 * types. help me understand which is which."* They were genuinely ambiguous —
 * an essence price and an odds contribution both rendered as a small row of
 * repeated glyphs, so two vocabularies meaning **opposite** things (what you
 * spend vs. what you gain) were distinguishable only by glyph shape at 12px.
 *
 * The structural half of the fix is in the components: cost now renders as a
 * framed price badge rather than a pip row, so the two stop sharing a silhouette.
 * This legend is the naming half — a player who wants the vocabulary spelled out
 * gets it in one glance instead of inferring it from context.
 *
 * Ordered as the card reads them: price first (top-right), then the odds row,
 * then the setback that only some cards carry.
 */
export interface NudgeGlyphLegendEntry {
  readonly id: 'price' | 'odds' | 'setback';
  readonly glyph: string;
  /** One or two words. This is a legend, not an explanation — the tooltip explains. */
  readonly label: string;
  /** The glyph's ink, where the colour is the meaning (the setback's red slice). */
  readonly color?: string;
}

/** THR-2061 — the odds entry's words: the hollow pip is named by what filling it means. */
export const NUDGE_ODDS_LEGEND_LABEL = 'bright slice: what the card adds';

/** 2026-12-11 — odds are wedges everywhere; the legend draws the wedge as text. */
export const NUDGE_ODDS_LEGEND_GLYPH = '◔';

/**
 * The odds entry's glyphs for a set of tiers, weakest first: the weakest tier's
 * filled and hollow shapes together (`●○`), then each stronger tier's filled
 * shape. One hollow is enough to name ○ — a mixed hand's hollow is the lowest
 * present tier's (plan grey zone). Empty for no tiers.
 */
export function nudgeOddsLegendGlyph(tierIndexes: readonly number[]): string {
  const tiers = [...new Set(tierIndexes)]
    .filter((i) => i >= 0 && i < PIP_ODDS_TIERS.length)
    .sort((a, b) => a - b)
    .map((i) => PIP_ODDS_TIERS[i]);
  // 2026-12-11 — every odds mark is a wedge now, whatever its tier: one glyph names it.
  return tiers.length === 0 ? '' : NUDGE_ODDS_LEGEND_GLYPH;
}

const PRICE_ENTRY: NudgeGlyphLegendEntry = { id: 'price', glyph: ESSENCE_PIP_GLYPH, label: 'price' };
const SETBACK_ENTRY: NudgeGlyphLegendEntry = { id: 'setback', glyph: NUDGE_ODDS_LEGEND_GLYPH, label: 'red slice: setback', color: PIP_PENALTY_TIER.color };

/** The full legend — every odds tier. A surface with a hand uses {@link nudgeGlyphLegendForHand}. */
export const NUDGE_GLYPH_LEGEND: readonly NudgeGlyphLegendEntry[] = [
  PRICE_ENTRY,
  // THR-1985 — the whole pip ladder, so ★ reads as the strongest odds, not the price.
  { id: 'odds', glyph: nudgeOddsLegendGlyph(PIP_ODDS_TIERS.map((_, i) => i)), label: NUDGE_ODDS_LEGEND_LABEL },
  SETBACK_ENTRY,
];

/**
 * THR-2061 (plan U6) — the legend for this hand: the odds entry shows only the
 * pip shapes the hand's cards actually carry (each card's `forecastDelta`, read
 * through the same `oddsPips` the card face draws with). A hand whose cards move
 * no positive odds shows price and setback only. Pure.
 */
export function nudgeGlyphLegendForHand(forecastDeltas: readonly number[]): NudgeGlyphLegendEntry[] {
  const tierIndexes: number[] = [];
  let anySetback = false;
  for (const delta of forecastDeltas) {
    const reading = oddsPips(delta);
    if (reading?.polarity === 'penalty') anySetback = true;
    if (reading?.polarity !== 'gain') continue;
    const index = PIP_ODDS_TIERS.indexOf(reading.tier);
    if (index >= 0) tierIndexes.push(index);
  }
  const glyph = nudgeOddsLegendGlyph(tierIndexes);
  // 2026-12-16 — the key names only what this hand draws. The price is a number in
  // a badge that says its sphere, so it needs no key; a setback is keyed only when a
  // card here carries one. Three entries on every hand made a third legend on a
  // screen that already had two.
  const entries: NudgeGlyphLegendEntry[] = [];
  if (glyph) entries.push({ id: 'odds', glyph, label: NUDGE_ODDS_LEGEND_LABEL });
  if (anySetback) entries.push(SETBACK_ENTRY);
  return entries;
}

// ─── Result line (THR-2147) ──────────────────────────────────────────

/**
 * The grant kinds a card that does not move the odds can carry, each with a
 * result line. Library cards also grant `quintessence_shift` and `intelligence`,
 * but only on cards that move the odds, whose pips are their answer.
 * A kind added here without a {@link NUDGE_GRANT_RESULT_LINES} row is a type error.
 */
export type ResultLineGrantKind =
  | 'remove_condition'
  | 'spawn_artifact'
  | 'assign_ambition'
  | 'plant_compulsion'
  | 'emit_omen'
  | 'favor_creation'
  | 'hidden_mark'
  | 'spell_grant';

export interface NudgeGrantResultLine {
  /** `{name}` is the mortal, `{thing}` the noun the grant names. */
  readonly line: string;
  /** Used when `{thing}` cannot be resolved (Law 14: honest, never a blank). */
  readonly fallback: string;
}

/**
 * What a card that does not move the odds does, said on its face where the pips
 * would be (plan THR-2146 D1). Exact effect, the named mortal, core vocabulary,
 * no number. Ambition and urge lines say what the god does, never what the
 * mortal chooses.
 */
export const NUDGE_GRANT_RESULT_LINES: Readonly<Record<ResultLineGrantKind, NudgeGrantResultLine>> = {
  remove_condition: { line: 'Ends {name}’s {thing}.', fallback: 'Ends one of {name}’s conditions.' },
  spawn_artifact: { line: 'Leaves {thing} for {name} to find.', fallback: 'Leaves an item for {name} to find.' },
  assign_ambition: { line: 'Wakes an ambition in {name}: {thing}.', fallback: 'Wakes a new ambition in {name}.' },
  plant_compulsion: { line: 'Plants an urge in {name} toward {thing}.', fallback: 'Plants a new urge in {name}.' },
  emit_omen: {
    line: 'Plants an omen: what {name} meets next bends toward it.',
    fallback: 'Plants an omen: what {name} meets next bends toward it.',
  },
  favor_creation: { line: '{name} owes you a favour.', fallback: '{name} owes you a favour.' },
  hidden_mark: { line: 'Leaves a hidden mark on {name}.', fallback: 'Leaves a hidden mark on {name}.' },
  spell_grant: { line: '{name} learns {thing}.', fallback: '{name} learns a working.' },
};

const RESULT_LINE_GRANT_KINDS: ReadonlySet<string> = new Set(Object.keys(NUDGE_GRANT_RESULT_LINES));

export function isResultLineGrantKind(kind: string): kind is ResultLineGrantKind {
  return RESULT_LINE_GRANT_KINDS.has(kind);
}

/** The item a `spawn_artifact` grant leaves, by category, as the result line names it. */
export const ARTIFACT_CATEGORY_RESULT_NOUNS: Readonly<Record<ArtifactCategory, string>> = {
  weapon: 'a weapon',
  talisman: 'a talisman',
  relic: 'a relic',
  tome: 'a book',
  vessel: 'a vessel',
  key: 'a key',
  mundane: 'something useful',
};

/**
 * Where a planted urge points, by the encounter kind it leans toward. Each noun
 * names a want inside the mortal, never a place in the scene, so the line reads
 * true in any chapter: THR-2261 — "toward the open road" read as a description of
 * the moment in a chapter about guarding a wall (cold playtest round 8).
 */
export const COMPULSION_URGE_NOUNS: Readonly<Record<EncounterType, string>> = {
  explore: 'far places',
  acquire: 'gain',
  create: 'making something',
  hire: 'gathering help',
  duel: 'a fight',
  steal: 'taking what is not theirs',
  trade: 'trade',
  assist: 'helping others',
  build: 'building',
  lead: 'leading',
};

/**
 * Fill a result line. `thing` absent ⇒ the kind's fallback sentence. Pure; the
 * caller resolves both words from the world.
 */
export function formatNudgeResultLine(kind: ResultLineGrantKind, name: string, thing?: string): string {
  const row = NUDGE_GRANT_RESULT_LINES[kind];
  const template = thing ? row.line : row.fallback;
  const filled = template.replaceAll('{name}', name).replaceAll('{thing}', thing ?? '');
  return filled.charAt(0).toUpperCase() + filled.slice(1);
}

/**
 * THR-2147 — the Aftermath chip a played card's write draws (`nudgeWrites`).
 * `{name}` is the mortal, `{thing}` the changed state's name. The chip's tag
 * reads `CATEGORY · {title}`.
 */
export interface NudgeWriteChipCopy {
  readonly title: string;
  readonly sentence: string;
  readonly category: 'boon' | 'path' | 'bond';
  readonly direction: 'gain' | 'opens';
}

export const NUDGE_WRITE_CHIP_COPY: Readonly<Record<Exclude<ResultLineGrantKind, 'hidden_mark'> | 'intelligence', NudgeWriteChipCopy>> = {
  remove_condition: { title: '{thing}', sentence: '{name} is no longer {thing}.', category: 'boon', direction: 'gain' },
  spawn_artifact: { title: '{thing}', sentence: '{name} finds {thing}.', category: 'boon', direction: 'gain' },
  spell_grant: { title: '{thing}', sentence: '{name} learns {thing}.', category: 'boon', direction: 'gain' },
  assign_ambition: { title: '{thing}', sentence: 'A new ambition wakes in {name}: {thing}.', category: 'path', direction: 'opens' },
  plant_compulsion: { title: 'An urge', sentence: 'An urge toward {thing} takes root in {name}.', category: 'path', direction: 'opens' },
  emit_omen: { title: 'An omen', sentence: 'An omen bends what {name} meets next.', category: 'path', direction: 'opens' },
  favor_creation: { title: 'A favour', sentence: '{name} owes a favour.', category: 'bond', direction: 'gain' },
  // What a secret does: the mortal leans toward stories it bears on (`INTEL_SCORING_BONUS`).
  intelligence: { title: 'A secret: {thing}', sentence: '{name} learned a secret, "{thing}", and is likelier to act on it in what comes next.', category: 'path', direction: 'opens' },
};

/** Cost channels beyond essence — the keys of `NudgeCostChannels`. */
export type NudgeCostChannelId = 'detection' | 'doom';

export interface NudgeCostChannelDisplay {
  readonly icon: string;
  /** Plain-language price, shown beside the icon. Never a numeral. */
  readonly label: string;
}

/**
 * How a non-essence price reads. A card that is cheap or free in essence and
 * paid for somewhere else says so on its face — that is the whole design of The
 * Heavy Hand, The Veil, and The Bargain, and hiding it would make "Free" a lie.
 *
 * Each channel carries both directions because the deltas are signed: a card can
 * calm the doom clock as easily as accelerate it.
 */
export const NUDGE_COST_CHANNEL_DISPLAY: Readonly<
  Record<NudgeCostChannelId, { readonly worse: NudgeCostChannelDisplay; readonly better: NudgeCostChannelDisplay }>
> = {
  detection: {
    worse: { icon: '👁', label: 'Someone will notice' },
    better: { icon: '👁', label: 'Draws the eye away' },
  },
  doom: {
    worse: { icon: '⧖', label: 'The hour comes sooner' },
    better: { icon: '⧖', label: 'The hour comes slower' },
  },
};
