/**
 * The economy model: one standard game, day by day (2026-12-22).
 *
 *   npm run model:economy                       the standard, middle-of-the-road game
 *   npm run model:economy -- --policy alone     one mortal, one card a step, no places
 *   npm run model:economy -- --policy three     three mortals from day 0, one card, five places, defended
 *   npm run model:economy -- --json             the days as JSON (for the dashboards and the doc)
 *   npm run model:economy -- --set cardsPerStep=2 --set places=0   change one policy lever
 *
 * Christian, 2026-12-22: "instead of asking me if it feels right or sounds right, actually
 * model it right ... what would be like a cookie cutter progression, middle of the road,
 * you know, not a rush, not a super boom strategy ... without that, we don't really
 * understand the economy".
 *
 * It is a stock-and-flow model, not the engine. Everything the code fixes is imported from
 * the code (income terms, thread tiers and upkeep, what a place pays and costs, pool caps),
 * so a retune moves the model. What the code cannot tell (how many story steps a mortal
 * brings a day, what a hand asks, how fast the Doom really fills, how often a rival goes
 * for a place) is in MEASURED, each number with the simulated games it came from
 * (`npm run tune:reading -- --play --economy`). `--policy alone` and `--policy three` replay
 * the two policies those games were played with, so the model can be checked against them.
 * Last check, 2026-12-22, the one-year age (three mortals, five places), at the First's Return
 * on day 25: 63 story steps against 65 played (seed 42); income 695 against 716; card spend 353
 * against 402; pools 62% full against 56%. A won age now runs a short winter past that.
 *
 * Limits, said plainly: essence is one pool here (the game has eight, each with its own
 * cap, and a card is paid from one or two of them); a step is an average step; nobody dies.
 */
import {
  BASE_ESSENCE_PER_TICK,
  ESSENCE_PER_SEAT,
  BASE_MAX_ESSENCE,
  MAX_ESSENCE_PER_THREAD,
  TIER_PROMOTION_THRESHOLDS,
  threadUpkeepCosts,
} from '../src/data/influence-content';
import { ESSENCE_PER_THREAD_BY_TIER } from '../src/data/dominion-content';
import {
  BASE_SOURCE_INCOME,
  SOURCE_FLOWERING_MULTIPLIER,
  SOURCE_DR_BASE,
  SANCTITY_FLOWERING_THRESHOLD,
  SANCTITY_BUILD_PER_ACTION,
  sourceUpkeepCosts,
} from '../src/data/essence-sources';
import { TICKS_PER_DAY } from '../src/data/attention-constants';
import { DEFAULT_DOOM_TICKS } from '../src/data/game-config';
import { WON_AGE_WINTER_ENDS_AT_DOOM } from '../src/engine/ageCloses';
import { GODS_CIRCLE_RADIUS_BY_RUNG, GODS_CIRCLE_PLACES_FOR_RADIUS } from '../src/engine/godsCircle';

type Tier = 0 | 1 | 2 | 3 | 4;
/** Pools the god holds (one a sphere; the ledger of a played game lists twelve). */
const SPHERES = 12;

/**
 * What only played games can tell. Six full simulated games, 2026-12-22, main fd1fc9b:
 * seeds 42, 99, 7 with the First alone (`--bound 0 --cards 1`) and with three mortals and
 * five defended places (`--bound 2 --cards 1 --claim 5 --defend`), each run to the Doom.
 */
