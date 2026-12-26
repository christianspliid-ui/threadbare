// src/data/ambition-templates.ts
//
// Starter ambition content library — 10 standard templates, 3 grievance templates,
// and 7 event-minted templates.
//
// ─── THR-1562 — every reach number here is a reach share (0–1) ─────────────────
//
// `reachFloors`, `reachAffinity` and `agent_reach_above/below` thresholds are read on
// the reach share (`computeReachShare`: effective raw ÷ REACH_SHARE_FULL_RAW, capped at
// 1). The 25 `agent_reach_above` milestone thresholds were multiplied once by
// AMBITION_MILESTONE_RESCALE (1.25, capped at 1.0) when they moved onto the share, so
// milestones are paced by growth rather than met on first check. Floors and
// abandonment triggers kept their values. `ambitionTemplatesReachScale.test.ts` pins
// that no raw-scale number can be authored here again.
//
// ─── THR-813 — retired selection keys, and why ────────────────────────────────
//
// This file was the sole home of all 21 trait refs that survived THR-800/THR-808's
// repointing. THR-813 took the per-class decision the ratchet had been deferring.
//
// The governing rule is the UL's, not this file's (`Docs/ubiquitous-language/Traits.md`
// § Trait Ref): **a hook must reference a trait some producer actually mints — a ref
// that names a trait nothing creates is an authoring defect, not a missing engine
// feature.** Two corollaries decided the classes without needing a per-ref opinion:
//
//   1. A trait definition may only be minted inside a category, and *a category is a
//      lifecycle contract* (UL § Trait Category) — the contract names the producer. So
//      "just add a definition" is not available: you adopt a producer or you do not
//      mint. None of the ten contracts covers a biographical selection key.
//   2. The phantom-grant route (a bare `trait_grant` key with no definition) is canon-
//      illegal here. A grant key has no display name and no visibility, and THR-789's
//      canon is that an object's traits are always visible in its interface once known.
//      A key that can never be displayed cannot be identity.
//
// **Retired (13 refs, 14 sites).** `apostate`, `barren_line`, `exile`, `incurious` (×2),
// `noble_blood`, `obsessive`, `pacifist`, `perfectionist`, `pioneer`, `plague_bearer`,
// `rooted`, `ruin_delver`, `veil_blind` — removed from `blockingTraits` / `boostingTraits`
// below. Each was a real authoring intent ("a pacifist should not take the conquest
// ambition") that the trait vocabulary cannot express, and THR-800 rightly declined to
// force-fit them onto approximate live traits — a mistaken blocker silently excludes
// agents who should qualify, which is worse than the dead one it replaces.
//
// Removal is **behaviour-identical by construction**, not by measurement luck.
// `passesEligibility` and `scoreDesirability` (`src/engine/ambitionSelection.ts`) both
// test `agent.traits.includes(ref)`; a ref no producer mints is never in that array, so
// a dead blocker never blocked (permissive) and a dead boost never scored (zero weight).
// Every *boosting* site retained at least one live key, so no ambition lost its trait
// signal; every *blocking* site emptied, which is what it already evaluated to.
//
// The concepts are not lost — they are unbuilt. A later wave that mints, say, an innate
// `noble_blood` against a real producer re-authors the boost deliberately, which is the
// direction the UL rule points. What is gone is the claim that the vocabulary exists.
//
// **Kept dead, deliberately (8 refs).** The four `destiny.*` refs wait on the wave that
// fills that reserved category, and `rare_ore_secured` wants a resource model — both
// unchanged from THR-808. The three class-3 abandonment flags (`accepted_exile`,
// `homeless_wanderer`, `made_peace_with_the_land`) are the ones THR-813 expected to
// discharge and could not, for a reason worth recording because it is not obvious:
//
//   An abandonment trigger is evaluated every tick from the ambition's first, with no
//   grace period, and it takes priority over milestones (`ambitionLifecycle.ts`). So a
//   trigger authored as a bare *current-state* predicate fires immediately unless the
//   ambition's own eligibility gate makes that state impossible at assignment. The safe
//   idiom is visible in `ambition_dominate_trade`: its trigger is `gold < 0.2` and its
//   `reachFloors` demand `gold >= 0.4`, so the floor supplies the guarantee.
//
//   All three of these describe a *loss* — home given up, kin gone, the road ended. The
//   available proxies (zero `loyalty` bonds; outside the homeland; not having moved) are
//   all true for a typical agent at assignment, and none of the three ambitions gates on
//   them, so every repoint would abandon on tick one. That is the inverted-risk failure
//   THR-812 fixed for `target_agent_eliminated`, and re-introducing it in abandonment
//   form would be strictly worse than the dead refs: today these ambitions merely never
//   abandon, whereas a misfiring trigger would mean they never *run*.
//
// ─── THR-822 — two of those three discharged, and the third's reason sharpened ────
//
// The blocker above was real but was stated one level too generally. What made the
// repoints unsafe was not that the proxies were *current-state* predicates — it was
// that they were measured over the **agent's** history rather than the **ambition's**.
// Supply a measurement window and the danger disappears arithmetically:
//
//   `agent_settled_since` / `agent_away_from_origin` count dwell from
//   `max(arrivedTick, assignedTick)`, where `assignedTick` is this ambition's own. Such
//   a trigger *cannot* hold before `assignedTick + minTicks`, whatever the agent was
//   doing beforehand. That is a stronger guarantee than the `ambition_dominate_trade`
//   idiom above, which relies on an eligibility floor happening to exclude the state.
//
// So `made_peace_with_the_land` became `agent_settled_since` on `flee the ravaged land`
// and `accepted_exile` became `agent_away_from_origin` on `reclaim homeland`. Both now
// read live state: residence is *observed* every interval from `phaseAmbitionProgress`
// rather than written by the ~24 `located_at` writers, so no mover can drift out of
// coverage (`src/engine/agentResidence.ts` § "Why an observer").
//
// `homeless_wanderer` stays dead, and its reason is now the narrower one: "nothing left
// to guard" is a **loss of bonds**, not a question about where the bearer is standing.
// Residence cannot express it, and the bond-count proxy still fires at assignment for
// the same reason it always did — `ambition_protect_kin` gates on no bond floor. It
// wants loss *history* (bonds that existed and ended), which nothing records. See the
// `KNOWN_DEAD` block in `src/engine/__tests__/traitRefReconciliation.test.ts`.

import type { AmbitionTemplate } from '../types/ambition';
import type { AmbitionStrategicProfile } from '../types/strategicAction';
import { SETTLED_DWELL_TICKS, EXILE_ACCEPTED_DWELL_TICKS } from '../engine/agentResidence';
import { SETTLEMENT_TIER_SUBTYPES } from './faction-purse-constants';
import {
  DOMINATE_TRADE_COMPLETION,
  DOMINATE_TRADE_LANES_MIN,
  DOMINATE_TRADE_MEANS_TIER,
} from './undertaking-economy-constants';

// ─── Standard Ambition Templates ─────────────────────────────────────────────

