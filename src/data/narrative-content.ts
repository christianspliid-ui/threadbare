/**
 * Narrative Content Package — All data-driven content for the narrative prose engine.
 *
 * ═══════════════════════════════════════════════════════════════════
 * CONTENT MANAGER: This is the file you edit to change sphere vocabulary,
 * template prose, and personality flavors.
 * ═══════════════════════════════════════════════════════════════════
 *
 * Sections:
 * 1. SPHERE_VOCABULARY — adjectives, verbs, nouns for all 12 Spheres (Foundation + Creation)
 * 2. ROUTINE_TEMPLATES — 23 event-type templates for Tier 1 prose (80+ templates total)
 * 3. NOTABLE_TEMPLATES — 23 event-type templates for Tier 2 prose with personality
 * 4. LIFECYCLE_TEMPLATES — 3 lifecycle events with 11 templates total
 * 5. VALUE_FLAVORS — personality modifiers for 10 value pairs
 * 6. ARCHETYPE_EVENT_TEMPLATES — 58+ archetype-specific templates for high-impact event/archetype combos
 * 7. DILEMMA_STAKES_PROSE — 12 stakes-based prose variants for dilemma outcomes
 * 9-12. [Content sections continue...]
 * 13. BORN_NAMES — Name pool for newly born agents in agentLifecycle.ts
 * 14. WONDER_CONTENT — Vignettes, triggers, and sphere-specific flavors for awe/beauty moments
 */

import type { SphereName } from '../types/index';
import type { SphereVocabulary, ShapedTemplate } from '../types/narrative';
import type { ValuePair } from '../types/agent';

// ═══════════════════════════════════════════════════════════════════
// 1. SPHERE VOCABULARY
// ═══════════════════════════════════════════════════════════════════

/**
 * Word bank for each Creation Sphere.
 * Used by pickSphereWord() to flavor prose with sphere-specific language.
 */
export const SPHERE_VOCABULARY: Record<SphereName, SphereVocabulary> = {
  force: {
    adjectives: ['mighty', 'thunderous', 'relentless', 'crushing', 'unyielding', 'brutal', 'staggering', 'iron-willed', 'ferocious', 'unflinching'],
    verbs: ['shattered', 'struck', 'overwhelmed', 'battered', 'surged', 'hammered', 'cleaved', 'collided', 'broke', 'crashed'],
    nouns: ['might', 'fury', 'impact', 'avalanche', 'storm', 'weight', 'hammer', 'tide', 'thunder', 'pressure'],
  },
  matter: {
    adjectives: ['solid', 'enduring', 'immovable', 'crystalline', 'dense', 'tempered', 'uneroded', 'rooted', 'mineral', 'ponderous'],
    verbs: ['forged', 'shaped', 'hardened', 'anchored', 'crystallized', 'set', 'reinforced', 'compressed', 'calcified', 'cemented'],
    nouns: ['stone', 'iron', 'foundation', 'bulwark', 'bedrock', 'ore', 'weight', 'marrow', 'sediment', 'permanence'],
  },
  energy: {
    adjectives: ['crackling', 'luminous', 'volatile', 'radiant', 'searing', 'incandescent', 'blinding', 'kinetic', 'furious', 'white-hot'],
    verbs: ['blazed', 'surged', 'erupted', 'ignited', 'cascaded', 'flared', 'arced', 'detonated', 'kindled', 'scorched'],
    nouns: ['flame', 'lightning', 'pulse', 'arc', 'inferno', 'spark', 'conflagration', 'voltage', 'radiance', 'furnace'],
  },
  life: {
    adjectives: ['verdant', 'flourishing', 'vital', 'blooming', 'fecund', 'tenacious', 'warm-blooded', 'rooted', 'persistent', 'green'],
    verbs: ['bloomed', 'healed', 'nurtured', 'grew', 'restored', 'mended', 'seeded', 'quickened', 'thrived', 'germinated'],
    nouns: ['growth', 'renewal', 'bloom', 'vitality', 'spring', 'root', 'breath', 'sap', 'marrow', 'pulse'],
  },
  mind: {
    adjectives: ['keen', 'piercing', 'calculating', 'lucid', 'insightful', 'measured', 'exacting', 'ruthless', 'crystalline', 'surgical'],
    verbs: ['discerned', 'analyzed', 'perceived', 'understood', 'unraveled', 'calculated', 'deduced', 'mapped', 'dissected', 'read'],
    nouns: ['thought', 'insight', 'clarity', 'revelation', 'logic', 'precision', 'pattern', 'schema', 'diagnosis', 'architecture'],
  },
  spirit: {
    adjectives: ['hallowed', 'transcendent', 'resonant', 'spectral', 'sacred', 'solemn', 'unworldly', 'numinous', 'consecrated', 'liminal'],
    verbs: ['resonated', 'sanctified', 'communed', 'invoked', 'channeled', 'blessed', 'consecrated', 'stirred', 'entreated', 'anointed'],
    nouns: ['soul', 'essence', 'prayer', 'vision', 'aura', 'rite', 'covenant', 'devotion', 'sacrament', 'vigil'],
  },
  time: {
    adjectives: ['ancient', 'inexorable', 'cyclic', 'fading', 'eternal', 'weathered', 'patient', 'eroded', 'persistent', 'slow'],
    verbs: ['aged', 'unwound', 'echoed', 'rippled', 'decayed', 'accumulated', 'endured', 'recurred', 'persisted', 'outlasted'],
    nouns: ['epoch', 'moment', 'tide', 'cycle', 'memory', 'erosion', 'patience', 'sediment', 'season', 'inheritance'],
  },
  entropy: {
    adjectives: ['corroding', 'consuming', 'inevitable', 'dissolving', 'chaotic', 'hollow', 'terminal', 'fraying', 'spent', 'irreversible'],
    verbs: ['crumbled', 'consumed', 'unraveled', 'corroded', 'scattered', 'erased', 'devoured', 'hollowed', 'dismantled', 'extinguished'],
    nouns: ['ash', 'ruin', 'void', 'silence', 'dust', 'wreckage', 'remnant', 'absence', 'entropy', 'nothing'],
  },
  // The four Foundation spheres (THR-1635, ported verbatim from the THR-1599 prototype).
  // Before these, `pickSphereWord` fell back to ['unknown'] for them (narrative.ts).
  chaos: {
    adjectives: ['unbound', 'reckless', 'shifting', 'lawless', 'feral', 'jagged', 'roiling', 'wayward', 'restless', 'unruly'],
    verbs: ['broke loose', 'scattered', 'upended', 'unravelled', 'splintered', 'overturned', 'ran wild', 'tore free', 'spilled', 'defied'],
    nouns: ['upheaval', 'riot', 'breach', 'storm', 'whim', 'rupture', 'uproar', 'wildness', 'fracture', 'tumult'],
  },
  order: {
    adjectives: ['lawful', 'measured', 'exact', 'ranked', 'sworn', 'orderly', 'fixed', 'binding', 'ruled', 'unbending'],
    verbs: ['decreed', 'ranked', 'bound', 'codified', 'ruled', 'aligned', 'sealed', 'ordained', 'arranged', 'enforced'],
    nouns: ['law', 'ledger', 'oath', 'decree', 'rank', 'pattern', 'charter', 'statute', 'measure', 'hierarchy'],
  },
  light: {
    adjectives: ['bright', 'revealing', 'open', 'radiant', 'plain', 'clear', 'searing', 'unhidden', 'dawnlit', 'witnessed'],
    verbs: ['revealed', 'exposed', 'lit', 'uncovered', 'proclaimed', 'dawned', 'illuminated', 'showed', 'witnessed', 'laid bare'],
    nouns: ['dawn', 'witness', 'beacon', 'truth', 'glare', 'lantern', 'daylight', 'proof', 'testimony', 'signal'],
  },
  darkness: {
    adjectives: ['hidden', 'veiled', 'secret', 'sworn-silent', 'shrouded', 'closed', 'lightless', 'unspoken', 'buried', 'guarded'],
    verbs: ['concealed', 'buried', 'hid', 'veiled', 'silenced', 'shrouded', 'withheld', 'swallowed', 'masked', 'kept'],
    nouns: ['secret', 'shadow', 'silence', 'vault', 'oath', 'cellar', 'mask', 'night', 'hiding place', 'confidence'],
  },
};

// ═══════════════════════════════════════════════════════════════════
// 2. ROUTINE TEMPLATES (Tier 1)
// ═══════════════════════════════════════════════════════════════════

/**
 * Template prose for Tier 1 (Routine) narrative events.
 * Each template carries its structural shape for rotation-aware picking.
 *
 * Shapes: svo (direct), aftermath (consequence-first), inverted (prepositional-first),
 *         compound (em-dash/semicolon join), fragment (staccato)
 *
 * Placeholders:
 *   {name}                 → agent name (enrichProse) or actorName (fallback)
 *   {target}               → target name or location
 *   {location}             → current location name
 *   {adj}/{verb}/{noun}    → sphere vocabulary slots
 *   {they}/{them}/{their}  → gendered pronouns
 *   {?has_faction}…{/has_faction}  → conditional faction block
 *   {?has_ally}…{/has_ally}        → conditional ally block
 *
 * Author's checklist per template:
 *   ✓ {name} used (not {actor})
 *   ✓ {location} used or intentionally omitted
 *   ✓ {target} used where event has an addressee
 *   ✓ Sphere slots ({adj}/{verb}/{noun}) preserved
 *   ✓ Conditional blocks only where state changes the sentence's meaning
 *   ✓ Shape tag matches sentence structure
 *   ✓ Reads well in isolation
 */