export const MEASURED = {
  /**
   * Doom ticks that failures push for every tick played, beside the clock's own one a tick. Nine
   * games on a 450 clock (seeds 42, 99, 7, 1, 2, 3, three mortals, 2026-12-22): 0.25 to 0.33. So the
   * Doom is full at DEFAULT_DOOM_TICKS / 1.28. (The first reading here said tick 520 on a 1080 clock;
   * that was the test player taking the Bargain, which then doubled the Doom's rate, twice a game.)
   */
  doomFedPerTick: 0.28,
  /**
   * Story steps a day once the god holds two mortals or more. Since the chapter clock
   * (`data/loop-shape.ts`, 2026-12-22) the stops no longer go with the number held: six games with
   * three mortals and two with four gave 2.0 to 2.3 a day from summer on (22 to 27 steps in a
   * summer of 10.7 days). Before it each mortal brought about one a day.
   */
  stepsPerDayShared: 2.15,
  /** The First alone: 13, 8 and 6 steps in a seven-day spring (she walks to her stories). */
  stepsPerDayAlone: 1.25,
  /** Essence all priced cards in one hand cost together. 15,400 essence asked over 598 steps. */
  handAskPerStep: 25.8,
  /** Priced cards in a hand. 2,370 over 598 steps. */
  pricedCardsPerStep: 3.9,
  /** What the first priced card of a hand costs (the one-card player's spend a step). 1,900 over 340 steps. */
  firstCardPrice: 5.6,
  /** Essence in all pools at the start: 128 of 540 alone (seed 42), unevenly spread (2 to 32 a pool). */
  startEssence: 128,
  /** Share of income lost because one pool is full while the others are not, at full pools; scales with fill. Seed 42 alone: 18 of 358 lost by tick 300 at 56% full. */
  spillShareAtFull: 0.09,
  /** Threads the god holds that are not mortals (the seat's), which widen the pools. Cap alone is 45 a sphere. */
  otherThreads: 1,
  /** Thread income the god has beside its mortals. Alone the ledger reads 0.25 at the bond, a tier-1 mortal gives 0.15. */
  otherThreadYield: 0.1,
  /** What five places in flower really paid over the code's bare sum (2.69 a tick): 2.89 and 2.77. The Dominion band of the place lifts it a little. */
  placePayRealised: 1.05,
  /** Tendings a place in flower still needs, per day held (sanctity slips): 28 tendings on five places where 15 bring them to flower. */
  retendsPerPlaceDay: 0.09,
  /** A rival's move on one claimed place, per day held. Seed 42: 10 answers over about 150 place-days; seed 7: 2 over about 150. */
  contestsPerPlaceDay: 0.04,
  /** Day the Legend win path (24 stories) was complete, twelve worlds on 2026-12-31: day 18 to 26 in 9 of 12, never in 3. The age itself is won about day 20 (Apotheosis is as often first). */
  legendWonAtDay: 21,
  /** Tick each rung opened with PROGRESSION_RUNG_MARKS [0, 3, 5, 6]: 37, 71, 133, 196 to 201 in nine games. Marks come by the clock, the same in every world. */
  rungAtTick: [0, 37, 71, 133, 197] as readonly number[],
} as const;

/** Prices the player pays on the map. From the cards' own `essenceCost`. */
const PRICE = { claim: 5, tend: 3, defend: 4, bindPerMortalHeld: 10 } as const;

export interface Policy {
  name: string;
  /** Day each mortal is bound; the First is day 0. */
  bindDays: number[];
  /** Priced cards played on an average story step. */
  cardsPerStep: number;
  /** Places claimed in the game, and the days between two claims, from `firstClaimDay`. */
  places: number;
  firstClaimDay: number;
  daysBetweenClaims: number;
  /** Whether the player tends each place into flower and answers each rival move. */
  tend: boolean;
  defend: boolean;
  /** Days a held mortal is lost (the one bound last goes). Christian's target is one in three or four. */
  lostDays: number[];
  /**
   * How the age ends. `return`: the Mandate is won, so the age closes a short winter after the
   * First's Return (Doom 80%, then on to `WON_AGE_WINTER_ENDS_AT_DOOM`, `ageCloses.ts`). `doom`:
   * not won, so it runs until the Doom is full.
   */
  ends: 'return' | 'doom';
}

/** The tick the Doom is full, and the tick this policy's age closes. */
export function doomFullAtTick(): number {
  return DEFAULT_DOOM_TICKS / (1 + MEASURED.doomFedPerTick);
}
export function ageClosesAtTick(policy: Pick<Policy, 'ends'>): number {
  return doomFullAtTick() * (policy.ends === 'return' ? WON_AGE_WINTER_ENDS_AT_DOOM : 1);
}

export const POLICIES: Record<string, Policy> = {
  /** Middle of the road: a second mortal when the first offer comes (day 4), a third at the next (day 8); one card on a step and a second on every other; four places, kept; one mortal of three lost. */
  standard: { name: 'standard', bindDays: [0, 4, 8], cardsPerStep: 1.5, places: 4, firstClaimDay: 4, daysBetweenClaims: 5, tend: true, defend: true, lostDays: [], ends: 'return' },
  /** The first simulated policy: the First alone, one card a step, no places. */
  alone: { name: 'alone', bindDays: [0], cardsPerStep: 1, places: 0, firstClaimDay: 0, daysBetweenClaims: 0, tend: false, defend: false, lostDays: [], ends: 'doom' },
  /** The second simulated policy: three mortals from the start, one card a step, a claim every five days, tended and defended. */
  three: { name: 'three', bindDays: [0, 0, 0], cardsPerStep: 1, places: 5, firstClaimDay: 2.5, daysBetweenClaims: 5, tend: true, defend: true, lostDays: [13], ends: 'return' },
  /** Holds back: one mortal more, one card a step, no map play. */
  frugal: { name: 'frugal', bindDays: [0, 4], cardsPerStep: 1, places: 0, firstClaimDay: 0, daysBetweenClaims: 0, tend: false, defend: false, lostDays: [], ends: 'doom' },
  /** Spends on everything: every offer taken, two cards a step, a place every three days. */
  greedy: { name: 'greedy', bindDays: [0, 4, 8, 12], cardsPerStep: 2.5, places: 8, firstClaimDay: 3, daysBetweenClaims: 3, tend: true, defend: true, lostDays: [14, 20], ends: 'return' },
};

