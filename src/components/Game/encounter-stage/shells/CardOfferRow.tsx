/**
 * CardOfferRow: the three cards a won story offers, on its aftermath (2026-12-18).
 *
 * Christian chose "Small deck, win a card per story": the god starts with a small deck and
 * keeps one of three cards when a held mortal's story is won (engine/cardDeck.ts). The cards
 * are the scene's own picture cards, so what is offered looks like what will be dealt. The
 * explanation is in the heading's hover, as every explanation is.
 */

import { useState, useSyncExternalStore } from 'react';
import { CardFace, type CardFaceModel } from '../../../shared/CardFace';
import { Tooltip } from '../../../shared/Tooltip';
import { sphereWord } from '../../../shared/formatEssence';
import { gradientIndexForId } from '../../../../data/entity-visual-fallbacks';
import { resolveEncounterImagePath } from '../../../../data/encounterImageResolver';
import { CARD_JOB_DISPLAY, CARD_JOB_PICTURE_TAGS } from '../../../../data/nudge-card-display';
import { PLAY_PROFILES, cardDisplayTitle, nudgeCardMember } from '../../../../data/nudge-card-library';
import { NUDGE_ESSENCE_COST_SCALE } from '../../../../data/nudge-constants';
import { CARD_OFFER_HEADING, CARD_OFFER_TAKEN_HEADING, CARD_OFFER_TOOLTIP_ID } from '../../../../data/card-offer-content';
import { cardJob } from '../../../../engine/encounters/cardJob';
import { CARD_ODDS_SCALE } from '../../../../engine/godsHandWeight';
import type { CardOffer } from '../../../../engine/cardDeck';
import { isNudgeDesignerViewEnabled, subscribeNudgeDesignerView } from '../designerView';
import { SCENE_CARD_WIDTH_PX } from './NudgePhaseShell';

/** Space between two offered cards: the scene hand's own gap. */
const OFFER_CARD_GAP_PX = 12;

/** The picture card of one library card, as the scene would draw it. Null for an unknown id. */
export function offeredCardFace(cardId: string, state: 'open' | 'taken' | 'passed'): CardFaceModel | null {
  const member = nudgeCardMember(cardId);
  const profile = PLAY_PROFILES[cardId];
  if (!member || !profile) return null;
  const job = cardJob(profile);
  const mark = job === 'other' ? undefined : CARD_JOB_DISPLAY[job];
  const tag = member.imageTag ?? (job === 'other' ? undefined : CARD_JOB_PICTURE_TAGS[job]);
  const src = resolveEncounterImagePath({ tag, kind: 'nudge', sphere: member.sphere }) ?? undefined;
  const name = cardDisplayTitle(member);
  const cost = Math.max(0, profile.essenceCost ?? 0) * NUDGE_ESSENCE_COST_SCALE;
  const delta = (profile.forecastDelta ?? 0) * (cost > 0 ? CARD_ODDS_SCALE : 1);
  const own = profile.effectLine;
  const hover = [mark?.desc, own].filter((part): part is string => Boolean(part && part.trim())).join(' ');
  return {
    id: cardId,
    testIdPrefix: 'card-offer',
    dataAttributes: { 'data-card-offer-state': state, 'data-nudge-job': job },
    picture: {
      tier: src ? 'art' : 'fallback',
      ...(src ? { src } : {}),
      glyph: '',
      ...(mark ? { iconName: mark.iconName } : {}),
      gradientIndex: gradientIndexForId(cardId),
      alt: name,
      kind: 'encounter',
    },
    ...(mark
      ? { keyword: { label: mark.label, iconName: mark.iconName, iconOnly: true, tooltipId: `ui.card.job.${job}`, ...(hover ? { tooltipDesc: hover } : {}) } }
      : {}),
    markTooltips: true,
    ...(member.sphere ? { sphere: member.sphere, costSphere: member.sphere } : {}),
    ...(member.sphere && cost > 0 ? { sphereTint: member.sphere } : {}),
    cost,
    pictureCard: { width: SCENE_CARD_WIDTH_PX },
    oddsAtFoot: true,
    name,
    effectLine: own ?? '',
    odds: delta !== 0 ? { kind: 'delta', value: delta } : null,
    selected: state === 'taken',
    dimmed: state === 'passed',
    disabled: state !== 'open',
  } as CardFaceModel;
}

