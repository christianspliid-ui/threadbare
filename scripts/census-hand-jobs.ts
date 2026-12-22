/**
 * Hand census: how many of the cards in a dealt scene hand do the same job.
 *
 * Every registry step that deals a hand, dealt to a fresh god of each hunger with two
 * sphere pairs (24 gods). Prints how many cards a hand holds, how many different jobs
 * (`cardJob`), and how many cards are a plain odds push. Run: `npm run census:hands`.
 */
import {
  CACHE_REGISTERED_REGIONAL_TEMPLATES,
  LOCATION_BRANCHING_ENCOUNTER_TEMPLATES,
  UNIFIED_ACTION_TEMPLATES,
} from '../src/data/unified-action-templates';
import { buildRepertoire } from '../src/engine/nudgeCardRepertoire';
import { composeDealtStep } from '../src/engine/encounters/dealHand';
import { cardJob } from '../src/engine/encounters/cardJob';
import { HUNGER_IDS } from '../src/types/hunger';
import { SPHERE_NAMES } from '../src/types';
import type { ActionStep } from '../src/types/unifiedAction';

const seen = new Set<string>();
const templates = [...UNIFIED_ACTION_TEMPLATES, ...LOCATION_BRANCHING_ENCOUNTER_TEMPLATES, ...CACHE_REGISTERED_REGIONAL_TEMPLATES]
  .filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
const steps: { name: string; step: ActionStep }[] = [];
for (const t of templates) {
  for (const raw of t.steps ?? []) {
    const s = raw as ActionStep & { variants?: Record<string, ActionStep>; fallback?: ActionStep };
    if (s?.deal || s?.nudges?.length) steps.push({ name: t.name, step: s });
    for (const v of Object.values(s?.variants ?? {})) if (v?.deal || v?.nudges?.length) steps.push({ name: t.name, step: v });
  }
}

let hands = 0, cards = 0, jobs = 0, plain = 0, handsWithRepeat = 0, samePrice = 0;
const repeatByJob = new Map<string, number>();
const sizeHist = new Map<number, number>();
const example: string[] = [];
HUNGER_IDS.forEach((hunger, h) => {
  for (const offset of [1, 5]) {
    const primary = SPHERE_NAMES[h % SPHERE_NAMES.length];
    const secondary = SPHERE_NAMES[(h + offset) % SPHERE_NAMES.length];
    const repertoire = buildRepertoire({ primary, secondary, hunger, unlockedActionIds: new Set() });
    for (const { name, step } of steps) {
      const hand = composeDealtStep(step, repertoire, { primarySphere: primary, secondarySphere: secondary, tags: step.deal?.tags }).step.nudges ?? [];
      if (hand.length === 0) continue;
      // A card that leans the mortal toward an answer is its own job, one per direction;
      // so is a card only some mortals or moments can use (see isPlainOddsCard).
      const js = hand.map((n: any) => {
        const job: string = cardJob(n);
        if (job !== 'odds') return job;
        if (n.poleLean) return `lean:${JSON.stringify(n.poleLean)}`;
        if (n.requiredTrait || n.requiredUnlock || n.requiresGroup || n.requiresFavor) return `gated:${n.id}`;
        return job;
      });
      const counts = new Map<string, number>();
      js.forEach((j) => counts.set(j, (counts.get(j) ?? 0) + 1));
      hands++; cards += hand.length; jobs += counts.size;
      plain += counts.get('odds') ?? 0;
      sizeHist.set(hand.length, (sizeHist.get(hand.length) ?? 0) + 1);
      let repeat = false;
      for (const [j, c] of counts) if (c > 1) { repeat = true; repeatByJob.set(j, (repeatByJob.get(j) ?? 0) + 1); }
      if (repeat) handsWithRepeat++;
      const prices = new Map<number, number>();
      hand.forEach((n) => prices.set(n.essenceCost, (prices.get(n.essenceCost) ?? 0) + 1));
      samePrice += Math.max(...prices.values()) / hand.length;
      if (repeat && example.length < 6 && hands % 97 === 0) example.push(`${name} (${primary}/${secondary}): ` + hand.map((n, i) => `${n.name}[${js[i]} ${n.essenceCost} +${n.forecastDelta}]`).join(', '));
    }
  }
});
const pct = (n: number) => `${Math.round(n * 100)}%`;
console.log(JSON.stringify({
  dealingSteps: steps.length, hands,
  cardsPerHand: +(cards / hands).toFixed(2),
  jobsPerHand: +(jobs / hands).toFixed(2),
  plainOddsCardsPerHand: +(plain / hands).toFixed(2),
  handsWithARepeatedJob: pct(handsWithRepeat / hands),
  shareOfHandAtItsCommonestPrice: pct(samePrice / hands),
  repeatByJob: Object.fromEntries([...repeatByJob].sort((a, b) => b[1] - a[1])),
  handSizes: Object.fromEntries([...sizeHist].sort((a, b) => a[0] - b[0])),
}, null, 1));
example.forEach((e) => console.log(e));
