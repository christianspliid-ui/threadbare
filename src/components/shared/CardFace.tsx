/**
 * CardFace — the one card face, shared by every card in the game (THR-1002).
 *
 * Christian's directive, 2026-08-06: *"players would expect the same type of
 * syntax and rough layout and language for all 'cards' in the game, despite them
 * working in different contexts and having different functions."* This primitive
 * is that sentence as code. The nudge card established the face (THR-775 WS2,
 * THR-890, THR-972); this file is that zone stack extracted **verbatim** so the
 * action card can render the same one instead of a second, divergent design.
 *
 * ─── The grammar this face enforces ───────────────────────────────
 *
 * The zone order is the reading order, and it is the same on every card:
 *
 *   1. Picture band — a small generic image saying what *kind* of thing this is
 *      (Law 7). Never a hero illustration; the scene's art is the scene's job.
 *   2. Chip row — the card's kind on the left in its own build-enforced
 *      vocabulary (Law 9); on the right the reach it leans on, the sphere mark,
 *      and the price as **framed** pips.
 *   3. Name — display font, gold when selected.
 *   4. Alternate cost channels — a price paid outside the essence pool says so.
 *   5. Provenance — delivered in parts, never as prose (Law 2).
 *   6. Effect line, then the odds reading.
 *   7. No prose. The foot is a spacer (Prose Doctrine v2 — the flavour quote is
 *      retired by name; see {@link CardFaceModel.effectLine}).
 *   8. A dimmed card always says why.
 *
 * **Two rules are load-bearing and easy to break by accident:**
 *
 * - **Law 13 — no numerals on the player surface.** Cost and odds are pips or
 *   words; every number lives behind {@link CardFaceModel.designerLine}, which
 *   the DebugPanel's designer-view toggle gates. A numeral that reaches this
 *   face is a bug, not a style choice.
 * - **Law 10 — price is framed, odds are not.** THR-972 directive 5: a card's
 *   essence *price* and its *odds* both rendered as small rows of repeated
 *   glyphs, so two vocabularies meaning opposite things were separated only by
 *   glyph shape at 12px. The frame around the price is what stops the two rows
 *   reading as the same signal. This is also why {@link CardFaceOdds} has two
 *   shapes rather than one: pips mean *movement of the odds*, which is what a
 *   nudge does. A cast does not move odds — it rolls them — so it reads its
 *   forecast as a **word**, never as pips. Do not reach for the pips because
 *   they are on the other card.
 *
 * ─── Why the model is this wide ───────────────────────────────────
 *
 * Every optional field is a zone one card kind has and another does not (a nudge
 * has a forecast delta and no rarity; a cast has rarity, a scale chip and an
 * upkeep channel). The alternative — a face per kind — is the thing this ticket
 * exists to delete. Different *fields* per context are expected; different
 * *grammar* is not.
 *
 * Plan: `Docs/plans/2026-09-09-thr-1002-card-grammar.md` § UI pillar.
 */

import type React from 'react';
import { useEffect } from 'react';
import type { SphereName } from '../../types/index';
import type { ReachDomain } from '../../types/traits';
import type { RarityTier } from '../../types/rarity';
import type { ForecastTier } from '../../types/resolution';
import type { EntityVisualDescriptor } from './entityVisualResolver';
import { EntityVisual } from './EntityVisual';
import { Tooltip } from './Tooltip';
import { ReachIcon, SphereIcon } from '../icons';
import { CardKeywordChip } from './CardKeywordChip';
import { Icon } from './Icon';
import type { IconName } from '../../data/icons/iconRegistry';
import { CostPips, OddsPips } from './OddsPips';
import { RarityBadge } from './RarityBadge';
import { sphereTint, sphereBrightToken } from './sphereTint';
import { sphereWord } from './formatEssence';
import { announcePricedSphere } from '../Game/ascendant-bar/essenceDisplay';
import type { DominionBand } from '../../data/dominion-content';
import { DOMINION_TOOLTIP_IDS } from '../../data/dominion-ui-content';
import { FORECAST_TIER_WORDS } from '../../data/nudge-stage-content';

// ── Design tokens (the veil's ceremonial palette — Law 30, THR-1010) ───────
// These name the same tokens `EncounterVeil.tsx` and `NudgePhaseShell.tsx` use;
// the values live in `index.css`.
const GOLD = 'var(--veil-gold)';
const TEXT_WARM = 'var(--veil-text-warm)';
const TEXT_WHISPER = 'var(--veil-text-whisper)';

/**
 * Forecast tier → the colour the word carries. Tier classes, not new colours.
 *
 * Moved here from `NudgePhaseShell` (THR-1002) so the test panel's forecast word
 * and the action card's both read one table — the plan's requirement that the
 * card's odds zone uses "the same tier word, same classifier, same colours the
 * test panel uses". Values are unchanged.
 *
 * Law 30 (THR-1031): the hues are `--veil-loss-rgb` / `--veil-gain-rgb`, the
 * same channels the veil composes with. Law 45 binds these because they colour
 * a **word**: `doomed` moved off a literal `#b91c1c`, which measured 3.05:1 on
 * `--veil-void` — below the 4.5:1 floor. Full loss red is 7.14:1 and makes the
 * ladder symmetric: perilous 0.85 → doomed 1.0 mirrors favorable 0.8 → fated 1.0,
 * so severity reads as intensity rather than as a different red.
 *
 * THR-1724 (Christian, 2026-10-04): the ladder is now the quest-difficulty
 * colours — doomed red, perilous orange, uncertain yellow, favorable green,
 * fated grey — one hue per rung on the `--forecast-*-rgb` tokens, so the
 * header pill and the card odds word read one table.
 */