export interface Day {
  day: number;
  mortals: number;
  places: number;
  inFlower: number;
  /** Essence a day. */
  incomeBase: number;
  incomeThreads: number;
  incomePlaces: number;
  upkeepThreads: number;
  upkeepPlaces: number;
  net: number;
  /** Essence a day. */
  steps: number;
  handAsk: number;
  spendCards: number;
  spendMap: number;
  spendBind: number;
  /** What the player wanted to spend on cards and could not. */
  unmet: number;
  /** Income that found every pool full. */
  overflow: number;
  essence: number;
  cap: number;
  fill: number;
  doom: number;
  rung: number;
  circle: number;
}

function tierAfter(ticksHeld: number): Tier {
  let tier: Tier = 1;
  // Each threshold is the time spent at the tier below, so they add up.
  let need = 0;
  for (const t of [2, 3, 4] as const) { need += TIER_PROMOTION_THRESHOLDS[t]; if (ticksHeld >= need) tier = t; }
  return tier;
}

/** Cost of the n-th and dearer cards a player adds: the first is the cheapest useful one, the rest the hand's average. */
function cardSpendPerStep(cardsPerStep: number): number {
  const rest = (MEASURED.handAskPerStep - MEASURED.firstCardPrice) / (MEASURED.pricedCardsPerStep - 1);
  const n = Math.min(cardsPerStep, MEASURED.pricedCardsPerStep);
  return n <= 1 ? n * MEASURED.firstCardPrice : MEASURED.firstCardPrice + (n - 1) * rest;
}

