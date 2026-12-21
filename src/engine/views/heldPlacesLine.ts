/**
 * The god rail's Places line: every place the god has claimed, what it pays a day and
 * the state it is in (2026-12-21). Pure read of `heldSources` and `sourceIncomeLines`,
 * the walks the ledger itself uses, so the line cannot disagree with the income.
 *
 * Fail-soft: an unreadable graph gives an empty line.
 */
import type { GameState } from '../../types/gameState';
import type { SphereName } from '../../types';
import type { IconName } from '../../data/icons/iconRegistry';
import { PLACE_ICON } from '../../data/icons/conceptIcons';
import { ESSENCE_PER_PLACE_OF_POWER } from '../../types/influence';
import { TICKS_PER_DAY } from '../../data/attention-constants';
import { sphereWord } from '../../data/essence-format';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';
import { sourceUpkeepAtRank, sourceUpkeepCosts } from '../../data/essence-sources';
import {
  HELD_PLACES_HOVER,
  HELD_PLACE_DEFEND_FALLBACK,
  HELD_PLACE_HOVER,
  HELD_PLACE_GAVE_CARD,
  HELD_PLACE_RIVAL_FALLBACK,
  HELD_PLACE_STATE_ORDER,
  HELD_PLACE_TEND_FALLBACK,
  type HeldPlaceState,
} from '../../data/held-places-content';
import { heldSources, sourceIncomeLines } from '../essenceSources';
import { computeEssenceIncomeBreakdown } from '../essenceIncome';
import { resolveToParentLocation } from '../sublocationShape';
import type { EssenceSource } from '../../types/essenceSource';

export interface HeldPlaceChipVM {
  /** The source's host node. */
  hostId: string;
  /** The place-tier location the map centres on (the host itself, or its parent). */
  locationId: string;
  name: string;
  icon: IconName | null;
  state: HeldPlaceState;
  /** Essence a day, as the chip shows it ("5", "0.6", "0"). */
  pay: string;
  /** Essence a day, unrounded. */
  payPerDay: number;
  sphere: SphereName | null;
  /** The hover's sentence. */
  hover: string;
}

export interface HeldPlacesLineVM {
  places: HeldPlaceChipVM[];
  /** The label's hover: what places pay against everything the god gains a day. */
  hover: string;
}

/** A day's essence as the rail writes it: whole from 1 up, one decimal below. */
export function payWords(perDay: number): string {
  if (!Number.isFinite(perDay) || perDay <= 0) return '0';
  return perDay >= 1 ? String(Math.round(perDay)) : perDay.toFixed(1);
}

/** The state a held source reads as; trouble outranks growth. */
export function heldPlaceStateOf(src: Pick<EssenceSource, 'tier' | 'desecrated' | 'contestedBy' | 'upkeepCurrent'>): HeldPlaceState {
  if (src.desecrated || src.tier === 'desecrated') return 'desecrated';
  if (src.contestedBy || src.tier === 'contested') return 'contested';
  if (src.upkeepCurrent === false) return 'unpaid';
  return src.tier === 'flowering' ? 'flowering' : 'new';
}

function cardName(templateId: string, fallback: string): string {
  const t = getUnifiedTemplateById(templateId);
  return t?.spellName || t?.name || fallback;
}

function fill(template: string, slots: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => slots[k] ?? '').replace(/ {2,}/g, ' ');
}

/** " It gave you X." for the card a place gave, or '' (2026-12-21, `engine/placeCards.ts`). */
function gaveCardSentence(cardId: string | undefined): string {
  if (!cardId) return '';
  const template = getUnifiedTemplateById(cardId);
  if (!template) return '';
  return ` ${HELD_PLACE_GAVE_CARD.replace('{card}', template.spellName || template.name)}`;
}

/** The Places line for the god; empty when nothing is claimed. */
export function selectHeldPlacesLine(state: GameState): HeldPlacesLineVM {
  const empty: HeldPlacesLineVM = { places: [], hover: '' };
  try {
    const graph = state.graph;
    const godId = state.ascendantId;
    if (!graph || !godId) return empty;
    const held = heldSources(graph, godId);
    if (held.length === 0) return empty;

    const perTick = new Map(sourceIncomeLines(graph, godId).map(l => [l.hostId, l.income]));
    const rivalName = (id: string | undefined): string => {
      if (!id) return HELD_PLACE_RIVAL_FALLBACK;
      const byDef = (state.rivalDefinitions ?? []).find(r => r.id === id)?.name;
      return byDef || graph.getNode(id)?.name || HELD_PLACE_RIVAL_FALLBACK;
    };
    const tend = cardName('loc.sanctify_source', HELD_PLACE_TEND_FALLBACK);
    const defend = cardName('loc.defend_source', HELD_PLACE_DEFEND_FALLBACK);

    const places = held.map(({ host, src }): HeldPlaceChipVM => {
      const chipState = heldPlaceStateOf(src);
      // An untyped place of power pays the old flat term, split across the god's spheres.
      const tick = src.sphereAffinity
        ? (perTick.get(host.id) ?? 0)
        : (host.properties.isPlaceOfPower && chipState !== 'desecrated' ? ESSENCE_PER_PLACE_OF_POWER : 0);
      const payPerDay = tick * TICKS_PER_DAY;
      const pay = payWords(payPerDay);
      const place = resolveToParentLocation(graph, host) ?? host;
      const subtype = place.properties.locationSubtype;
      const icon = typeof subtype === 'string' && Object.prototype.hasOwnProperty.call(PLACE_ICON, subtype)
        ? PLACE_ICON[subtype as keyof typeof PLACE_ICON]
        : null;
      return {
        hostId: host.id,
        locationId: place.id,
        name: host.name ?? place.name ?? host.id,
        icon,
        state: chipState,
        pay,
        payPerDay,
        sphere: src.sphereAffinity ?? null,
        hover: fill(HELD_PLACE_HOVER[chipState], {
          pay,
          sphere: src.sphereAffinity ? sphereWord(src.sphereAffinity) : '',
          rival: rivalName(src.contestedBy),
          tend,
          defend,
        }) + gaveCardSentence(state.placeCardsGiven?.[host.id]),
      };
    });
    places.sort((a, b) =>
      HELD_PLACE_STATE_ORDER.indexOf(a.state) - HELD_PLACE_STATE_ORDER.indexOf(b.state)
      || b.payPerDay - a.payPerDay
      || a.name.localeCompare(b.name));

    const fromPlaces = places.reduce((sum, p) => sum + p.payPerDay, 0);
    // A desecrated place is charged nothing, so it does not count toward the next one's cost.
    const charged = places.filter(p => p.state !== 'desecrated').length;
    let total = fromPlaces;
    try {
      total = computeEssenceIncomeBreakdown(graph, godId, state.controlEffects, state.essencePool).grossTotal * TICKS_PER_DAY;
    } catch {
      total = fromPlaces;
    }
    return {
      places,
      hover: fill(HELD_PLACES_HOVER.desc, {
        places: payWords(fromPlaces),
        total: payWords(Math.max(total, fromPlaces)),
        upkeep: payWords(sourceUpkeepCosts(charged).reduce((sum, cost) => sum + cost, 0) * TICKS_PER_DAY),
        next: payWords(sourceUpkeepAtRank(charged) * TICKS_PER_DAY),
      }),
    };
  } catch {
    return empty;
  }
}