export const FORECAST_TIER_COLORS: Record<string, string> = {
  doomed: 'rgb(var(--forecast-doomed-rgb) / 1)',
  perilous: 'rgb(var(--forecast-perilous-rgb) / 1)',
  uncertain: 'rgb(var(--forecast-uncertain-rgb) / 1)',
  favorable: 'rgb(var(--forecast-favorable-rgb) / 1)',
  fated: 'rgb(var(--forecast-fated-rgb) / 1)',
};

// ── Card-row layout (THR-890) ──────────────────────────────────────
// The locked card format. Sizes are constants so re-proportioning the row is a
// number change (NFP #1), and they are *shared* so the two hands cannot drift.

/** Card width. Four fit the encounter stage's column at 1920×1080 without wrap. */
export const CARD_WIDTH_PX = 210;
/**
 * Picture band height at the card's width, at the hero 16:9 ratio (Law 5,
 * amended 2026-10-04 by THR-1724). Still a small generic image, not a scene
 * hero — it is simply no longer cropped to a third of its height. Derived, so
 * re-proportioning the card is one number (NFP #1).
 */
export const CARD_PICTURE_BAND_PX = Math.round((CARD_WIDTH_PX * 9) / 16);
/** A greyed scene card's reason sits this far inside its picture's edge, on this ground. */
export const PICTURE_CARD_REASON_INSET_PX = 6;
export const PICTURE_CARD_REASON_GROUND = 'rgb(0 0 0 / 0.78)';
/**
 * How a dimmed card recedes (THR-1587). A filter, not `opacity`: opacity made the
 * whole face see-through, so a dimmed card in the backdrop-less ActionDrawer let
 * the page beneath paint through its text. Darkening keeps the surface opaque.
 */
export const CARD_DIMMED_FILTER = 'brightness(0.5) saturate(0.6)';
/**
 * Tallest a hand may grow. The viewport contract forbids page scroll, so this
 * caps the row rather than letting a tall card push the commit button below the
 * fold; the row itself scrolls horizontally.
 */
export const HAND_MAX_HEIGHT_PX = 460;

// ── Card glyph sizes (THR-972 directive 5) ─────────────────────────
// The director's find was that three glyph vocabularies were "quite small and
// difficult to read" at 13px and indistinguishable from one another. The
// *distinguishing* work is done by the framed price badge, not by size.

/** Sphere mark on the card's chip row. */
export const CARD_SPHERE_ICON_PX = 16;
/** Essence price glyphs, inside the framed badge. */
export const CARD_COST_PIP_PX = 14;
/** The card's odds contribution. */
export const CARD_ODDS_PIP_PX = 22;
/** Reach mark on the card's chip row — sized to sit level with the sphere mark. */
export const CARD_REACH_ICON_PX = 16;
/**
 * Gap between the chip row's two groups, used for both axes (THR-1464).
 *
 * One constant for column *and* row gap on purpose: when the row wraps, the space
 * between the chips and the price below them is the same separation that sat
 * between them side by side, so the two lines read as one strip rather than two.
 */
export const CARD_CHIP_ROW_GAP_PX = 6;

// ── Model ──────────────────────────────────────────────────────────

/**
 * The card's odds reading.
 *
 * Two shapes, and the distinction is a Law 10 rule rather than a style
 * preference (see the file header): `delta` is *movement of the odds* and draws
 * pips; `forecast` is *where the odds stand* for a roll the card makes itself,
 * and draws the tier word. A card that rolls must never draw pips.
 */
export type CardFaceOdds =
  | { readonly kind: 'delta'; readonly value: number; readonly base?: number }
  | { readonly kind: 'forecast'; readonly tier: ForecastTier };

/** A price charged outside the essence pool. */
export interface CardFaceCostChannel {
  readonly id: string;
  readonly icon: string;
  /** Plain-language price — never a numeral. */
  readonly label: string;
  /**
   * Raw signed delta for the penalty-pip row, or `0` for a channel whose label
   * carries the whole reading (an upkeep band). Only a *worsening* delta earns
   * pips; relief is stated in the label alone rather than drawn as a price.
   */
  readonly delta: number;
  /**
   * Registry id for the channel's concept (Law 17) — `ui.card.upkeep.steady`.
   * Opt-in for the same reason as {@link CardFaceKeyword.tooltipId}.
   */
  readonly tooltipId?: string;
}

/** Where a card came from, when that is worth saying. Parts, never a sentence. */
export interface CardFaceProvenance {
  readonly prefix: string;
  readonly conceptLabel?: string;
  /** Registry id for {@link conceptLabel} (e.g. `sphere.darkness`) — Law 17. */
  readonly conceptTooltipId?: string;
  readonly suffix?: string;
  /**
   * The whole line as flat text — the accessible name for a zone whose visible
   * content is split across a tooltip. Supplied by the producer, which already
   * assembles it from the parts by construction; the face does not re-derive it,
   * because a screen reader and a sighted reader must not be given two
   * independently-composed sentences.
   */
  readonly text: string;
}