export const ROUTINE_TEMPLATES: Record<string, ShapedTemplate[]> = {
  action_resolved: [
    {
      shape: 'svo',
      template: '{name} {verb} against {target} in {location}, a {adj} {noun} taking shape in their wake.',
    },
    {
      shape: 'svo',
      template: '{name} pressed their work on {target} — the {adj} {noun} settled where they stood{?has_faction}, and {faction} will hear of it{/has_faction}.',
    },
    {
      shape: 'aftermath',
      template: 'A {adj} {noun} spreads through {location}; {name} has {verb} {target}, and the moment will not be undone.',
    },
    {
      shape: 'inverted',
      template: 'Through {adj} {noun}, {name} {verb} {target} — nothing grand, but nothing that comes apart.',
    },
    {
      shape: 'compound',
      template: '{name} {verb} {target}; the {adj} {noun} is the record{?has_ally}, and {ally:strongest} is the witness{/has_ally}.',
    },
  ],
  action_failed: [
    {
      shape: 'svo',
      template: '{name} reached for {target}, but the effort dissolved into {noun} — {adj} and gone.',
    },
    {
      shape: 'svo',
      template: '{target} slipped from {name}\'s grasp in {location}, {adj} and elusive as {noun}.',
    },
    {
      shape: 'aftermath',
      template: 'Only {adj} {noun} remains in {location}; {name} fell short of {target}, and the gap does not close.',
    },
    {
      shape: 'fragment',
      template: '{name} reached. {They} fell short. The {adj} {noun} held against them.',
    },
  ],
  action_critical: [
    {
      shape: 'svo',
      template: '{name} {verb} with {adj} force, and {target} was changed by the {noun} that followed.',
    },
    {
      shape: 'svo',
      template: 'A {adj} moment — {name} {verb} beyond all expectation in {location}, and {noun} reshaped what was possible.',
    },
    {
      shape: 'inverted',
      template: 'Through {adj} {noun} and not by chance, {name} {verb} against {target} — the kind of act that is not forgotten.',
    },
    {
      shape: 'compound',
      template: '{name} {verb} against {target} — the {adj} {noun} is what remains{?has_faction}, and {faction} will mark it{/has_faction}.',
    },
  ],
  trait_acquired: [
    {
      shape: 'svo',
      template: '{name} gained something new — a {adj} {noun} settling into {them}{?has_faction}, a mark {faction} will recognize{/has_faction}.',
    },
    {
      shape: 'svo',
      template: 'Something shifted within {name}. The {adj} {noun} took root, and it will not leave.',
    },
    {
      shape: 'aftermath',
      template: 'A {adj} {noun} now walks {location}; {name} has learned what {they} did not know an hour ago.',
    },
    {
      shape: 'inverted',
      template: 'Through {adj} trial, {name} earned the {noun}{?has_ally} — a story for {ally:strongest} to hear{/has_ally}.',
    },
    {
      shape: 'fragment',
      template: '{name} is changed. The {adj} {noun} has settled in. It will not wash out.',
    },
  ],
  tier_transition: [
    {
      shape: 'svo',
      template: '{name}\'s thread glowed brighter in {location}, {adj} with the weight of {noun}.',
    },
    {
      shape: 'svo',
      template: 'The divine veil thinned around {name}, revealing the {adj} {noun} beneath — a step that cannot be taken back.',
    },
    {
      shape: 'aftermath',
      template: 'A new {adj} {noun} settles across {location}; {name} has risen, and the world will feel the difference.',
    },
    {
      shape: 'compound',
      template: '{name} ascended — the {adj} {noun} is their marker now{?has_faction}, and {faction} watches the change{/has_faction}.',
    },
  ],
  divine_intervention: [
    {
      shape: 'svo',
      template: 'You reached into the dream of {name}, a {adj} whisper carrying {noun} to where {they} slept.',
    },
    {
      shape: 'svo',
      template: 'You stirred the {noun} within {name} in {location}, a {adj} touch upon {their} sleeping mind.',
    },
    {
      shape: 'aftermath',
      template: 'A {adj} {noun} blooms in the space you opened; {name} will wake changed, though {they} will not know why.',
    },
    {
      shape: 'inverted',
      template: 'Through {adj} {noun}, you laid your hand on {name}\'s dreaming — the kind of touch that reshapes a life.',
    },
    {
      shape: 'compound',
      template: 'You moved through {name}\'s sleep — the {adj} {noun} is what you left behind{?has_faction}, something {faction} may one day name{/has_faction}.',
    },
  ],
  contested_action: [
    {
      shape: 'svo',
      template: '{name} and another {verb} for dominion over {target}\'s {adj} {noun} — neither willing to yield.',
    },
    {
      shape: 'svo',
      template: 'Two wills clashed over {target} in {location}: {adj} {noun} against {adj} resolve.',
    },
    {
      shape: 'aftermath',
      template: 'The {adj} {noun} is all that survives the clash; {name} and {target} fought for it, and neither walked away whole.',
    },
    {
      shape: 'compound',
      template: '{name} struggled for {target} — the {adj} {noun} is the prize{?has_faction}, and {faction} waits to see who holds it{/has_faction}.',
    },
  ],
  actor_death: [
    {
      shape: 'svo',
      template: '{name} fell as all must, the {adj} {noun} the final word in {location}.',
    },
    {
      shape: 'aftermath',
      template: 'A {adj} {noun} lingers in {location}. {name} is gone.',
    },
    {
      shape: 'fragment',
      template: '{name} is still. The {noun} remains. A {adj} hour{?has_faction}, and {faction} will mourn{/has_faction}.',
    },
    {
      shape: 'compound',
      template: '{name} crossed over — the {adj} {noun} is what {they} leave{s} behind{?has_faction}, and {faction} will carry it{/has_faction}.',
    },
  ],
  doom_escalation: [
    {
      shape: 'svo',
      template: 'The world {verb}. {adj} {noun} spreads across the land, and those who see it know what is coming.',
    },
    {
      shape: 'svo',
      template: 'A crack widens in {location}. {adj} {noun} seeps through, irreversible as time.',
    },
    {
      shape: 'aftermath',
      template: 'The {adj} {noun} has already spread; the Unmaking {verb} closer, and the distance is no longer enough.',
    },
    {
      shape: 'fragment',
      template: '{adj} {noun}. The edge draws near. Those who know do not speak of it.',
    },
  ],
  mandate_stage: [
    {
      shape: 'svo',
      template: '{name}\'s mandate deepens. The {adj} {noun} of their purpose tightens around them.',
    },
    {
      shape: 'svo',
      template: 'One stage ends. Another begins. The {adj} {noun} of {name}\'s path continues to unfold in {location}.',
    },
    {
      shape: 'inverted',
      template: 'Through {adj} {noun}, the mandate {verb} forward — {name} pulled toward what cannot be avoided.',
    },
    {
      shape: 'compound',
      template: '{name} crossed a threshold — the {adj} {noun} marks the step{?has_faction}, and {faction} feels the shift{/has_faction}.',
    },
  ],
  trait_lost: [
    {
      shape: 'svo',
      template: 'Something faded within {name}. The {adj} {noun} dimmed and was gone, leaving only absence.',
    },
    {
      shape: 'svo',
      template: '{name}\'s {adj} {noun} unraveled like threads pulled from cloth in {location}.',
    },
    {
      shape: 'aftermath',
      template: 'The {adj} {noun} is simply gone; {name} reaches for it and finds only {them}self, diminished.',
    },
    {
      shape: 'fragment',
      template: '{name} felt it leave. The {adj} {noun}. Gone. A space where there was weight.',
    },
  ],
  dilemma_mutual_trust: [
    {
      shape: 'svo',
      template: '{name} and {target} moved together in {location}, each honoring the other with {adj} {noun}.',
    },
    {
      shape: 'svo',
      template: '{name} chose belief, and {target} answered with {adj} {noun} — the world {verb} in recognition.',
    },
    {
      shape: 'aftermath',
      template: 'A bond forged in {adj} trust remains in {location}; {name} and {target} emerged from their test transformed.',
    },
    {
      shape: 'compound',
      template: '{name} and {target} clasped hands — {adj} {noun} binding them tighter than thread{?has_faction}, witnessed by {faction}{/has_faction}.',
    },
  ],
  dilemma_betrayed: [
    {
      shape: 'svo',
      template: '{name} reached toward {target} with {adj} purpose, and found {noun} instead of faith.',
    },
    {
      shape: 'svo',
      template: '{name}\'s hope curdled into {adj} {noun} as {target}\'s true nature revealed itself in {location}.',
    },
    {
      shape: 'aftermath',
      template: 'A wound that will not heal — {adj} {noun} where trust once lived; {name} will not offer again what {target} destroyed.',
    },
    {
      shape: 'fragment',
      template: '{name} trusted. The faith was spent. Only {adj} {noun} remains.',
    },
  ],
  dilemma_exploitation: [
    {
      shape: 'svo',
      template: '{name} {verb} against {target}\'s trust in {location}, wielding {adj} {noun} without hesitation.',
    },
    {
      shape: 'svo',
      template: 'Where {target} offered {adj} faith, {name} carved out only {noun} and left nothing behind.',
    },
    {
      shape: 'inverted',
      template: 'Through {target}\'s {adj} {noun}, {name} took what was freely given and called it victory.',
    },
    {
      shape: 'compound',
      template: '{name} twisted {target}\'s {adj} {noun} into a weapon — the kind of act that cannot be unsaid{?has_faction}, and {faction} will remember it{/has_faction}.',
    },
  ],
  dilemma_mutual_distrust: [
    {
      shape: 'svo',
      template: '{name} and {target} circled each other in {location}, each seeing only {adj} {noun} where trust might have bloomed.',
    },
    {
      shape: 'svo',
      template: '{name} and {target} kept their distance, each safeguarding their {adj} {noun} from the other.',
    },
    {
      shape: 'aftermath',
      template: 'Where connection might have grown, there blooms only {adj} {noun}; {name} and {target} chose the wall instead of the door.',
    },
    {
      shape: 'fragment',
      template: '{name} held back. {target} held back. The {adj} {noun} between them had no name.',
    },
  ],
  faction_formed: [
    {
      shape: 'svo',
      template: '{name} gathered the scattered threads into a new {adj} {noun} in {location}.',
    },
    {
      shape: 'svo',
      template: '{name} bound their followers in {adj} {noun}, forging something new from what had been nothing.',
    },
    {
      shape: 'aftermath',
      template: 'A banner rises in {location}; {name} has {verb} the threads together, and the {adj} {noun} stands.',
    },
    {
      shape: 'inverted',
      template: 'From {adj} {noun} and common cause, {name} wove a faction strong enough to resist the void.',
    },
  ],
  culture_clash: [
    {
      shape: 'svo',
      template: '{name} and {target} collided in {location}, their {adj} cultures grinding against each other like {noun}.',
    },
    {
      shape: 'svo',
      template: '{name}\'s {adj} {noun} stood at odds with everything {target} held dear, and neither would yield.',
    },
    {
      shape: 'aftermath',
      template: 'Only {adj} {noun} marks where {name} and {target} met; the traditions {verb}, and neither emerged unchanged.',
    },
    {
      shape: 'compound',
      template: '{name} and {target} {verb} for the shape of {location} — {adj} against {adj}, {noun} the eventual arbiter.',
    },
  ],
  migration: [
    {
      shape: 'svo',
      template: '{name} led their people toward {adj} {noun}, leaving behind what could no longer be borne.',
    },
    {
      shape: 'svo',
      template: '{name} walked a {adj} path from {location}, their people following into the {noun} beyond.',
    },
    {
      shape: 'inverted',
      template: 'Through {adj} necessity, {name} and theirs moved on — seeking {noun} in untested lands.',
    },
    {
      shape: 'fragment',
      template: '{name} walked. Their people walked. The {adj} {noun} led them. What followed is not yet written.',
    },
  ],
  construction_complete: [
    {
      shape: 'svo',
      template: '{name} completed their {adj} work in {location}, and {noun} stood where once was nothing.',
    },
    {
      shape: 'svo',
      template: '{name} laid the final thread, and the {adj} {noun} was made whole.',
    },
    {
      shape: 'aftermath',
      template: 'A {adj} {noun} rises in {location}; {name} has built what {they} set out to build, and it will stand.',
    },
    {
      shape: 'inverted',
      template: 'Through {adj} {noun} and patient labor, {name} raised what the world said could not be raised.',
    },
  ],
  encounter_step_success: [
    {
      shape: 'svo',
      template: '{name} faced the {adj} {noun} in {location} and emerged unbroken.',
    },
    {
      shape: 'svo',
      template: 'The {noun} tested {name} with {adj} trials, yet {they} {verb} toward triumph.',
    },
    {
      shape: 'inverted',
      template: 'Against {adj} odds, {name} passed through the {noun} transformed — the kind of step that cannot be taken back.',
    },
    {
      shape: 'compound',
      template: '{name} endured the {adj} gauntlet — their {noun} proved stronger than the test{?has_ally}, and {ally:strongest} will know it{/has_ally}.',
    },
  ],
  encounter_step_failure: [
    {
      shape: 'svo',
      template: '{name} crumbled before the {adj} {noun} in {location}, their resolve shattered.',
    },
    {
      shape: 'svo',
      template: '{name} faced {adj} {noun} and fell short — {their} {noun} insufficient to the task.',
    },
    {
      shape: 'aftermath',
      template: 'Defeat lingers in {location}; the {adj} {noun} broke {name}, and little of what entered the test came through.',
    },
    {
      shape: 'fragment',
      template: '{name} tried. The {adj} {noun} was too much. {They} staggered from the crucible diminished.',
    },
  ],
  encounter_completed: [
    {
      shape: 'svo',
      template: '{name} emerged from {their} encounter {adj} and reborn, the {noun} within {them} transformed.',
    },
    {
      shape: 'svo',
      template: 'The {adj} trials complete, {name} stood changed in {location} — no longer the person they were before.',
    },
    {
      shape: 'inverted',
      template: 'Through {adj} {noun}, {name}\'s encounter finally ended — etching itself into {their} essence.',
    },
    {
      shape: 'compound',
      template: '{name} crossed the threshold of {noun} — the {adj} mark of it is permanent{?has_faction}, and {faction} will see the change{/has_faction}.',
    },
  ],
  encounter_abandoned: [
    {
      shape: 'svo',
      template: '{name} turned from {their} path in {location}, leaving the {adj} {noun} unfinished.',
    },
    {
      shape: 'svo',
      template: 'Too much. {name} left the {adj} {noun} behind and walked into the open world.',
    },
    {
      shape: 'aftermath',
      template: 'The {adj} {noun} goes unresolved; {name} broke away, and what was left unfinished will wait — or rot.',
    },
    {
      shape: 'fragment',
      template: '{name} turned away. The {adj} {noun} remained. Nothing was resolved.',
    },
  ],
};

