/**
 * Builds what the beat modal draws for a `companions` offer from live state: the
 * people as they stand now, in words, and the price of binding one.
 */

import type { GameState } from '../../types/gameState';
import type { CompanionOffer } from './AscendantBeatModal';
import { companionPrice, describeCompanions, firstAgentIdOf } from '../../engine/roadCompanions';
import { COMPANION_COPY, companionLines } from '../../data/road-companion-content';
import { nudgeHeaderActorShortName } from '../../data/nudge-stage-content';
import { getAgentPortraitUrlFromProperties } from '../../data/portrait-assets';

function cap(word: string): string {
  return word.length ? word[0].toUpperCase() + word.slice(1) : word;
}

export function companionOfferView(state: GameState, agentIds: readonly string[]): CompanionOffer {
  const firstId = firstAgentIdOf(state.graph, state.ascendantId);
  const firstName = nudgeHeaderActorShortName(firstId ? state.graph.getNode(firstId)?.name : undefined);
  const price = companionPrice(state);
  const sphere = price ? cap(price.sphere) : '';
  return {
    firstName,
    people: describeCompanions(state, agentIds).map(c => ({
      agentId: c.agentId,
      name: c.name,
      portraitUrl: getAgentPortraitUrlFromProperties(state.graph.getNode(c.agentId)?.properties),
      lines: companionLines(c, firstName),
    })),
    priceWords: price
      ? COMPANION_COPY.price.replace('{amount}', String(price.amount)).replace('{sphere}', sphere)
        .replace('{left}', String(Math.max(0, Math.floor((Number(state.essencePool?.[price.sphere]) || 0) - price.amount))))
      : null,
    priceSphere: price?.sphere ?? null,
    affordable: price?.affordable ?? false,
    cannotPayWords: COMPANION_COPY.cannotPay.replace('{sphere}', sphere),
  };
}