/** One chip in the card's kind vocabulary. */
export interface CardFaceKeyword {
  readonly label: string;
  /** Draw the icon alone, the label in the hover (`CardKeywordChip.iconOnly`). */
  readonly iconOnly?: boolean;
  /** Replaces the registry entry's sentence in the chip's hover (needs `tooltipId`). */
  readonly tooltipDesc?: string;
  /** The carved icon for the chip's kind (THR-1906). Wins over `icon`. */
  readonly iconName?: IconName;
  /**
   * A legacy text glyph, for the classes that have no carved shape yet — card verbs wait for
   * Christian's pick (THR-1908). Drawn only when `iconName` is absent.
   */
  readonly icon?: string;
  /**
   * Registry id for the concept this chip names (Law 17) — `ui.card.verb.create`,
   * `ui.card.scale.local`. Present ⇒ the chip is wrapped in its tooltip.
   *
   * **Opt-in rather than required, deliberately.** The nudge card's rendered DOM
   * is pinned by `NudgeCard.snapshot.test.tsx`, whose whole claim is that the
   * extraction moved that face toward nothing; wrapping every chip unconditionally
   * would break that pin for a card this ticket does not touch. A nudge chip that
   * should carry a tooltip is a change to the nudge card, made on its own terms
   * with its own snapshot regenerated — not a side effect of the action card
   * arriving.
   */
  readonly tooltipId?: string;
}

export interface CardFaceModel {
  readonly id: string;
  /**
   * `data-testid` stem — `nudge-card`, `action-card`. The face composes the
   * per-zone ids from it (`<prefix>-art-<id>`, `<prefix>-cost-<id>`, …), so each
   * card kind keeps the test handles its own suites already use.
   */
  readonly testIdPrefix: string;
  /** Extra `data-*` attributes on the button (state hooks the suites query). */
  readonly dataAttributes?: Readonly<Record<string, string>>;
  /** Zone 1. Pre-resolved: the face never runs a resolver. */
  readonly picture: EntityVisualDescriptor;
  /** Zone 2, left. Absent ⇒ the slot holds its ground so the price stays right-aligned. */
  readonly keyword?: CardFaceKeyword;
  /** A muted second chip for a context-specific kind fact (a cast's scale). */
  readonly secondaryKeyword?: CardFaceKeyword;
  readonly reach?: ReachDomain;
  readonly sphere?: SphereName;
  /**
   * Wrap the reach and sphere marks in their registry tooltips — `reach.<name>`,
   * `sphere.<name>` (Laws 1 and 17).
   *
   * Opt-in for the same reason the chip's own id is
   * (see {@link CardFaceKeyword.tooltipId}): the nudge card draws a sphere mark,
   * and turning this on unconditionally would move a pinned face this ticket does
   * not touch.
   */
  readonly markTooltips?: boolean;
  /**
   * Sphere tint (THR-1586) — the Premonition's per-option recipe, shared. Set by
   * the producers when the card draws essence from a named sphere
   * (`sphere && essenceCost > 0`, the THR-1607 predicate). Colours the *resting*
   * edge and ground only: selected, resolved and disabled states keep their own
   * border, and the price is never tinted (its colour carries affordability).
   */
  readonly sphereTint?: SphereName;
  /** Effective essence price, after any discount. */
  readonly cost: number;
  /**
   * THR-1706 — the sphere whose pool pays {@link cost}, named in words after
   * the price. A card the god's primary sphere pays for (a sphere-less or
   * reach-only card) otherwise gave no sign that, say, Life would be billed for
   * a Gold path. Ignored on a free card. Absent ⇒ the price alone, as before.
   */
  readonly costSphere?: SphereName;
  /** Emphasise the price, as an unaffordable card does. */
  readonly costEmphasised?: boolean;
  /**
   * THR-2206 — a line the price hover adds under the price (where a sphere-less
   * card is paid from, or why a home-sphere card is cheaper). Needs
   * {@link markTooltips}; absent ⇒ the registry text alone.
   */
  readonly costNote?: string;
  /**
   * THR-2208 — one small line under the price, read before the spend (Law 17): "Counts
   * toward your Mandate." Set only when the spend will credit it (Law 56). Absent ⇒ no line.
   */
  readonly costHint?: string;
  /**
   * 2026-12-06 — draw no picture band. Set by a hand whose cards share one
   * picture: five identical pictures tell the cards apart by nothing.
   */
  readonly hidePicture?: boolean;
  /**
   * 2026-12-18 — the picture card (Christian: "much clearer less text driven (maybe a
   * basic image) and icons"). The face is picture, job mark, price, name and marks;
   * the effect line, the result line and the paying pool's word are not drawn (their
   * words are in the hovers), a price channel shows its icon alone, and the card takes
   * this width. Absent ⇒ the face as before.
   */
  readonly pictureCard?: { readonly width: number };
  /**
   * 2026-12-06 — seats the odds at the card's foot, so the row reads at one
   * height across a hand. Since 2026-12-11 the mark is a wedge and carries no
   * "Odds" label: the word is in its hover. Absent ⇒ the mark sits under the
   * effect line, as before.
   */
  readonly oddsAtFoot?: boolean;
  /**
   * THR-1750 — the target's Dominion band against par. Set only when the band
   * changes the price (never on Foreign ground, never on a free card — Law 56):
   * a chip after the pips, ghost pips when cheaper, red pips when dearer. The
   * price itself stays gold.
   */
  readonly dominion?: { readonly band: DominionBand; readonly parCost: number; readonly chip: string };
  /** Zone 4. */
  readonly costChannels?: readonly CardFaceCostChannel[];
  /** Zone 5. */
  readonly provenance?: CardFaceProvenance;
  /** Zone 3. */
  readonly name: string;
  /**
   * Wrap the name in a link to the concept's codex page (Law 21). Absent ⇒ the
   * name renders as text — *where a page exists*, never a dead link.
   */
  readonly onOpenName?: () => void;
  /**
   * Zone 6. The card's one line, in plain words.
   *
   * This is the only text on the face, and it is deliberately not prose: Prose
   * Doctrine v2 retired the flavour quote by name (THR-1224/THR-1225), so a card
   * says what it does and nothing else. A description, a flavour line or sphere
   * copy belongs on the codex page.
   */
  readonly effectLine: string;
  /**
   * THR-1714 — the pole a card argues for, as one short neutral line under the
   * effect ("Leans Brave"). A fact about the card, like its cost; never coloured
   * as polarity (Law 31). Absent ⇒ nothing renders, and the face is unchanged.
   */
  readonly leanLabel?: string;
  /** What the card puts at stake, two or three words (`CARD_JOB_STAKE_TAGS`). */
  readonly stakeTag?: string;
  /** The stake's hover: what the price is and when it bites (the job's own words). */
  readonly stakeHover?: { readonly id: string; readonly desc: string };
  readonly odds: CardFaceOdds | null;
  /**
   * THR-2147 — what a card that does not move the odds does to the world
   * ("Ends Elara's Wounded."), drawn where the pips would be. Ignored when
   * {@link odds} is a delta: those pips are the card's answer.
   */
  readonly resultLine?: string;
  readonly rarityTier?: RarityTier;
  /** Zone 8. Rendered only when {@link dimmed}. */
  readonly blockedReason?: string;
  /**
   * The fate word this card's action resolved to, worn on the face in the band's
   * accent (Laws 37/47) — the ending wears the chrome of the card that started it.
   */
  readonly resolvedBand?: { readonly word: string; readonly color: string };
  readonly selected: boolean;
  /** Dimmed: unavailable, but still says why (Law 25 — never inert and silent). */
  readonly dimmed: boolean;
  /** Clicking does nothing. */
  readonly disabled: boolean;
  /**
   * Designer view only — every numeral on the card lives here (Law 13).
   *
   * A node rather than a string so each card kind composes its own reading
   * (a nudge shows its delta, a cast its probability and effective difficulty)
   * without the face knowing either vocabulary.
   */
  readonly designerLine?: React.ReactNode;
}