// ═══════════════════════════════════════════════════════════════════
// 3. NOTABLE TEMPLATES (Tier 2)
// ═══════════════════════════════════════════════════════════════════

/**
 * Template prose for Tier 2 (Notable) narrative events.
 * Extended sentences with {personality} placeholder for value-driven flavor.
 * Placeholders: {actor}, {target}, {adj}, {verb}, {noun}, {personality}
 */
export const NOTABLE_TEMPLATES: Record<string, string[]> = {
  action_critical: [
    'In a moment that would echo through memory, {actor} {verb} against {target}{personality}. The very air trembled with {adj} {noun}, and those who witnessed it knew the world had shifted.',
    '{actor}{personality} stood at the threshold of legend. With {adj} determination, they {verb} — and {target} was forever transformed by the {noun} unleashed.',
  ],
  trait_acquired: [
    'Something profound awakened within {actor}{personality}. Like {adj} {noun} breaking through winter soil, a new aspect of their being emerged — one that would define the chapters yet to come.',
    '{actor} was changed{personality}. The {adj} mark of {noun} settled upon them, indelible as starlight, shaping all that would follow.',
  ],
  doom_escalation: [
    'The world shudders{personality}. Across the land, {adj} {noun} seeps through the cracks of reality. Those with eyes to see recognize the signs — the {noun} draws closer with each passing breath.',
    'In {target}, {adj} portents multiply like plague{personality}. The {noun} gathers like stormclouds on a darkening horizon, inevitable as entropy itself.',
  ],
  tier_transition: [
    'The divine bond between {actor} and the unseen deepens{personality}. {adj} {noun} courses through their veins now, marking them as something more than mortal.',
    '{actor}\'s thread {verb} brighter{personality}, woven now with the {adj} {noun} of ascension.',
  ],
  divine_intervention: [
    'You reach deeper than before into the consciousness of {actor}{personality}. This time the {adj} {noun} of your will leaves a lasting impression — their dreams will never be quite the same.',
    'From the threshold between your realm and theirs, you thread {adj} {noun} into {actor}\'s sleeping mind{personality}. The effect will ripple through all their days to come.',
  ],
  dilemma_mutual_trust: [
    'In a rare and precious moment, {actor} and {target} stood as mirrors{personality}. Each saw something {adj} and {noun} in the other — a trust that felt eternal, a bond worth preserving.',
    '{actor}{personality} chose belief when doubt would have been safer, and {target} answered with equal {adj} honor. Their bond, though forged in {noun}, would echo through ages yet unborn.',
  ],
  dilemma_betrayed: [
    '{actor}{personality} opened their heart to {target}, offering {adj} {noun} and faith — only to have it turned to ash. The wound runs deep, and trust, once broken, becomes the sharpest {noun} of all.',
    'A tragedy in miniature: {actor}, with all their {adj} hope{personality}, believed in {target}. They were met not with honor but with {noun} — and now {actor} knows a {adj} loneliness the world cannot comfort.',
  ],
  dilemma_exploitation: [
    '{actor}{personality} saw an opening and struck without mercy. {target}\'s {adj} faith became a weapon in {actor}\'s hands, transformed into {noun} and dominion. It was calculated, efficient, and utterly {adj}.',
    'What {actor} did to {target}{personality} cannot be undone. They took what was offered freely and left behind only {adj} {noun} and hollow regret — or perhaps, in {actor}\'s case, none at all.',
  ],
  dilemma_mutual_distrust: [
    '{actor} and {target} were locked in a dance of {adj} caution{personality}. Neither could offer the first {noun} of belief, and so both spiraled inward, each adding another layer of {adj} defense.',
    'Two souls reaching toward connection but recoiling at the last moment — {actor} and {target}{personality} built walls of {noun} where bridges might have stood. The {adj} cost of that choice echoes still.',
  ],
  faction_formed: [
    '{actor}{personality} drew followers together like threads to a loom. Under their {adj} vision, a {noun} took shape — fragile as morning mist, but theirs to shape.',
    'From {adj} {noun}, {actor}{personality} wove a faction whose thread now runs through the world. What they will become remains written only in shadow and possibility.',
  ],
  culture_clash: [
    'When {actor}\'s way met {target}\'s, there was no {adj} compromise{personality}. Only {noun} could mark the collision of two cultures grinding against each other like stones.',
    '{actor} and {target} {verb} for dominion over the {adj} {noun} of culture itself{personality}. One would fade into {noun}; one would shape the world forward.',
  ],
  migration: [
    '{actor} led their people toward the {adj} {noun}, fleeing what the world had become{personality}. Behind them, only silence and the ghost of {noun}.',
    'Driven by {adj} hunger or {adj} fear, {actor}\'s people moved beneath {noun}{personality}. Each step carried them further from what they knew toward a {adj} unknown marked only by {noun}.',
  ],
  construction_complete: [
    '{actor}\'s {adj} work stood complete{personality} — a monument of {noun} rising where once was {noun}. Future generations would walk its halls and forget who built it.',
    'What {actor} began in {adj} vision came to fruition in {noun}{personality}. The structure stood, {adj} and undeniable, a proof against the void.',
  ],
  encounter_step_success: [
    '{actor} faced the {adj} {noun} and emerged unbroken{personality} — scarred, transformed, but unbowed.',
    'The trial tested {actor} with {adj} {noun}, yet they {verb} past every threshold{personality}. What survives of them is {adj} steel.',
  ],
  encounter_step_failure: [
    '{actor} crumbled before the {adj} {noun}{personality} — their thread snapped, their {noun} insufficient. What crawled from the crucible was {adj} shadow of who they were.',
    'The {noun} broke {actor}{personality}. When the {adj} encounter ended, little remained whole. The {noun} had consumed all that was {adj}.',
  ],
  encounter_completed: [
    '{actor}\'s encounter drew to a close{personality}, leaving them {adj} and reborn. The {noun} woven through their being now marked them as transformed — no longer the person they were before.',
    'Through {adj} {noun}, {actor}\'s trial finally ended{personality}, etching itself into their essence. They had survived {noun} and emerged {adj} — altered at the root.',
  ],
  encounter_abandoned: [
    '{actor} turned from their path{personality}, leaving the {adj} {noun} unfinished. Mercy or cowardice — the {noun} would decide which.',
    'The trial pulled at {actor}, threads tightening around their will{personality}, but they chose to abandon the {adj} {noun}. What price their escape would exact remained unknown.',
    '{actor} escaped the encounter{personality}, but escape brought no relief — only the {adj} {noun} of what they had left unfinished.',
  ],
  action_resolved: [
    '{actor}{personality} moved deliberately against {target}, and the {adj} {noun} settled like dust.',
    'With quiet purpose{personality}, {actor} acted toward {target}. The {adj} {noun} of their will was made manifest.',
  ],
  action_failed: [
    '{actor}\'s attempt crumbled like {noun}{personality} before {target}\'s {adj} resistance.',
    'The {adj} {noun} that {actor} {verb} for remained forever beyond their grasp{personality}.',
  ],
  actor_death: [
    '{actor}\'s final breath carried with it {adj} {noun}{personality}. The world grew smaller in their absence.',
    'When {actor} fell{personality}, the {adj} {noun} they embodied scattered into void like ash.',
  ],
  contested_action: [
    'Over {target}, two wills {verb} — {adj} against {adj}, each wielding {noun}{personality}.',
    '{actor} and {target}\'s struggle over {adj} {noun} echoed like thunder{personality}, shaking the very foundations.',
  ],
  mandate_stage: [
    'Another step toward destiny{personality}. The {adj} {noun} of {actor}\'s mandate tightens, pulling them forward.',
    '{actor}\'s path deepens{personality}, marked now by the {adj} {noun} of progress toward their end.',
  ],
  trait_lost: [
    '{actor} felt the {adj} {noun} slip away{personality}, leaving only a hollow space where it had dwelt.',
    'The {noun} that defined {actor} as {adj} dissolved{personality}, and they were diminished in ways only they could feel.',
  ],
};

