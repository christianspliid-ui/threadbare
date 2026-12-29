/**
 * The Crossroads row on a person's page (THR-1928, slice B of THR-1926 — plan
 * `Docs/plans/2026-10-14-thr-1926-the-crossroads.md` § UI pillar).
 *
 * Reads the snapshot slice A writes at each full decision (`crossroads`) and the held
 * lean (`crossroadsLean`) and words them as one `cards` section with an act strip:
 * "Next, Kael weighs", the settledness line, up to three roads, and on each road a balance
 * the god puts weight on — toward on every road, away on the first only (Law 25: away on a
 * non-leader cannot matter), and only when that first road is a chance, not a work
 * (THR-2189). Each weight wears the Reach the road mostly tests and its price, tips the beam
 * by its forecast, and says the rest in its hover, computed with the same functions
 * `placeCrossroadsLean` uses, so the balance and the spend never disagree (Law 18).
 *
 * Gated exactly as the action is: the Crossroads on, a thread from the god, the mind
 * readable (`canReadIntention`, THR-1433), a reading with at least one road. Otherwise
 * null — nothing renders (Law 25). Pure: reads state, writes nothing.
 */
import { isAgentGone } from '../../groups/groupQueries';
import type { CardActOffer, CardHeldWeight, CardTile, CardsSection, LeanTip, SentencePart } from '../../../types/detailPage';
import type { GameState } from '../../../types/gameState';
import type { WorldRef } from '../../../types/worldRef';
import type { SimulationRuntime } from '../../simulationRuntime';
import type { SectionResolver } from '../../detailPageResolvers';
import { CROSSROADS_ENABLED, CROSSROADS_LIFT_GRACE_TICKS, LEAN_PAYS_FROM_ANY_POOL_WHEN_SHORT, REACH_TO_SPHERE } from '../../../data/premonition-constants';
import {
  CROSSROADS_CONTROLS,
  CROSSROADS_HEADING,
  CROSSROADS_KIND_WORD,
  CROSSROADS_TARGET_LEAD,
  LEAN_FORECAST,
  LEAN_HELD,
  LEAN_REACH_KIND,
  LEAN_REFUSAL,
  LEAN_WEIGHT,
  SETTLEDNESS_LINE,
  fillCrossroadsLine,
} from '../../../data/crossroads-content';
import {
  forecastLean,
  leanBaseCost,
  leanPayment,
  readCrossroadsLean,
  readCrossroadsSnapshot,
  sameRoad,
  settledness,
  type CrossroadsLean,
  type CrossroadsOption,
  type LeanDirection,
  type LeanForecast,
} from '../../crossroads';
import { godThreadsMortal, liftRefund } from '../../crossroadsActions';
import { crossroadsRoadName } from '../../crossroadsNames';
import { canReadIntention } from '../../intentionReading';
import { castTargetBand, dominionScaledCost } from '../../dominion';
import { worldRefKindOf } from '../../undertakingDeed';
import { getStrategicTemplate } from '../../strategicActionCandidates';
import { getEncounterForeshadowingById } from '../../foreshadowing/encounterForeshadowing';
import { isLocationNode, isPlaceNode } from '../../sublocationShape';
import { formatFirstPathFitLine, getFirstPathFor } from '../../firstPath';

/** The Inspector registry id of the row (and the badge's scroll target). */
export const CROSSROADS_ROW_TYPE_ID = 'crossroads';

function capitalize(s: string): string {
  return s.length > 0 ? s[0].toUpperCase() + s.slice(1) : s;
}

/** The first sentence of a passage — the road's one line. */
function firstSentence(text: string | undefined | null): string | null {
  const t = (text ?? '').trim();
  if (!t) return null;
  const m = t.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : t).trim();
}

/** The road's one line in the mortal's voice: foreshadowing for a chance, the work's own words for a work. */
function roadLine(state: GameState, agentId: string, option: CrossroadsOption, runtime: SimulationRuntime | null | undefined): string | null {
  try {
    if (option.family === 'encounter') {
      if (!runtime) return null;
      // THR-2198: ground the line at the place the row already names ("at Sacred Grove"),
      // so the matter is "what stirs at Sacred Grove", not the no-place pool.
      const target = option.targetId ? state.graph.getNode(option.targetId) : null;
      const placeName = target && (isLocationNode(target) || isPlaceNode(target)) ? target.name : undefined;
      const f = getEncounterForeshadowingById(state, agentId, option.templateId, state.tick, runtime, placeName);
      const line = firstSentence(f.tooltipProse ?? f.prose);
      return line && !line.includes('{') && line !== '...' ? line : null;
    }
    const prose = getStrategicTemplate(option.templateId)?.activityProse ?? [];
    const line = prose.find(p => typeof p === 'string' && p.trim() && !p.includes('{'));
    return firstSentence(line);
  } catch {
    return null; // NFP #4: a road without its line still reads by name.
  }
}