export function runModel(policy: Policy): Day[] {
  const days: Day[] = [];
  const lastDay = Math.ceil(ageClosesAtTick(policy) / TICKS_PER_DAY);
  let essence: number = MEASURED.startEssence;
  /** Sanctity of each claimed place, in the order claimed. */
  const sanctity: number[] = [];
  const claimDay: number[] = [];
  const kind = BASE_SOURCE_INCOME.shrine;

  for (let day = 0; day < lastDay; day += 1) {
    const tick = day * TICKS_PER_DAY;
    const lost = policy.lostDays.filter(d => d <= day).length;
    const boundAll = policy.bindDays.filter(d => d <= day);
    const bound = boundAll.slice(0, Math.max(1, boundAll.length - lost));
    const tiers = bound.map(d => tierAfter((day - d) * TICKS_PER_DAY));

    // ── Income a tick, as `computeEssenceIncomeBreakdown` adds it up ──
    const base = BASE_ESSENCE_PER_TICK + ESSENCE_PER_SEAT;
    const threads = tiers.reduce((s: number, t) => s + ESSENCE_PER_THREAD_BY_TIER[t], 0) + MEASURED.otherThreadYield;
    // Places pay richest first, each further one a share less (SOURCE_DR_BASE; the played
    // games claimed in one sphere), times the share of that pay the played games really saw.
    const pays = sanctity
      .map(s => kind * (s >= SANCTITY_FLOWERING_THRESHOLD ? SOURCE_FLOWERING_MULTIPLIER : 1))
      .sort((a, b) => b - a);
    const placesPay = pays.reduce((s, p, i) => s + p * Math.pow(SOURCE_DR_BASE, i), 0) * MEASURED.placePayRealised;
    const upThreads = threadUpkeepCosts(tiers).reduce((s, c) => s + c, 0);
    const upPlaces = sourceUpkeepCosts(sanctity.length).reduce((s, c) => s + c, 0);
    const netTick = base + threads + placesPay - upThreads - upPlaces;

    const cap = (BASE_MAX_ESSENCE + MAX_ESSENCE_PER_THREAD * (bound.length + MEASURED.otherThreads)) * SPHERES;
    const spill = Math.max(0, netTick) * TICKS_PER_DAY * MEASURED.spillShareAtFull * Math.min(1, essence / cap);
    let e = essence + netTick * TICKS_PER_DAY - spill;
    const overflow = spill + Math.max(0, e - cap);
    e = Math.min(e, cap);

    // ── Spending. The map and a binding come first: they are the chapter's one decision. ──
    let spendBind = 0;
    policy.bindDays.forEach((d, i) => {
      if (i > 0 && d === day && d > 0) spendBind += PRICE.bindPerMortalHeld * i;
    });
    let spendMap = 0;
    const wantClaim = policy.places > sanctity.length
      && day >= policy.firstClaimDay
      && (claimDay.length === 0 || day - claimDay[claimDay.length - 1] >= policy.daysBetweenClaims);
    if (wantClaim && e - spendBind >= PRICE.claim) {
      sanctity.push(SANCTITY_BUILD_PER_ACTION);
      claimDay.push(day);
      spendMap += PRICE.claim;
    }
    if (policy.tend) {
      // One tending a place every two and a half days (the simulated player tends every 30 ticks).
      sanctity.forEach((s, i) => {
        const since = day - claimDay[i];
        if (s < SANCTITY_FLOWERING_THRESHOLD && since > 0 && since % 2.5 < 1 && e - spendBind - spendMap >= PRICE.tend) {
          sanctity[i] = s + SANCTITY_BUILD_PER_ACTION;
          spendMap += PRICE.tend;
        }
      });
    }
    if (policy.tend) spendMap += sanctity.filter(x => x >= SANCTITY_FLOWERING_THRESHOLD).length * MEASURED.retendsPerPlaceDay * PRICE.tend;
    if (policy.defend) spendMap += sanctity.length * MEASURED.contestsPerPlaceDay * PRICE.defend;
    e -= spendBind + spendMap;

    const steps = bound.length === 1 ? MEASURED.stepsPerDayAlone : MEASURED.stepsPerDayShared;
    const wantCards = steps * cardSpendPerStep(policy.cardsPerStep);
    const spendCards = Math.max(0, Math.min(wantCards, e));
    e -= spendCards;

    let rung = 0;
    MEASURED.rungAtTick.forEach((t, r) => { if (tick >= t) rung = r; });
    let circle = GODS_CIRCLE_RADIUS_BY_RUNG[rung] ?? 1;
    // Held places fill the ceiling: the seat and what mortals hold count too, about one a mortal.
    const held = sanctity.length + 1 + (bound.length - 1);
    while (circle > 1 && held < (GODS_CIRCLE_PLACES_FOR_RADIUS[circle] ?? 0)) circle -= 1;

    days.push({
      day, mortals: bound.length, places: sanctity.length,
      inFlower: sanctity.filter(s => s >= SANCTITY_FLOWERING_THRESHOLD).length,
      incomeBase: base * TICKS_PER_DAY, incomeThreads: threads * TICKS_PER_DAY, incomePlaces: placesPay * TICKS_PER_DAY,
      upkeepThreads: upThreads * TICKS_PER_DAY, upkeepPlaces: upPlaces * TICKS_PER_DAY, net: netTick * TICKS_PER_DAY,
      steps, handAsk: steps * MEASURED.handAskPerStep, spendCards, spendMap, spendBind,
      unmet: wantCards - spendCards, overflow,
      essence: e, cap, fill: e / cap,
      doom: Math.min(1, (tick + TICKS_PER_DAY) / doomFullAtTick()), rung, circle,
    });
    essence = e;
  }
  return days;
}

export interface Summary {
  policy: string;
  days: number;
  ticks: number;
  steps: number;
  income: number;
  handAsked: number;
  spentCards: number;
  spentMap: number;
  spentBind: number;
  unmet: number;
  overflow: number;
  endFill: number;
  /** Share of everything the hands asked that the game's whole income could buy. */
  incomeOverAsk: number;
  /** Share of all priced cards offered that this player bought. */
  cardsBoughtShare: number;
  placesNetPerDayAtEnd: number;
}

export function summarise(policy: Policy, days: Day[]): Summary {
  const sum = (f: (d: Day) => number) => days.reduce((s, d) => s + f(d), 0);
  const last = days[days.length - 1];
  return {
    policy: policy.name, days: days.length, ticks: days.length * TICKS_PER_DAY,
    steps: sum(d => d.steps), income: sum(d => d.net), handAsked: sum(d => d.handAsk),
    spentCards: sum(d => d.spendCards), spentMap: sum(d => d.spendMap), spentBind: sum(d => d.spendBind),
    unmet: sum(d => d.unmet), overflow: sum(d => d.overflow), endFill: last.fill,
    incomeOverAsk: sum(d => d.net) / Math.max(1, sum(d => d.handAsk)),
    cardsBoughtShare: sum(d => d.spendCards) / Math.max(1, sum(d => d.handAsk)),
    placesNetPerDayAtEnd: last.incomePlaces - last.upkeepPlaces,
  };
}