// ═══════════════════════════════════════════════════════════════════
// 4. LIFECYCLE TEMPLATES
// ═══════════════════════════════════════════════════════════════════

/**
 * Template prose for lifecycle events (death, birth, migration).
 * These mark major transitions in an agent's existence.
 * Placeholders: {actor}, {target}, {adj}, {verb}, {noun}
 */
export const LIFECYCLE_TEMPLATES: Record<string, string[]> = {
  death: [
    '{actor}\'s thread snapped. The world dimmed where they had walked.',
    'The end came for {actor} — their {adj} {noun} fading like dawn mist.',
    '{actor} fell, and with them fell all the {adj} {noun} they carried.',
    'Death claimed {actor}. Their body returned to {adj} {noun}, their thread to the void.',
    '{actor} is no more. Only {adj} {noun} marks where they stood.',
  ],
  birth: [
    '{actor} drew their first breath, and the world became {adj} {noun}.',
    'A new thread wove itself into the tapestry — {actor}, fragile with {adj} {noun}.',
    '{actor} was born into a world of {adj} {noun}, beginning their journey.',
  ],
  migration: [
    '{actor} departed for {adj} {noun}, seeking what lay beyond the known lands.',
    '{actor} walked away, carrying only the {adj} {noun} they could bear.',
    'The roads pulled {actor} toward {adj} {noun}, and they answered the call.',
  ],
};

// ═══════════════════════════════════════════════════════════════════
// 5. VALUE FLAVORS
// ═══════════════════════════════════════════════════════════════════

/**
 * Personality modifiers that flavor Notable prose based on an actor's dominant values.
 * Each value pair maps to one or more short phrases that can be inserted into prose.
 */
export const VALUE_FLAVORS: Partial<Record<ValuePair, string[]>> = {
  mercy_ruthlessness: ['tempered by compassion', 'with patient deliberation', 'with a gentle hand'],
  asceticism_extravagance: ['with open-handed generosity', 'sharing freely'],
  honesty_cunning: ['with cunning precision', 'through shrewd calculation'],
  tradition_novelty: ['embracing new paths', 'breaking with the old ways'],
  loyalty_ambition: ['loyal to the last', 'driven by ambition', 'with unwavering fidelity'],
  preservation_transformation: ['commanding all before them', 'asserting dominion'],
  sacrifice_survival: ['bound by devotion', 'answering a higher call'],
  courage_prudence: ['with fearless resolve', 'bold beyond measure'],
};

// ═══════════════════════════════════════════════════════════════════
// 6. ARCHETYPE-EVENT TEMPLATES
// ═══════════════════════════════════════════════════════════════════

/**
 * Archetype-specific prose templates for high-impact event combos.
 * Keys are "{archetype}.{event_type}". Each template is a standalone prose block
 * with {placeholder} variables for substitution.
 *
 * Strategy:
 * - 5 priority archetypes × 6 priority events = 30 entries
 * - All 19 archetypes × (death + tier_transition) = 38 unique entries (10 overlap with priority)
 * - Total unique: 30 + (14 × 2) = 58 minimum
 *
 * Each archetype's prose voice should be DISTINCT:
 * - tragic_hero: fatalistic, measured, inevitably doomed
 * - trickster: witty, subversive, playful
 * - conqueror: martial, dominating, triumphant
 * - healer: compassionate, restorative, nurturing
 * - prophet: mystical, visionary, foreboding
 * - guardian: protective, steadfast, noble
 * - wanderer: restless, seeking, philosophical
 * - scholar: analytical, learned, curious
 * - martyr: sacrificial, righteous, resolute
 * - tyrant: brutal, controlling, absolute
 * - mystic: ethereal, transcendent, cryptic
 * - rebel: defiant, revolutionary, passionate
 * - builder: constructive, ambitious, methodical
 * - mentor: wise, patient, guiding
 * - outcast: isolated, bitter, resilient
 * - diplomat: conciliatory, subtle, strategic
 * - hunter: predatory, focused, relentless
 * - dreamer: imaginative, hopeful, ephemeral
 * - avenger: vengeful, implacable, retributive
 */
export const ARCHETYPE_EVENT_TEMPLATES: Record<string, string> = {
  // TRAGIC_HERO — 6 priority events
  'tragic_hero.actor_death': 'In the end, {actor} fell as tragic heroes must — reaching for glory and finding only the {adj} price of it. The threads they sought to untangle became the noose that bound them.',
  'tragic_hero.action_critical': '{actor} seized the moment with {adj} resolve, but those who knew the tragic hero\'s pattern saw the cost already gathering in the shadows. Success and doom are siblings.',
  'tragic_hero.tier_transition': '{actor} ascends, and the weight of the tragic hero\'s destiny grows heavier with each step upward. Power awaits those willing to pay what fate demands.',
  'tragic_hero.divine_intervention': 'The gods reached for {actor}, yet the tragic hero\'s fate was already written in threads of {adj} consequence. Divine favor and divine curse are the same wound.',
  'tragic_hero.contested_action': '{actor} fought for what mattered most, knowing as only a tragic hero can that victory and loss are carved from the same stone. The struggle was the point all along.',
  'tragic_hero.encounter_completed': '{actor} emerged from the encounter transformed, the tragic hero\'s scars now written deeper than skin. Each trial was a step closer to the {adj} end they always knew was coming.',

  // TRICKSTER — 6 priority events
  'trickster.actor_death': '{actor} played one trick too many, and the universe had the last laugh. In death, the trickster finally found a game they could not cheat.',
  'trickster.action_critical': '{actor} pulled off the impossible with a {adj} flourish, proving once again that wit cuts deeper than swords. The world would never see it coming.',
  'trickster.tier_transition': '{actor} has climbed higher, and the trickster\'s grin grew wider still. More power, more games, more delicious chaos to orchestrate.',
  'trickster.divine_intervention': 'The gods tried to play by mortal rules, but {actor} had already subverted the game. The trickster always has one more card hidden up their sleeve.',
  'trickster.contested_action': '{actor} turned the tables with a {adj} trick, leaving their opponents wondering if they were ever truly in control. The best lies are wrapped in truth.',
  'trickster.encounter_completed': '{actor} escaped the encounter through wit and misdirection, laughing all the way. The trickster\'s greatest magic is making people believe what never was.',

  // CONQUEROR — 6 priority events
  'conqueror.actor_death': 'The {adj} reign of {actor} came to an end, yet the lands they conquered remain forever marked by their passage. Conquerors die, but empires endure.',
  'conqueror.action_critical': '{actor} struck with overwhelming force, shattering all resistance. The conqueror\'s {adj} will bent the world to their vision.',
  'conqueror.tier_transition': '{actor} stands taller now, their dominion expanding ever outward. The conqueror\'s hunger only grows with each crown claimed.',
  'conqueror.divine_intervention': 'Even the gods bowed before {actor}\'s {adj} ambition. The conqueror takes what they desire, divine or otherwise.',
  'conqueror.contested_action': '{actor} overpowered their foe with {adj} might, proving once again that strength conquers all. Victory tastes sweetest when won by force.',
  'conqueror.encounter_completed': '{actor} triumphed over the encounter\'s {adj} trials, emerging stronger and more ruthless. The conqueror pays the cost and calls it power.',

  // HEALER — 6 priority events
  'healer.actor_death': '{actor} gave their last breath to mend the wounds of others, a final {adj} mercy. The healer\'s greatest gift was teaching us to cherish those they saved.',
  'healer.action_critical': '{actor} moved with {adj} grace, mending what was broken and restoring what was lost. The healer\'s touch brought hope where only suffering had dwelt.',
  'healer.tier_transition': '{actor} rises in power, their gift for restoration growing {adj} and more profound. With greater strength comes the capacity to heal deeper wounds.',
  'healer.divine_intervention': 'The gods smiled upon {actor}\'s {adj} work, blessing the hands that mend and the heart that cares. Divine grace flows through those who heal.',
  'healer.contested_action': '{actor} restored balance with {adj} wisdom, proving that healing is as powerful as any weapon. The healer\'s path is the {adj} road.',
  'healer.encounter_completed': '{actor} emerged from the encounter with renewed purpose, their compassion tempered but unbroken. The healer carries the scars of others and calls them {adj}.',

  // PROPHET — 6 priority events
  'prophet.actor_death': '{actor} saw the end coming long before the final breath. The prophet\'s last vision was {adj}, a glimpse of what comes after.',
  'prophet.action_critical': '{actor} spoke words of {adj} truth, and the world bent to match their vision. The prophet\'s foresight moved the very threads of fate.',
  'prophet.tier_transition': '{actor}\'s power deepens, and the visions grow ever more vivid and overwhelming. The prophet pays the price of knowledge with each new revelation.',
  'prophet.divine_intervention': 'The gods reached through {actor} to speak to the mortal world. The prophet is but a voice for forces beyond comprehension.',
  'prophet.contested_action': '{actor} foresaw the outcome and guided events toward {adj} destiny. The prophet knew the ending long before others understood the beginning.',
  'prophet.encounter_completed': '{actor} emerged from the encounter with a {adj} prophecy burning in their mind. The encounter was a doorway to deeper sight.',

  // All 19 archetypes × actor_death (6 unique to non-priority archetypes)
  'guardian.actor_death': '{actor} fell protecting those they had sworn to defend. The guardian\'s final act was {adj}, a selfless wall against the darkness.',
  'wanderer.actor_death': '{actor} ended their long journey far from home, but never lost to themselves. The wanderer\'s {adj} road led them to peace at last.',
  'scholar.actor_death': '{actor}\'s vast knowledge came to rest with their final breath. The scholar\'s {adj} legacy lives on in the minds they touched.',
  'martyr.actor_death': '{actor} went to the end {adj} and unrepentant, faith unshaken by the coming dark. The martyr\'s sacrifice echoes across ages.',
  'tyrant.actor_death': '{actor}\'s {adj} rule came to a violent end, yet their cruelty lingers in the broken lands they leave behind. The tyrant\'s legacy is written in scars.',
  'mystic.actor_death': '{actor}\'s spirit departed this {adj} realm, returning to the ethereal spaces from which they came.',
  'rebel.actor_death': '{actor} fell fighting against the chains they refused to bear. The rebel\'s {adj} defiance will inspire generations yet unborn.',
  'builder.actor_death': '{actor} left behind monuments to their vision, {adj} testament to what one determined soul could create.',
  'mentor.actor_death': '{actor}\'s wisdom will outlive them, {adj} guiding light for all they taught. The mentor\'s {adj} legacy continues in their students.',
  'outcast.actor_death': '{actor} died as they lived — {adj}, untethered, and utterly themselves. The outcast\'s {adj} solitude became their freedom.',
  'diplomat.actor_death': '{actor}\'s careful words fell silent, but the bridges they built still stand {adj} and unbroken.',
  'hunter.actor_death': '{actor}\'s hunt finally ended, the prey becoming the hunted. The hunter knew {adj} the cost of their chase.',
  'dreamer.actor_death': '{actor}\'s {adj} visions fade into silence, yet the dreams they dreamed live on in the hearts of others.',
  'avenger.actor_death': '{actor}\'s {adj} vendetta came to its bloody end, justice or vengeance — the distinction had long since blurred.',

  // All 19 archetypes × tier_transition (6 unique to non-priority archetypes)
  'guardian.tier_transition': '{actor} stands {adj} taller now, their shield stronger and their resolve more absolute. The guardian\'s purpose deepens with each trial overcome.',
  'wanderer.tier_transition': '{actor} has walked farther and seen more than most, their {adj} journey taking them to places few dare follow. The wanderer\'s {adj} path continues upward.',
  'scholar.tier_transition': '{actor}\'s knowledge expands {adj}, reaching into corners of wisdom most will never comprehend. The scholar ascends toward {adj} understanding.',
  'martyr.tier_transition': '{actor}\'s faith has been tested and strengthened, their {adj} commitment becoming {adj} still. The martyr\'s sacrifice grows ever more profound.',
  'tyrant.tier_transition': '{actor} claims {adj} dominion now, their {adj} rule spreading like shadow across the land. The tyrant\'s power knows no {adj} bounds.',
  'mystic.tier_transition': '{actor} ventures deeper into the {adj} mysteries that sustain the world. The mystic\'s communion with unseen forces grows {adj} and more consuming.',
  'rebel.tier_transition': '{actor} stands {adj} against the old order, their {adj} revolution gathering momentum. The rebel\'s defiance echoes {adj} across the battlefields.',
  'builder.tier_transition': '{actor}\'s visions grow {adj} and more ambitious, their {adj} constructions reshaping the very landscape. The builder\'s legacy rises ever {adj}.',
  'mentor.tier_transition': '{actor}\'s wisdom deepens with the seasons, their {adj} guidance becoming {adj} precious. The mentor\'s influence expands in {adj} circles.',
  'outcast.tier_transition': '{actor}\'s {adj} isolation has become {adj} strength, their rejection of society now their greatest asset. The outcast rises {adj}, unburdened by connection.',
  'diplomat.tier_transition': '{actor}\'s influence grows {adj} through {adj} negotiation and {adj} grace. The diplomat\'s {adj} networks expand in all directions.',
  'hunter.tier_transition': '{actor} has proven themselves the apex predator, their {adj} instincts {adj} honed. The hunter ascends to {adj} ranks of legend.',
  'dreamer.tier_transition': '{actor}\'s visions grow {adj} and more vivid, their {adj} imagination reshaping reality itself. The dreamer\'s {adj} reality bends to their will.',
  'avenger.tier_transition': '{actor}\'s {adj} rage grows {adj} potent, their {adj} vendetta becoming an inferno. The avenger ascends into {adj} legend and {adj} terror.',
};

