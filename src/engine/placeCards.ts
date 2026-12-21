/**
 * A claimed place gives a card (2026-12-21). Words and levers: `data/place-cards-content.ts`.
 *
 * Pure over GameState: `phasePlaceCards` reads the places the god holds
 * (`heldSources`), and for each one that has not yet given a card it adds one town or
 * site card to `unlockedActionIds`, records it in `placeCardsGiven` and raises a notice.
 * One card per place, once: losing and retaking a place gives nothing new.
 *
 * NFP #3: no randomness; the place's id picks the starting card. NFP #4: every read
 * fails soft to "no card".
 */
import type { GameState, TickEvent } from '../types/gameState';
import type { GraphNode } from '../types/graph';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import {
  PLACE_GIVES_CARD,
  PLACE_CARD_UNREST_AT,
  PLACE_CARD_FOR_UNREST,
  PLACE_CARD_POOR_BELOW,
  PLACE_CARD_FOR_POOR,
  PLACE_CARDS_TOWN,
  PLACE_CARDS_SITE,
  PLACE_CARD_SITE_SUBTYPES,
  PLACE_CARD_NOTICE,
  PLACE_CARD_PLACE_FALLBACK,
} from '../data/place-cards-content';
import { GIFT_PLACEMENT_SIGNIFICANCE } from '../data/receipt-content';
import { heldSources } from './essenceSources';
import { playerFacingTemplateName } from './unifiedActionResolution';

/** A small stable number from an id, to start each place at a different card. */
function idOffset(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** The cards a place may give, best fit first. Exported for tests. */
export function placeCardCandidates(host: GraphNode): string[] {
  const props = (host.properties ?? {}) as Record<string, unknown>;
  const rawSubtype = props.locationSubtype ?? props.subtype;
  const subtype = typeof rawSubtype === 'string' ? rawSubtype : '';
  if (PLACE_CARD_SITE_SUBTYPES.includes(subtype)) return [...PLACE_CARDS_SITE];
  const out: string[] = [];
  const unrest = num(props.unrest);
  const prosperity = num(props.prosperity);
  if (unrest !== null && unrest >= PLACE_CARD_UNREST_AT) out.push(PLACE_CARD_FOR_UNREST);
  if (prosperity !== null && prosperity < PLACE_CARD_POOR_BELOW) out.push(PLACE_CARD_FOR_POOR);
  const n = PLACE_CARDS_TOWN.length;
  const start = n > 0 ? idOffset(host.id) % n : 0;
  for (let i = 0; i < n; i += 1) out.push(PLACE_CARDS_TOWN[(start + i) % n]);
  return out;
}

/** The card `host` gives a god who holds `held`, or null when it has none left to give. */
export function pickPlaceCard(host: GraphNode, held: ReadonlySet<string>): string | null {
  for (const id of placeCardCandidates(host)) {
    if (!held.has(id) && getUnifiedTemplateById(id)) return id;
  }
  return null;
}

/**
 * Give one card for each newly held place. Returns `{}` when nothing changes.
 * `unlockedActionIds === undefined` means every card is already open (dev games): nothing to give.
 */
export function phasePlaceCards(state: GameState): Partial<GameState> {
  if (!PLACE_GIVES_CARD) return {};
  try {
    if (state.unlockedActionIds === undefined) return {};
    const given = state.placeCardsGiven ?? {};
    const sources = heldSources(state.graph, state.ascendantId).filter(({ host }) => !(host.id in given));
    if (sources.length === 0) return {};
    const unlocked = [...state.unlockedActionIds];
    const held = new Set(unlocked);
    const nextGiven: Record<string, string> = { ...given };
    const events: TickEvent[] = [];
    for (const { host } of sources) {
      const cardId = pickPlaceCard(host, held);
      // A place with nothing left to give is still recorded, so it is not asked every tick.
      nextGiven[host.id] = cardId ?? '';
      if (!cardId) continue;
      held.add(cardId);
      unlocked.push(cardId);
      const template = getUnifiedTemplateById(cardId);
      const place = host.name || PLACE_CARD_PLACE_FALLBACK;
      events.push({
        id: `place_card_${host.id}_${state.tick}`,
        tick: state.tick,
        type: 'narrative',
        message: PLACE_CARD_NOTICE.replace('{place}', place).replace('{card}', template ? playerFacingTemplateName(template) : cardId),
        significance: GIFT_PLACEMENT_SIGNIFICANCE,
        notification: { channel: 'toast' },
      });
    }
    return {
      placeCardsGiven: nextGiven,
      ...(events.length > 0 ? { unlockedActionIds: unlocked, tickEvents: [...state.tickEvents, ...events] } : {}),
    };
  } catch {
    return {};
  }
}
