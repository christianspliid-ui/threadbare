/**
 * Model — how many held mortals does an age lose, and which lever moves it?
 *
 *   npm run model:loss-runs
 *   npm run model:loss-runs -- --set easeTicks=120 --set healPerWin=0.2
 *   npm run model:loss-runs -- --sweep easeTicks=30,60,90,120,180
 *
 * Twelve played ages hold 36 mortals, so one standard error is about 3 mortals: 15, 14 and
 * 12 of 36 cannot be told apart, and a played batch takes fifteen minutes. This walks the
 * same sums as `src/engine/lossWear.ts` (wear, the bar, the ending roll) over many
 * thousands of ages in a second. A mortal is asked stories at the played gaps and wins
 * them at the played rate for her season; a loss wears her and rolls for her ending.
 *
 * What it leaves out: who is asked which story, fights' blows to the bar, cards that wear. `MEASURED` holds the played numbers it must reproduce before a sweep is
 * believed; the first block of the output says whether it does.
 */
import {
  LOSS_WEAR_PER_LOSS, LOSS_WEAR_PER_GRAVE_LOSS, LOSS_WEAR_HEAL_PER_WIN, LOSS_WIN_RESTORES_QUINTESSENCE, LOSS_WEAR_EASE_PER_TICK,
  LOSS_WEAR_MAX, STORY_ENDING_BELOW_RATIO, STORY_ENDING_MAX_CHANCE, STORY_ENDING_FIRST_CHANCE_MULT,
  WHOLE_MORTAL_WEAR_BELOW, WHOLE_MORTALS_SURVIVE_A_LOSS,
} from '../src/engine/lossWear';
import { QUINTESSENCE_PASSIVE_REGEN } from '../src/types/quintessence';
import { QUINTESSENCE_RATIO_FLOOR } from '../src/data/nudge-constants';
import { MEETING_QUINTESSENCE_FLOOR } from '../src/data/meeting-nudge-constants';

/**
 * Played ages, standard player, twelve worlds on main at 31d2c05 (2026-12-31, once work scenes
 * are lifted towards the held-story floor): `tune:reading --play --stories`, seeds 42, 99, 7,
 * 1, 2, 3, 4, 5, 6, 8, 9, 10; 439 asked stories. Before the floor the others won 0.57, 0.56
 * and 0.52 from summer on (six ages, 232 stories) and 15 of 36 were lost.
 */
export const MEASURED = {
  /** Held mortals lost, of 36: story ends at ticks 63 to 311. */
  lost: 12,
  held: 36,
  /** Ages (of 12) that lost the First. */
  firstLost: 3,
  /** Ticks an age runs. */
  ageTicks: 331,
  /** Lost mortals whose story ended before tick 150: 3 of 12. */
  lostBefore150: 3 / 12,
  /** Ticks at which spring, summer and autumn end (medians). */
  seasonEnds: [84, 209, 290] as readonly number[],
  /** Asked stories won by season, spring to winter. The First's winter is four stories; autumn's rate stands in. */
  winBySeasonFirst: [0.82, 0.63, 0.64, 0.64] as readonly number[],
  winBySeasonOthers: [0.76, 0.66, 0.64, 0.74] as readonly number[],
  /** Lost stories that were grave (wear 0.3): 29 of 133. */
  graveShare: 29 / 133,
  /** Ticks between one mortal's asked stories, by tenths: stories come in clumps. */
  gapDeciles: [2, 5, 9, 14, 18, 23, 25, 29, 34, 41] as readonly number[],
  /** Tick of a mortal's first asked story (median). */
  firstStoryTick: 12,
} as const;

export interface Levers {
  wearPerLoss: number;
  healPerWin: number;
  winRestores: number;
  /** Ticks for one loss's wear to ease away by itself. */
  easeTicks: number;
  belowRatio: number;
  maxChance: number;
  firstMult: number;
  wholeBelow: number;
  /** Added to every season's win rate (0: as played). */
  winShift: number;
  /** Added to the win rate of the mortals who are not the First (0: as played). */
  othersShift: number;
  /** How far apart mortals' own win rates lie (0: all alike). Fitted, not measured. */
  winSpread: number;
  graveShare: number;
  graveWear: number;
  /** Every gap between stories is stretched by this (1: as played). */
  gapScale: number;
  ageTicks: number;
  mortals: number;
}