/** The road's target as an identity link (Law 21): the place for a chance, the work's target for a work. */
function roadTarget(state: GameState, option: CrossroadsOption): WorldRef | undefined {
  if (!option.targetId) return undefined;
  const node = state.graph.getNode(option.targetId);
  const kind = worldRefKindOf(node);
  return node && kind ? { kind, id: node.id, name: node.name } : undefined;
}

/** The forecast as a tip of the beam. */
const FORECAST_TIP: Readonly<Record<LeanForecast, LeanTip>> = { likely: 'full', may: 'half', not_enough: 'slight' };

/** What one offer says and costs, through the same functions the spend uses. */
function offerFor(
  state: GameState,
  agentId: string,
  name: string,
  snapshot: { tick: number; options: CrossroadsOption[] },
  rank: number,
  direction: LeanDirection,
  heldLean: CrossroadsLean | null,
): CardActOffer {
  const option = snapshot.options[rank];
  const band = castTargetBand(state.graph, state.ascendantId, agentId);
  // The pool that will pay, through the spend's own function (the reach's, or another when it is short).
  const payment = leanPayment(state, REACH_TO_SPHERE[option.reach], dominionScaledCost(leanBaseCost(rank, direction), band));
  const sphere = payment.sphere;
  const cost = payment.cost;
  const forecast = forecastLean(snapshot, { ...option, direction });
  const reach = capitalize(option.reach);
  const sphereWord = capitalize(sphere);
  const affordable = payment.affordable;
  return {
    optionIndex: rank,
    road: { family: option.family, templateId: option.templateId, targetId: option.targetId },
    direction,
    reach: option.reach,
    // An away lean waits for the mortal to reach for the road again, so its "likely" is a
    // conditional promise: it never tips the beam all the way.
    tip: direction === 'away' && forecast === 'likely' ? 'half' : FORECAST_TIP[forecast],
    label: fillCrossroadsLine(LEAN_WEIGHT[direction], { reach }),
    desc: fillCrossroadsLine(LEAN_WEIGHT.desc, {
      forecast: fillCrossroadsLine(LEAN_FORECAST[direction][forecast], { name }),
      name, reach, kind: LEAN_REACH_KIND[option.reach], cost: String(cost), sphere: sphereWord,
    }) + (CROSSROADS_LIFT_GRACE_TICKS > 0 ? LEAN_WEIGHT.undo : ''),
    cost,
    sphere,
    blockedReason: heldLean
      ? fillCrossroadsLine(LEAN_REFUSAL.held, { name })
      : affordable ? null : LEAN_PAYS_FROM_ANY_POOL_WHEN_SHORT ? LEAN_REFUSAL.unaffordableAnywhere : fillCrossroadsLine(LEAN_REFUSAL.unaffordable, { sphere: sphereWord }),
  };
}

/** The weight the god already rests on a road. */
function heldWeightFor(state: GameState, name: string, lean: CrossroadsLean, option: CrossroadsOption): CardHeldWeight {
  const refund = Math.floor(liftRefund(state, lean));
  const line = fillCrossroadsLine(LEAN_HELD[lean.direction], { name, road: crossroadsRoadName(lean) });
  return {
    direction: lean.direction,
    reach: option.reach,
    sphere: lean.sphere,
    refund,
    label: fillCrossroadsLine(LEAN_WEIGHT.held, { reach: capitalize(option.reach) }),
    desc: fillCrossroadsLine(refund > 0 ? LEAN_WEIGHT.heldRefund : LEAN_WEIGHT.heldSpent, {
      line, cost: String(refund), sphere: capitalize(lean.sphere),
    }),
  };
}

/** Is the reading open to the god for this mortal? The action's own gates, in its order. */
export function crossroadsReadable(state: GameState, agentId: string): boolean {
  if (!CROSSROADS_ENABLED) return false;
  // The dead have no roads ahead: a death that keeps the body left the last ones showing.
  if (isAgentGone(state.graph.getNode(agentId))) return false;
  if (!godThreadsMortal(state, agentId)) return false;
  return canReadIntention(state, state.ascendantId, agentId).readable;
}