// ── Component ──────────────────────────────────────────────────────

/**
 * Wrap a zone in its registry tooltip when the producer named one, and render it
 * bare when it did not.
 *
 * The bare branch returns the child **untouched** — no wrapper element, no
 * fragment that would change the DOM. That is the whole point: the nudge card
 * names no ids, so every zone it draws comes out byte-identical to the DOM its
 * snapshot pinned before the extraction, while the action card gets its Law 17
 * tooltips on the same zones. One face, two callers, one pin still valid.
 */
/** THR-2147 — the reach's display word beside its mark ("Iron"). */
function reachWord(reach: ReachDomain): string {
  return reach.charAt(0).toUpperCase() + reach.slice(1);
}

function MaybeTooltip({ id, desc, children }: { id?: string; desc?: string; children: React.ReactNode }) {
  if (!id) return <>{children}</>;
  if (desc) return <Tooltip id={id} desc={desc} fit>{children}</Tooltip>;
  // THR-1713 — `fit`: the wrapper is exactly the mark's height, so turning
  // the hovers on cannot grow the chip row (the nudge face's pinned geometry).
  return <Tooltip id={id} fit>{children}</Tooltip>;
}

/**
 * The card is a button (Law 23) — a keyboard player must be able to see which
 * card is focused, and a card that cannot be played is `disabled` rather than
 * merely unresponsive.
 */
/** The face's selection tint — laid over the opaque surface, never on its own. */
function cardTint(selected: boolean): string {
  return selected ? 'rgb(var(--veil-gold-rgb) / 0.12)' : 'rgba(255, 255, 255, 0.02)';
}

/** Hit box of the codex info mark beside a card's name (THR-1711). */
const CARD_CODEX_MARK_HIT_PX = 20;

/** The resting edge every untinted card wears. */
const RESTING_BORDER = 'rgb(var(--veil-gold-rgb) / 0.18)';

/**
 * Whether the sphere tint shows right now. State wins over tint: a selected,
 * resolved or disabled card keeps the border it has always had (THR-1586).
 */
export function cardSphereTintActive(model: Pick<CardFaceModel, 'sphereTint' | 'selected' | 'disabled' | 'resolvedBand'>): boolean {
  return !!model.sphereTint && !model.selected && !model.disabled && !model.resolvedBand;
}