export const DEFAULT_LEVERS: Levers = {
  wearPerLoss: LOSS_WEAR_PER_LOSS,
  healPerWin: LOSS_WEAR_HEAL_PER_WIN,
  winRestores: LOSS_WIN_RESTORES_QUINTESSENCE,
  easeTicks: LOSS_WEAR_PER_LOSS / LOSS_WEAR_EASE_PER_TICK,
  belowRatio: STORY_ENDING_BELOW_RATIO,
  maxChance: STORY_ENDING_MAX_CHANCE,
  firstMult: STORY_ENDING_FIRST_CHANCE_MULT,
  wholeBelow: WHOLE_MORTALS_SURVIVE_A_LOSS ? WHOLE_MORTAL_WEAR_BELOW : 0,
  winShift: 0,
  othersShift: 0,
  winSpread: 0.08,
  graveShare: MEASURED.graveShare,
  graveWear: LOSS_WEAR_PER_GRAVE_LOSS,
  gapScale: 1,
  ageTicks: MEASURED.ageTicks,
  mortals: 3,
};

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LossRunResult {
  lostShare: number;
  firstLostShare: number;
  lostBefore150: number;
  /** Mean lost stories a mortal who lives the whole age carries through. */
  lossesSurvived: number;
  /** Share of ages that lose nobody, and that lose two or more. */
  agesNoneLost: number;
  agesTwoOrMore: number;
}

/** A gap between two of one mortal's stories, drawn from the played tenths. */
function gap(l: Levers, rand: () => number): number {
  const d = MEASURED.gapDeciles;
  const x = rand() * d.length, i = Math.min(d.length - 1, Math.floor(x));
  const hi = i + 1 < d.length ? d[i + 1] : d[i] * 1.6;
  return Math.max(1, Math.round((d[i] + (hi - d[i]) * (x - i)) * l.gapScale));
}

/** One mortal's age. Returns the tick her story ended, or null. */
function walk(l: Levers, isFirst: boolean, rand: () => number): { ended: number | null; losses: number } {
  const ease = l.wearPerLoss / l.easeTicks;
  const floor = isFirst ? MEETING_QUINTESSENCE_FLOOR : QUINTESSENCE_RATIO_FLOOR;
  // Who she is shifts her win rate a little, the same all age.
  const own = (rand() * 2 - 1) * l.winSpread * Math.sqrt(3);
  let wear = 0, q = 1, losses = 0;
  let last = 0;
  let next = Math.round(MEASURED.firstStoryTick * (0.5 + rand()));
  while (next <= l.ageTicks) {
    // Rest since the last story: wear eases, the bar refills to under the wear.
    for (let t = last; t < next; t++) {
      wear = Math.max(0, wear - ease);
      if (q < 1 - wear) q = Math.min(1 - wear, q + QUINTESSENCE_PASSIVE_REGEN);
    }
    last = next;
    const season = MEASURED.seasonEnds.filter(end => next >= end).length;
    const base = (isFirst ? MEASURED.winBySeasonFirst : MEASURED.winBySeasonOthers)[season];
    const p = Math.max(0.05, Math.min(0.98, base + own + l.winShift + (isFirst ? 0 : l.othersShift)));
    if (rand() < p) {
      wear = Math.max(0, wear - l.healPerWin);
      q = Math.max(q, Math.min(1 - wear, q + l.winRestores));
    } else {
      const step = rand() < l.graveShare ? l.graveWear : l.wearPerLoss;
      const wearBefore = wear, ratioBefore = q;
      wear = Math.min(LOSS_WEAR_MAX, wear + step);
      q = Math.max(floor, Math.min(q - step, 1 - wear));
      const whole = wearBefore < l.wholeBelow && ratioBefore >= l.belowRatio;
      const chance = whole || q >= l.belowRatio ? 0 : l.maxChance * (1 - q / l.belowRatio) * (isFirst ? l.firstMult : 1);
      if (rand() < chance) return { ended: next, losses };
      losses++;
    }
    next += gap(l, rand);
  }
  return { ended: null, losses };
}