/**
 * THR-1928 — the torn badge's reading: the mortal's name when their reading is open to the
 * god, no lean is held and the reading says *torn* (the row's own `settledness`); else null.
 */
export function crossroadsTornName(state: GameState, agentId: string): string | null {
  if (!crossroadsReadable(state, agentId)) return null;
  const node = state.graph.getNode(agentId);
  if (!node) return null;
  if (readCrossroadsLean(node.properties.crossroadsLean)) return null;
  return settledness(readCrossroadsSnapshot(node.properties.crossroads)) === 'torn' ? node.name : null;
}

/** The section, or null when there is nothing to show (Law 25). */
export function buildCrossroadsSection(
  state: GameState,
  agentId: string,
  runtime?: SimulationRuntime | null,
): CardsSection | null {
  if (!crossroadsReadable(state, agentId)) return null;
  const node = state.graph.getNode(agentId);
  if (!node) return null;
  const snapshot = readCrossroadsSnapshot(node.properties.crossroads);
  if (!snapshot || snapshot.options.length === 0) return null;
  const lean = readCrossroadsLean(node.properties.crossroadsLean);
  const name = node.name;
  // THR-2214: a road that fits The First's path says so, in the same muted line God's
  // Will shows ("Fits the uniter of the clans."). State-backed (Law 56), no new hue
  // (Law 17), and the row is never filtered (Law 45).
  const path = snapshot.options.some(o => o.fitsPath) ? getFirstPathFor(state.graph, state.ascendantId, agentId) : null;
  const fitLine = path ? formatFirstPathFitLine(path.title) : null;

  const tiles: CardTile[] = snapshot.options.map((option, rank) => {
    const ref = roadTarget(state, option);
    const roadName = crossroadsRoadName(option);
    const line = roadLine(state, agentId, option, runtime);
    const marked = lean !== null && sameRoad(lean, option);
    // While a weight rests on one road the others stay on show, dimmed, and say why.
    const offers = marked ? [] : [
      offerFor(state, agentId, name, snapshot, rank, 'toward', lean),
      // THR-2189: no "Lean away" on a work (Law 25) — a work runs on its own.
      ...(rank === 0 && snapshot.options.length > 1 && option.family === 'encounter' ? [offerFor(state, agentId, name, snapshot, rank, 'away', lean)] : []),
    ];
    return {
      title: roadName,
      kindWord: CROSSROADS_KIND_WORD[option.family],
      lines: line ? [line] : [],
      ...(option.fitsPath && fitLine ? { subline: fitLine } : {}),
      // The road's place or target, as a link (Law 21).
      ...(ref ? { byLine: { lead: CROSSROADS_TARGET_LEAD, name: ref.name ?? '', ref } } : {}),
      offers,
      ...(lean && marked ? { marked: true, heldWeight: heldWeightFor(state, name, lean, option) } : {}),
    };
  });

  const word = settledness(snapshot);
  const intro: SentencePart[] | undefined = word
    ? [{ text: fillCrossroadsLine(SETTLEDNESS_LINE[word], { name }), tooltipId: 'ui.crossroads.settledness' }]
    : undefined;
  const leanedRoad = lean ? crossroadsRoadName(lean) : '';

  return {
    kind: 'cards',
    typeId: CROSSROADS_ROW_TYPE_ID,
    label: fillCrossroadsLine(CROSSROADS_HEADING, { name }),
    labelTooltipId: 'ui.crossroads',
    gold: false,
    tier: 'routine',
    source: 'crossroadsRow.crossroads',
    tiles,
    act: {
      kind: 'crossroads',
      subjectId: agentId,
      ...(intro ? { intro } : {}),
      // The road can leave the row while its lean waits; the lean must still be liftable.
      ...(lean && !tiles.some(t => t.marked) ? {
        held: {
          line: fillCrossroadsLine(LEAN_HELD[lean.direction], { name, road: leanedRoad }),
          liftLabel: CROSSROADS_CONTROLS.lift,
          liftTooltipId: 'ui.crossroads.lifted',
        },
      } : {}),
    },
  };
}

/** The registry's resolver: the person page only, and only with state in context. */
export const crossroadsRowResolver: SectionResolver = (ctx) => {
  if (!ctx.state || ctx.pageKind !== 'actor') return null;
  try {
    return buildCrossroadsSection(ctx.state, ctx.nodeId, ctx.runtime);
  } catch {
    return null; // NFP #4.
  }
};