/**
 * The hover of a whole offered card: what it does and what it costs, as in a scene hand.
 * Agent players, round 8: two of three took a reward card blind. Never empty.
 */
export function offeredCardHover(cardId: string): string {
  const member = nudgeCardMember(cardId);
  const profile = PLAY_PROFILES[cardId];
  if (!member || !profile) return '';
  const job = cardJob(profile);
  const mark = job === 'other' ? undefined : CARD_JOB_DISPLAY[job];
  const cost = Math.max(0, profile.essenceCost ?? 0) * NUDGE_ESSENCE_COST_SCALE;
  const price = cost > 0 ? `Costs ${cost}${member.sphere ? ` ${sphereWord(member.sphere)}` : ''} essence.` : 'Free.';
  return [mark?.desc, profile.effectLine, price].filter((part): part is string => Boolean(part && part.trim())).join(' ');
}

export interface CardOfferRowProps {
  readonly offer: CardOffer;
  /** The card already taken from this offer, when one was. */
  readonly takenCardId?: string | null;
  readonly onTake: (offerId: string, cardId: string) => void;
}

export function CardOfferRow({ offer, takenCardId, onTake }: CardOfferRowProps) {
  const designerView = useSyncExternalStore(subscribeNudgeDesignerView, isNudgeDesignerViewEnabled, isNudgeDesignerViewEnabled);
  const faces = offer.cardIds
    .map((id) => offeredCardFace(id, takenCardId ? (takenCardId === id ? 'taken' : 'passed') : 'open'))
    .filter((face): face is CardFaceModel => face !== null);
  if (faces.length === 0) return null;
  return (
    <section data-testid="card-offer" data-card-offer-id={offer.id} data-card-offer-taken={takenCardId ?? ''} style={{ marginBottom: 22 }}>
      <Tooltip id={CARD_OFFER_TOOLTIP_ID} fit>
        <h3
          data-testid="card-offer-heading"
          style={{
            margin: '0 0 12px',
            fontFamily: 'var(--font-display)',
            fontSize: 'var(--text-sm)',
            fontWeight: 400,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'var(--veil-gold-text)',
            display: 'inline-block',
          }}
        >
          {takenCardId ? CARD_OFFER_TAKEN_HEADING : CARD_OFFER_HEADING}
        </h3>
      </Tooltip>
      <div style={{ display: 'flex', gap: OFFER_CARD_GAP_PX, alignItems: 'stretch' }}>
        {faces.map((face) => (
          <Tooltip key={face.id} label={face.name} desc={offeredCardHover(face.id)} fit focusable={false}>
            <CardFace model={face} designerView={designerView} onToggle={() => onTake(offer.id, face.id)} />
          </Tooltip>
        ))}
      </div>
    </section>
  );
}

/**
 * The offer on an aftermath. The pick removes the offer from the game's waiting list, so
 * this keeps the offer and the taken card on screen until the aftermath is left.
 */
export function AftermathCardOffer({ offer, onTake }: { readonly offer: CardOffer | null; readonly onTake: (offerId: string, cardId: string) => void }) {
  const [shown, setShown] = useState<CardOffer | null>(offer);
  const [takenCardId, setTakenCardId] = useState<string | null>(null);
  if (offer && offer.id !== shown?.id && !takenCardId) setShown(offer);
  if (!shown) return null;
  return (
    <CardOfferRow
      offer={shown}
      takenCardId={takenCardId}
      onTake={(offerId, cardId) => {
        if (takenCardId) return;
        setTakenCardId(cardId);
        onTake(offerId, cardId);
      }}
    />
  );
}