// ═══════════════════════════════════════════════════════════════════
// 7. DILEMMA STAKES PROSE
// ═══════════════════════════════════════════════════════════════════

/**
 * Stakes-based prose variants for dilemma outcomes.
 * Keys: {outcome}.{stakes} where outcomes are mutual_trust, betrayed, exploitation, mutual_distrust
 * and stakes are low, medium, high. Each line says one thing that one of the two did to or for
 * the other: a borrowed knife at low stakes, a sworn oath broken at high.
 *
 * The two are any two people in the world and may be days apart, so a line never puts them on
 * the same road. In `betrayed` the target wrongs the actor; in `exploitation` the actor uses the
 * target. The only slots are {actor} and {target}.
 *
 * Each entry has a phraseId for repetition-guard deduplication (THR-456).
 */
export type DilemmaProseEntry = { phraseId: string; text: string };
export const DILEMMA_STAKES_PROSE: Record<string, DilemmaProseEntry[]> = {
  // MUTUAL TRUST outcomes
  'mutual_trust.low': [
    { phraseId: 'mutual_trust.low.01', text: '{actor} sent {target} a jar of honey, and the jar came back washed.' },
    { phraseId: 'mutual_trust.low.02', text: '{target} spoke well of {actor} to somebody who asked.' },
    { phraseId: 'mutual_trust.low.03', text: '{actor} lent {target} a good knife and got it back sharper.' },
    { phraseId: 'mutual_trust.low.04', text: '{actor} and {target} settled a small debt by letter, without an argument.' },
    { phraseId: 'mutual_trust.low.05', text: '{target} passed on a warning about bad water, and {actor} was glad of it.' },
    { phraseId: 'mutual_trust.low.06', text: '{actor} asked {target} for directions, and they were right.' },
    { phraseId: 'mutual_trust.low.07', text: '{actor} paid {target} on the day that was agreed.' },
    { phraseId: 'mutual_trust.low.08', text: '{target} remembered the name of {actor}\'s dog.' },
    { phraseId: 'mutual_trust.low.09', text: '{actor} and {target} split the cost of a carter. Neither tried to pay less.' },
    { phraseId: 'mutual_trust.low.10', text: '{target} kept a parcel for {actor} and did not open it.' },
    { phraseId: 'mutual_trust.low.11', text: '{actor} and {target} disagreed about the price of oats and are still on good terms.' },
    { phraseId: 'mutual_trust.low.12', text: '{actor} told {target} a joke. {target} has been telling it to others.' },
  ],
  'mutual_trust.medium': [
    { phraseId: 'mutual_trust.medium.01', text: '{actor} sent {target} money in a bad week. {target} paid it back with a ham.' },
    { phraseId: 'mutual_trust.medium.02', text: '{target} was offered good money to talk about {actor}, and said nothing.' },
    { phraseId: 'mutual_trust.medium.03', text: '{actor} owned up to a mistake that had cost {target} money. They get on better now.' },
    { phraseId: 'mutual_trust.medium.04', text: '{target} vouched for {actor} when nobody else would.' },
    { phraseId: 'mutual_trust.medium.05', text: '{actor} left the keys with {target} for a week. Nothing was missing afterward.' },
    { phraseId: 'mutual_trust.medium.06', text: '{actor} and {target} went halves on a cargo, and both opened the books.' },
    { phraseId: 'mutual_trust.medium.07', text: '{target} sent word that {actor} was being cheated, and by whom.' },
    { phraseId: 'mutual_trust.medium.08', text: '{actor} told {target} a secret, and it has not come back from anyone else.' },
    { phraseId: 'mutual_trust.medium.09', text: '{actor} and {target} have agreed to send for each other if there is trouble.' },
    { phraseId: 'mutual_trust.medium.10', text: '{target} stood up for {actor} in an argument that {actor} never heard about until later.' },
    { phraseId: 'mutual_trust.medium.11', text: '{actor} turned down a job that would have hurt {target}.' },
    { phraseId: 'mutual_trust.medium.12', text: '{target} sent {actor} medicine, and would not say what it had cost.' },
  ],
  'mutual_trust.high': [
    { phraseId: 'mutual_trust.high.01', text: '{actor} and {target} have each sworn to raise the other\'s children if it comes to that.' },
    { phraseId: 'mutual_trust.high.02', text: '{actor} took the blame for something {target} did. {target} came forward and said so.' },
    { phraseId: 'mutual_trust.high.03', text: '{target} sold a horse to get {actor} out of trouble.' },
    { phraseId: 'mutual_trust.high.04', text: '{actor} trusted {target} with everything that was in the strongbox. {target} brought back all of it.' },
    { phraseId: 'mutual_trust.high.05', text: '{actor} and {target} have put their names to one agreement and torn up the old ones.' },
    { phraseId: 'mutual_trust.high.06', text: '{target} was told to choose between {actor} and a great deal of money, and chose {actor}.' },
    { phraseId: 'mutual_trust.high.07', text: '{actor} has named {target} to speak for {actor} when {actor} is away. People obey it.' },
    { phraseId: 'mutual_trust.high.08', text: '{actor} and {target} were set against each other by a liar. They compared letters and found out who it was.' },
    { phraseId: 'mutual_trust.high.09', text: '{target} hid {actor} from people who meant harm, and lied to their faces.' },
    { phraseId: 'mutual_trust.high.10', text: '{actor} told {target} the thing that nobody else knows. {target} offered to help with it.' },
    { phraseId: 'mutual_trust.high.11', text: '{actor} and {target} call each other family now. They have begun to argue like it.' },
    { phraseId: 'mutual_trust.high.12', text: '{target} gave {actor} the last of the grain. {actor} sent half of it back.' },
  ],

  // BETRAYED outcomes
  'betrayed.low': [
    { phraseId: 'betrayed.low.01', text: '{target} borrowed a whetstone from {actor} and says that it was lost.' },
    { phraseId: 'betrayed.low.02', text: '{actor} waited half a day for {target}, who had forgotten.' },
    { phraseId: 'betrayed.low.03', text: '{target} repeated something that {actor} had asked to keep quiet.' },
    { phraseId: 'betrayed.low.04', text: '{target} sold {actor} a mule and did not mention the leg.' },
    { phraseId: 'betrayed.low.05', text: '{actor} paid for a full sack of flour. {target} sent three quarters of one.' },
    { phraseId: 'betrayed.low.06', text: '{target} took the credit for something that {actor} had done.' },
    { phraseId: 'betrayed.low.07', text: '{actor} heard what {target} says about {actor} after a few drinks.' },
    { phraseId: 'betrayed.low.08', text: '{target} promised {actor} the first pick, and gave it to somebody else.' },
    { phraseId: 'betrayed.low.09', text: '{actor} lent {target} a cloak. Somebody else is wearing it.' },
    { phraseId: 'betrayed.low.10', text: '{target} told {actor} that the road was clear. It was not.' },
    { phraseId: 'betrayed.low.11', text: '{actor} did {target} a favor, and was sent a bill.' },
    { phraseId: 'betrayed.low.12', text: '{target} opened a letter that was meant for {actor}, and sealed it again badly.' },
  ],
  'betrayed.medium': [
    { phraseId: 'betrayed.medium.01', text: '{target} took {actor}\'s money for a cargo that does not exist.' },
    { phraseId: 'betrayed.medium.02', text: '{target} told {actor}\'s plans to somebody who paid for them.' },
    { phraseId: 'betrayed.medium.03', text: '{actor} asked {target} to speak up at a hearing. {target} did not come.' },
    { phraseId: 'betrayed.medium.04', text: '{target} was meant to guard {actor}\'s goods, and left with them.' },
    { phraseId: 'betrayed.medium.05', text: '{actor} found out that {target} had been writing to both sides.' },
    { phraseId: 'betrayed.medium.06', text: '{target} swore that {actor} had never paid. The receipt turned up later.' },
    { phraseId: 'betrayed.medium.07', text: '{actor} brought {target} in on a good trade. {target} went back and made it alone.' },
    { phraseId: 'betrayed.medium.08', text: '{target} gave {actor}\'s name to a creditor to get free of a debt.' },
    { phraseId: 'betrayed.medium.09', text: '{actor} trusted {target} with a secret. The whole inn knew it by evening.' },
    { phraseId: 'betrayed.medium.10', text: '{target} offered {actor} a partnership, and then sold the business.' },
    { phraseId: 'betrayed.medium.11', text: '{actor} has learned who started the rumor. It was {target}.' },
    { phraseId: 'betrayed.medium.12', text: '{target} broke an agreement with {actor}, and sent a boy to say so.' },
  ],
  'betrayed.high': [
    { phraseId: 'betrayed.high.01', text: '{target} told {actor}\'s enemies where to find {actor}, and when.' },
    { phraseId: 'betrayed.high.02', text: '{actor} would have died for {target}. {target} had made other plans.' },
    { phraseId: 'betrayed.high.03', text: '{target} has been paid to watch {actor} for years. {actor} found the receipts.' },
    { phraseId: 'betrayed.high.04', text: '{target} swore an oath to {actor}, and swore the same oath to somebody else a week later.' },
    { phraseId: 'betrayed.high.05', text: '{actor} signed what {target} put on the table without reading it. {actor} has read it now.' },
    { phraseId: 'betrayed.high.06', text: '{target} left {actor} to answer alone for something they had done together.' },
    { phraseId: 'betrayed.high.07', text: '{actor} came home to find that {target} had emptied the strongbox.' },
    { phraseId: 'betrayed.high.08', text: '{target} gave evidence against {actor}. Most of it was made up.' },
    { phraseId: 'betrayed.high.09', text: '{actor} has burned every letter that {target} ever sent.' },
    { phraseId: 'betrayed.high.10', text: '{target} let {actor} walk into a trap, and had known about it for days.' },
    { phraseId: 'betrayed.high.11', text: '{actor} asked {target} why. {target} said that it had been a good price.' },
    { phraseId: 'betrayed.high.12', text: '{actor} has stopped saying {target}\'s name. Friends have learned not to either.' },
  ],

  // EXPLOITATION outcomes
  'exploitation.low': [
    { phraseId: 'exploitation.low.01', text: '{actor} let {target} pay for supper again.' },
    { phraseId: 'exploitation.low.02', text: '{actor} bought {target}\'s horse for half of what it was worth, and said nothing.' },
    { phraseId: 'exploitation.low.03', text: '{actor} asked {target} for one small favor, and then for four more.' },
    { phraseId: 'exploitation.low.04', text: '{target} did the work, and {actor} sent the bill.' },
    { phraseId: 'exploitation.low.05', text: '{actor} borrowed a cart from {target}, and returned it with a broken wheel.' },
    { phraseId: 'exploitation.low.06', text: '{actor} knew that {target} could not count well, and did not point out the mistake.' },
    { phraseId: 'exploitation.low.07', text: '{actor} got {target} to carry a heavy crate to the next town by calling it light.' },
    { phraseId: 'exploitation.low.08', text: '{target} gave {actor} good advice. {actor} sold it on.' },
    { phraseId: 'exploitation.low.09', text: '{actor} told {target} that the price had gone up. It had not.' },
    { phraseId: 'exploitation.low.10', text: '{actor} used {target}\'s name to get a better room.' },
    { phraseId: 'exploitation.low.11', text: '{target} lent {actor} a week\'s wages. {actor} has not brought it up since.' },
    { phraseId: 'exploitation.low.12', text: '{actor} traded {target} a lame goat for a sound one.' },
  ],
  'exploitation.medium': [
    { phraseId: 'exploitation.medium.01', text: '{actor} found out what {target} was ashamed of, and now {target} runs errands.' },
    { phraseId: 'exploitation.medium.02', text: '{actor} lent {target} money at a rate that {target} did not understand.' },
    { phraseId: 'exploitation.medium.03', text: '{target} signed for a debt that was {actor}\'s.' },
    { phraseId: 'exploitation.medium.04', text: '{actor} promised {target} a share, and has explained why there will not be one.' },
    { phraseId: 'exploitation.medium.05', text: '{actor} bought up what {target} owed, and has called on {target} to talk about it.' },
    { phraseId: 'exploitation.medium.06', text: '{target} worked a whole season for {actor}, and was paid in promises.' },
    { phraseId: 'exploitation.medium.07', text: '{actor} got the name of {target}\'s supplier, and then did not need {target}.' },
    { phraseId: 'exploitation.medium.08', text: '{actor} sent {target} to a dangerous job and called it an easy one.' },
    { phraseId: 'exploitation.medium.09', text: '{target} trusted {actor} to hold some land. {actor} is still holding it.' },
    { phraseId: 'exploitation.medium.10', text: '{actor} cried in front of {target} until {target} paid. It works every time.' },
    { phraseId: 'exploitation.medium.11', text: '{actor} waited until {target} was desperate, and then made an offer.' },
    { phraseId: 'exploitation.medium.12', text: '{target} sold {actor} an heirloom for bread money. {actor} knew what it was.' },
  ],
  'exploitation.high': [
    { phraseId: 'exploitation.high.01', text: '{actor} has taken {target}\'s savings, and has been thanked for it.' },
    { phraseId: 'exploitation.high.02', text: '{target} owes {actor} more than a lifetime of work would pay. {actor} arranged it that way.' },
    { phraseId: 'exploitation.high.03', text: '{actor} knows something that could hang {target}, and mentions it whenever {target} says no.' },
    { phraseId: 'exploitation.high.04', text: '{actor} let {target} take the punishment, and went to watch.' },
    { phraseId: 'exploitation.high.05', text: '{target} gave up a home to help {actor}. {actor} has moved in.' },
    { phraseId: 'exploitation.high.06', text: '{actor} has turned {target}\'s friends away one by one. Only {actor} is left to ask for help.' },
    { phraseId: 'exploitation.high.07', text: '{actor} got {target} to sign away an inheritance. {target} thought it was a receipt.' },
    { phraseId: 'exploitation.high.08', text: '{target} did something terrible because {actor} said that it was needed. It was not.' },
    { phraseId: 'exploitation.high.09', text: '{actor} sold {target}\'s debts to people who break fingers.' },
    { phraseId: 'exploitation.high.10', text: '{actor} has used {target}\'s good name until there was nothing left of it.' },
    { phraseId: 'exploitation.high.11', text: '{target} has nothing more to give {actor}. {actor} has stopped answering letters.' },
    { phraseId: 'exploitation.high.12', text: '{actor} planned it for a year, and {target} brought wine to the signing.' },
  ],

  // MUTUAL DISTRUST outcomes
  'mutual_distrust.low': [
    { phraseId: 'mutual_distrust.low.01', text: '{actor} and {target} both counted the coins twice.' },
    { phraseId: 'mutual_distrust.low.02', text: '{actor} asked {target} a simple question, and got a careful answer.' },
    { phraseId: 'mutual_distrust.low.03', text: '{target} offered {actor} a drink. {actor} let {target} taste it first.' },
    { phraseId: 'mutual_distrust.low.04', text: '{actor} and {target} agreed to trade, and each brought a friend along to watch.' },
    { phraseId: 'mutual_distrust.low.05', text: '{actor} wrote to {target}, and kept a copy. {target} did the same.' },
    { phraseId: 'mutual_distrust.low.06', text: '{target} asked where {actor} was going. {actor} named the wrong town.' },
    { phraseId: 'mutual_distrust.low.07', text: '{actor} and {target} could not agree on who should pay first, so nobody paid.' },
    { phraseId: 'mutual_distrust.low.08', text: '{actor} told {target} half of it. {target} noticed.' },
    { phraseId: 'mutual_distrust.low.09', text: '{target} sent {actor} a gift. {actor} had it looked at before opening it.' },
    { phraseId: 'mutual_distrust.low.10', text: '{actor} and {target} wished each other a good journey, and each took a different road to be sure.' },
    { phraseId: 'mutual_distrust.low.11', text: '{actor} asked around about {target}, and found that {target} had been asking around too.' },
    { phraseId: 'mutual_distrust.low.12', text: '{actor} and {target} shook hands on it, and neither expects it to happen.' },
  ],
  'mutual_distrust.medium': [
    { phraseId: 'mutual_distrust.medium.01', text: '{actor} and {target} have each hired somebody to watch the other. The two watchers have become friends.' },
    { phraseId: 'mutual_distrust.medium.02', text: '{actor} moved the money after {target} asked about it.' },
    { phraseId: 'mutual_distrust.medium.03', text: '{target} accused {actor} of lying. {actor} was, and so was {target}.' },
    { phraseId: 'mutual_distrust.medium.04', text: '{actor} and {target} were offered a good trade if they worked together. Neither would sign.' },
    { phraseId: 'mutual_distrust.medium.05', text: '{actor} has warned people about {target}. {target} has warned the same people about {actor}.' },
    { phraseId: 'mutual_distrust.medium.06', text: '{target} came to talk and left a sword at the door. {actor} asked about the knife.' },
    { phraseId: 'mutual_distrust.medium.07', text: '{actor} and {target} send their letters through a third person, who charges both of them.' },
    { phraseId: 'mutual_distrust.medium.08', text: '{actor} broke the agreement because {target} was about to. {target} says the same.' },
    { phraseId: 'mutual_distrust.medium.09', text: '{actor} and {target} each hold something that the other wants back.' },
    { phraseId: 'mutual_distrust.medium.10', text: '{target} sent {actor} an apology. {actor} is looking for the trick in it.' },
    { phraseId: 'mutual_distrust.medium.11', text: '{actor} and {target} had a chance to make peace. Each waited for the other to speak first.' },
    { phraseId: 'mutual_distrust.medium.12', text: '{actor} changed the locks. So did {target}.' },
  ],
  'mutual_distrust.high': [
    { phraseId: 'mutual_distrust.high.01', text: '{actor} and {target} have each sworn to see the other ruined.' },
    { phraseId: 'mutual_distrust.high.02', text: '{actor} will not stay in a town where {target} is, and sleeps with a chair against the door.' },
    { phraseId: 'mutual_distrust.high.03', text: '{target} says that {actor} tried to have {target} killed. {actor} says the same of {target}.' },
    { phraseId: 'mutual_distrust.high.04', text: '{actor} and {target} have made their friends choose. Some have chosen neither, and miss them both.' },
    { phraseId: 'mutual_distrust.high.05', text: '{actor} and {target} met to end the quarrel. Both brought armed men, and nobody sat down.' },
    { phraseId: 'mutual_distrust.high.06', text: '{target} has offered money for news of {actor}. {actor} has offered more.' },
    { phraseId: 'mutual_distrust.high.07', text: '{actor} and {target} have ruined two traders between them, and neither trader had done anything.' },
    { phraseId: 'mutual_distrust.high.08', text: 'Nobody remembers how it began between {actor} and {target}. Both of them say that they do.' },
    { phraseId: 'mutual_distrust.high.09', text: '{actor} was asked to forgive {target}, and laughed for some time.' },
    { phraseId: 'mutual_distrust.high.10', text: '{target} has {actor}\'s name on a list. {actor} has a list as well.' },
    { phraseId: 'mutual_distrust.high.11', text: '{actor} and {target} no longer send letters. They send people.' },
    { phraseId: 'mutual_distrust.high.12', text: '{actor} would lose an arm if {target} lost two.' },
  ],
};

