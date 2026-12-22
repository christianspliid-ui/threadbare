/**
 * The Places line: each claimed place, what it pays a day and its state.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../../graph';
import type { GameState } from '../../../types/gameState';
import { TICKS_PER_DAY } from '../../../data/attention-constants';
import { BASE_SOURCE_INCOME, SOURCE_FLOWERING_MULTIPLIER } from '../../../data/essence-sources';
import { computeSourceIncome, sourceIncomeLines } from '../../essenceSources';
import { heldPlaceStateOf, payWords, selectHeldPlacesLine } from '../heldPlacesLine';
import { HELD_PLACE_DEFEND_FALLBACK, HELD_PLACE_TEND_FALLBACK, RIVAL_SOURCE_NOTICES, fillRivalSourceNotice } from '../../../data/held-places-content';
import { getUnifiedTemplateById } from '../../../data/unified-action-templates';

const GOD = 'god';

function source(over: Record<string, unknown> = {}) {
  return { kind: 'shrine', sphereAffinity: 'mind', sanctity: 0.3, tier: 'dormant', discoveredBy: GOD, ...over };
}

function makeState(places: Array<{ id: string; name: string; src: Record<string, unknown> }>): GameState {
  const g = new WorldGraph();
  g.addNode({
    id: GOD, type: 'actor', name: 'The God',
    properties: { actorType: 'ascendant', sphereAlignment: { primary: 'mind', secondary: 'spirit' }, homeSeatLocationId: 'seat' },
  });
  g.addNode({ id: 'seat', type: 'location', name: 'Hawkgate', properties: { hexCol: 1, hexRow: 1, locationSubtype: 'town' } });
  g.addEdge({ id: 'c_seat', source: GOD, target: 'seat', type: 'controls', properties: { homeSeat: true } });
  places.forEach((p, i) => {
    g.addNode({ id: p.id, type: 'location', name: p.name, properties: { hexCol: 3 + i, hexRow: 2, locationSubtype: 'town', essenceSource: p.src } });
    g.addEdge({ id: `c_${p.id}`, source: GOD, target: p.id, type: 'controls', properties: {} });
  });
  return {
    tick: 10, graph: g, ascendantId: GOD,
    rivalDefinitions: [{ id: 'rival_1', name: 'The Pale Hunger' }],
    essencePool: { force: 10, life: 10, energy: 10, matter: 10, mind: 10, spirit: 10, time: 10, entropy: 10 },
  } as unknown as GameState;
}

describe('sourceIncomeLines', () => {
  it('gives one line per paying source and sums to the ledger\'s source income', () => {
    const state = makeState([
      { id: 'a', name: 'Stonebridge', src: source({ tier: 'flowering', sanctity: 0.7 }) },
      { id: 'b', name: 'Blackwood', src: source() },
      { id: 'c', name: 'Greyford', src: source({ tier: 'desecrated', desecrated: true }) },
    ]);
    const lines = sourceIncomeLines(state.graph, GOD);
    expect(lines.map(l => l.hostId).sort()).toEqual(['a', 'b']);
    const total = lines.reduce((s, l) => s + l.income, 0);
    expect(total).toBeCloseTo(computeSourceIncome(state.graph, GOD).mind ?? 0, 10);
    // The richest source is paid in full; the next one in the same sphere pays less.
    expect(lines.find(l => l.hostId === 'a')!.income).toBeGreaterThan(lines.find(l => l.hostId === 'b')!.income);
  });
});

describe('selectHeldPlacesLine', () => {
  it('is empty while the god holds only its seat', () => {
    expect(selectHeldPlacesLine(makeState([])).places).toEqual([]);
  });

  it('shows what each place pays a day, trouble first', () => {
    const line = selectHeldPlacesLine(makeState([
      { id: 'a', name: 'Stonebridge', src: source({ tier: 'flowering', sanctity: 0.7 }) },
      { id: 'b', name: 'Blackwood', src: source() },
      { id: 'c', name: 'Greyford', src: source({ tier: 'desecrated', desecrated: true, contestedBy: 'rival_1' }) },
      { id: 'd', name: 'Pinedale', src: source({ tier: 'contested', contestedBy: 'rival_1' }) },
    ]));
    expect(line.places.map(p => `${p.name}:${p.state}`)).toEqual([
      'Greyford:desecrated', 'Pinedale:contested', 'Blackwood:new', 'Stonebridge:flowering',
    ]);
    const flower = line.places.find(p => p.name === 'Stonebridge')!;
    expect(flower.payPerDay).toBeGreaterThan(0);
    expect(flower.payPerDay).toBeLessThanOrEqual(BASE_SOURCE_INCOME.shrine * SOURCE_FLOWERING_MULTIPLIER * 1.5 * TICKS_PER_DAY);
    expect(flower.pay).toBe(payWords(flower.payPerDay));
    expect(line.places[0].pay).toBe('0');
  });

  it('names the rival, the sphere and the card to play in each hover', () => {
    const line = selectHeldPlacesLine(makeState([
      { id: 'b', name: 'Blackwood', src: source() },
      { id: 'c', name: 'Greyford', src: source({ tier: 'desecrated', desecrated: true, contestedBy: 'rival_1' }) },
      { id: 'd', name: 'Pinedale', src: source({ tier: 'contested', contestedBy: 'rival_1' }) },
    ]));
    const by = (n: string) => line.places.find(p => p.name === n)!.hover;
    expect(by('Blackwood')).toMatch(/^Held\. Pays \S+ Mind essence a day\. .*play Tended Ground here/);
    expect(by('Pinedale')).toContain('The Pale Hunger is contesting it.');
    expect(by('Pinedale')).toContain('Play Held Against Them here');
    expect(by('Greyford')).toBe('The Pale Hunger desecrated it. It pays nothing. Play Held Against Them here to take it back.');
    expect(line.hover).toMatch(/Places pay \S+ of the \S+ essence you gain a day\./);
    for (const p of line.places) expect(p.hover).not.toMatch(/\{|\}| {2}/);
  });

  it('never throws on a broken state', () => {
    expect(selectHeldPlacesLine({} as GameState)).toEqual({ places: [], hover: '' });
  });
});

describe('heldPlaceStateOf and payWords', () => {
  it('reads trouble before growth', () => {
    expect(heldPlaceStateOf({ tier: 'flowering', desecrated: true })).toBe('desecrated');
    expect(heldPlaceStateOf({ tier: 'flowering', contestedBy: 'r' })).toBe('contested');
    expect(heldPlaceStateOf({ tier: 'dormant', upkeepCurrent: false })).toBe('unpaid');
    expect(heldPlaceStateOf({ tier: 'flowering' })).toBe('flowering');
    expect(heldPlaceStateOf({ tier: 'dormant' })).toBe('new');
  });

  it('writes whole numbers from one up and one decimal below', () => {
    expect(payWords(4.8)).toBe('5');
    expect(payWords(0.6)).toBe('0.6');
    expect(payWords(0)).toBe('0');
    expect(payWords(Number.NaN)).toBe('0');
  });
});

describe('the words that name cards', () => {
  it('fall back to the names the library still uses', () => {
    expect(getUnifiedTemplateById('loc.sanctify_source')?.spellName).toBe(HELD_PLACE_TEND_FALLBACK);
    expect(getUnifiedTemplateById('loc.defend_source')?.spellName).toBe(HELD_PLACE_DEFEND_FALLBACK);
  });

  it('a rival notice names the rival, the place and the card that answers', () => {
    expect(fillRivalSourceNotice(RIVAL_SOURCE_NOTICES.contested, 'The Pale Hunger', 'Pinedale'))
      .toBe('The Pale Hunger is contesting Pinedale. It pays you less than half. Play Held Against Them there before it is desecrated.');
    expect(fillRivalSourceNotice(RIVAL_SOURCE_NOTICES.desecrated, '', null))
      .toBe('A rival god has desecrated a place you hold. It pays you nothing. Play Held Against Them there to take it back.');
  });
});

describe('the card a place gave', () => {
  it('is named in the place\'s hover', () => {
    const state = { ...makeState([{ id: 'a', name: 'Stonebridge', src: source() }]), placeCardsGiven: { a: 'loc.open_markets' } } as GameState;
    const name = getUnifiedTemplateById('loc.open_markets')!.spellName;
    expect(selectHeldPlacesLine(state).places[0].hover).toContain(`It gave you ${name}.`);
  });

  it('adds nothing when the place gave no card', () => {
    const state = { ...makeState([{ id: 'a', name: 'Stonebridge', src: source() }]), placeCardsGiven: { a: '' } } as GameState;
    expect(selectHeldPlacesLine(state).places[0].hover).not.toContain('It gave you');
  });
});
