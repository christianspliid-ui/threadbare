// Census — which scene steps still play out without the player?
// A step "rolls" when its difficulty is above 0; it "offers a move" when it authors
// nudges or a dealt hand (`stepOffersPlayerMove`). A rolling step with no move plays
// out unseen (`SKIP_STEPS_WITHOUT_PLAYER_MOVE`). Lists every encounter-shaped template
// reachable through `getAnyEncounterById`, with each such step, branches followed into
// every variant. Usage: npm run census:unseen-steps [-- --all]
import { UNIFIED_ACTION_TEMPLATES, LOCATION_BRANCHING_ENCOUNTER_TEMPLATES, isEncounterShapedTemplate } from '../src/data/unified-action-templates';
import { ENCOUNTER_TEMPLATES, getAnyEncounterById } from '../src/data/encounter-content';
import { ALL_SOCIAL_TEMPLATES } from '../src/data/social-encounter-content';
import { FACTION_ENCOUNTER_TEMPLATES, FACTION_LIFECYCLE_TEMPLATES } from '../src/data/faction-encounter-content';
import { MERCENARY_ENCOUNTER_TEMPLATES, MERCENARY_SENIOR_TEMPLATES, MERCENARY_ELITE_TEMPLATES, MERCENARY_SOCIAL_TEMPLATES } from '../src/data/mercenary-encounter-content';
import { ARMY_ENCOUNTER_TEMPLATES } from '../src/data/army-encounter-content';
import { MONSTER_ENCOUNTER_TEMPLATES } from '../src/data/monster-encounter-content';
import { FIGHT_ENCOUNTER_TEMPLATES } from '../src/data/fights/fight-templates';
import { BORDERLAND_ENCOUNTER_TEMPLATES } from '../src/data/borderland-encounter-content';
import type { ActionStep, ActionStepBranch, UnifiedActionTemplate } from '../src/types/unifiedAction';

const all = process.argv.includes('--all');
const ids = new Set<string>();
for (const list of [UNIFIED_ACTION_TEMPLATES, LOCATION_BRANCHING_ENCOUNTER_TEMPLATES, ENCOUNTER_TEMPLATES, ALL_SOCIAL_TEMPLATES,
  FACTION_ENCOUNTER_TEMPLATES, FACTION_LIFECYCLE_TEMPLATES, MERCENARY_ENCOUNTER_TEMPLATES, MERCENARY_SENIOR_TEMPLATES,
  MERCENARY_ELITE_TEMPLATES, MERCENARY_SOCIAL_TEMPLATES, ARMY_ENCOUNTER_TEMPLATES, MONSTER_ENCOUNTER_TEMPLATES,
  FIGHT_ENCOUNTER_TEMPLATES, BORDERLAND_ENCOUNTER_TEMPLATES] as readonly (readonly UnifiedActionTemplate[])[]) {
  for (const t of list) ids.add(t.id);
}
const isBranch = (s: ActionStep | ActionStepBranch): s is ActionStepBranch =>
  (s as ActionStepBranch).variants !== undefined && (s as ActionStepBranch).fallback !== undefined;
const offers = (s: ActionStep) => (s.nudges?.length ?? 0) > 0 || s.deal !== undefined;
const rolls = (s: ActionStep) => (s.difficulty ?? 0) > 0;

let scenes = 0, withUnseen = 0, noMoveAtAll = 0, lastUnseen = 0, unseenSteps = 0;
const rows: string[] = [];
for (const id of [...ids].sort()) {
  const t = getAnyEncounterById(id) ?? UNIFIED_ACTION_TEMPLATES.find((x) => x.id === id);
  if (!t || t.routine === true || !isEncounterShapedTemplate(t)) continue;
  const steps = t.steps ?? [];
  if (steps.length === 0) continue;
  scenes += 1;
  const flat = steps.map((s) => (isBranch(s) ? [...Object.values(s.variants), s.fallback] : [s]));
  const anyMove = flat.some((vs) => vs.some(offers));
  if (!anyMove) { noMoveAtAll += 1; continue; }
  const bad: string[] = [];
  flat.forEach((vs, i) => {
    const n = vs.filter((v) => rolls(v) && !offers(v)).length;
    if (n > 0) { bad.push(`${i + 1}${vs.length > 1 ? `(${n}/${vs.length})` : ''}`); unseenSteps += 1; }
  });
  if (bad.length === 0) continue;
  withUnseen += 1;
  if (bad.some((b) => b.startsWith(`${steps.length}`))) lastUnseen += 1;
  rows.push(`${t.id.padEnd(48)} ${String(steps.length).padStart(2)} steps · unseen: ${bad.join(', ')}  ${t.name ?? ''}`);
}
console.log(`${scenes} scenes · ${noMoveAtAll} offer no move at all · ${withUnseen} offer a move but still play ${unseenSteps} rolling steps unseen (${lastUnseen} of them the last step)`);
if (all || rows.length <= 60) console.log(rows.join('\n')); else console.log(rows.slice(0, 60).join('\n') + `\n… ${rows.length - 60} more (--all)`);