export function CardFace({
  model,
  designerView,
  onToggle,
}: {
  model: CardFaceModel;
  designerView: boolean;
  onToggle: () => void;
}) {
  const { id, testIdPrefix: p, dimmed } = model;
  const tintColor = model.sphereTint && cardSphereTintActive(model) ? sphereBrightToken(model.sphereTint) : null;
  const groundTint = tintColor ? sphereTint(tintColor, 'bg') : cardTint(model.selected);
  // THR-2231 — a face that prints its paying pool ("✦2 Order") tells the essence
  // rail, so the Elder powers header is up before the word needs a row to name.
  const pricedSphere = model.costSphere && model.cost > 0 ? model.costSphere : undefined;
  useEffect(() => {
    if (pricedSphere) announcePricedSphere(pricedSphere);
  }, [pricedSphere]);

  return (
    <button
      type="button"
      className={model.disabled || dimmed ? 'focus-ring' : 'focus-ring card-face--playable'}
      data-testid={`${p}-${id}`}
      aria-pressed={model.selected}
      disabled={model.disabled}
      onClick={onToggle}
      {...(model.dataAttributes ?? {})}
      {...(model.sphereTint ? { 'data-sphere-tint': model.sphereTint } : {})}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 0,
        width: model.pictureCard?.width ?? CARD_WIDTH_PX,
        ...(model.pictureCard ? { position: 'relative' as const } : {}),
        // The row does not wrap, so a card must hold its width rather than
        // compressing into illegibility as the hand grows.
        flexShrink: 0,
        padding: 0,
        textAlign: 'left',
        borderRadius: 10,
        overflow: 'hidden',
        // THR-1587 — the tint sits on an opaque `--bg-surface` floor. A bare tint
        // was a window, not a surface: the ActionDrawer floats with no backdrop of
        // its own, so the location page painted straight through every card body.
        // The gradient does not interpolate, so the selection tint snaps rather
        // than fades; the gold border and glow still carry the transition.
        background: `linear-gradient(${groundTint}, ${groundTint}), var(--bg-surface)`,
        border: `1px solid ${model.selected ? GOLD : tintColor ? sphereTint(tintColor, 'border') : RESTING_BORDER}`,
        boxShadow: model.selected ? `0 0 12px rgb(var(--veil-gold-rgb) / 0.22)` : undefined,
        filter: dimmed ? CARD_DIMMED_FILTER : undefined,
        cursor: model.disabled ? 'not-allowed' : 'pointer',
        transition: 'filter 0.2s ease, border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease',
      }}
    >
      {/* ── Picture band ──────────────────────────────────────────
          The descriptor arrives pre-resolved, so the fallback chain has already
          run at the producer. An unresolved art path ends at the EntityVisual
          gradient+glyph, which never blocks the render (plan fail-soft row); the
          glyph is the card's *keyword* glyph, so an artless card still shows the
          right kind of thing rather than a generic lozenge. The glyph also stays
          populated on the art tier because EntityVisual uses it as the `<img>`
          onError swap target. */}
      {!model.hidePicture && (
      <EntityVisual
        size="hero"
        shape="rounded"
        data-testid={`${p}-art-${id}`}
        descriptor={model.picture}
        aria-label={model.name}
        style={{
          // THR-1724 — the hero 16:9 band (Law 5). The source art is 1376×768,
          // which the old 78px band cropped by about a third.
          height: model.pictureCard ? Math.round((model.pictureCard.width * 9) / 16) : CARD_PICTURE_BAND_PX,
          aspectRatio: '16 / 9',
          borderRadius: 0,
          borderWidth: '0 0 1px 0',
        }}
      />
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px 12px', flex: 1 }}>
        {/* ── Kind chips + reach + sphere + price ──────────────── */}
        {/* THR-1464 — the row WRAPS. A card whose chips and price together exceed
            the face's width used to paint them on top of each other: the grouping
            span below carries `min-width: 0`, so it absorbed the whole deficit and
            shrank below its contents, while its chips are `nowrap` with visible
            overflow and so kept drawing past its edge — straight through the price.
            Measured on the deployed build at 1920×1080: `Mortal Thread` needed 315px
            of content in a 184px row, the group shrank to 44px, and the 77px
            `COSMIC` chip landed entirely inside the price badge.
            Wrapping is the fix rather than truncation because every one of the three
            readings is load-bearing — the verb, the scale and the price are three
            vocabularies, and an ellipsised one is a Law 13/14 regression. A card that
            fits is laid out exactly as before; only one that cannot takes the second
            line, and `marginLeft: auto` on the price keeps it right-aligned there. */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: CARD_CHIP_ROW_GAP_PX,
          flexWrap: 'wrap',
          rowGap: CARD_CHIP_ROW_GAP_PX,
        }}>
          {/* A card with a second chip or a reach mark needs a grouping span; a
              card with one chip must NOT have it, because the nudge card's pinned
              DOM does not — the extraction's whole claim is that the nudge face
              did not move. */}
          {(model.keyword && model.secondaryKeyword) || model.reach ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flexWrap: 'wrap' }}>
              {model.keyword && (
                <MaybeTooltip id={model.keyword.tooltipId} desc={model.keyword.tooltipDesc}>
                  <CardKeywordChip
                    keyword={model.keyword.label}
                    icon={model.keyword.icon}
                    iconName={model.keyword.iconName}
                    iconOnly={model.keyword.iconOnly}
                    muted={dimmed}
                    data-testid={`${p}-keyword-${id}`}
                  />
                </MaybeTooltip>
              )}
              {model.secondaryKeyword && (
                <MaybeTooltip id={model.secondaryKeyword.tooltipId}>
                  <CardKeywordChip
                    keyword={model.secondaryKeyword.label}
                    icon={model.secondaryKeyword.icon}
                    iconName={model.secondaryKeyword.iconName}
                    // The second chip is always muted: it is a refinement of the
                    // first, and two chips at equal weight read as two kinds.
                    muted
                    data-testid={`${p}-scale-${id}`}
                  />
                </MaybeTooltip>
              )}
              {/* THR-2147 (U2) — the reach mark sits with the card's kind, with
                  its word, so no icon carries meaning alone (Laws 11, 12). */}
              {model.reach && (
                <MaybeTooltip id={model.markTooltips ? `reach.${model.reach}` : undefined}>
                  <span
                    data-testid={`${p}-reach-${id}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      // The label rule (THR-1833): Alegreya Sans 700 below 22 px.
                      fontFamily: 'var(--font-body)',
                      fontWeight: 700,
                      fontSize: 'var(--text-xs)',
                      letterSpacing: '0.04em',
                      color: dimmed ? TEXT_WHISPER : TEXT_WARM,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <ReachIcon reach={model.reach} size={CARD_REACH_ICON_PX} />
                    {reachWord(model.reach)}
                  </span>
                </MaybeTooltip>
              )}
            </span>
          ) : model.keyword && !model.pictureCard ? (
            <MaybeTooltip id={model.keyword.tooltipId} desc={model.keyword.tooltipDesc}>
              <CardKeywordChip
                keyword={model.keyword.label}
                icon={model.keyword.icon}
                iconName={model.keyword.iconName}
                iconOnly={model.keyword.iconOnly}
                muted={dimmed}
                data-testid={`${p}-keyword-${id}`}
              />
            </MaybeTooltip>
          ) : (
            // A one-off authored option is not in the library and prints no
            // keyword. The slot still holds its ground so the price stays right-
            // aligned across the row.
            <span />
          )}
          {/* THR-972 directive 5 — the sphere mark and the price are two
              different vocabularies sitting side by side, so they are sized to be
              read (not 13px) and the price is framed as a token. The frame is
              what stops the essence row and the odds row below from reading as
              the same kind of thing. */}
          <span style={{
            display: 'flex',
            alignItems: 'center',
            gap: CARD_CHIP_ROW_GAP_PX,
            flexShrink: 0,
            // THR-1464 — holds the price against the right edge on a wrapped row,
            // where `justify-content: space-between` no longer does (a line with a
            // single item packs to the start).
            marginLeft: 'auto',
          }}>
            {/* THR-2147 (U2) — the price row holds only the price: ✦ and the
                paying pool's word. The sphere mark left it (the word names the
                same sphere, and the tint carries it); the reach mark moved to the
                kind group. */}
            {/* THR-1607: the price reads as cost, not tier or power — round-1
                testers could not tell. Same opt-in as the marks beside it. */}
            {/* THR-1713 — the pip owns its hover now, so the raw `title` goes
                when the registry id arrives (Law 17). */}
            {/* 2026-12-11 (Spliid: recurring text should become iconography) — the
                Mandate hint is a mark beside the price; its words live in the hover. */}
            {model.costHint && !model.pictureCard && (
              <Tooltip id="ui.mandate" desc={model.costHint} fit>
                <span data-testid={`${p}-cost-hint-${id}`} aria-label={model.costHint} style={{ display: 'inline-flex', color: 'var(--veil-gold)' }}>
                  <Icon name="mandate" size="list" decorative />
                </span>
              </Tooltip>
            )}
            <CostPips
              cost={model.cost}
              size={CARD_COST_PIP_PX}
              framed
              emphasised={model.costEmphasised ?? false}
              tooltipId={model.markTooltips ? 'ui.card.cost' : undefined}
              {...(model.costNote ? { tooltipNote: model.costNote } : {})}
              {...(model.dominion && model.dominion.parCost > model.cost ? { ghostFrom: model.dominion.parCost } : {})}
              {...(model.dominion && model.dominion.parCost < model.cost ? { dearFrom: model.dominion.parCost } : {})}
              data-testid={`${p}-cost-${id}`}
            />
            {model.dominion && (
              <Tooltip id={DOMINION_TOOLTIP_IDS.chip} fit>
                <span
                  data-testid={`${p}-dominion-${id}`}
                  data-dominion-band={model.dominion.band}
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'var(--text-xs)',
                    color: model.dominion.band === 'hostile'
                      ? 'var(--negative)'
                      : (model.costSphere ?? model.sphere) ? sphereBrightToken((model.costSphere ?? model.sphere)!) : 'var(--text-secondary)',
                    letterSpacing: '0.04em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {model.dominion.chip}
                </span>
              </Tooltip>
            )}
            {model.costSphere && model.cost > 0 && model.pictureCard && (
              <MaybeTooltip id={`sphere.${model.costSphere}`}>
                <span
                  data-testid={`${p}-cost-sphere-${id}`}
                  role="img"
                  aria-label={sphereWord(model.costSphere)}
                  style={{ display: 'inline-flex' }}
                >
                  <SphereIcon sphere={model.costSphere} size={CARD_SPHERE_ICON_PX} />
                </span>
              </MaybeTooltip>
            )}
            {model.costSphere && model.cost > 0 && !model.pictureCard && (
              <span
                data-testid={`${p}-cost-sphere-${id}`}
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'var(--text-xs)',
                  color: sphereBrightToken(model.costSphere),
                  letterSpacing: '0.04em',
                  whiteSpace: 'nowrap',
                }}
              >
                {sphereWord(model.costSphere)}
              </span>
            )}
          </span>
        </div>

        {/* ── Title ───────────────────────────────────────────── */}
        {/* THR-1711 (2): the name is part of the card, so clicking it selects the
            card like every other part of it. The codex page (Law 21) is reached
            from a small info mark beside the name instead — before this, the
            whole title was the codex link and swallowed the select click.
            A span with button semantics rather than a nested <button>, which is
            invalid inside the card's own button element. */}
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: model.pictureCard ? 'var(--text-sm)' : 'var(--text-lg)',
              overflowWrap: 'break-word',
              lineHeight: 1.25,
              color: model.selected ? GOLD : 'var(--veil-text-bright)',
            }}
          >
            {model.name}
          </span>
          {model.onOpenName && (
            <span
              role="link"
              tabIndex={0}
              aria-label={`Open ${model.name} in the codex`}
              title="Open in the codex"
              data-testid={`${p}-name-link-${id}`}
              onClick={(e) => {
                e.stopPropagation();
                model.onOpenName?.();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  model.onOpenName?.();
                }
              }}
              className="hover:brightness-125 transition-[filter]"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                minWidth: CARD_CODEX_MARK_HIT_PX,
                minHeight: CARD_CODEX_MARK_HIT_PX,
                fontSize: 'var(--text-xs)',
                color: 'rgb(var(--veil-gold-rgb) / 0.75)',
                cursor: 'pointer',
              }}
            >
              <Icon name="codex" size="floor" decorative />
            </span>
          )}
        </span>

        {/* ── Alternate costs — a card paid for outside the pool says so ── */}
        {model.costChannels && model.costChannels.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {model.costChannels.map((channel) => (
              <MaybeTooltip key={channel.id} id={channel.tooltipId}>
                <span
                  data-testid={`${p}-channel-${id}-${channel.id}`}
                  style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 'var(--text-xs)', color: TEXT_WARM }}
                >
                  <span aria-hidden="true">{channel.icon}</span>
                  {model.pictureCard ? null : channel.label}
                  {/* Only a worsening delta earns penalty pips; relief is stated
                      in the label alone rather than drawn as a price. */}
                  {/* A price in notice or Doom is not odds: with its stake on the face no wedge is drawn for it. */}
                  {channel.delta > 0 && !model.stakeTag && <OddsPips value={-channel.delta} size={CARD_ODDS_PIP_PX} muted={dimmed} />}
                </span>
              </MaybeTooltip>
            ))}
          </div>
        )}

        {/* ── Provenance (THR-1247) ────────────────────────────
            Only a card that came from the god rather than the scene carries
            this. Set below the title and above the effect so the reading order is
            what it is / where it came from / what it does. Muted and small: it is
            an attribution, not a second effect line, and it must never compete
            with the card's own promise. */}
        {/* 2026-12-11 — Spliid: "from your repertoire ... is a lot of reading instead of
            either an icon, a color or nothing". The provenance line is no longer drawn;
            the kind chip and the sphere word already say whose card it is. */}
        {/* ── Effect + its odds ────────────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {/* 2026-12-11 — a card whose result line says what it does drops the effect
              line, which said the same thing in other words (Spliid: "minimal redundancy"). */}
          {!(model.resultLine && model.odds?.kind !== 'delta') && !model.pictureCard && (
            <span style={{ fontSize: 'var(--text-xs)', lineHeight: 1.5, color: TEXT_WHISPER }}>
              {model.effectLine}
            </span>
          )}
          {model.leanLabel && (
            <span
              data-testid={`${p}-lean-${id}`}
              style={{
                fontSize: 'var(--text-xs)',
                lineHeight: 1.4,
                color: TEXT_WARM,
                fontStyle: 'italic',
              }}
            >
              {model.leanLabel}
            </span>
          )}
          {model.stakeTag && !model.leanLabel && (
            <MaybeTooltip id={model.stakeHover?.id} desc={model.stakeHover?.desc}>
              <span
                data-testid={`${p}-stake-${id}`}
                style={{ fontSize: 'var(--text-xs)', lineHeight: 1.4, color: TEXT_WARM, fontStyle: 'italic' }}
              >
                {model.stakeTag}
              </span>
            </MaybeTooltip>
          )}
          {model.odds?.kind === 'delta' && !model.oddsAtFoot && (
            <OddsPips
              value={model.odds.value}
              base={model.odds.base}
              showPoints
              size={CARD_ODDS_PIP_PX}
              muted={dimmed}
              // THR-1713 D4 — the ★ is the *Fated odds* pip, not a cost; say so.
              tierTooltip={model.markTooltips ?? false}
              data-testid={`${p}-odds-${id}`}
            />
          )}
          {/* THR-2147 (U1) — a card that does not move the odds says what it
              does to the world, in the slot the pips would hold. Primary text,
              not whisper: it carries information (Law 45). */}
          {model.resultLine && model.odds?.kind !== 'delta' && !model.pictureCard && (
            <MaybeTooltip id={model.markTooltips ? 'ui.card.result' : undefined}>
              <span
                data-testid={`${p}-result-${id}`}
                style={{
                  fontSize: 'var(--text-xs)',
                  lineHeight: 1.5,
                  color: dimmed ? TEXT_WHISPER : 'var(--text-primary)',
                }}
              >
                {model.resultLine}
              </span>
            </MaybeTooltip>
          )}
          {model.odds?.kind === 'forecast' && (
            // Law 10: a card that *rolls* the odds reads them as a word. Pips
            // here would claim the card moves odds it only tests.
            // THR-1607: the cast floor means a cast always lands, so the word's
            // tooltip says *how cleanly* (`ui.forecast.cast.*`), never *whether*.
            <Tooltip id={`ui.forecast.cast.${model.odds.tier}`}>
              <span
                data-testid={`${p}-forecast-${id}`}
                data-forecast-tier={model.odds.tier}
                aria-label={`Forecast: ${FORECAST_TIER_WORDS[model.odds.tier] ?? model.odds.tier}`}
                style={{
                  fontSize: 'var(--text-xs)',
                  fontFamily: 'var(--font-body)',
                  letterSpacing: '0.02em',
                  color: FORECAST_TIER_COLORS[model.odds.tier] ?? TEXT_WARM,
                  opacity: dimmed ? 0.7 : 1,
                }}
              >
                {/* THR-1713 — the display word, never the raw key (Law 14). */}
                {FORECAST_TIER_WORDS[model.odds.tier] ?? model.odds.tier}
              </span>
            </Tooltip>
          )}
        </div>

        {/* ── The flavor quote is retired (THR-1224) ───────────────
            Prose Doctrine v2 § *Retired by name* strikes "the flavor quote" from
            the authoring rules, so no card face draws prose. A card says what it
            does and nothing else: name, effect line, cost, odds.

            The `marginTop: auto` that used to seat the quote at the card's foot
            lives on the spacer below, so cards of different body lengths still
            align their footers across a row. */}
        <div style={{ marginTop: 'auto' }} />

        {/* ── Named odds, at the foot (2026-12-06) ─────────────────
            The pips said how far a card moves the odds, but nothing on the card
            said they were odds, and they sat at a different height on every card. */}
        {(model.pictureCard ? Boolean(model.keyword) || model.odds?.kind === 'delta' : model.odds?.kind === 'delta' && model.oddsAtFoot) && (
          <div
            data-testid={`${p}-odds-row-${id}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              // The picture card's foot is what the card does, in marks: its job at
              // the left, how far it moves the odds at the right.
              justifyContent: model.pictureCard ? 'space-between' : 'flex-end',
              gap: 8,
              paddingTop: 6,
              borderTop: '1px solid rgb(var(--veil-gold-rgb) / 0.12)',
            }}
          >
            {model.pictureCard && model.keyword ? (
              <MaybeTooltip id={model.keyword.tooltipId} desc={model.keyword.tooltipDesc}>
                <CardKeywordChip
                  keyword={model.keyword.label}
                  icon={model.keyword.icon}
                  iconName={model.keyword.iconName}
                  iconOnly={model.keyword.iconOnly}
                  muted={dimmed}
                  data-testid={`${p}-keyword-${id}`}
                />
              </MaybeTooltip>
            ) : model.pictureCard ? <span /> : null}
            {model.odds?.kind === 'delta' && (
            <OddsPips
              value={model.odds.value}
              base={model.odds.base}
              showPoints
              size={CARD_ODDS_PIP_PX}
              muted={dimmed}
              tierTooltip={model.markTooltips ?? false}
              data-testid={`${p}-odds-${id}`}
            />
            )}
          </div>
        )}

        {/* ── Rarity ───────────────────────────────────────────
            Its own vocabulary (Law 9), seated in the footer so it annotates the
            card rather than competing with the kind chip. */}
        {model.rarityTier !== undefined && (
          <span data-testid={`${p}-rarity-${id}`} style={{ fontSize: 'var(--text-xs)' }}>
            <RarityBadge tier={model.rarityTier} />
          </span>
        )}

        {/* ── The fate word, once the card's action has resolved ──
            Laws 37/47: the ending wears the chrome of the card that started it. */}
        {model.resolvedBand && (
          <span
            data-testid={`${p}-resolved-${id}`}
            data-resolved-band={model.resolvedBand.word}
            style={{
              fontSize: 'var(--text-xs)',
              fontFamily: 'var(--font-body)',
              color: model.resolvedBand.color,
            }}
          >
            {model.resolvedBand.word}
          </span>
        )}

        {/* A dimmed card always says why. This is the whole reason an
            unaffordable card dims instead of hiding. */}
        {dimmed && model.blockedReason && (
          <span
            data-testid={`${p}-reason-${id}`}
            style={{
              fontSize: 'var(--text-xs)',
              color: 'rgb(var(--veil-loss-rgb) / var(--veil-loss-text-alpha))',
              // A scene card wears its reason over its picture, so a card that greys does not
              // grow and push the hand up over the story (agent round 25: choosing a card hid
              // the story's last line, once "I will carry it").
              ...(model.pictureCard ? {
                position: 'absolute' as const,
                top: PICTURE_CARD_REASON_INSET_PX,
                left: PICTURE_CARD_REASON_INSET_PX,
                right: PICTURE_CARD_REASON_INSET_PX,
                padding: '2px 6px',
                borderRadius: 4,
                background: PICTURE_CARD_REASON_GROUND,
              } : {}),
            }}
          >
            {model.blockedReason}
          </span>
        )}

        {designerView && model.designerLine && (
          <span style={{ fontSize: 'var(--text-xs)', color: TEXT_WHISPER, fontVariantNumeric: 'var(--figures-tabular)' }}>
            {model.designerLine}
          </span>
        )}
      </div>
    </button>
  );
}
