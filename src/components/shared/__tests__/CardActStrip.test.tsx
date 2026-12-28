// @vitest-environment jsdom
/**
 * The act strip on a cards section (the Crossroads row) and its balance: one press puts
 * the god's weight toward or away from a road, one more lifts it. The hover carries every
 * word; a weight that cannot be placed dims, says why and never fires. With no handlers
 * (the lab, a hover card) the strip draws its words and no controls.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { CardActOffer, CardHeldWeight, CardsSection } from '../../../types/detailPage';
import { Section } from '../Section';
import { CardActContext, type CardActHandlers } from '../CardActStrip';
import { LEAN_TIP_DEG } from '../LeanBalance';

function offer(optionIndex: number, direction: CardActOffer['direction'], extra: Partial<CardActOffer> = {}): CardActOffer {
  return {
    optionIndex, direction, reach: 'gold', tip: 'half',
    road: { family: 'encounter', templateId: `road_${optionIndex}`, targetId: null },
    label: direction === 'toward' ? 'Lean toward · Gold' : 'Lean away · Gold',
    desc: 'It may tip Kael.',
    cost: 3, sphere: 'life', blockedReason: null,
    ...extra,
  };
}

const HELD: CardHeldWeight = { direction: 'toward', reach: 'gold', sphere: 'life', refund: 3, label: 'Your weight · Gold', desc: 'Your hand rests on Kael.' };

function section(extra: Partial<CardsSection> = {}): CardsSection {
  return {
    kind: 'cards', typeId: 'crossroads', label: 'Next, Kael weighs', gold: false, tier: 'routine', source: 'test',
    tiles: [
      { title: 'The Duel', kindWord: 'A chance', lines: [], offers: [offer(0, 'toward'), offer(0, 'away')] },
      { title: 'The Feast', kindWord: 'A chance', lines: [], offers: [offer(1, 'toward', { tip: 'full' })] },
    ],
    act: { kind: 'crossroads', subjectId: 'ind_kael', intro: [{ text: 'Kael is torn.' }] },
    ...extra,
  };
}

function withHandlers(node: React.ReactNode, handlers: Partial<CardActHandlers> = {}) {
  const value: CardActHandlers = { fire: vi.fn(() => ({ ok: true })), lift: vi.fn(() => ({ ok: true })), ...handlers };
  return { value, ...render(<CardActContext.Provider value={value}>{node}</CardActContext.Provider>) };
}

const press = (key: string) => document.querySelector<HTMLElement>(`[data-act-offer="${key}"]`)!;
const balance = (i: number) => document.querySelectorAll<HTMLElement>('[data-lean-balance]')[i];

describe('CardActStrip and its balance', () => {
  it('draws a weight for each offer, with its price and no words on the tile', () => {
    withHandlers(<Section section={section()} />);
    expect(screen.getByText('Kael is torn.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Lean toward · Gold' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Lean away · Gold' })).toHaveLength(1);
    expect([...document.querySelectorAll('[data-lean-price]')].map(n => n.textContent)).toEqual(['3', '3', '3']);
    expect(screen.queryByText(/Lean (toward|away)/)).toBeNull();
  });

  it('one press places the weight on the road and side pressed', () => {
    const { value } = withHandlers(<Section section={section()} />);
    fireEvent.click(press('0:away'));
    expect(value.fire).toHaveBeenCalledTimes(1);
    expect((value.fire as ReturnType<typeof vi.fn>).mock.calls[0][1]).toMatchObject({ optionIndex: 0, direction: 'away' });
  });

  it('under the pointer the beam falls by the forecast, toward the side pointed at', () => {
    withHandlers(<Section section={section()} />);
    expect(balance(0).dataset.leanAngle).toBe('0');
    fireEvent.focus(press('0:away'));
    expect(balance(0).dataset.leanAngle).toBe(String(-LEAN_TIP_DEG.half));
    fireEvent.focus(press('1:toward'));
    expect(balance(1).dataset.leanAngle).toBe(String(LEAN_TIP_DEG.full));
  });

  it('a weight that cannot be placed never fires and never tips', () => {
    const s = section();
    s.tiles[1].offers = [offer(1, 'toward', { blockedReason: 'Not enough Life essence.' })];
    const { value } = withHandlers(<Section section={s} />);
    expect(press('1:toward')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.focus(press('1:toward'));
    expect(balance(1).dataset.leanAngle).toBe('0');
    fireEvent.click(press('1:toward'));
    expect(value.fire).not.toHaveBeenCalled();
  });

  it('a refusal shows its reason on the tile', () => {
    withHandlers(<Section section={section()} />, { fire: () => ({ ok: false, message: 'Kael no longer weighs that road.' }) });
    fireEvent.click(press('1:toward'));
    expect(screen.getByText('Kael no longer weighs that road.')).toBeInTheDocument();
  });

  it('held: the weight rests on its road with what lifting returns, and one press lifts it', () => {
    const s = section({ tiles: [
      { title: 'The Duel', kindWord: 'A chance', lines: [], offers: [offer(0, 'toward', { blockedReason: 'Your hand already rests on Kael.' })] },
      { title: 'The Feast', kindWord: 'A chance', lines: [], offers: [], marked: true, heldWeight: HELD },
    ] });
    const { value } = withHandlers(<Section section={s} />);
    expect(balance(1).dataset.leanAngle).toBe(String(LEAN_TIP_DEG.full));
    expect(balance(1).querySelector('[data-lean-price]')?.textContent).toBe('+3');
    fireEvent.click(press('0:toward'));
    expect(value.fire).not.toHaveBeenCalled();
    fireEvent.click(document.querySelector('[data-lean-held]')!);
    expect(value.lift).toHaveBeenCalledTimes(1);
  });

  it('a spent weight shows no return', () => {
    const s = section({ tiles: [{ title: 'The Feast', kindWord: 'A chance', lines: [], offers: [], marked: true, heldWeight: { ...HELD, refund: 0 } }] });
    withHandlers(<Section section={s} />);
    expect(document.querySelector('[data-lean-price]')).toBeNull();
  });

  it('a lean on a road no tile shows keeps its line and its lift', () => {
    const { value } = withHandlers(<Section section={section({
      act: { kind: 'crossroads', subjectId: 'ind_kael', held: { line: 'Your hand rests on Kael, toward the Feast.', liftLabel: 'Lift your hand' } },
    })} />);
    expect(screen.getByText('Your hand rests on Kael, toward the Feast.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lift your hand' }));
    expect(value.lift).toHaveBeenCalledTimes(1);
  });

  it('no handlers → words only, no control (Law 25)', () => {
    render(<Section section={section()} />);
    expect(screen.getByText('Kael is torn.')).toBeInTheDocument();
    expect(document.querySelector('[data-lean-balance]')).toBeNull();
  });
});
