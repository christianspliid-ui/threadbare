/**
 * CardActStrip — the act a `cards` section may carry (THR-1928). The Crossroads row is its
 * one writer.
 *
 * - Over the tiles: the intro sentence (the settledness line), or, when an act is held on a
 *   road no tile shows any more, the held line and the control that lifts it.
 * - On each tile: a balance (`LeanBalance`). One press puts the god's weight on an end.
 *
 * The handlers come from `CardActContext` (the Inspector in the game provides them). With
 * no provider — the lab, a hover card — the strip draws its words and no controls, so no
 * button is ever a dead click (Law 25).
 */
import { createContext, useContext, useState } from 'react';
import type { CardActOffer, CardsActStrip, CardTile, SentencePart } from '../../types/detailPage';
import { Button } from './Button';
import { Tooltip } from './Tooltip';
import { LeanBalance } from './LeanBalance';

/** What firing returns: whether it took, and the words to show when it did not. */
export interface CardActResult {
  ok: boolean;
  message?: string;
}

export interface CardActHandlers {
  /** Fire one offer of a strip. */
  fire: (strip: CardsActStrip, offer: CardActOffer) => CardActResult;
  /** Lift the strip's held act. */
  lift: (strip: CardsActStrip) => CardActResult;
}

export const CardActContext = createContext<CardActHandlers | null>(null);

function Sentence({ parts }: { parts: readonly SentencePart[] }) {
  return (
    <>
      {parts.map((part, i) => {
        if (typeof part === 'string') return <span key={i}>{part}</span>;
        return part.tooltipId
          ? <Tooltip key={i} id={part.tooltipId}><span data-act-intro-term="">{part.text}</span></Tooltip>
          : <span key={i}>{part.text}</span>;
      })}
    </>
  );
}

/** Over the tiles: the intro, or the line and lift of an act no tile shows. */
export function CardActStripHead({ strip }: { strip: CardsActStrip }) {
  const handlers = useContext(CardActContext);
  if (strip.held) {
    return (
      <div data-act-held="" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap', marginBottom: 'var(--space-2)', fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>
        <span style={{ fontStyle: 'italic', minWidth: 0, overflowWrap: 'anywhere' }}>{strip.held.line}</span>
        {handlers && (() => {
          const lift = (
            <Button variant="secondary" size="sm" data-act-lift="" onClick={() => handlers.lift(strip)}>
              {strip.held.liftLabel}
            </Button>
          );
          return strip.held.liftTooltipId ? <Tooltip id={strip.held.liftTooltipId}>{lift}</Tooltip> : lift;
        })()}
      </div>
    );
  }
  if (!strip.intro || strip.intro.length === 0) return null;
  return (
    <div data-act-intro="" style={{ marginBottom: 'var(--space-2)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
      <Sentence parts={strip.intro} />
    </div>
  );
}

/** On one tile: its balance. One press places the weight, one more lifts it. */
export function CardActTileControls({ strip, tile }: { strip: CardsActStrip; tile: CardTile }) {
  const handlers = useContext(CardActContext);
  const [refusal, setRefusal] = useState<string | null>(null);
  const offers = tile.offers ?? [];
  if (!handlers || (offers.length === 0 && !tile.heldWeight)) return null;
  const settle = (result: CardActResult) => setRefusal(result.ok ? null : result.message ?? null);

  return (
    <div data-act-tile="" style={{ marginTop: 'auto', paddingTop: 'var(--space-2)', alignSelf: 'center', flex: 'none' }}>
      <LeanBalance
        offers={offers}
        held={tile.heldWeight}
        onPlace={offer => settle(handlers.fire(strip, offer))}
        onLift={() => settle(handlers.lift(strip))}
      />
      {refusal && <div data-act-blocked="" style={{ color: 'var(--negative)', fontSize: 'var(--text-xs)' }}>{refusal}</div>}
    </div>
  );
}