// ═══════════════════════════════════════════════════════════════════
// 8. SPHERE INFLUENCE EVENTS
// ═══════════════════════════════════════════════════════════════════

/**
 * Atmospheric prose for sphere influence changes at locations.
 * Keys: {sphere}.{direction} where direction is 'gaining' or 'losing'.
 * Used when a location\'s sphere influence shifts (8 spheres × 2 directions = 16 entries).
 * Values contain {location} placeholder.
 */
export const SPHERE_INFLUENCE_EVENTS: Record<string, string> = {
  'force.gaining': '{location} trembles with newfound {adj} power — the threads of fate grow taut, resonant with {noun}.',
  'force.losing': 'The {adj} grip on {location} falters. Its {noun} drains like water through breaking stone.',

  'matter.gaining': '{location} anchors itself deeper, its foundations growing {adj}, immovable. The world\'s {noun} settles into stone.',
  'matter.losing': '{location} grows {adj}, insubstantial — walls crack, earth shifts. The {noun} that held it steady slips away.',

  'energy.gaining': '{location} blazes with {adj} vitality, fire dancing across every surface. The {noun} here burns bright and dangerous.',
  'energy.losing': '{location} dims, the {noun} draining from its streets and spires. Darkness settles in, {adj} and absolute.',

  'life.gaining': '{location} blooms in impossible ways — growth erupts where none should flourish, {adj} and unstoppable. The {noun} here multiplies.',
  'life.losing': 'Death creeps through {location}. Plants wither, animals flee, and the {adj} pulse of {noun} fades to silence.',

  'mind.gaining': '{location} sharpens, its people growing {adj} and perceptive. Secrets cannot hide here anymore. The {noun} cuts like glass.',
  'mind.losing': 'Fog rolls across {location}, {adj} and suffocating. The {noun} of wisdom scatters, leaving only confusion and numbness.',

  'spirit.gaining': '{location} hums with {adj} presence — the veil thins, and other worlds press close. The {noun} of the sacred grows tangible.',
  'spirit.losing': 'The {adj} aura around {location} fades. Its spiritual {noun} withdraws, leaving the place hollow and mortal.',

  'time.gaining': '{location} resonates with ancient {noun} — the past and future draw close here, {adj} and inescapable. Chronology bends.',
  'time.losing': '{location} slips free from history\'s grip. Its {noun} scatters into the eternal now, {adj} and untethered.',

  'entropy.gaining': '{location} crumbles imperceptibly, its {adj} decay accelerating. The {noun} of dissolution spreads like rust through stone.',
  'entropy.losing': '{location} stabilizes, held fast against the end. The {noun} that threatened to unmake it retreats, {adj} and distant.',
};