export function runLossRuns(levers: Partial<Levers> = {}, ages = 40000, seed = 1): LossRunResult {
  const l = { ...DEFAULT_LEVERS, ...levers };
  const rand = rng(seed);
  let lost = 0, firstLost = 0, before150 = 0, lived = 0, livedLosses = 0, none = 0, twoPlus = 0;
  for (let a = 0; a < ages; a++) {
    let inAge = 0;
    for (let m = 0; m < l.mortals; m++) {
      const r = walk(l, m === 0, rand);
      if (r.ended !== null) {
        lost++; inAge++;
        if (m === 0) firstLost++;
        if (r.ended < 150) before150++;
      } else { lived++; livedLosses += r.losses; }
    }
    if (inAge === 0) none++;
    if (inAge >= 2) twoPlus++;
  }
  return {
    lostShare: lost / (ages * l.mortals),
    firstLostShare: firstLost / ages,
    lostBefore150: lost > 0 ? before150 / lost : 0,
    lossesSurvived: lived > 0 ? livedLosses / lived : 0,
    agesNoneLost: none / ages,
    agesTwoOrMore: twoPlus / ages,
  };
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(4);
function row(label: string, r: LossRunResult): string {
  return `${label.padEnd(34)} lost ${pct(r.lostShare)}  First ${pct(r.firstLostShare)}  before day 13 ${pct(r.lostBefore150)}  ages none ${pct(r.agesNoneLost)}  two+ ${pct(r.agesTwoOrMore)}  losses lived through ${r.lossesSurvived.toFixed(1)}`;
}

function main(): void {
  const argv = process.argv.slice(2);
  const sets: Partial<Levers> = {};
  const sweeps: [keyof Levers, number[]][] = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--set' && argv[i + 1]) {
      const [k, v] = argv[++i].split('=');
      if (k in DEFAULT_LEVERS) (sets as Record<string, number>)[k] = Number(v);
    } else if (argv[i] === '--sweep' && argv[i + 1]) {
      const [k, v] = argv[++i].split('=');
      if (k in DEFAULT_LEVERS) sweeps.push([k as keyof Levers, v.split(',').map(Number)]);
    }
  }
  const base = runLossRuns();
  console.log(`Played, twelve ages (one standard error is 8 points):\n${''.padEnd(34)} lost ${pct(MEASURED.lost / MEASURED.held)}  First ${pct(MEASURED.firstLost / 12)}  before day 13 ${pct(MEASURED.lostBefore150)}`);
  console.log(row('Model, the code as it stands:', base));
  const gap = Math.abs(base.lostShare - MEASURED.lost / MEASURED.held);
  console.log(gap <= 0.08 ? 'The model reproduces the played share (within one standard error of 36 mortals).' : 'The model does NOT reproduce the played share: do not trust a sweep.');
  console.log('Target: a quarter to a third lost (Christian, 2026-12-13).\n');
  if (Object.keys(sets).length > 0) console.log(row(`With ${JSON.stringify(sets)}:`, runLossRuns(sets)));
  const defaultSweeps: [keyof Levers, number[]][] = [
    ['othersShift', [-0.1, -0.05, 0, 0.05, 0.1]],
    ['winShift', [-0.05, 0, 0.05, 0.1]],
    ['easeTicks', [30, 45, 60, 90, 120]],
    ['healPerWin', [0.05, 0.1, 0.15, 0.2]],
    ['maxChance', [0.5, 0.65, 0.8, 1]],
    ['belowRatio', [0.6, 0.7, 0.8]],
    ['wearPerLoss', [0.12, 0.15, 0.2]],
    ['graveShare', [0, 0.22, 0.35]],
    ['gapScale', [0.8, 1, 1.25, 1.5]],
  ];
  for (const [k, values] of sweeps.length > 0 ? sweeps : defaultSweeps) {
    console.log(`${k} (now ${Number(DEFAULT_LEVERS[k]).toFixed(3).replace(/\.?0+$/, '')})`);
    for (const v of values) console.log(row(`  ${k} = ${v}`, runLossRuns({ ...sets, [k]: v })));
  }
}

if (process.argv[1] && /loss-run-model/.test(process.argv[1])) main();