export const AMBITION_TEMPLATES: readonly AmbitionTemplate[] = [
  // 1. Dominate Regional Trade (dominion) — Gold/Eye
  {
    id: 'ambition_dominate_trade',
    displayName: 'Dominate Regional Trade',
    category: 'dominion',
    reachFloors: { gold: 0.4, eye: 0.3 },
    requiredTraits: [],
    blockingTraits: ['trait.core.core_warmth.vice'],
    sphereAffinities: ['matter', 'mind'],
    bondModifiers: [{ bondType: 'trade_partner', modifier: 0.3 }],
    boostingTraits: ['trait.mastery.trade-baron', '#social'],
    reachAffinity: { gold: 0.8, eye: 0.5, shadow: 0.2, heart: 0.2 },
    strategicProfile: {
      behaviorFamily: 'merchant-expansion',
      preferredVerbs: ['gather_info', 'create', 'control', 'change'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.use.route',
        'cell.change_lower.route',
        'cell.observe.route',
        'cell.observe.location',
        'cell.create.route',
        'cell.control_claim.route',
        'cell.control_seize.route',
        'cell.create.place',
        'cell.change_raise.location',
        // Yield and leverage (THR-1439). A magnate's two active moves: taxing a market
        // they hold, and widening a lane they own so it carries more. Appended, per the
        // THR-1308 lesson below.
        'cell.use.location',
        'cell.change_raise.route',
      ],
      templateIds: [
        'strategic_survey_market',
        'strategic_negotiate_storage',
        'strategic_establish_trade_route',
        'strategic_build_warehouse',
        'strategic_found_guild_chapter',
        // THR-1308: appended, not inserted. `generateStrategicCandidates` walks this
        // list in order and breaks at STRATEGIC_MAX_CANDIDATES_PER_AMBITION, so a
        // mid-list insert silently pushes a shipped verb out of reach — it pushed
        // `strategic_found_guild_chapter` past the cap and took two test files with it.
        'strategic_extend_route',
      ],
      reachEmphasis: { gold: 0.8, eye: 0.5, shadow: 0.2, heart: 0.2 },
    },
    milestones: [
      {
        id: 'trade_bonds',
        condition: { type: 'agent_has_bonds', minCount: 3, basis: 'trade' },
        prose: ['{name} now has three partners who trade on a handshake.'],
      },
      {
        id: 'trade_location',
        condition: { type: 'agent_controls_location', locationType: ['market', 'market-district'] },
        prose: ['{name} runs a market. The stallholders pay {them} their rent.'],
      },
      {
        id: 'trade_gold_mastery',
        condition: { type: 'agent_reach_above', reach: 'gold', threshold: 0.875 },
        prose: ['No merchant in the region will quote a price before asking what {name} is charging.'],
      },
      // THR-1967 (undertakings S3): met by the work itself — lanes opened, claimed or
      // seized, and the Means trade runs and tolls pay.
      {
        id: 'trade_lanes',
        condition: { type: 'agent_holds_lanes', minCount: DOMINATE_TRADE_LANES_MIN },
        prose: ['{name} holds trade roads of {their} own now, and takes a toll on them.'],
      },
      {
        id: 'trade_means',
        condition: { type: 'agent_means_at_least', tier: DOMINATE_TRADE_MEANS_TIER },
        prose: ['{name} has more coin than the strongbox will take, and has ordered a second.'],
      },
    ],
    completion: DOMINATE_TRADE_COMPLETION,
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'gold', threshold: 0.2 },
        prose: ['{name} is out of money, and others have taken over the routes.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} means to own the trade roads of this region, one contract at a time.',
      '{They} counted the carts on the road one morning and worked out what a toll would bring in.',
    ],
    milestoneProse: {
      trade_bonds: ['{name} now has three partners who trade on a handshake.'],
      trade_location: ['{name} runs a market. The stallholders pay {them} their rent.'],
      trade_gold_mastery: ['No merchant in the region will quote a price before asking what {name} is charging.'],
      trade_lanes: ['{name} holds trade roads of {their} own now, and takes a toll on them.'],
      trade_means: ['{name} has more coin than the strongbox will take, and has ordered a second.'],
    },
    completionProse: [
      '{name} runs the trade of the whole region. Nothing is sold there without {their} say.',
    ],
    abandonmentProse: [
      '{name} has given up on ruling the region\'s trade.',
    ],
  },

  // 2. Conquer Territory (dominion) — Iron/Heart
  {
    id: 'ambition_conquer_territory',
    displayName: 'Conquer Territory',
    category: 'dominion',
    reachFloors: { iron: 0.4, heart: 0.3 },
    requiredTraits: [],
    // THR-813: retired `pacifist` — no producer, no category contract. See file header.
    blockingTraits: [],
    sphereAffinities: ['force', 'mind'],
    bondModifiers: [{ bondType: 'vassal', modifier: 0.4 }],
    boostingTraits: ['trait.mastery.battle-hardened', 'trait.personality.iron.vice'],
    reachAffinity: { iron: 0.8, heart: 0.6, eye: 0.3 },
    strategicProfile: {
      behaviorFamily: 'warlord-expansion',
      preferredVerbs: ['gather_info', 'create', 'destroy', 'control'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        // The ownership of people-things (THR-1438). Placed at the head of the list
        // for the THR-1388 reason the destroys below were: all five are self-gating —
        // a claim needs a commander who has died, a mutiny needs a company already
        // frayed, a coup needs a quarrel inside the faction — so they refuse before
        // generating a candidate and cost the walk nothing on the ticks they are not
        // available. At the tail they would simply never be reached on the ticks they are.
        'cell.control_claim.army',
        'cell.control_claim.company',
        'cell.control_seize.army',
        'cell.control_seize.company',
        'cell.observe.army',
        'cell.create.army',
        'cell.change_raise.army',
        'cell.destroy.army',
        'cell.change_lower.location',
        'cell.observe.location',
        'cell.destroy.location',
        'cell.control_seize.location',
        'cell.create.company',
        'cell.change_raise.company',
        'cell.destroy.company',
        'cell.control_seize.place',
        // THR-1560 — a conqueror clears the land they hold of the beast that dens near it.
        // Measured on seed 42 at 300 ticks: no deciding mortal held a vengeance or devotion
        // ambition, and the plan's routes founded zero hunts; this is the commonest Iron-led
        // deciding ambition. The monster type's own doors still gate it (a scar, a
        // grievance, a den near home), so a conqueror hunts only a beast they have a
        // reason to. Decided under the 2026-09-11 delegation; veto invited on THR-1533.
        'cell.destroy.monster',
        'cell.observe.monster',
      ],
      templateIds: [
        'strategic_scout_defenses',
        // THR-1388 — the profile's three destroys sit ahead of the always-available verbs,
        // the THR-1309 pattern: the walk breaks at STRATEGIC_MAX_CANDIDATES_PER_AMBITION,
        // and at positions 9–10 of 10 blockade and raze were proposed zero times in 300 ticks on
        // seeds 42 and 99 (the THR-1388 probe). Both are motive-gated and self-gating —
        // with no licensed target the slot passes straight on — so the always-available
        // verbs lose nothing they would otherwise have had.
        'strategic_raid_supply_lines',
        'strategic_blockade_route',
        'strategic_raze_settlement',
        'strategic_recruit_warband',
        // THR-1309: placed beside the verb it continues, not appended. The cap is
        // `min(2, max(1, floor(5 / templateIds.length)))` = 1 candidate per template
        // with a break at 5 per ambition, so on a list this long a trailing entry is
        // reached only when five earlier templates find no targets — and this one
        // self-gates already (its target rule returns nothing until the commander
        // actually holds a band). Trailing *and* self-gating would be dead content.
        'strategic_reinforce_warband',
        'strategic_fortify_position',
        'strategic_establish_garrison',
        'strategic_recruit_companions',
      ],
      reachEmphasis: { iron: 0.8, heart: 0.6, eye: 0.3 },
    },
    milestones: [
      {
        id: 'conquer_followers',
        condition: { type: 'agent_has_bonds', minCount: 4, basis: 'loyalty' },
        prose: ['Four fighters have sworn to follow {name}. It is a small army, but it is one.'],
      },
      {
        id: 'conquer_hold',
        condition: { type: 'agent_controls_location', locationType: 'castle' },
        prose: ['{name} holds a castle. The flag has been changed.'],
      },
      {
        id: 'conquer_iron',
        condition: { type: 'agent_reach_above', reach: 'iron', threshold: 0.875 },
        prose: ['People have stopped challenging {name}. The last few were carried home.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'iron', threshold: 0.15 },
        prose: ['{name} can no longer fight well enough to hold on to land.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} wants land, and is willing to take it from whoever has it now.',
      '{They} looked at a map and began to color parts of it in.',
    ],
    milestoneProse: {
      conquer_followers: ['Four fighters have sworn to follow {name}. It is a small army, but it is one.'],
      conquer_hold: ['{name} holds a castle. The flag has been changed.'],
      conquer_iron: ['People have stopped challenging {name}. The last few were carried home.'],
    },
    completionProse: [
      '{name} has taken the territory, and has set new border stones.',
    ],
    abandonmentProse: [
      '{name} has called off the conquest. The fighters have gone home.',
    ],
  },

  // 3. Forge Legendary Weapon (mastery) — Iron/Veil
  {
    id: 'ambition_forge_legend',
    displayName: 'Forge a Legendary Weapon',
    category: 'mastery',
    reachFloors: { iron: 0.4, veil: 0.3 },
    // THR-1348: the gate is retired. `master_smith` was the pool's only non-empty
    // `requiredTraits`, and its sole producer is a tier-4 cursed artifact's
    // `trait_grant` that `seedPossessions` can never deal — so `passesEligibility`
    // rejected every mortal on every seed before scoring ran, and the census read
    // 0 holders of any tier three seeds running. The trait stays real (the Anvil
    // still grants it) and moves to `boostingTraits` below, so the pairing keeps
    // a consumer. The reach floors are what make this a mastery ambition.
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['matter', 'energy'],
    bondModifiers: [],
    // THR-813: retired `perfectionist`; the live mastery boost carries this ambition.
    // THR-1348: `master_smith` boosts rather than gates (see `requiredTraits`).
    boostingTraits: ['trait.mastery.spell-weaver', 'master_smith'],
    reachAffinity: { iron: 0.7, veil: 0.6, stone: 0.3 },
    // THR-1297 slice 5: the `masterwork_item` kind's home ambition. A legend needs
    // both halves — the making, and the going out to find what it is made from —
    // so the chart verbs sit beside the forge ones rather than in a separate arc.
    strategicProfile: {
      behaviorFamily: 'builder-civic',
      preferredVerbs: ['create', 'change', 'gather_info'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.create.companion',
        'cell.change_raise.standing',
        'cell.create.item',
        'cell.create.place',
        'cell.create.location',
        'cell.change_raise.location',
        'cell.control_claim.place',
      ],
      templateIds: [
        'strategic_craft_masterwork',
        'strategic_chart_the_wilds',
        'strategic_walk_the_unmapped',
      ],
      reachEmphasis: { iron: 0.7, veil: 0.6, stone: 0.3 },
    },
    milestones: [
      {
        id: 'forge_materials',
        // THR-1348: `rare_ore_secured` was a dead trait (no resource model produces
        // it — `traitRefReconciliation.test.ts`). Stone is the finding reach: the
        // right metal, found at last.
        condition: { type: 'agent_reach_above', reach: 'stone', threshold: 0.375 },
        prose: ['{name} has learned to work stone and metal well enough to begin the weapon.'],
      },
      {
        id: 'forge_veil',
        condition: { type: 'agent_reach_above', reach: 'veil', threshold: 0.75 },
        prose: ['{name} has found out how to put magic into steel. The first try took off an eyebrow.'],
      },
      {
        id: 'forge_iron',
        condition: { type: 'agent_reach_above', reach: 'iron', threshold: 0.875 },
        prose: ['The blade {name} is making can split a hair. {name} says that it is not finished.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        // THR-1348: the reach-floor mirror — a hand that loses its iron lets the
        // forge go cold. Replaces `agent_lacks_trait master_smith`, which fired on
        // tick one for every holder once the gate above was retired.
        condition: { type: 'agent_reach_below', reach: 'iron', threshold: 0.3 },
        prose: ['{name} has lost the skill for it. The blade lies half made.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} wants to make one weapon that people will still talk about in a hundred years.',
      '{They} {have} a drawing of a sword folded in {their} coat, and {have} changed it many times.',
    ],
    milestoneProse: {
      forge_materials: ['{name} has learned to work stone and metal well enough to begin the weapon.'],
      forge_veil: ['{name} has found out how to put magic into steel. The first try took off an eyebrow.'],
      forge_iron: ['The blade {name} is making can split a hair. {name} says that it is not finished.'],
    },
    completionProse: [
      '{name} has finished the weapon. It needs a name now.',
    ],
    abandonmentProse: [
      '{name} has let the forge go out. The weapon will not be made.',
    ],
  },

  // 4. Achieve Arcane Enlightenment (mastery) — Veil/Eye
  {
    id: 'ambition_arcane_enlightenment',
    displayName: 'Achieve Arcane Enlightenment',
    category: 'mastery',
    reachFloors: { veil: 0.4, eye: 0.3 },
    requiredTraits: [],
    // THR-813: retired `veil_blind` — no producer, no category contract.
    blockingTraits: [],
    sphereAffinities: ['mind', 'spirit'],
    bondModifiers: [{ bondType: 'mentor', modifier: 0.2 }],
    boostingTraits: ['#eye', '#veil'],
    reachAffinity: { veil: 0.9, eye: 0.5, star: 0.3 },
    strategicProfile: {
      behaviorFamily: 'scholar-seeker',
      preferredVerbs: ['gather_info', 'create', 'control'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.use.power',
        // Learning is casting's obvious sibling and this profile is where the caster
        // already lives (THR-1429). A cell listed in no profile is enumerated by
        // nobody — `profiledAmbitionIdsFor` returns the empty set and even the review
        // lever cannot start it — so this line is what makes the cell reachable.
        'cell.create.power',
        'cell.observe.place',
        'cell.create.item',
        'cell.create.place',
        'cell.use.agreement',
        'cell.destroy.agreement',
      ],
      templateIds: [
        'strategic_research_archive',
        'strategic_investigate_anomaly',
        'strategic_write_treatise',
        'strategic_establish_research_circle',
        'strategic_mount_expedition',
      ],
      reachEmphasis: { veil: 0.9, eye: 0.5, star: 0.3 },
    },
    milestones: [
      {
        id: 'arcane_veil_high',
        condition: { type: 'agent_reach_above', reach: 'veil', threshold: 1 },
        prose: ['{name} can see how magic is put together, and has trouble looking at anything else.'],
      },
      {
        id: 'arcane_mentor',
        condition: { type: 'agent_has_bonds', minCount: 1, basis: 'arcane_tutelage' },
        prose: ['{name} has found a teacher of magic who will take a pupil.'],
      },
      {
        id: 'arcane_trait',
        condition: { type: 'agent_has_trait', trait: 'trait.mastery.spell-weaver' },
        prose: ['{name} works spells now without looking them up.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'veil', threshold: 0.15 },
        prose: ['{name} has lost the feel for magic. The books read like other books.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} wants to understand magic, and not only to use it.',
      '{They} read about people who had seen how the world is made, and want{s} to be one of them.',
    ],
    milestoneProse: {
      arcane_veil_high: ['{name} can see how magic is put together, and has trouble looking at anything else.'],
      arcane_mentor: ['{name} has found a teacher of magic who will take a pupil.'],
      arcane_trait: ['{name} works spells now without looking them up.'],
    },
    completionProse: [
      '{name} understands magic as well as anybody alive. People travel a long way to ask {them} things.',
    ],
    abandonmentProse: [
      '{name} has given up the study of magic and sold most of the books.',
    ],
  },

  // 5. Found a Dynasty (legacy) — Gold/Heart/Star
  {
    id: 'ambition_found_dynasty',
    displayName: 'Found a Dynasty',
    category: 'legacy',
    reachFloors: { gold: 0.3, heart: 0.3 },
    requiredTraits: [],
    // THR-813: retired `barren_line` — no producer, no category contract.
    blockingTraits: [],
    sphereAffinities: ['life', 'time'],
    bondModifiers: [
      { bondType: 'heir', modifier: 0.5 },
      { bondType: 'spouse', modifier: 0.3 },
    ],
    // THR-813: retired `noble_blood`; the live mastery boost carries this ambition.
    boostingTraits: ['trait.mastery.silver-tongue'],
    reachAffinity: { gold: 0.6, heart: 0.7, star: 0.4 },
    strategicProfile: {
      behaviorFamily: 'court-political',
      preferredVerbs: ['create', 'control', 'change', 'gather_info'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        // The two mortal routes to a seat (THR-1438). A dynasty is the ambition that
        // is *about* who sits where, so both belong here — the candidacy first, since
        // it is gated on the seat standing empty and refuses instantly otherwise.
        'cell.control_claim.faction',
        'cell.control_seize.faction',
        'cell.create.faction',
        'cell.change_raise.standing',
        'cell.observe.faction',
        'cell.control_claim.location',
        'cell.control_claim.place',
        'cell.control_seize.place',
        'cell.destroy.faction',
        'cell.use.agreement',
        'cell.destroy.agreement',
        'cell.control_seize.item',
        // Yield and leverage (THR-1439). A dynasty holds court at the towns it took
        // (`claim × Location` is already on this list, so the harvest has something to
        // harvest), and calls in the favours its name has earned — which is the whole
        // of what a court-political ambition does with standing it cannot spend twice.
        'cell.use.location',
        'cell.use.standing',
      ],
      templateIds: [
        'strategic_assess_politics',
        'strategic_buy_influence',
        'strategic_secure_office',
        'strategic_organize_patronage',
        'strategic_establish_dynasty_seat',
        'strategic_found_order',
        'strategic_organize_festival',
        'strategic_establish_spy_network',
      ],
      reachEmphasis: { gold: 0.6, heart: 0.7, star: 0.4 },
    },
    milestones: [
      {
        id: 'dynasty_heir',
        condition: { type: 'agent_has_bonds', minCount: 1, basis: 'lineage' },
        prose: ['{name} has a child who will carry the family name.'],
      },
      {
        id: 'dynasty_seat',
        condition: { type: 'agent_controls_location', locationType: 'estate' },
        prose: ['{name} has an estate. There are rooms in it for people who are not born yet.'],
      },
      {
        id: 'dynasty_alliances',
        condition: { type: 'agent_has_bonds', minCount: 3, basis: 'alliance' },
        prose: ['Three families have signed an alliance with {name}.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        // THR-808: was `agent_lacks_trait: 'living'`. No producer has ever minted a
        // `living` trait, so the gate was permanently false and this ambition had no
        // reachable abandonment path. Aliveness is engine state, not a trait.
        condition: { type: 'agent_deceased' },
        prose: ['{name} has died before the family was secure.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} wants a family that will still matter when {they} {is} dead.',
      '{They} {have} begun to plan for grandchildren, and {have} not mentioned it to anyone.',
    ],
    milestoneProse: {
      dynasty_heir: ['{name} has a child who will carry the family name.'],
      dynasty_seat: ['{name} has an estate. There are rooms in it for people who are not born yet.'],
      dynasty_alliances: ['Three families have signed an alliance with {name}.'],
    },
    completionProse: [
      '{name} has founded a house that will last: an heir, a hall and allies.',
    ],
    abandonmentProse: [
      '{name} has given up on founding a house. The name will end with {them}.',
    ],
  },

  // 6. Escape a Cursed Land (survival) — Stone/Flesh
  {
    id: 'ambition_escape_cursed_land',
    displayName: 'Escape a Cursed Land',
    category: 'survival',
    reachFloors: { stone: 0.2, star: 0.2 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['entropy', 'life'],
    bondModifiers: [{ bondType: 'fellow_refugee', modifier: 0.3 }],
    boostingTraits: ['trait.mastery.steadfast', 'trait.condition.exhausted'],
    reachAffinity: { stone: 0.6, star: 0.7, shadow: 0.4 },
    // THR-1297 slice 5: leaving somewhere is a route-finding problem before it is
    // anything else. Walking and charting are what an escape actually consists of.
    strategicProfile: {
      behaviorFamily: 'wanderer-explorer',
      preferredVerbs: ['gather_info', 'change', 'create'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.observe.area',
        'cell.destroy.condition',
        'cell.create.item',
        'cell.create.route',
        'cell.create.location',
      ],
      templateIds: [
        'strategic_walk_the_unmapped',
        'strategic_chart_the_wilds',
        'strategic_follow_the_chart',
      ],
      reachEmphasis: { stone: 0.6, star: 0.7, shadow: 0.4 },
    },
    milestones: [
      {
        id: 'escape_endurance',
        condition: { type: 'agent_reach_above', reach: 'star', threshold: 0.625 },
        prose: ['{name} has got used to walking on very little food and sleep.'],
      },
      {
        // THR-841: was `agent_not_in_region: 'cursed'`, which was permanently false —
        // `'cursed'` is a quality of a place, never a region id, and region ids are
        // generated per world (`region_0…N`) so no authored literal can match one.
        // With `completion: { requires: 2, of: 2 }` below, that made this ambition
        // **uncompletable for every agent in every world** — strictly worse than the
        // 2-of-3 sibling in `ambition_reclaim_homeland`, and the reason the sweep
        // mattered more than the one site the ticket named.
        //
        // Escaping is leaving where you were, which is what the prose says and what
        // residence already observes. No literal for an author to get wrong.
        id: 'escape_exit',
        condition: { type: 'agent_not_in_origin_region' },
        prose: ['{name} is out of the cursed land. The grass here is green.'],
      },
    ],
    completion: { requires: 2, of: 2 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'star', threshold: 0.05 },
        prose: ['{name} is too worn out to go any further. The cursed land has {them}.'],
      },
    ],
    abandonmentCooldown: 30,
    selectionProse: [
      'The land here is making people ill. {name} means to get out before it is {their} turn.',
      '{They} {have} packed one bag, and {have} not told the neighbors.',
    ],
    milestoneProse: {
      escape_endurance: ['{name} has got used to walking on very little food and sleep.'],
      escape_exit: ['{name} is out of the cursed land. The grass here is green.'],
    },
    completionProse: [
      '{name} got out of the cursed land alive.',
    ],
    abandonmentProse: [
      '{name} has stopped trying to leave the cursed land.',
    ],
  },

  // 7. Uncover Ancient Secrets (discovery) — Eye/Veil/Stone
  {
    id: 'ambition_uncover_secrets',
    displayName: 'Uncover Ancient Secrets',
    category: 'discovery',
    reachFloors: { eye: 0.4, veil: 0.3 },
    requiredTraits: [],
    // THR-813: retired `incurious` — no producer, no category contract.
    blockingTraits: [],
    sphereAffinities: ['time', 'mind'],
    bondModifiers: [{ bondType: 'informant', modifier: 0.2 }],
    // THR-813: retired `ruin_delver`; the live `#eye` tag boost carries this ambition.
    boostingTraits: ['#eye'],
    reachAffinity: { eye: 0.8, veil: 0.5, stone: 0.4 },
    strategicProfile: {
      behaviorFamily: 'scholar-seeker',
      preferredVerbs: ['gather_info', 'create', 'control'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.create.agreement',
        'cell.observe.faction',
        'cell.observe.place',
        'cell.destroy.network',
        'cell.use.agreement',
        'cell.destroy.agreement',
        // THR-2031 — the treasure hunt's payoff: take up what the last age left lying.
        // Ahead of `create.item` so the per-ambition cap cannot starve it.
        'cell.control_claim.item',
        'cell.create.item',
        'cell.control_seize.item',
        // The seeker's road into the Powers seam (THR-1429, the division rule): what
        // an uncoverer of secrets learns is not only a mark, it is sometimes a spell.
        'cell.create.power',
        // The ring (THR-1430). Someone who wants to know what people buried is the
        // one who builds a web to hear it — and this ambition already owns
        // `destroy × Network` (rolling up someone else's), so the counter-play was
        // here before the thing it counters. Founding, growing and running it.
        'cell.create.network',
        'cell.change_raise.network',
        'cell.use.network',
        // Yield and leverage (THR-1439). The spy's signature verb: taking what somebody
        // else knows, so they no longer know it alone. This ambition already owns the
        // cultivating and pressing of marks, and `use × Network` is the same act at
        // scale — the theft is the one-handed version. `use × Standing` sits beside it
        // because an informant is often bought with a favour rather than with coin.
        'cell.control_seize.agreement',
        'cell.use.standing',
      ],
      templateIds: [
        'strategic_research_archive',
        'strategic_investigate_anomaly',
        'strategic_write_treatise',
        'strategic_establish_research_circle',
        'strategic_mount_expedition',
        // THR-1297 slice 5 — the `leverage_mark` arc's home. An ambition to uncover
        // what people buried is the one that most naturally turns up what a *living*
        // person buried, which is what a mark is. Cultivate → press → burn, in order.
        // (THR-1403 retired `strategic_expose_cache`, which used to close this list:
        // it was prose only, and a cache is not a world-object kind.)
        'strategic_cultivate_informant',
        'strategic_press_the_mark',
        'strategic_burn_the_mark',
      ],
      reachEmphasis: { eye: 0.8, veil: 0.5, stone: 0.4 },
    },
    milestones: [
      {
        id: 'secrets_ruin',
        condition: { type: 'agent_controls_location', locationType: 'ruin' },
        prose: ['{name} has the run of an old ruin, and has started at the bottom.'],
      },
      {
        id: 'secrets_eye',
        condition: { type: 'agent_reach_above', reach: 'eye', threshold: 0.875 },
        prose: ['{name} has put the old pieces together. Two of the kings in the history books were the same person.'],
      },
      {
        id: 'secrets_trait',
        condition: { type: 'agent_has_trait', trait: 'trait.reputation.shadow.positive' },
        prose: ['{name} has become known as somebody who can keep a secret, and people have begun to bring them.'],
      },
      // THR-1519: the road `create × Agreement` opens. The digger arranges a meeting
      // with the one the secret was about and keeps it — a kept word is how an
      // uncoverer of secrets earns the next one. Reads the `appointment_kept` Event
      // the seeding site writes; a missed meeting counts for nothing.
      {
        id: 'secrets_kept_word',
        condition: { type: 'agent_kept_appointment', minCount: 1 },
        prose: ['{name} came to a secret meeting when {they} had said {they} would, and was trusted with more.'],
      },
    ],
    // Four milestones, two required (THR-1519 added the fourth): a kept meeting is a
    // fourth road to the same end, not a harder end.
    completion: { requires: 2, of: 4 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'eye', threshold: 0.15 },
        prose: ['{name} has lost the thread of it. The notes no longer make sense to {them}.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} thinks that something was buried here on purpose, and wants to know what.',
      '{They} found one page of something, and {have} been looking for the rest since.',
    ],
    milestoneProse: {
      secrets_ruin: ['{name} has the run of an old ruin, and has started at the bottom.'],
      secrets_eye: ['{name} has put the old pieces together. Two of the kings in the history books were the same person.'],
      secrets_trait: ['{name} has become known as somebody who can keep a secret, and people have begun to bring them.'],
      secrets_kept_word: ['{name} came to a secret meeting when {they} had said {they} would, and was trusted with more.'],
    },
    completionProse: [
      '{name} has found out what was hidden. {name} has not decided whom to tell.',
    ],
    abandonmentProse: [
      '{name} has stopped digging. The old secret can stay where it is.',
    ],
  },

  // 8. Spread the Faith (devotion) — Star/Heart
  {
    id: 'ambition_spread_faith',
    displayName: 'Spread the Faith',
    category: 'devotion',
    reachFloors: { star: 0.4, heart: 0.3 },
    requiredTraits: [],
    // THR-813: retired `apostate` — no producer, no category contract.
    blockingTraits: [],
    sphereAffinities: ['spirit', 'mind'],
    bondModifiers: [{ bondType: 'convert', modifier: 0.3 }],
    boostingTraits: ['trait.reputation.star.negative', 'trait.mastery.silver-tongue'],
    reachAffinity: { star: 0.8, heart: 0.6, eye: 0.2 },
    strategicProfile: {
      behaviorFamily: 'zealot-mission',
      preferredVerbs: ['gather_info', 'change', 'create', 'control'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.create.faction',
        'cell.change_raise.standing',
        'cell.destroy.condition',
        // The zealot's blessing (THR-1429). This profile already carried curing;
        // inflicting is its mirror, and against an ally the cell is un-gated — so on
        // this ambition it is the blessing half that fires, and the sign says so.
        'cell.create.condition',
        'cell.create.place',
        // THR-1660 — the one work whose whole fiction is the faith moving to a new town.
        'cell.create.pilgrim_way',
        'cell.control_claim.place',
        'cell.change_raise.location',
        'cell.destroy.faction',
      ],
      templateIds: [
        'strategic_survey_faithful',
        'strategic_preach_masses',
        'strategic_found_shrine',
        'strategic_consecrate_site',
        'strategic_establish_sacred_route',
        'strategic_consecrate_holy_site',
      ],
      reachEmphasis: { star: 0.8, heart: 0.6, eye: 0.2 },
    },
    milestones: [
      {
        id: 'faith_flock',
        condition: { type: 'agent_has_bonds', minCount: 5, basis: 'faith' },
        prose: ['{name} has five followers, and they have started to bring their families.'],
      },
      {
        id: 'faith_shrine',
        condition: { type: 'agent_controls_location', locationType: 'shrine' },
        prose: ['{name} has a shrine. It is small, and somebody sweeps it every day.'],
      },
      {
        id: 'faith_star',
        condition: { type: 'agent_reach_above', reach: 'star', threshold: 0.875 },
        prose: ['People weep when {name} preaches, including some who had only stopped to rest.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_has_trait', trait: 'trait.core.core_hope.vice' },
        prose: ['{name} has lost faith. The followers have been told that there will be no sermon.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} believes it, and wants everybody else to believe it as well.',
      '{They} told one stranger about it on the road. The stranger listened, and that was the start.',
    ],
    milestoneProse: {
      faith_flock: ['{name} has five followers, and they have started to bring their families.'],
      faith_shrine: ['{name} has a shrine. It is small, and somebody sweeps it every day.'],
      faith_star: ['People weep when {name} preaches, including some who had only stopped to rest.'],
    },
    completionProse: [
      'The faith {name} preached has taken hold. There are people teaching it who never met {them}.',
    ],
    abandonmentProse: [
      '{name} has stopped preaching. The shrine is locked.',
    ],
  },

  // 9. Build a Great Work (legacy) — Gold/Iron/Stone
  {
    id: 'ambition_great_work',
    displayName: 'Build a Great Work',
    category: 'legacy',
    reachFloors: { gold: 0.3, iron: 0.3, stone: 0.3 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['matter', 'time'],
    bondModifiers: [{ bondType: 'laborer', modifier: 0.2 }],
    boostingTraits: ['trait.reputation.stone.positive', 'trait.personality.star.virtue'],
    reachAffinity: { gold: 0.5, iron: 0.4, stone: 0.7 },
    strategicProfile: {
      behaviorFamily: 'builder-civic',
      preferredVerbs: ['gather_info', 'create', 'change', 'control'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.observe.area',
        'cell.create.place',
        'cell.create.location',
        'cell.change_raise.location',
        'cell.create.item',
        'cell.create.route',
      ],
      templateIds: [
        'strategic_survey_site',
        'strategic_draft_plans',
        'strategic_civic_construction',
        'strategic_fortify_defenses',
        'strategic_build_granary',
        // THR-1308 place-tier kind — appended for the ordering reason above.
        'strategic_found_settlement',
        'strategic_grow_settlement',
      ],
      reachEmphasis: { gold: 0.5, iron: 0.4, stone: 0.7 },
    },
    milestones: [
      {
        id: 'work_labor',
        condition: { type: 'agent_has_bonds', minCount: 3, basis: 'labor' },
        prose: ['Three good workers have signed on with {name}.'],
      },
      {
        id: 'work_site',
        condition: { type: 'agent_controls_location', locationType: 'camp' },
        prose: ['{name} has a building site, with a fence and a hut.'],
      },
      {
        id: 'work_stone',
        condition: { type: 'agent_reach_above', reach: 'stone', threshold: 0.875 },
        prose: ['{name} can tell by tapping a stone whether it will hold.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'gold', threshold: 0.1 },
        prose: ['{name} has run out of money. The scaffolding is being sold.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} wants to build something that will still be standing when everybody has forgotten who paid for it.',
      '{They} {have} drawn it so often that {they} could do it in the dark.',
    ],
    milestoneProse: {
      work_labor: ['Three good workers have signed on with {name}.'],
      work_site: ['{name} has a building site, with a fence and a hut.'],
      work_stone: ['{name} can tell by tapping a stone whether it will hold.'],
    },
    completionProse: [
      '{name} has finished the great work. People have already begun to complain about the view.',
    ],
    abandonmentProse: [
      '{name} has left the great work half built. Goats live in it.',
    ],
  },

  // 10. Become the Greatest Healer (mastery) — Heart/Flesh/Star
  {
    id: 'ambition_greatest_healer',
    displayName: 'Become the Greatest Healer',
    category: 'mastery',
    reachFloors: { heart: 0.3, gold: 0.3 },
    requiredTraits: [],
    // THR-813: retired `plague_bearer` — no producer, no category contract.
    blockingTraits: [],
    sphereAffinities: ['life', 'spirit'],
    bondModifiers: [{ bondType: 'patient', modifier: 0.2 }],
    boostingTraits: ['trait.mastery.anointed', 'trait.core.core_warmth.virtue'],
    reachAffinity: { heart: 0.6, gold: 0.7, star: 0.4 },
    milestones: [
      {
        id: 'healer_bonds',
        condition: { type: 'agent_has_bonds', minCount: 4, basis: 'gratitude' },
        prose: ['Four people are alive because of {name}, and tell everybody so.'],
      },
      {
        id: 'healer_flesh',
        condition: { type: 'agent_reach_above', reach: 'gold', threshold: 0.875 },
        prose: ['{name} can afford the best medicines there are, and gives half of them away.'],
      },
      {
        id: 'healer_trait',
        condition: { type: 'agent_has_trait', trait: 'trait.mastery.anointed' },
        prose: ['A child was carried in to {name} who was not expected to live. The child walked out.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'gold', threshold: 0.1 },
        prose: ['{name} can no longer pay for medicine.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} means to be the best healer there is, and has begun with the neighbors.',
      '{They} {have} started to write down every illness {they} see{s}, and what helped.',
    ],
    milestoneProse: {
      healer_bonds: ['Four people are alive because of {name}, and tell everybody so.'],
      healer_flesh: ['{name} can afford the best medicines there are, and gives half of them away.'],
      healer_trait: ['A child was carried in to {name} who was not expected to live. The child walked out.'],
    },
    completionProse: [
      '{name} is the healer that other healers send for.',
    ],
    abandonmentProse: [
      '{name} has stopped treating the sick.',
    ],
  },

  // 11. Raise the Old Banner (dominion) — Iron/Heart, descent-gated (THR-1658)
  //
  // The descendant's drive, sibling to the exile's `reclaim_homeland` (which stays as
  // it is). An heir lives on the old land already, so there is no *return*; the want is
  // to walk the stones the forebears left and plant a banner on the old ground. Nobody
  // living is blamed for an empire that fell centuries ago, so there is no culprit and
  // no grievance block — a soft drive, filled only through the ordinary re-evaluation
  // when a slot frees (no t0 mint: initial assignment runs before worldgen writes
  // descent, and its snapshots carry none, so the gate fails closed there).
  //
  // Appended, not placed beside the other dominion drives: selection draws one PRNG
  // value per eligible template in pool order, so an entry at the tail leaves every
  // earlier template's draw untouched for the heirs it *is* eligible for.
  {
    id: 'ambition_raise_the_old_banner',
    displayName: 'Raise the Old Banner',
    category: 'dominion',
    requiresDescent: true,
    // `reclaim_homeland`'s floors; every measured heir passes them.
    reachFloors: { iron: 0.3, heart: 0.3 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['force', 'spirit'],
    bondModifiers: [{ bondType: 'kin', modifier: 0.3 }],
    boostingTraits: ['trait.mastery.steadfast'],
    reachAffinity: { iron: 0.6, heart: 0.6, stone: 0.3 },
    // Close to `reclaim_homeland`'s profile (which measured first in heirs' refill
    // ranking); `preservation_transformation` leans harder — this keeps an old thing alive.
    poleAffinities: [
      { valuePair: 'loyalty_ambition', pole: 'virtue', weight: 0.6 },
      { valuePair: 'preservation_transformation', pole: 'virtue', weight: 0.8 },
    ],
    strategicProfile: {
      behaviorFamily: 'warlord-expansion',
      preferredVerbs: ['gather_info', 'control', 'create'],
      // The claims start from the heir's own hex on the old land
      // (`orderTargetsByProximity`), so they land on old ground without a target rule.
      cells: [
        'cell.observe.location',
        'cell.control_claim.place',
        'cell.control_claim.location',
        'cell.control_seize.location',
        'cell.create.place',
      ],
      templateIds: [],
      reachEmphasis: { iron: 0.6, heart: 0.5, stone: 0.3 },
    },
    milestones: [
      {
        id: 'old_stones',
        condition: { type: 'agent_at_ancestral_ruin' },
        prose: ['{name} has stood in the ruins of the country {their} family used to rule.'],
      },
      {
        // Window-bound: only ground taken since the drive began counts.
        id: 'old_ground',
        condition: { type: 'agent_took_ancestral_ground' },
        prose: ['{name} has taken back a piece of the old land.'],
      },
    ],
    completion: { requires: 2, of: 2 },
    abandonmentTriggers: [
      {
        // Rooted somewhere off the old land, for the exile's dwell, measured from this
        // drive's own `assignedTick`. Region-aware on purpose: the exile's
        // `agent_away_from_origin` is location-exact, and would end the drive for an
        // heir who settled at the next town — or at the ruin they came to walk.
        condition: { type: 'agent_rooted_off_ancestral_land', minTicks: EXILE_ACCEPTED_DWELL_TICKS },
        prose: ['{name} has settled down somewhere else, and has stopped talking about the old country.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      'The family of {name} ruled this land once. {name} would like it back.',
      '{They} {have} an old flag in a chest, and {have} begun to air it.',
    ],
    milestoneProse: {
      old_stones: ['{name} has stood in the ruins of the country {their} family used to rule.'],
      old_ground: ['{name} has taken back a piece of the old land.'],
    },
    completionProse: [
      'The old flag is flying again over a corner of the old land. {name} put it there.',
    ],
    abandonmentProse: [
      '{name} has put the old flag back in its chest.',
    ],
  },
] as const;

// ─── Grievance Ambition Templates (THR-1298) ─────────────────────────────────
//
// The drives a *harm* mints — see `UNDERTAKING_MINTING_RULES`
// (ambition-minting-rules.ts) for which harm class offers which.
//
// These were the reactive pool, and the reactive pool never assigned anything: it
// declared a `triggerEvent` vocabulary (`betrayal`, `loss_of_home`, …) that no code
// ever dispatched, so all four templates sat unreachable for their whole life —
// runtime population 0 (THR-812). They are now ordinary funnel-gated
// `AmbitionTemplate`s supplied as candidates by the mint lane, exactly like the
// event-minted pool below, and `selectAmbitions` still decides. `skipFilters` died
// with the pool: a drive that bypasses the personality funnel is a drive the agent
// did not choose.
//
// They stay a SEPARATE pool from the event-minted templates because only these carry
// a culprit — the mint lane writes a grievance block on the `pursues` edge for these
// and plain provenance for the others.
//
// Their `strategicProfile` blocks carry over verbatim, which is what makes six
// otherwise-unreachable strategic templates reachable (`strategic_expose_mark`,
// `strategic_suborn_warband`, `strategic_sever_network`, `strategic_destroy_masterwork`,
// `strategic_burn_the_charts`, `strategic_cultivate_informant`). The seventh,
// `strategic_expose_cache`, was retired by THR-1403.

export const GRIEVANCE_AMBITION_TEMPLATES: readonly AmbitionTemplate[] = [
  // 1. Seek Revenge (vengeance, triggered by betrayal)
  {
    id: 'ambition_seek_revenge',
    displayName: 'Seek Revenge',
    category: 'vengeance',
    reachFloors: { iron: 0.3, shadow: 0.3 },
    requiredTraits: [],
    blockingTraits: ['trait.core.core_forgiveness.virtue'],
    sphereAffinities: ['force', 'entropy'],
    bondModifiers: [{ bondType: 'enemy', modifier: 0.5 }],
    boostingTraits: ['trait.core.core_forgiveness.vice', 'trait.personality.iron.vice'],
    reachAffinity: { iron: 0.6, shadow: 0.8, eye: 0.3 },
    poleAffinities: [
      { valuePair: 'mercy_ruthlessness', pole: 'vice', weight: 1 },
      { valuePair: 'honesty_cunning', pole: 'vice', weight: 0.5 },
    ],
    // THR-1297 slice 5 — the counter-play's home ambition, and the reason every one
    // of these verbs is reachable rather than dead content.
    //
    // This is also where the motive gate stops being an abstraction: all four are
    // `motiveGate`d, so an agent pursuing revenge is offered them **only against
    // someone they actually have a quarrel with**. Revenge as an ambition supplies the
    // desire; the gate supplies the target. Neither alone would produce a narratable
    // act, which is the whole design of slice 2's gate seen from the content side.
    strategicProfile: {
      behaviorFamily: 'court-political',
      preferredVerbs: ['destroy', 'gather_info', 'change'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        // THR-1438 — a vendetta is where the motive these two need already exists:
        // unseating the person you hate, and turning their own band against them.
        // Neither kills anybody, which is what keeps them on this side of the plot.
        'cell.control_seize.faction',
        'cell.control_seize.company',
        'cell.change_lower.location',
        'cell.change_lower.standing',
        'cell.destroy.standing',
        'cell.destroy.companion',
        'cell.change_lower.route',
        'cell.destroy.army',
        'cell.destroy.item',
        'cell.destroy.place',
        'cell.destroy.location',
        'cell.destroy.agreement',
        'cell.destroy.company',
        'cell.control_seize.item',
        // The curse and the seal (THR-1429). A vendetta is exactly where the motive
        // the sign reads already exists, so this is the profile where `create ×
        // Condition` resolves to a curse rather than a blessing, and where sealing a
        // rival's art can clear its own motive gate.
        'cell.create.condition',
        'cell.destroy.power',
        // The plot (THR-1430). This is the one ambition where a killing is the point
        // rather than a means, and the cell's own gate is narrower than the profile:
        // `PLOT_MOTIVES` admits only a grudge or a war, so an avenger with nothing
        // but a rivalry is still refused at proposal.
        'cell.destroy.mortal',
        // The hunt (THR-1560) — the vendetta against a beast, beside the plot against a
        // person. Tracking first earns the secret; hunting plants the confront at the den.
        // Both are admitted only through the monster type's own doors (a scar, a
        // grievance, a den near home), recorded on the board as `gate_exempt:<reason>`.
        'cell.destroy.monster',
        'cell.observe.monster',
      ],
      templateIds: [
        'strategic_expose_mark',
        // THR-1309 — the `warband` kind's counter-play. This is its natural home
        // rather than the warlord list: every verb here is motive-gated, so it is
        // offered only against a commander the actor actually has a quarrel with,
        // which is the same reasoning the four others were placed on.
        //
        // **Placed second, not appended, and that position is measured.** The cap is
        // 1 candidate per template with a break at 5 per ambition, and the
        // always-available `strategic_expose_cache` used to sit ahead of it — appended,
        // this verb was reached 0 times in 150 ticks on seed 99 while `expose_cache`
        // fired 23. `expose_cache` was retired by THR-1403 (prose only; a cache is not
        // a world-object kind), but the ordering rule it taught still binds: both
        // `expose_mark` and this one are self-gating (no held mark / no nearby band ⇒
        // no targets ⇒ the slot passes straight on), so they stay ahead of anything
        // always-available that is added to this list later.
        'strategic_suborn_warband',
        'strategic_sever_network',
        'strategic_destroy_masterwork',
        'strategic_burn_the_charts',
        'strategic_cultivate_informant',
      ],
      reachEmphasis: { iron: 0.6, shadow: 0.8, eye: 0.3 },
    },
    milestones: [
      {
        id: 'revenge_track',
        condition: { type: 'agent_reach_above', reach: 'eye', threshold: 0.625 },
        prose: ['{name} has found out where the one who wronged {them} goes, and when.'],
      },
      {
        id: 'revenge_shadow',
        condition: { type: 'agent_reach_above', reach: 'shadow', threshold: 0.75 },
        prose: ['{name} can get into a house at night without waking the dog.'],
      },
      {
        // THR-812: was `target_agent_eliminated` against `$betrayer`, an unbindable
        // `$`-ref no code resolves — it auto-completed on the missing node instead of
        // ever tracking the betrayer. Repointed at the self-predicate the rest of this
        // pool uses (see the EVENT_MINTED note below): the reach to actually strike.
        // The prose keeps the beat but no longer asserts a death the engine can't see.
        id: 'revenge_target',
        condition: { type: 'agent_reach_above', reach: 'iron', threshold: 0.75 },
        prose: ['{name} is good enough with a blade now to do it.'],
      },
      {
        // THR-1298 slice 6 — the beat `revenge_target` was originally written for,
        // now that there is a bindable way to say it. The three reach milestones above
        // stay as alternates: this ambition is 2-of-4, so a betrayer who dies of
        // something else closes the account, and one who never does is still answered
        // by the vengeful growing capable enough to have done it.
        id: 'revenge_answered',
        condition: { type: 'grievance_culprit_eliminated' },
        prose: ['The one who wronged {name} is dead.'],
      },
    ],
    completion: { requires: 2, of: 4 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_has_trait', trait: 'trait.core.core_forgiveness.virtue' },
        prose: ['{name} has forgiven the one who did it. It took a long time.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      'Somebody wronged {name}. {name} means to make them pay for it.',
      '{They} {have} not forgotten who did it. {They} say{s} the name every night.',
    ],
    milestoneProse: {
      revenge_track: ['{name} has found out where the one who wronged {them} goes, and when.'],
      revenge_shadow: ['{name} can get into a house at night without waking the dog.'],
      revenge_target: ['{name} is good enough with a blade now to do it.'],
      revenge_answered: ['The one who wronged {name} is dead.'],
    },
    completionProse: [
      '{name} has had {their} revenge.',
    ],
    abandonmentProse: [
      '{name} has given up on revenge.',
    ],
  },

  // 2. Reclaim Homeland (dominion) — minted by `holding_seized`
  {
    id: 'ambition_reclaim_homeland',
    displayName: 'Reclaim the Homeland',
    category: 'dominion',
    reachFloors: { iron: 0.3, heart: 0.3 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['force', 'spirit'],
    bondModifiers: [{ bondType: 'exile_kin', modifier: 0.4 }],
    // THR-813: retired `exile`; the live mastery boost and the `exile_kin` bond
    // modifier above already steer this ambition toward the dispossessed.
    boostingTraits: ['trait.mastery.steadfast'],
    reachAffinity: { iron: 0.7, heart: 0.6, stone: 0.3 },
    poleAffinities: [
      { valuePair: 'loyalty_ambition', pole: 'virtue', weight: 0.8 },
      { valuePair: 'preservation_transformation', pole: 'virtue', weight: 0.6 },
    ],
    // THR-1297 slice 5: you cannot reclaim what you cannot find your way back to.
    // The chart verbs are the approach; the network is how an exile reaches into a
    // place they cannot yet stand in — the case `remote` was drawn around.
    strategicProfile: {
      behaviorFamily: 'wanderer-explorer',
      preferredVerbs: ['gather_info', 'change', 'create'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.create.army',
        'cell.change_raise.army',
        'cell.observe.location',
        'cell.control_claim.location',
        'cell.control_seize.location',
        'cell.control_claim.place',
        'cell.create.location',
        'cell.create.route',
      ],
      templateIds: [
        'strategic_walk_the_unmapped',
        'strategic_follow_the_chart',
        'strategic_extend_reach',
      ],
      reachEmphasis: { iron: 0.7, heart: 0.6, stone: 0.3 },
    },
    milestones: [
      {
        id: 'reclaim_followers',
        condition: { type: 'agent_has_bonds', minCount: 3, basis: 'loyalty' },
        prose: ['Three others who were driven out have sworn to go back with {name}.'],
      },
      {
        id: 'reclaim_strength',
        condition: { type: 'agent_reach_above', reach: 'iron', threshold: 0.75 },
        prose: ['{name} has trained hard, and is ready to fight for {their} home.'],
      },
      {
        // THR-841: was `agent_in_region: 'homeland'` — permanently false, because
        // region ids are minted per world and `'homeland'` names none of them. The
        // beat the whole ambition is about ("The old soil underfoot again") could
        // never fire; the ambition stayed completable only because it is 2-of-3.
        //
        // "Homeland" was always agent-relative, not a place name — which is why the
        // abandonment trigger below already reads residence. This now reads the same
        // origin from the same observer, one tier coarser: back in the region you came
        // from, rather than standing on the exact node you left.
        id: 'reclaim_return',
        condition: { type: 'agent_in_origin_region' },
        prose: ['{name} is standing on home ground again. The house is gone, but the well is still there.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        // THR-822 discharged `accepted_exile`. The concept was never a trait — it is
        // residence: rooted somewhere that is not where you started. The window rule
        // (measured from this ambition's own `assignedTick`) is what makes it safe as
        // an abandonment trigger; see the header block and `agentResidence.ts`.
        condition: { type: 'agent_away_from_origin', minTicks: EXILE_ACCEPTED_DWELL_TICKS },
        prose: ['{name} has been away so long that this place has become home.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      '{name} lost {their} home, and means to go back.',
      '{They} still {have} the key to a door that burned down.',
    ],
    milestoneProse: {
      reclaim_followers: ['Three others who were driven out have sworn to go back with {name}.'],
      reclaim_strength: ['{name} has trained hard, and is ready to fight for {their} home.'],
      reclaim_return: ['{name} is standing on home ground again. The house is gone, but the well is still there.'],
    },
    completionProse: [
      '{name} has won back {their} homeland, and has started on a roof.',
    ],
    abandonmentProse: [
      '{name} has stopped planning to go home.',
    ],
  },

  // 3. Avenge the Fallen (vengeance) — minted by `named_death`
  {
    id: 'ambition_avenge_fallen',
    displayName: 'Avenge the Fallen',
    category: 'vengeance',
    reachFloors: { iron: 0.2 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['force', 'entropy'],
    bondModifiers: [],
    boostingTraits: ['trait.core.core_hope.vice', 'trait.personality.heart.virtue'],
    reachAffinity: { iron: 0.7, shadow: 0.5, heart: 0.3 },
    poleAffinities: [
      { valuePair: 'mercy_ruthlessness', pole: 'vice', weight: 0.9 },
      { valuePair: 'loyalty_ambition', pole: 'virtue', weight: 0.8 },
    ],
    milestones: [
      {
        id: 'avenge_culprit',
        condition: { type: 'agent_reach_above', reach: 'eye', threshold: 0.5 },
        prose: ['{name} knows who the killer is.'],
      },
      {
        // THR-812: was `target_agent_eliminated` against `$killer`, an unbindable
        // `$`-ref. This template is `requires: 2, of: 2`, so the auto-complete was
        // half its completion bar — the ambition finished the moment it was checked.
        id: 'avenge_strike',
        condition: { type: 'agent_reach_above', reach: 'iron', threshold: 0.6875 },
        prose: ['{name} is ready to face the killer.'],
      },
      {
        // THR-1298 slice 6. Widening 2-of-2 to 2-of-3 matters more here than on
        // `seek_revenge`: at 2-of-2 both reach milestones were *required*, so the
        // killer dying could not close the account at all — the avenger went on
        // training for a strike against nobody.
        id: 'avenge_answered',
        condition: { type: 'grievance_culprit_eliminated' },
        prose: ['The killer is dead. {name} went to the grave to say so.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    // THR-1560 — the avenger's first profile. Without one the board skipped this
    // ambition entirely, so a grieving heir (THR-1536) pursued nothing. Under `cells`
    // the profile also gives every avenger the vengeance family's cells over the kinds
    // of their two leading reaches (the division rule) — **never the plot**: the rule
    // derives no `cell.destroy.mortal`, and the hand list is the two hunt cells only.
    // Decided under the 2026-09-11 delegation; measured by H2's avenger census, bounded
    // by its kill criterion, and the veto is invited on THR-1533.
    strategicProfile: {
      behaviorFamily: 'warlord-expansion',
      preferredVerbs: ['destroy', 'gather_info'],
      cells: [
        'cell.destroy.monster',
        'cell.observe.monster',
      ],
      templateIds: [],
      reachEmphasis: { iron: 0.7, shadow: 0.5, heart: 0.3 },
    },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_has_trait', trait: 'trait.core.core_hope.virtue' },
        prose: ['{name} has decided to let the dead rest.'],
      },
    ],
    abandonmentCooldown: 30,
    selectionProse: [
      'Somebody close to {name} was killed. {name} means to find out who did it.',
      '{They} {have} kept the cloak with the hole in it.',
    ],
    milestoneProse: {
      avenge_culprit: ['{name} knows who the killer is.'],
      avenge_strike: ['{name} is ready to face the killer.'],
      avenge_answered: ['The killer is dead. {name} went to the grave to say so.'],
    },
    completionProse: [
      '{name} has avenged the dead.',
    ],
    abandonmentProse: [
      '{name} has put the sword away. There will be no revenge.',
    ],
  },

] as const;

/**
 * Fulfill the Destiny — wonder-class, not grievance-class (THR-1298).
 *
 * It rode the reactive pool because it shared that pool's "assigned by an event"
 * shape, but nothing about a destiny is a *harm*: it has no culprit, no victim and
 * nothing to avenge. So it joins the event-minted pool below rather than the
 * grievance one above, and the `wonder` mint class is what supplies it.
 */
const DESTINY_AMBITION_TEMPLATE: AmbitionTemplate = {
  id: 'ambition_fulfill_destiny',
  displayName: 'Fulfill the Destiny',
  category: 'devotion',
    reachFloors: { star: 0.2 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['spirit', 'time'],
    bondModifiers: [{ bondType: 'fated_companion', modifier: 0.3 }],
    boostingTraits: ['destiny_marked', 'trait.mastery.steadfast'],
    reachAffinity: { star: 0.8, heart: 0.4, veil: 0.3 },
    poleAffinities: [
      { valuePair: 'sacrifice_survival', pole: 'virtue', weight: 0.9 },
      { valuePair: 'courage_prudence', pole: 'virtue', weight: 0.5 },
    ],
    milestones: [
      {
        id: 'destiny_understanding',
        condition: { type: 'agent_reach_above', reach: 'star', threshold: 0.75 },
        prose: ['{name} has worked out what the prophecy means, and wishes it were something else.'],
      },
      {
        id: 'destiny_trial',
        condition: { type: 'agent_has_trait', trait: 'destiny_tested' },
        prose: ['{name} has been through the trial that was foretold, and came out on {their} own feet.'],
      },
      {
        id: 'destiny_fulfilled',
        condition: { type: 'agent_has_trait', trait: 'destiny_fulfilled' },
        prose: ['What was foretold about {name} has happened.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_has_trait', trait: 'destiny_rejected' },
        prose: ['{name} was told what {their} fate was, and said no.'],
      },
    ],
    abandonmentCooldown: 50,
    selectionProse: [
      'Something was foretold about {name}, who has decided to find out if it is true.',
      'A stranger knew {their} name and told {them} what would happen. The first part already has.',
    ],
    milestoneProse: {
      destiny_understanding: ['{name} has worked out what the prophecy means, and wishes it were something else.'],
      destiny_trial: ['{name} has been through the trial that was foretold, and came out on {their} own feet.'],
      destiny_fulfilled: ['What was foretold about {name} has happened.'],
    },
    completionProse: [
      '{name} has done what was foretold.',
    ],
    abandonmentProse: [
      '{name} has turned away from what was foretold.',
    ],
};

// ─── Event-Minted Ambition Templates (THR-726) ───────────────────────────────
//
// The world mints these into mortals in response to events they suffered or saw —
// see `AMBITION_MINTING_RULES` (ambition-minting-rules.ts) for which event mints
// which. They are ordinary funnel-gated `AmbitionTemplate`s (NOT reactive/skip-
// filters): the minting pass supplies them as candidates, `selectAmbitions` still
// decides. They are a SEPARATE pool so the spontaneous re-eval loop, which draws
// only from `AMBITION_TEMPLATES`, never assigns them without a triggering event.
//
// Milestones use agent-self predicates only (reach / bonds / controls / trait).
// `target_agent_eliminated` is deliberately avoided — no code binds a per-instance
// target, so a `$`-ref milestone tracks nothing an agent can act on.
//
// THR-812 made this rule hold repo-wide rather than pool-locally. The reactive pool
// above authored two `$`-ref milestones that this note's guard never covered, and on
// the old condition semantics they *auto-completed* against the unresolvable node.
// The condition now fails soft to `false` on a missing node (graphConditions), so a
// stray `$`-ref is inert rather than a free milestone — and `ambition-templates.test`
// asserts across all three pools that no template reintroduces one.

export const EVENT_MINTED_AMBITION_TEMPLATES: readonly AmbitionTemplate[] = [
  // 1. Avenge the Wrong (vengeance) — the victim of bloodshed or a torn bond
  {
    id: 'ambition_avenge_the_wrong',
    displayName: 'Avenge the Wrong',
    category: 'vengeance',
    reachFloors: { iron: 0.1 },
    requiredTraits: [],
    blockingTraits: ['trait.core.core_forgiveness.virtue'],
    sphereAffinities: ['force', 'entropy'],
    bondModifiers: [{ bondType: 'enemy', modifier: 0.4 }],
    boostingTraits: ['trait.core.core_forgiveness.vice', 'trait.personality.iron.vice', 'trait.core.core_humility.vice'],
    reachAffinity: { iron: 0.7, shadow: 0.6, eye: 0.3 },
    poleAffinities: [
      { valuePair: 'mercy_ruthlessness', pole: 'vice', weight: 1 },
      { valuePair: 'courage_prudence', pole: 'virtue', weight: 0.4 },
    ],
    milestones: [
      {
        id: 'avenge_resolve',
        condition: { type: 'agent_reach_above', reach: 'shadow', threshold: 0.5625 },
        prose: ['{name} has stopped weeping, and has started to follow people.'],
      },
      {
        id: 'avenge_strength',
        condition: { type: 'agent_reach_above', reach: 'iron', threshold: 0.6875 },
        prose: ['{name} is strong enough now to do something about it.'],
      },
      {
        id: 'avenge_allies',
        condition: { type: 'agent_has_bonds', minCount: 2, basis: 'loyalty' },
        prose: ['Two others who were wronged have joined {name}.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_has_trait', trait: 'trait.core.core_hope.virtue' },
        prose: ['{name} has let it go.'],
      },
    ],
    abandonmentCooldown: 40,
    selectionProse: [
      '{name} was wronged, and means to put it right without waiting for a judge.',
      '{They} {have} written down three names, and the first one is underlined.',
    ],
    milestoneProse: {
      avenge_resolve: ['{name} has stopped weeping, and has started to follow people.'],
      avenge_strength: ['{name} is strong enough now to do something about it.'],
      avenge_allies: ['Two others who were wronged have joined {name}.'],
    },
    completionProse: [
      '{name} has settled the wrong that was done.',
    ],
    abandonmentProse: [
      '{name} has stopped looking for the ones who did it.',
    ],
  },

  // 2. Protect the Home (survival) — the one who saw violence reach their door
  {
    id: 'ambition_protect_the_home',
    displayName: 'Protect the Home',
    category: 'survival',
    reachFloors: { heart: 0.1 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['spirit', 'force'],
    bondModifiers: [{ bondType: 'kin', modifier: 0.4 }],
    boostingTraits: ['trait.core.core_warmth.virtue', 'trait.personality.heart.virtue', 'trait.mastery.steadfast'],
    reachAffinity: { heart: 0.6, iron: 0.6, stone: 0.4 },
    poleAffinities: [
      { valuePair: 'mercy_ruthlessness', pole: 'virtue', weight: 1 },
      { valuePair: 'preservation_transformation', pole: 'virtue', weight: 0.8 },
    ],
    milestones: [
      {
        id: 'protect_kin',
        condition: { type: 'agent_has_bonds', minCount: 3, basis: 'loyalty' },
        prose: ['Three neighbors have agreed to stand watch with {name}.'],
      },
      {
        // THR-1967: walls in their own home town, where a castle no undertaking makes was.
        id: 'protect_ward',
        condition: { type: 'agent_home_has_place', placeType: 'city-walls' },
        prose: ['There is a wall around {name}\'s home town now, with a gate that shuts.'],
      },
      {
        id: 'protect_iron',
        condition: { type: 'agent_reach_above', reach: 'iron', threshold: 0.625 },
        prose: ['{name} has learned to use a spear, and keeps it by the door.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        // THR-813 left this dead deliberately; see THR-822. `homeless_wanderer` names
        // no trait any producer mints, so this ambition has no reachable abandonment
        // path — but the obvious repoint is worse than the dead ref. "Nothing *left* to
        // guard" is a loss, and the current-state proxy (`loyalty` bonds == 0) is true
        // for most agents at assignment, so it would abandon on the first tick. This
        // file's safe idiom is visible in `ambition_dominate_trade`, whose trigger
        // (`gold < 0.2`) can never hold at assignment because its own `reachFloors`
        // demand `gold >= 0.4`. Nothing here gates on bonds, so nothing supplies that
        // guarantee. The honest fix needs loss/settledness state the engine lacks.
        condition: { type: 'agent_has_trait', trait: 'homeless_wanderer' },
        prose: ['{name} has no home left to guard.'],
      },
    ],
    abandonmentCooldown: 40,
    selectionProse: [
      'Raiders came once. {name} means to be ready the next time.',
      '{They} walk{s} round the town every evening to check the doors.',
    ],
    milestoneProse: {
      protect_kin: ['Three neighbors have agreed to stand watch with {name}.'],
      protect_ward: ['There is a wall around {name}\'s home town now, with a gate that shuts.'],
      protect_iron: ['{name} has learned to use a spear, and keeps it by the door.'],
    },
    completionProse: [
      '{name}\'s home is safe. The next raiders will find a wall.',
    ],
    abandonmentProse: [
      '{name} has given up the watch.',
    ],
  },

  // 3. Flee the Ravaged Land (survival) — get out before the ground claims them
  {
    id: 'ambition_flee_the_ravaged_land',
    displayName: 'Flee the Ravaged Land',
    category: 'survival',
    reachFloors: { star: 0.1 },
    requiredTraits: [],
    // THR-813: retired `rooted` — no producer, no category contract.
    blockingTraits: [],
    sphereAffinities: ['entropy', 'time'],
    bondModifiers: [{ bondType: 'fellow_refugee', modifier: 0.3 }],
    boostingTraits: ['trait.mastery.steadfast', 'trait.condition.exhausted', 'trait.condition.terrified'],
    reachAffinity: { star: 0.6, stone: 0.5, shadow: 0.4 },
    poleAffinities: [
      { valuePair: 'courage_prudence', pole: 'vice', weight: 1 },
      { valuePair: 'sacrifice_survival', pole: 'vice', weight: 0.9 },
    ],
    milestones: [
      {
        id: 'flee_endurance',
        condition: { type: 'agent_reach_above', reach: 'star', threshold: 0.5625 },
        prose: ['{name} has learned to walk all day on one meal.'],
      },
      {
        id: 'flee_company',
        condition: { type: 'agent_has_bonds', minCount: 1, basis: 'fellow_refugee' },
        prose: ['{name} has company on the road now, somebody who lost a home as well.'],
      },
    ],
    completion: { requires: 2, of: 2 },
    abandonmentTriggers: [
      {
        // THR-822 discharged `made_peace_with_the_land`. Fleeing that stops being
        // fleeing is dwell, not a trait: six days without moving, counted from the tick
        // this ambition was taken up — so the trigger cannot fire on an agent who was
        // merely already stationary when the road called.
        condition: { type: 'agent_settled_since', minTicks: SETTLED_DWELL_TICKS },
        prose: ['{name} has stopped running, and has unpacked.'],
      },
    ],
    abandonmentCooldown: 30,
    selectionProse: [
      'There is nothing left to eat here. {name} is leaving.',
      '{They} waited one harvest longer than the neighbors did. It did not come.',
    ],
    milestoneProse: {
      flee_endurance: ['{name} has learned to walk all day on one meal.'],
      flee_company: ['{name} has company on the road now, somebody who lost a home as well.'],
    },
    completionProse: [
      '{name} has reached a place where things grow.',
    ],
    abandonmentProse: [
      '{name} has stopped looking for somewhere better.',
    ],
  },

  // 4. Rebuild from Ashes (legacy) — stay, and raise it up again
  {
    id: 'ambition_rebuild_from_ashes',
    displayName: 'Rebuild from Ashes',
    category: 'legacy',
    reachFloors: { stone: 0.1 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['matter', 'life'],
    bondModifiers: [{ bondType: 'labor', modifier: 0.3 }],
    boostingTraits: ['trait.reputation.stone.positive', 'trait.mastery.steadfast', 'trait.personality.star.virtue'],
    reachAffinity: { stone: 0.6, gold: 0.5, iron: 0.4 },
    poleAffinities: [
      { valuePair: 'preservation_transformation', pole: 'virtue', weight: 1 },
      { valuePair: 'tradition_novelty', pole: 'virtue', weight: 0.5 },
    ],
    milestones: [
      {
        id: 'rebuild_hands',
        condition: { type: 'agent_has_bonds', minCount: 3, basis: 'labor' },
        prose: ['Three others have come to help {name} clear the rubble.'],
      },
      {
        // THR-1967: a town of any size, where a camp no undertaking makes was.
        id: 'rebuild_ground',
        condition: { type: 'agent_controls_location', locationType: SETTLEMENT_TIER_SUBTYPES },
        prose: ['{name} has a roof again, and a door that locks.'],
      },
      {
        id: 'rebuild_craft',
        condition: { type: 'agent_reach_above', reach: 'stone', threshold: 0.625 },
        prose: ['{name} has learned enough about stone to put the walls back straight.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'stone', threshold: 0.05 },
        prose: ['{name} has worn out both hands on it, and cannot go on.'],
      },
    ],
    abandonmentCooldown: 45,
    selectionProse: [
      'Everybody else left. {name} stayed and began to stack the stones.',
      '{They} found the old doorstep under the ash, and decided to start from there.',
    ],
    milestoneProse: {
      rebuild_hands: ['Three others have come to help {name} clear the rubble.'],
      rebuild_ground: ['{name} has a roof again, and a door that locks.'],
      rebuild_craft: ['{name} has learned enough about stone to put the walls back straight.'],
    },
    completionProse: [
      '{name} has rebuilt what was burned. It is a little smaller.',
    ],
    abandonmentProse: [
      '{name} has given up on rebuilding.',
    ],
  },

  // 5. Found Something New (legacy) — carry the spark somewhere untouched
  {
    id: 'ambition_found_anew',
    displayName: 'Found Something New',
    category: 'legacy',
    reachFloors: { heart: 0.1 },
    requiredTraits: [],
    blockingTraits: [],
    sphereAffinities: ['life', 'time'],
    bondModifiers: [{ bondType: 'alliance', modifier: 0.3 }],
    // THR-813: retired `pioneer`; two live boosts carry this ambition.
    boostingTraits: ['trait.personality.star.virtue', 'trait.mastery.silver-tongue'],
    reachAffinity: { heart: 0.6, gold: 0.5, star: 0.4 },
    poleAffinities: [
      { valuePair: 'preservation_transformation', pole: 'vice', weight: 0.9 },
      { valuePair: 'tradition_novelty', pole: 'vice', weight: 0.7 },
    ],
    milestones: [
      {
        id: 'found_followers',
        condition: { type: 'agent_has_bonds', minCount: 3, basis: 'alliance' },
        prose: ['Three families have agreed to go with {name} and start again.'],
      },
      {
        // THR-1967: a town they founded themselves, where an estate no undertaking makes was.
        id: 'found_seat',
        condition: { type: 'agent_controls_location', locationType: SETTLEMENT_TIER_SUBTYPES, foundedBySelf: true },
        prose: ['There is a new village on the map, and {name} founded it.'],
      },
    ],
    completion: { requires: 2, of: 2 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_has_trait', trait: 'trait.core.core_hope.vice' },
        prose: ['{name} no longer believes in it. The new place will not be built.'],
      },
    ],
    abandonmentCooldown: 45,
    selectionProse: [
      '{name} has lost one home, and would like to start a new one from nothing.',
      '{They} {have} picked out a hill with a stream on two sides.',
    ],
    milestoneProse: {
      found_followers: ['Three families have agreed to go with {name} and start again.'],
      found_seat: ['There is a new village on the map, and {name} founded it.'],
    },
    completionProse: [
      '{name}\'s new village has a well, a street and its first quarrel over a fence.',
    ],
    abandonmentProse: [
      '{name} has given up on the new village.',
    ],
  },

  // 6. Chase the Wonder (discovery) — the numinous seen, and never let go
  {
    id: 'ambition_chase_the_wonder',
    displayName: 'Chase the Wonder',
    category: 'discovery',
    reachFloors: { eye: 0.1 },
    requiredTraits: [],
    // THR-813: retired `incurious` — no producer, no category contract.
    blockingTraits: [],
    sphereAffinities: ['mind', 'spirit'],
    bondModifiers: [{ bondType: 'fellow_seeker', modifier: 0.3 }],
    // THR-813: retired `obsessive`; the live `#eye` / `#veil` tag boosts carry this one.
    boostingTraits: ['#eye', '#veil'],
    reachAffinity: { eye: 0.7, veil: 0.6, star: 0.4 },
    poleAffinities: [
      { valuePair: 'revelation_discretion', pole: 'virtue', weight: 1 },
      { valuePair: 'tradition_novelty', pole: 'vice', weight: 0.4 },
    ],
    // THR-1297 slice 5: the wanderer pack's home ambition. Chasing a wonder is the
    // explorer arc stated as a desire, and until this profile existed the ambition
    // generated no undertakings at all — presence of `strategicProfile` is the
    // generation gate, and only 7 of ~25 ambitions carried one.
    strategicProfile: {
      behaviorFamily: 'wanderer-explorer',
      preferredVerbs: ['gather_info', 'create', 'change'],
      // THR-1392 slice 2 — the verb × object cells this ambition walks under the
      // `cells` model, ahead of `templateIds` (cells lead so the per-ambition cap
      // cannot starve them). Ignored while `UNDERTAKING_MODEL` is `templates`.
      cells: [
        'cell.observe.area',
        'cell.observe.location',
        'cell.create.companion',
        // THR-2031 — a wanderer who finds a relic left lying carries it on.
        'cell.control_claim.item',
        'cell.create.item',
        'cell.create.route',
        'cell.use.agreement',
      ],
      templateIds: [
        'strategic_walk_the_unmapped',
        'strategic_chart_the_wilds',
        'strategic_follow_the_chart',
        'strategic_investigate_anomaly',
      ],
      reachEmphasis: { eye: 0.7, veil: 0.6, star: 0.4 },
    },
    milestones: [
      {
        id: 'wonder_sight',
        condition: { type: 'agent_reach_above', reach: 'eye', threshold: 0.625 },
        prose: ['{name} has learned to notice small things that do not belong.'],
      },
      {
        id: 'wonder_veil',
        condition: { type: 'agent_reach_above', reach: 'veil', threshold: 0.5625 },
        prose: ['{name} has found out how a little of it was done.'],
      },
      {
        id: 'wonder_keeper',
        condition: { type: 'agent_has_trait', trait: 'trait.reputation.shadow.positive' },
        prose: ['{name} knows something now that {they} will not talk about.'],
      },
    ],
    completion: { requires: 2, of: 3 },
    abandonmentTriggers: [
      {
        condition: { type: 'agent_reach_below', reach: 'eye', threshold: 0.05 },
        prose: ['{name} is no longer sure of having seen anything.'],
      },
    ],
    abandonmentCooldown: 45,
    selectionProse: [
      '{name} saw something that could not have been there, and wants to see it again.',
      '{They} return{s} to the same place every month, at the same hour.',
    ],
    milestoneProse: {
      wonder_sight: ['{name} has learned to notice small things that do not belong.'],
      wonder_veil: ['{name} has found out how a little of it was done.'],
      wonder_keeper: ['{name} knows something now that {they} will not talk about.'],
    },
    completionProse: [
      '{name} has seen it again, up close.',
    ],
    abandonmentProse: [
      '{name} has stopped looking for it.',
    ],
  },

  // 7. Fulfill the Destiny (devotion) — arrived here from the retired reactive pool
  // (THR-1298); wonder-class, no culprit, nothing to avenge.
  DESTINY_AMBITION_TEMPLATE,
] as const;

/** Count of event-minted templates authored in v1 (THR-726). */
export const MINT_TEMPLATE_COUNT = EVENT_MINTED_AMBITION_TEMPLATES.length;

/**
 * Resolve an ambition template id across all three pools — standard, grievance, and
 * event-minted. Consumers that only searched `AMBITION_TEMPLATES` miss minted
 * ambitions (milestone eval, agent-detail display); use this instead. (THR-726)
 */
export function findAmbitionTemplateById(
  templateId: string,
): AmbitionTemplate | undefined {
  return (
    AMBITION_TEMPLATES.find((t) => t.id === templateId) ??
    EVENT_MINTED_AMBITION_TEMPLATES.find((t) => t.id === templateId) ??
    GRIEVANCE_AMBITION_TEMPLATES.find((t) => t.id === templateId)
  );
}