// ═══════════════════════════════════════════════════════════════════
// 9. SEASONAL VOCABULARY
// ═══════════════════════════════════════════════════════════════════

/**
 * Seasonal word banks and atmosphere descriptions.
 * Used to flavor prose based on the current season.
 * Each season has adjectives, verbs, and an atmosphere string.
 */
export const SEASONAL_VOCABULARY: Record<string, {
  adjectives: string[];
  verbs: string[];
  atmosphere: string;
}> = {
  spring: {
    adjectives: ['verdant', 'fragile', 'awakening', 'tender', 'hopeful', 'violent'],
    verbs: ['bloomed', 'burst', 'stirred', 'trembled', 'rushed', 'thawed'],
    atmosphere: 'The world wakes with {adj} urgency. Life demands attention, impossible to ignore — growth breaking through dark soil.',
  },
  summer: {
    adjectives: ['golden', 'blazing', 'abundant', 'relentless', 'ripe', 'oppressive'],
    verbs: ['flourished', 'burned', 'ripened', 'seared', 'sweltered', 'consumed'],
    atmosphere: 'Heat bears down {adj} and inescapable. Everything reaches peak — power and excess press upon the land like a hand upon the heart.',
  },
  autumn: {
    adjectives: ['dying', 'crimson', 'bittersweet', 'waning', 'beautiful', 'fading'],
    verbs: ['withered', 'scattered', 'darkened', 'withdrew', 'transformed', 'descended'],
    atmosphere: 'The world exhales its last {adj} breath. Splendor and death dance together — seasons turn, and nothing stays.',
  },
  winter: {
    adjectives: ['frozen', 'merciless', 'eternal', 'stark', 'dead', 'silent'],
    verbs: ['froze', 'crystallized', 'entombed', 'stilled', 'shattered', 'numbed'],
    atmosphere: 'Ice locks all motion. The land sleeps {adj} and deeply, waiting for the world\'s next awakening — or else remaining frozen in shadow.',
  },
};

// ═══════════════════════════════════════════════════════════════════
// 10. ECHO FLAVOR TEXTS
// ═══════════════════════════════════════════════════════════════════

/**
 * Brief flavor text for echo revelations in the Ascendant interface.
 * 12 templates with {archetype}, {sphere}, {outcome} placeholders.
 * Used to add texture to the echo selection moment when choosing which echo to pursue.
 */
export const ECHO_FLAVOR_TEXTS: string[] = [
  'A fragment of {archetype}, forever changed by {sphere}. The memory {outcome} in eternal darkness.',
  'The {archetype}\'s final choice: surrender to {sphere} or transcend it? The answer waits in {outcome}.',
  '{sphere} marked this {archetype} in ways few could fathom. What {outcome} when the echo reveals the truth?',
  'This {archetype} walked a path {sphere} had paved. The ending {outcome} beyond mortal understanding.',
  '{outcome} — the only word for what {sphere} did to the {archetype}\'s soul.',
  'The {archetype} knew what {sphere} demanded. In the end, they {outcome} to its weight.',
  'A {archetype} consumed by their devotion to {sphere}. The chronicle {outcome} this in darkness and awe.',
  'When {sphere} finally spoke to this {archetype}, everything {outcome} in a single breath.',
  'The {archetype}\'s story is written in {sphere}\'s language. Each echo {outcome} a different verse.',
  'What would the {archetype} have chosen, if {sphere} had not chosen first? This echo {outcome} the question.',
  'The {archetype} became a thread in {sphere}\'s tapestry. The pattern {outcome} long ago.',
  'Some echoes speak of triumph. Others of {outcome} — when {sphere} and {archetype} became one.',
];

// ═══════════════════════════════════════════════════════════════════
// 11. STEALTH DETECTION PROSE
// ═══════════════════════════════════════════════════════════════════

/**
 * Prose for stealth & detection state transitions.
 * Keys: {observer_type}.{transition} where observer_type is 'mortal' or 'rival'.
 * Transitions: unaware_to_suspicion, suspicion_to_realization, realization_to_worship, worship_to_fanaticism (mortal)
 *              unaware_to_suspicion, suspicion_to_investigation, investigation_to_confirmation, confirmation_to_opposition (rival).
 * Values contain {location} and {sphere} placeholders.
 * Used when detection level changes due to player actions or agent witness events.
 */