// ─── Command line ───────────────────────────────────────────────────

function main(): void {
  const argv = process.argv.slice(2);
  const arg = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const base = POLICIES[arg('--policy') ?? 'standard'];
  if (!base) { console.error(`unknown policy; one of ${Object.keys(POLICIES).join(', ')}`); process.exit(1); }
  const policy: Policy = { ...base, bindDays: [...base.bindDays] };
  argv.forEach((a, i) => {
    if (a !== '--set') return;
    const [k, v] = String(argv[i + 1] ?? '').split('=');
    if (k === 'bindDays' || k === 'lostDays') (policy as any)[k] = v ? v.split(',').map(Number) : [];
    else if (k === 'tend' || k === 'defend') (policy as any)[k] = v === 'true';
    else if (k === 'ends') policy.ends = v === 'doom' ? 'doom' : 'return';
    else if (k in policy) (policy as any)[k] = Number(v);
  });
  const days = runModel(policy);
  const s = summarise(policy, days);
  if (argv.includes('--json')) { console.log(JSON.stringify({ policy, measured: MEASURED, summary: s, days })); return; }

  const n = (x: number, d = 0) => x.toFixed(d).padStart(6);
  console.log(`\nThe ${policy.name} game: ${s.days} days (${s.ticks} ticks). A year is 30 days. The Doom clock is set to ${DEFAULT_DOOM_TICKS} and is full on day ${(doomFullAtTick() / TICKS_PER_DAY).toFixed(0)}; ${policy.ends === 'return' ? "this game is won, so it closes a short winter after the First's Return" : 'this game is not won, so it runs until the Doom is full'}.`);
  console.log(`mortals bound on days ${policy.bindDays.join(', ')}; ${policy.cardsPerStep} priced cards a step; ${policy.places} places${policy.defend ? ', tended and defended' : ''}.\n`);
  console.log('days    mortals places  income/day (base thr place −upkeep = net)   steps  hand asks  cards   map  bind  unmet  pools  rung circle');
  const band = 5;
  for (let from = 0; from < days.length; from += band) {
    const part = days.slice(from, from + band);
    const avg = (f: (d: Day) => number) => part.reduce((x, d) => x + f(d), 0) / part.length;
    const tot = (f: (d: Day) => number) => part.reduce((x, d) => x + f(d), 0);
    const last = part[part.length - 1];
    console.log(
      `${String(from).padStart(2)}-${String(from + part.length - 1).padEnd(3)} ${n(last.mortals)} ${n(last.places)}   `
      + `${n(avg(d => d.incomeBase))}${n(avg(d => d.incomeThreads), 1)}${n(avg(d => d.incomePlaces), 1)}${n(-avg(d => d.upkeepThreads + d.upkeepPlaces), 1)}${n(avg(d => d.net), 1)}      `
      + `${n(tot(d => d.steps))} ${n(tot(d => d.handAsk))}   ${n(tot(d => d.spendCards))}${n(tot(d => d.spendMap))}${n(tot(d => d.spendBind))}${n(tot(d => d.unmet))} ${n(last.fill * 100)}%${n(last.rung)}${n(last.circle)}`,
    );
  }
  console.log(`\nWhole game: ${s.steps.toFixed(0)} story steps. Income ${s.income.toFixed(0)}, hands asked ${s.handAsked.toFixed(0)}.`);
  console.log(`Spent ${s.spentCards.toFixed(0)} on cards (${(s.cardsBoughtShare * 100).toFixed(0)}% of what was offered), ${s.spentMap.toFixed(0)} on the map, ${s.spentBind.toFixed(0)} on bindings.`);
  console.log(`Wanted and could not pay: ${s.unmet.toFixed(0)}. Lost to full pools: ${s.overflow.toFixed(0)}. Pools at the end: ${(s.endFill * 100).toFixed(0)}% full.`);
  console.log(`The game's whole income buys ${(s.incomeOverAsk * 100).toFixed(0)}% of every card offered. Places at the end: ${s.placesNetPerDayAtEnd.toFixed(1)} a day after upkeep.\n`);
}

if (process.argv[1] && /economy-model\.(ts|mjs)$/.test(process.argv[1])) main();