export const STEALTH_DETECTION_PROSE: Record<string, string> = {
  // Mortal detection chain
  'mortal.unaware_to_suspicion': '{location}\'s people whisper of strange {adj} occurrences — a sign of {sphere}\'s touch, perhaps. Or mere coincidence? The threads are too {noun} to be certain.',
  'mortal.suspicion_to_realization': 'It is no longer whispers. {location} has seen the {adj} work of {sphere} with their own eyes. The proof hangs in the air like {noun}, undeniable.',
  'mortal.realization_to_worship': '{location} transforms. The people kneel before what they now understand — {sphere} walks among them, {adj} and real. Their devotion becomes {noun} and all-consuming.',
  'mortal.worship_to_fanaticism': 'Reason fails in {location}. The faithful burn with {adj} fervor, their love of {sphere} becoming {noun} and terrible. They would burn the world to please their god.',

  // Rival detection chain
  'rival.unaware_to_suspicion': 'Another god\'s fingerprints appear in {location} — {sphere}\'s markings, {adj} and deliberate. A rival\'s intelligence network stirs with {noun} concern.',
  'rival.suspicion_to_investigation': '{sphere}\'s presence in {location} is too {adj} to ignore. A rival god deploys their finest agents, the {noun} of conflict growing thick.',
  'rival.investigation_to_confirmation': 'Confirmation arrives with {adj} certainty — {sphere} is active, reshaping {location} and laying claim to what a rival believed was theirs. The {noun} of ambition ignites.',
  'rival.confirmation_to_opposition': 'War becomes inevitable. {location} is a prize no longer — it is a battlefield. Two gods claim {sphere}\'s domain, and the {adj} conflict spreads like {noun} across the land.',
};

// ═══════════════════════════════════════════════════════════════════
// 13. BORN NAMES
// ═══════════════════════════════════════════════════════════════════

/**
 * Name pool for newly born agents in agentLifecycle.ts.
 * Selected via seeded PRNG. Names are placeholder identities —
 * agents may acquire proper names through narrative events later.
 *
 * Mix of sphere-tinted, culture-neutral, and poetic names.
 */
export const BORN_NAMES = [
  // Original pool
  'Newborn of the Weave', 'Child of Embers', 'Seedling of the Veil',
  'Heir of the Forge', 'Wanderer Reborn', 'Whisper of Dawn',
  'Thread of Fate', 'Echo of the Past', 'Spark of the New',
  'Voice of the Unwritten',
  // Sphere-tinted
  'Ember of Force', 'Clay-Born', 'Shard of Light',
  'Thorn of Life', 'Thought-Touched', 'Spirit-Kissed',
  'Daughter of Hours', 'Son of Entropy',
  // Poetic / culture-neutral
  'The Unnamed', 'A Quiet Arrival', 'Born Between Tides',
  'First Breath of Morning', 'Child of Broken Ground',
  'Stranger on the Threshold', 'The One Who Came After',
  'Dream-Woken', 'Ash and Promise', 'The Unlooked-For',
  // Wonder-tinted
  'Gift of the Season', 'Laughter in the Ruins',
  'Small Miracle', 'Hope Against Hope',
  // Foundation-tinted (Chaos)
  'Storm Without Warning', 'The Unplanned', 'Crack in the Pattern',
  // Foundation-tinted (Order)
  'The Expected', 'Measure of the Day', 'Child of the Sequence',
  // Foundation-tinted (Light)
  'Born in Full View', 'Morning\'s Witness', 'The Clearly Seen',
  // Foundation-tinted (Darkness)
  'Shadow\'s New Thread', 'The Hidden Arrival', 'Dusk-Cradled',
];

// ═══════════════════════════════════════════════════════════════════
// 14. WONDER CONTENT
// ═══════════════════════════════════════════════════════════════════

/**
 * WONDER_VIGNETTES — Short prose fragments describing moments of unexpected beauty,
 * awe, or transcendence in the game world. These are sphere-neutral and always set
 * against a backdrop of decay or struggle, making the wonder feel earned and meaningful.
 *
 * Used to punctuate the narrative with moments of light breaking through darkness —
 * the "Threadbare" aesthetic: rare beauty, fleeting grace, wonder layered over grief.
 */
export const WONDER_VIGNETTES: string[] = [
  'For a single breath, the clouds parted and light fell on the ruins like a benediction.',
  'A child\'s laughter echoed through the market — the first anyone could remember in weeks.',
  'The old tower, forgotten for centuries, suddenly caught the sunset. For a moment, it burned gold.',
  'In the mud and ash, a flower bloomed — small, defiant, impossible.',
  'The refugee gave the last of their bread to a stranger. In that gesture, the world felt less broken.',
  'An enemy laid down their weapon without a word. In the silence that followed, something shifted.',
  'The bells rang again. No one could remember the sound. It felt like forgiveness.',
  'Two rivals stood together against the storm. For the first time, neither raised a hand.',
  'The plague-marked child smiled. It was the first time the healer had seen them without pain.',
  'The song rose from a hundred throats — a memory of what the world used to be, kept alive by voice alone.',
  'The prisoner was released. They stood in sunlight for the first time in years and wept.',
  'The scholar found the lost text, its pages yellowed but whole. Knowledge survived the fire.',
  'The stranger said "thank you" — three words that made the exhausted listener remember why they persisted.',
  'The war-torn field fell silent. For one heartbeat, the whole world held its breath.',
  'A hand reached out in the darkness and found another. Neither would be alone tonight.',
  'The ocean, which had seemed barren, suddenly glowed with bioluminescence — beauty hiding beneath despair.',
];

/**
 * WONDER_TRIGGERS — Conditions under which a wonder moment might manifest.
 * Each trigger has an id, a descriptive condition string, and a weight (0.1-1.0).
 * Weights reflect how often the trigger should fire relative to others.
 *
 * Conditions are descriptive (not executable code). The engine will evaluate these
 * contextually based on game state during CB-012 implementation.
 */
export const WONDER_TRIGGERS: Array<{ id: string; condition: string; weight: number }> = [
  { id: 'high_sphere_influence', condition: 'A sphere has achieved high influence in a location', weight: 0.6 },
  { id: 'after_dilemma_resolution', condition: 'A dilemma was resolved through cooperation or sacrifice', weight: 0.7 },
  { id: 'birth_event', condition: 'A new agent is born into the world', weight: 0.8 },
  { id: 'low_doom', condition: 'Doom clock is below 25% and world feels hopeful', weight: 0.4 },
  { id: 'cultural_celebration', condition: 'A culture achieves a major milestone or celebration', weight: 0.5 },
  { id: 'agent_bond_formed', condition: 'Two agents form a strong bond or alliance', weight: 0.6 },
  { id: 'first_visit_location', condition: 'The avatar discovers a new location', weight: 0.5 },
  { id: 'intervention_success', condition: 'A divine intervention produces unexpected positive outcomes', weight: 0.7 },
  { id: 'mandate_progress', condition: 'A mandate reaches a major milestone or completion', weight: 0.5 },
  { id: 'peaceful_tick', condition: 'A tick passes with no deaths, no conflict, no escalation', weight: 0.3 },
];

/**
 * SPHERE_WONDER_FLAVORS — Sphere-specific wonder phrases. Each Creation Sphere has
 * 3 unique wonder-related flavor descriptors that can be woven into wonder vignettes
 * or serve as modifiers for wonder moments when a particular sphere is dominant.
 *
 * Used to add narrative texture: a Force-flavored wonder feels different from
 * a Mind-flavored wonder, even if they're describing the same moment.
 */
export const SPHERE_WONDER_FLAVORS: Record<string, string[]> = {
  force: [
    'a blade singing in the wind',
    'the clean ring of iron on iron',
    'strength given freely',
  ],
  matter: [
    'stone that remembers its shape',
    'earth breaking open to reveal growth',
    'something solid and real you can hold',
  ],
  energy: [
    'light spilling through broken windows',
    'a spark that refuses to die',
    'warmth spreading through cold hands',
  ],
  life: [
    'a heartbeat where silence had reigned',
    'green pushing through ash',
    'breath returning to the broken',
  ],
  mind: [
    'a truth suddenly, crystalline and clear',
    'understanding blooming between strangers',
    'knowledge passed like a precious gift',
  ],
  spirit: [
    'a presence felt but not named',
    'grace descending without warning',
    'connection across the void',
  ],
  time: [
    'a moment stretched into eternity',
    'the past and future aligned as one',
    'a second chance, against all odds',
  ],
  entropy: [
    'beauty in decay, pattern in chaos',
    'the phoenix-moment of necessary ending',
    'transformation through dissolution',
  ],
};

// ─── Outcome-Band Narrative Tag Flavors (Phase 6) ─────────────────────────────

/**
 * Prose fragments keyed by outcome narrativeTag.
 * Used by enrichProse() to inject band-specific flavor into encounter prose.
 * Minimum-viable entries for Slice A; full rewrite in Slice B.
 */
/** Short single-line flavor text shown on the MTG-style outcome card face per band. */
export const OUTCOME_BAND_CARD_FLAVOR: Partial<Record<string, string>> = {
  surge:       'The thread answers, full and clear.',
  fortunate:   'The thread held — barely, but held.',
  neutral:     'The work continues.',
  strained:    'Progress won at a price already spent.',
  setback:     'The moment passes before it can be seized.',
  catastrophe: 'Something fundamental comes apart.',
};

export const OUTCOME_BAND_PROSE: Record<string, string[]> = {
  surge: [
    'a pulse of certainty, clean and absolute',
    'momentum gathered like a tide answering the moon',
    'something essential clicking into place',
  ],
  neutral: [
    'steady progress, no more and no less',
    'the work moving forward as work does',
    'a step taken, a step completed',
  ],
  strained: [
    'ground held at a price already spent',
    'success tasting of effort and scrape',
    'progress won through gritted persistence',
  ],
  fortunate: [
    'a near-miss that teaches more than a clean win',
    'the thread held — barely, but held',
    'almost, and almost counts for something',
  ],
  setback: [
    'the moment passing before it could be seized',
    'effort meeting resistance that would not yield',
    'a gap between reaching and grasping',
  ],
  catastrophe: [
    'something fundamental coming apart',
    'a cost that compounds beyond the immediate',
    'the kind of failure that leaves marks',
  ],
};

