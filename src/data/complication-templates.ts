/**
 * Complication Templates — THR-20
 *
 * ~72 templates across 9 categories × 3 severities.
 * Each template has 3–4 prose variants in Threadbare voice:
 * present tense, close third-person, sensory and specific,
 * with forward-hook implications.
 *
 * Placeholder tokens: {name} {possessive} {witness} {location} {faction} {omen_atmosphere}
 */

import type { ComplicationTemplate } from '../types/complication';

export const COMPLICATION_TEMPLATES: ComplicationTemplate[] = [

  // ═══════════════════════════════════════════════════════════════════════════
  // WITNESS — someone saw the failure
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.witness.quiet_note',
    category: 'witness',
    name: 'Noted in Passing',
    reachAffinity: ['heart', 'shadow', 'gold'],
    severity: 'minor',
    requires: { witnessesPresent: true },
    effects: [{ type: 'trust_decay', magnitude: 0.02, target: 'random_present' }],
    proseTemplates: [
      '{witness} saw it go wrong, said nothing, and looked away a little too quickly.',
      '{witness} was close enough to see all of it, and has not mentioned it. {name} noticed that.',
      '{witness} asked {name} if everything was all right, and did not wait for the answer.',
      'Only {witness} saw. {name} would have picked somebody else.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.witness.agent_leverage',
    category: 'witness',
    name: 'Witnessed Failure',
    reachAffinity: ['heart', 'shadow', 'gold'],
    severity: 'standard',
    requires: { witnessesPresent: true },
    effects: [{ type: 'trust_decay', magnitude: 0.06, target: 'random_present' }],
    proseTemplates: [
      '{witness} was watching the whole time, and will tell it at supper.',
      '{name} looked up too late. {witness} was standing there and had heard every word.',
      '{witness} saw {name} fail, and has already worked out who would pay to hear about it.',
      '{witness} had the best view in {location}. By tomorrow it will be a story, with voices.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.witness.faction_notes',
    category: 'witness',
    name: 'Faction Takes Notice',
    reachAffinity: ['heart', 'shadow', 'gold'],
    severity: 'standard',
    requires: { factionRelationship: true },
    effects: [{ type: 'reputation_delta', factionScope: 'local', delta: -0.05 }],
    proseTemplates: [
      'Somebody from {faction} saw it and wrote it down. The report is short and does not leave anything out.',
      '{faction} keeps a book of who can be relied on. {name} has a line in it now.',
      'Word of it reached {faction} before {name} did.',
      '{faction} has heard. Nobody said anything about it, but the next errand went to somebody else.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.witness.public_shame',
    category: 'witness',
    name: 'Public Humiliation',
    reachAffinity: ['heart', 'shadow', 'gold'],
    severity: 'severe',
    requires: { witnessesPresent: true, atSettlement: true },
    effects: [
      { type: 'attachment', templateId: 'condition.humiliated', duration: 8 },
      { type: 'reputation_delta', factionScope: 'all_present', delta: -0.10 },
    ],
    proseTemplates: [
      'It happened in front of half of {location}. Somebody laughed, and then a good many people did.',
      '{name} failed in the middle of the day with the whole street looking on. Children are acting it out.',
      'Everybody in {location} saw it. The ones who are being kind about it are the worst.',
      'The street went quiet to watch, and stayed quiet while {name} walked the length of it.',
    ],
    significanceBoost: 0.3,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // SCAR — the agent carries a mark
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.scar.humbled',
    category: 'scar',
    name: 'Stung Pride',
    reachAffinity: ['heart', 'shadow', 'iron'],
    severity: 'minor',
    effects: [{ type: 'quintessence_delta', delta: -0.01 }],
    proseTemplates: [
      '{name} told people it was nothing, and went to bed early.',
      'Nobody else noticed. {name} did, and has gone over it four times.',
      '{name} laughed it off, a little too loudly.',
      '{name} would like it not to be mentioned.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.scar.shaken',
    category: 'scar',
    name: 'Shaken',
    reachAffinity: ['iron', 'heart', 'veil'],
    severity: 'standard',
    effects: [{ type: 'attachment', templateId: 'condition.shaken', duration: 5 }],
    proseTemplates: [
      '{name} got away from it on two feet, and then had to sit down. Both hands were trembling.',
      '{name} checked the door twice that night, and then once more.',
      '{name} dropped a cup the next morning at the sound of a cart.',
      '{name} says that it was nothing. The hands say something else.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.scar.wounded',
    category: 'scar',
    name: 'Wounded',
    reachAffinity: ['iron', 'stone'],
    severity: 'severe',
    requires: { reachIn: ['iron', 'stone'] },
    effects: [
      { type: 'attachment', templateId: 'condition.wounded', duration: 10 },
      { type: 'quintessence_delta', delta: -0.03 },
    ],
    proseTemplates: [
      '{name} came out of it bleeding. It will heal, but not this week.',
      '{name} was hurt in the ribs, and finds out with each breath which ones.',
      'One wrong step, and {name} has a wound that needs stitches and rest, and will get the stitches.',
      '{name} has been hurt, and cannot lift that arm above the shoulder.',
    ],
    significanceBoost: 0.3,
  },

  {
    id: 'complication.scar.haunted',
    category: 'scar',
    name: 'Haunted Thought',
    reachAffinity: ['veil', 'eye', 'heart'],
    severity: 'standard',
    effects: [{ type: 'attachment', templateId: 'condition.haunted', duration: 6 }],
    proseTemplates: [
      '{name} dreams about it, and in the dream it goes wrong earlier.',
      '{name} woke before dawn and lay there going through it again, step by step.',
      '{name} keeps coming back to one moment of it, and cannot say what was wrong with it.',
      '{name} has stopped in the middle of a sentence twice today, listening for something.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.scar.exhausted',
    category: 'scar',
    name: 'Spent',
    reachAffinity: ['iron', 'veil', 'star'],
    severity: 'severe',
    effects: [
      { type: 'attachment', templateId: 'condition.exhausted', duration: 8 },
      { type: 'quintessence_delta', delta: -0.02 },
    ],
    proseTemplates: [
      '{name} had nothing left at the end of it, and slept for a day in yesterday\'s clothes.',
      '{name} tried until it was plainly no use, and then for another hour. It will take days to get over.',
      '{name} fell asleep sitting up, with a spoon in one hand.',
      '{name} is on both feet, but everything takes twice as long as it should.',
    ],
    significanceBoost: 0.2,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RIVAL ATTENTION — a rival or faction takes notice
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.rival_attention.circling',
    category: 'rival_attention',
    name: 'Noticed',
    reachAffinity: ['shadow', 'iron', 'star'],
    severity: 'minor',
    effects: [{ type: 'rival_awareness', delta: 0.05 }],
    proseTemplates: [
      'A stranger in {location} asked what had gone wrong, and paid for the answer.',
      'Somebody who does not wish {name} well has heard about it.',
      'A rider left {location} soon afterward with the news, and not by the usual road.',
      'There was a stranger at the back, who left as soon as it had failed.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.rival_attention.hostile_interest',
    category: 'rival_attention',
    name: 'Hostile Interest',
    reachAffinity: ['shadow', 'iron', 'star'],
    severity: 'standard',
    effects: [{ type: 'rival_awareness', delta: 0.15 }],
    proseTemplates: [
      'People who would like {name} out of the way have heard that this went badly. They are asking where {name} sleeps.',
      'Two strangers in {location} have been buying drinks for anybody who can tell them about {name}.',
      'A rival has been told that {name} can be beaten. It was meant as gossip, and it was taken as advice.',
      'Somebody has been through {name}\'s things, very neatly, and has taken nothing.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.rival_attention.attention_arrives',
    category: 'rival_attention',
    name: 'Targeted',
    reachAffinity: ['shadow', 'iron', 'star'],
    severity: 'severe',
    effects: [
      { type: 'rival_awareness', delta: 0.30 },
      { type: 'reputation_delta', factionScope: 'local', delta: -0.05 },
    ],
    proseTemplates: [
      'A rival has stopped asking about {name} and started making plans.',
      'There is a price on knowing where {name} is going next. It is a good price.',
      '{name} has been followed out of {location}. The followers were not trying very hard to hide it.',
      '{name} used to be a name on a rival\'s list. It has been moved to the top.',
    ],
    significanceBoost: 0.3,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DEBT — a cost deferred, not avoided
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.debt.small_obligation',
    category: 'debt',
    name: 'Owing',
    reachAffinity: ['gold', 'heart', 'veil'],
    severity: 'minor',
    effects: [{ type: 'quintessence_delta', delta: -0.01 }],
    proseTemplates: [
      'Somebody lent {name} the money to get home, and said that there was no hurry. There is a little hurry.',
      '{name} got out of it with help, and owes somebody a day\'s work.',
      'A door was held open for {name} at the right moment. The one who held it has remembered to mention it.',
      '{name} owes for a broken window, a borrowed horse and a meal.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.debt.obligation',
    category: 'debt',
    name: 'Obligation Created',
    reachAffinity: ['gold', 'heart', 'veil'],
    severity: 'standard',
    requires: { witnessesPresent: true },
    effects: [
      { type: 'relates_to_create', basis: 'debt', targetSelection: 'random_present' },
      { type: 'quintessence_delta', delta: -0.02 },
    ],
    proseTemplates: [
      '{witness} stepped in before it got worse. {name} owes {witness} for that, and both of them know it.',
      '{witness} could have told people what happened, and did not. {witness} has let {name} know that.',
      '{witness} paid for the damage. {name} has promised to pay it back.',
      '{name} would still be there if {witness} had walked past. {witness} did not walk past, and will want something for it one day.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.debt.costly_bailout',
    category: 'debt',
    name: 'Costly Rescue',
    reachAffinity: ['gold', 'heart', 'veil'],
    severity: 'severe',
    requires: { factionRelationship: true },
    effects: [
      { type: 'relates_to_create', basis: 'debt', targetSelection: 'faction' },
      { type: 'quintessence_delta', delta: -0.04 },
      { type: 'reputation_delta', factionScope: 'local', delta: -0.03 },
    ],
    proseTemplates: [
      '{faction} paid to have it put right. They have sent {name} a copy of the bill, for information.',
      'People from {faction} came, dealt with it, and were very polite. {name} owes them now.',
      '{faction} got {name} out of it. They have not said what they want for it, only that they will.',
      '{faction} covered the cost. There was a paper to sign, and {name} signed it.',
    ],
    significanceBoost: 0.3,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // COLLATERAL SUCCESS — something else happened instead
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.collateral_success.unintended_gift',
    category: 'collateral_success',
    name: 'Unintended Benefit',
    reachAffinity: ['eye', 'gold', 'shadow'],
    severity: 'minor',
    effects: [{ type: 'partial_progress', fraction: 0.3 }],
    proseTemplates: [
      'It failed, but {name} came away with a tool that somebody had left behind, and it is a good one.',
      'It did not work. {name} now knows one way that does not, and has ruled out two others.',
      '{name} lost the day and found a shorter road home.',
      'It failed. Halfway through, something {name} had been doing wrong for years came right.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.collateral_success.accidental_bond',
    category: 'collateral_success',
    name: 'Accidental Kinship',
    reachAffinity: ['eye', 'gold', 'shadow'],
    severity: 'standard',
    requires: { witnessesPresent: true },
    effects: [
      { type: 'relates_to_create', basis: 'bond', targetSelection: 'random_present' },
    ],
    proseTemplates: [
      '{witness} had made the same mistake once, and told {name} about it. They sat up late.',
      '{witness} helped {name} pick up the pieces, and stayed to eat.',
      '{witness} saw it all go wrong and began to laugh, and then {name} did too. They have been on good terms since.',
      '{name} expected {witness} to be angry. {witness} brought a blanket.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.collateral_success.wrong_discovery',
    category: 'collateral_success',
    name: 'Wrong Discovery',
    reachAffinity: ['eye', 'star', 'shadow'],
    severity: 'standard',
    effects: [{ type: 'discovery', discoveryType: 'information' }],
    proseTemplates: [
      '{name} did not find what they came for. They found a letter addressed to somebody else, and read it.',
      'It failed, but while it was failing {name} overheard two people talking who thought they were alone.',
      '{name} was looking in the wrong place. Somebody had hidden something else there.',
      'It came to nothing. On the way out {name} saw a face that was supposed to be a long way from {location}.',
    ],
    significanceBoost: 0.2,
  },

  {
    id: 'complication.collateral_success.accidental_reputation',
    category: 'collateral_success',
    name: 'Accidental Renown',
    reachAffinity: ['gold', 'heart', 'star'],
    severity: 'severe',
    effects: [
      { type: 'discovery', discoveryType: 'information' },
      { type: 'reputation_delta', factionScope: 'local', delta: 0.05 },
    ],
    proseTemplates: [
      'It went wrong in such a remarkable way that people in {location} have been buying {name} drinks to hear it told.',
      '{name} failed, and everybody in {location} now knows {name} by sight. Most of them wave.',
      'The story is going round {location}. In it {name} is braver than was really the case.',
      'It was a disaster, and {name} apologized for it so well that people have taken a liking to them.',
    ],
    significanceBoost: 0.2,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // LOCATION FALLOUT — the place is changed
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.location_fallout.ripple',
    category: 'location_fallout',
    name: 'Local Tension',
    reachAffinity: ['stone', 'iron', 'gold'],
    severity: 'minor',
    effects: [{ type: 'unrest_delta', delta: 2 }],
    proseTemplates: [
      'People in {location} have been a little short with one another since.',
      'The stalls in {location} closed early that day, and nobody quite said why.',
      'There was an argument about it at the well in {location}. It ended without anybody being pushed in.',
      'People in {location} lock up a little earlier now.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.location_fallout.disruption',
    category: 'location_fallout',
    name: 'Settlement Disruption',
    reachAffinity: ['stone', 'iron', 'gold'],
    severity: 'standard',
    requires: { atSettlement: true },
    effects: [
      { type: 'unrest_delta', delta: 6 },
      { type: 'prosperity_delta', delta: -3 },
    ],
    proseTemplates: [
      '{location} lost two days of trade over it, and people know whose fault that was.',
      'Three carts turned round and did not come in to {location}. The carters had heard.',
      'There has been shouting in the streets of {location}, and a cart was tipped over. Prices have gone up.',
      'Half the shops in {location} stayed shut the next day. The other half charged more.',
    ],
    significanceBoost: 0.2,
  },

  {
    id: 'complication.location_fallout.lasting_damage',
    category: 'location_fallout',
    name: 'Lasting Damage',
    reachAffinity: ['stone', 'iron', 'gold'],
    severity: 'severe',
    effects: [
      { type: 'unrest_delta', delta: 12 },
      { type: 'prosperity_delta', delta: -8 },
    ],
    proseTemplates: [
      'It cost {location} a storehouse and most of what was in it. Winter will be thinner.',
      'Families are leaving {location} over it. {name} passed two of their carts on the road.',
      '{location} will be paying for this for a year. There are people there who had nothing to do with it and have lost their work.',
      'There was a fight in {location} that lasted until dark, and the market has not opened since.',
    ],
    significanceBoost: 0.3,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // BROKEN TRUST — a relationship is damaged
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.broken_trust.distance',
    category: 'broken_trust',
    name: 'Growing Distance',
    reachAffinity: ['heart', 'shadow', 'gold'],
    severity: 'minor',
    requires: { witnessesPresent: true },
    effects: [{ type: 'trust_decay', magnitude: 0.03, target: 'random_present' }],
    proseTemplates: [
      '{witness} still says good morning to {name}, but no longer stops to talk.',
      '{witness} used to ask {name} first. This time {witness} asked somebody else.',
      '{witness} said that it could have happened to anyone, and did not sound sure.',
      '{witness} was busy that evening, and has been busy since.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.broken_trust.disappointment',
    category: 'broken_trust',
    name: 'Disappointed Trust',
    reachAffinity: ['heart', 'shadow', 'gold'],
    severity: 'standard',
    requires: { witnessesPresent: true },
    effects: [{ type: 'trust_decay', magnitude: 0.08, target: 'random_present' }],
    proseTemplates: [
      '{witness} had told people that {name} could do it. {witness} has had to take that back.',
      '{witness} did not shout. {witness} said "I see", and went home.',
      '{witness} had been counting on {name}, and will not be doing that again soon.',
      '{witness} asked for the spare key back.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.broken_trust.faction_rupture',
    category: 'broken_trust',
    name: 'Alliance Strained',
    reachAffinity: ['heart', 'shadow', 'gold'],
    severity: 'severe',
    requires: { factionRelationship: true },
    effects: [
      { type: 'trust_decay', magnitude: 0.12, target: 'faction_leader' },
      { type: 'reputation_delta', factionScope: 'local', delta: -0.06 },
    ],
    proseTemplates: [
      '{faction} had put its name behind {name}, and is quietly taking it back.',
      '{faction} held a meeting about {name}. {name} heard of it afterward.',
      'The next time {name} called on {faction}, there was a wait, and no chair.',
      '{faction} has asked for an explanation in writing.',
    ],
    significanceBoost: 0.3,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // PARTIAL PROGRESS — the goal advanced, but wrong
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.partial_progress.incomplete',
    category: 'partial_progress',
    name: 'Close, Not Enough',
    reachAffinity: ['eye', 'gold', 'star'],
    severity: 'minor',
    effects: [{ type: 'partial_progress', fraction: 0.2 }],
    proseTemplates: [
      'It failed, but not by much. {name} would know where to start next time.',
      '{name} got more than halfway, and has marked the place.',
      'It did not hold. The first part of it did, and is still standing.',
      '{name} was one step short, and knows now which step.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.partial_progress.wrong_direction',
    category: 'partial_progress',
    name: 'Misdirected Effort',
    reachAffinity: ['eye', 'gold', 'star'],
    severity: 'standard',
    effects: [{ type: 'partial_progress', fraction: 0.15 }],
    proseTemplates: [
      '{name} worked hard at it all day, and at the wrong end.',
      '{name} followed the wrong track for most of the way. At least it is known now where that one goes.',
      '{name} solved a problem that nobody had asked about. The one that mattered is still there.',
      'It turned out that {name} had been told the wrong name. The right one is not much further off.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.partial_progress.redirected_ambition',
    category: 'partial_progress',
    name: 'Redirected Purpose',
    reachAffinity: ['eye', 'star', 'veil'],
    severity: 'severe',
    effects: [
      { type: 'partial_progress', fraction: 0.1 },
      { type: 'quintessence_delta', delta: -0.02 },
    ],
    proseTemplates: [
      '{name} failed, and saw on the way home that it had been the wrong thing to want.',
      'It fell apart. Among the pieces {name} could see what the real trouble was, and it was somewhere else.',
      '{name} lost more than it was worth, and knows now not to try it that way again.',
      'It is over, and {name} is almost relieved. There is something else that needs doing.',
    ],
    significanceBoost: 0.2,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // WORSENING CONVERGENCE — the doom clock noticed
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.worsening_convergence.thread_fray',
    category: 'worsening_convergence',
    name: 'Thread Frays',
    reachAffinity: ['veil', 'star'],
    severity: 'minor',
    requires: { minDoomStage: 1 },
    effects: [{ type: 'quintessence_delta', delta: -0.02 }],
    proseTemplates: [
      '{name} is a little more tired than the failure accounts for. So is everybody, lately.',
      'It was a small failure. There have been a lot of small ones since the omens began.',
      '{name} did everything right, and it failed. That has been happening more often this year.',
      '{name} lost some heart over it. It is harder to get back than it used to be.',
    ],
    significanceBoost: 0.05,
  },

  {
    id: 'complication.worsening_convergence.doom_echo',
    category: 'worsening_convergence',
    name: 'Doom Noticing',
    reachAffinity: ['veil', 'star'],
    severity: 'standard',
    requires: { minDoomStage: 2 },
    effects: [
      { type: 'doom_micro_tick', magnitude: 0.3 },
      { type: 'sphere_pressure', sphere: 'veil', magnitude: 0.1 },
    ],
    proseTemplates: [
      // THR-1965 — each line names the stake and the player's answer to it. Mandates do not
      // slow the clock: a checkpoint kept well banks counter-omens, which soften the next
      // stage's blow (phaseMandate.ts → computeEscalationSeverity), so the lines promise that.
      '{name}\'s failure fed the doom, and it crept a little closer. Mandates kept well blunt its next blow.',
      'The doom waits for small failures like this one, and it took the opening. A mandate well kept softens what it brings.',
      '{omen_atmosphere} thickened as {name} failed, and the doom gained ground. Your mandates, kept well, can blunt its next blow.',
      'One more failure for the doom to feed on. It grows by such moments; mandates kept well soften its coming.',
    ],
    // THR-2255 — the line when the failure lands on ground the god tends: the doom fed
    // nothing there. {place} is the top-level place. Picked by tick, no rng draw.
    heldProse: [
      '{name} failed at {place}, but the ground is yours. The doom found nothing to feed on.',
      '{name} stumbled at {place}, and the doom reached for it. The ground is yours; it found nothing there.',
    ],
    significanceBoost: 0.2,
  },

  {
    id: 'complication.worsening_convergence.breach_advances',
    category: 'worsening_convergence',
    name: 'Breach Advances',
    reachAffinity: ['veil', 'star', 'iron'],
    severity: 'severe',
    requires: { minDoomStage: 2 },
    effects: [
      { type: 'doom_micro_tick', magnitude: 0.5 },
      { type: 'sphere_pressure', sphere: 'veil', magnitude: 0.2 },
      { type: 'unrest_delta', delta: 5 },
    ],
    proseTemplates: [
      '{name} tried to push it back, and it came in through the place where {name} had been standing. The doom has moved closer.',
      'What {name} did to stop it has given it a way in. People in {location} have begun to pack.',
      'The failure fed the doom, and it grew while {name} watched. There was panic in {location} that night.',
      'The ward broke. {location} has a crack in it now that cold air comes out of, and the doom is nearer.',
    ],
    // THR-2255 — the line when the failure lands on ground the god tends: the doom fed
    // nothing there. {place} is the top-level place. Picked by tick, no rng draw.
    heldProse: [
      'The failure at {place} opened a way for the doom, but the ground is yours. It found nothing to feed on.',
    ],
    significanceBoost: 0.4,
  },

  {
    id: 'complication.worsening_convergence.omen_resonance',
    category: 'worsening_convergence',
    name: 'Omen Resonance',
    reachAffinity: ['veil', 'star'],
    severity: 'standard',
    requires: { activeOmenCategory: 'doom_echo' },
    effects: [
      { type: 'doom_micro_tick', magnitude: 0.25 },
      { type: 'quintessence_delta', delta: -0.02 },
    ],
    proseTemplates: [
      'The omen was over {name} when it failed, and that made it worse. The doom has come a little closer.',
      '{name} failed under a bad sign, and people saw both. The doom gained by it.',
      '{name} had been warned not to try it under that omen. It took more out of {name} than it should have, and it fed the doom.',
      'It would have failed anyway, people said. Under that omen it failed louder, and the doom is a little nearer for it.',
    ],
    // THR-2255 — the line when the failure lands on ground the god tends: the doom fed
    // nothing there. {place} is the top-level place. Picked by tick, no rng draw.
    heldProse: [
      '{name} failed at {place} under the omen, but the ground is yours. The doom found nothing to feed on.',
    ],
    significanceBoost: 0.2,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // Additional templates to reach target density
  // ═══════════════════════════════════════════════════════════════════════════

  // Witness — minor additional
  {
    id: 'complication.witness.recorded',
    category: 'witness',
    name: 'On Record',
    reachAffinity: ['shadow', 'gold', 'star'],
    severity: 'minor',
    effects: [{ type: 'trust_decay', magnitude: 0.01, target: 'random_present' }],
    proseTemplates: [
      'A clerk has written it down, with the date.',
      'Somebody asked {name} how to spell the name, and wrote it down.',
      'It has gone into a report. {name} will not be shown the report.',
      'There is a note about {name} in a drawer in {location}.',
    ],
    significanceBoost: 0.0,
  },

  // Scar — minor additional
  {
    id: 'complication.scar.hesitation',
    category: 'scar',
    name: 'Learned Hesitation',
    reachAffinity: ['heart', 'iron', 'shadow'],
    severity: 'minor',
    effects: [{ type: 'quintessence_delta', delta: -0.01 }],
    proseTemplates: [
      '{name} will stop and think the next time. It may be a moment too long.',
      '{name} has started to count to three before doing anything of the kind.',
      '{name} will not make that mistake again, and has become slower at everything near it.',
      '{name} reached for the same door the next day, and waited, and then went in.',
    ],
    significanceBoost: 0.0,
  },

  // Rival attention — minor additional
  {
    id: 'complication.rival_attention.whispers',
    category: 'rival_attention',
    name: 'Whisper Network',
    reachAffinity: ['shadow', 'heart'],
    severity: 'minor',
    effects: [{ type: 'rival_awareness', delta: 0.03 }],
    proseTemplates: [
      'The story has left {location} without {name}, and is ahead of them on the road.',
      'Somebody told somebody. A rival\'s cook has heard it.',
      'People {name} has never met are talking about it.',
      'It was being told two towns away before {name} had finished tidying up.',
    ],
    significanceBoost: 0.0,
  },

  // Debt — minor additional
  {
    id: 'complication.debt.informal',
    category: 'debt',
    name: 'Informal Debt',
    reachAffinity: ['heart', 'gold'],
    severity: 'minor',
    effects: [{ type: 'quintessence_delta', delta: -0.01 }],
    proseTemplates: [
      'Somebody helped {name} out of it and would not give a name. {name} will be asked for something one day.',
      '{name} was given a bed for the night and nobody mentioned payment. Somebody will.',
      'A stranger settled {name}\'s bill and left. The innkeeper would not say who it was.',
      '{name} got away with it, since somebody looked the other way. That person will be wanting a favor.',
    ],
    significanceBoost: 0.0,
  },

  // Collateral success — minor additional
  {
    id: 'complication.collateral_success.side_effect',
    category: 'collateral_success',
    name: 'Side Effect',
    reachAffinity: ['eye', 'shadow'],
    severity: 'minor',
    effects: [{ type: 'partial_progress', fraction: 0.25 }],
    proseTemplates: [
      'It did not do what it was for, but it has frightened off the rats.',
      '{name} missed, and hit something that had needed hitting.',
      'It failed. The mess it made turned out to be useful to have.',
      '{name} did not get it done, but got something else done that had been waiting since spring.',
    ],
    significanceBoost: 0.0,
  },

  // Broken trust — minor additional
  {
    id: 'complication.broken_trust.cooled',
    category: 'broken_trust',
    name: 'Cooled',
    reachAffinity: ['heart', 'gold'],
    severity: 'minor',
    effects: [{ type: 'trust_decay', magnitude: 0.02, target: 'random_present' }],
    proseTemplates: [
      'Somebody who used to greet {name} crossed the street instead.',
      '{name} was not asked to supper this week.',
      'People are still polite to {name}. They have become a little more polite, in fact.',
      'A friend of {name}\'s has begun to check things that {name} says.',
    ],
    significanceBoost: 0.0,
  },

  // Partial progress — minor additional
  {
    id: 'complication.partial_progress.false_start',
    category: 'partial_progress',
    name: 'False Start',
    reachAffinity: ['star', 'eye'],
    severity: 'minor',
    effects: [{ type: 'partial_progress', fraction: 0.1 }],
    proseTemplates: [
      '{name} will have to begin again, and at least knows where not to.',
      'It was a bad plan, and {name} has thrown it away. The next one is better.',
      '{name} got nowhere, and has kept the notes.',
      'It fell over at once, which saved {name} a good deal of time.',
    ],
    significanceBoost: 0.0,
  },

  // Location fallout — minor
  {
    id: 'complication.location_fallout.mood',
    category: 'location_fallout',
    name: 'Shifted Mood',
    reachAffinity: ['stone', 'gold', 'heart'],
    severity: 'minor',
    effects: [{ type: 'unrest_delta', delta: 1 }],
    proseTemplates: [
      'People in {location} are not quite as friendly as they were yesterday.',
      'Conversation stops for a moment when {name} walks into a room in {location}.',
      'There was no singing in {location} that evening.',
      'Somebody in {location} has hung a charm over the door.',
    ],
    significanceBoost: 0.0,
  },

  // Additional severe templates for variety

  {
    id: 'complication.scar.marked',
    category: 'scar',
    name: 'Marked',
    reachAffinity: ['shadow', 'veil', 'iron'],
    severity: 'severe',
    effects: [
      { type: 'attachment', templateId: 'condition.marked', duration: 12 },
      { type: 'rival_awareness', delta: 0.10 },
    ],
    proseTemplates: [
      '{name} has a mark on one wrist that was not there before. It does not wash off, and a rival would know what it means.',
      'Dogs have begun to bark at {name}. Somebody who is looking for {name} will find that useful.',
      '{name}\'s shadow falls the wrong way at noon. People have noticed, and some of them talk to rivals.',
      'There is a burn on {name}\'s palm in the shape of a letter. {name} was not near a fire.',
    ],
    significanceBoost: 0.3,
  },

  {
    id: 'complication.rival_attention.hunting',
    category: 'rival_attention',
    name: 'Being Hunted',
    reachAffinity: ['shadow', 'iron'],
    severity: 'severe',
    requires: { minDoomStage: 1 },
    effects: [
      { type: 'rival_awareness', delta: 0.25 },
      { type: 'attachment', templateId: 'condition.hunted', duration: 10 },
    ],
    proseTemplates: [
      'Somebody has hired two men and a dog to find {name}.',
      '{name} is being hunted. The same three riders have been seen on two different roads.',
      'A rival has put up money for {name}, and there are people who do that for a living.',
      '{name} found a camp above the road with a good view of the door. The ashes were still warm.',
    ],
    significanceBoost: 0.4,
  },

  {
    id: 'complication.debt.ruinous',
    category: 'debt',
    name: 'Ruinous Debt',
    reachAffinity: ['gold', 'heart'],
    severity: 'severe',
    effects: [
      { type: 'quintessence_delta', delta: -0.05 },
      { type: 'relates_to_create', basis: 'debt', targetSelection: 'random_present' },
      { type: 'reputation_delta', factionScope: 'all_present', delta: -0.05 },
    ],
    proseTemplates: [
      '{name} has signed for more than they own. The first payment is due soon.',
      'It has cost {name} the savings, the horse and the good opinion of whoever lent the rest.',
      '{name} owes a great deal of money to somebody who has never needed to ask twice.',
      '{name} has pledged a year\'s work to pay for it, and everyone who was there heard the promise.',
    ],
    significanceBoost: 0.4,
  },

  {
    id: 'complication.location_fallout.ruin',
    category: 'location_fallout',
    name: 'Place Scarred',
    reachAffinity: ['stone', 'iron', 'veil'],
    severity: 'severe',
    effects: [
      { type: 'unrest_delta', delta: 15 },
      { type: 'prosperity_delta', delta: -12 },
      { type: 'discovery', discoveryType: 'location' },
    ],
    proseTemplates: [
      'Part of {location} burned, and what was under the floor of it is now open to the sky.',
      'A whole street of {location} is gone. In the hole where it stood there are steps going down.',
      '{location} will not be the same place again. The people who are left have moved to one end of it, away from what was uncovered.',
      'The wall came down on the market in {location}. Behind it was a room that nobody had known about.',
    ],
    significanceBoost: 0.5,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // FIGHT — mid-fight events (THR-1543, fight block §12; THR-1265 starter table)
  //
  // Drawn only on fight steps (`requires.inFight`), and a fight step draws only
  // these. Their `fight_*` effects are applied by the fight handler, not the
  // complication applier. A fight step resolves at `regional`, so its failure and
  // its critical failure both draw from `standard`; an at-cost exchange draws
  // from `minor` (at COMPLICATION_MINOR_WEIGHT). No fight event is `severe`.
  // Voice: GM narration in the game's register — what happens, plainly.
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: 'complication.fight.footing_gives',
    category: 'scar',
    name: 'The Footing Gives',
    reachAffinity: ['iron', 'stone'],
    severity: 'standard',
    requires: { inFight: true },
    effects: [{ type: 'fight_momentum', delta: -0.10 }],
    proseTemplates: [
      'The ground slides under {name}\'s feet. The next exchange starts from one knee.',
      'Loose stone gives way, and {name} loses the ground they were holding.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.fight.mud_and_blood',
    category: 'scar',
    name: 'Mud and Blood',
    reachAffinity: ['iron'],
    severity: 'minor',
    requires: { inFight: true },
    effects: [{ type: 'fight_momentum', delta: -0.05 }],
    proseTemplates: [
      'The ground is churned to mud and blood, and every step {name} takes costs more than the last.',
      'Mud drags at {name}\'s boots. The fight slows, and slow favours {opponent}.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.fight.blade_bites_stone',
    category: 'scar',
    name: 'The Blade Bites Stone',
    reachAffinity: ['iron'],
    severity: 'standard',
    requires: { inFight: true },
    effects: [{ type: 'fight_momentum', delta: -0.05 }],
    proseTemplates: [
      '{name}\'s swing goes wide and bites stone. The shock runs up both arms.',
      'The blow meant for {opponent} strikes rock instead, and {name}\'s hands go numb.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.fight.haft_cracks',
    category: 'scar',
    name: 'The Haft Cracks',
    reachAffinity: ['iron'],
    severity: 'standard',
    requires: { inFight: true },
    effects: [{ type: 'fight_momentum', delta: -0.10 }],
    proseTemplates: [
      'Something in {name}\'s grip cracks. It will hold for now, but not for long.',
      'The haft splits along the grain. {name} fights on with a weapon they no longer trust.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.fight.blood_in_the_eyes',
    category: 'scar',
    name: 'Blood in the Eyes',
    reachAffinity: ['iron', 'eye'],
    severity: 'minor',
    requires: { inFight: true },
    effects: [{ type: 'fight_condition', conditionTraitId: 'trait.condition.shaken', side: 'fighter' }],
    proseTemplates: [
      'A cut above the brow runs into {name}\'s eyes. They fight half-blind, and it shakes them.',
      'Blood runs into {name}\'s eyes. For a moment {opponent} is only a shape.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.fight.it_roars',
    category: 'scar',
    name: 'It Roars',
    reachAffinity: ['heart', 'iron'],
    severity: 'standard',
    requires: { inFight: 'monster' },
    effects: [{ type: 'fight_condition', conditionTraitId: 'trait.condition.terrified', side: 'fighter' }],
    proseTemplates: [
      '{opponent} roars, and the sound goes through {name} like cold water. Fear takes hold.',
      'The roar fills the den. {name}\'s courage fails, and they are terrified.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.fight.calls_its_kin',
    category: 'scar',
    name: 'It Calls Its Kin',
    reachAffinity: ['iron', 'heart'],
    severity: 'standard',
    requires: { inFight: 'monster' },
    effects: [{ type: 'fight_clock', delta: -1 }],
    proseTemplates: [
      '{opponent} cries out and something answers from the dark. It has help now, and it gets its breath back.',
      'Others of its kind come to {opponent}\'s call. The ground {name} won is lost again.',
    ],
    significanceBoost: 0.2,
  },

  {
    id: 'complication.fight.crowd_sees_it_falter',
    category: 'witness',
    name: 'The Crowd Sees It Falter',
    reachAffinity: ['heart', 'iron'],
    severity: 'minor',
    requires: { inFight: 'mortal', witnessesPresent: true },
    effects: [{ type: 'fight_momentum', delta: 0.05 }],
    proseTemplates: [
      'The onlookers see {opponent} falter and start to shout for {name}. It helps.',
      '{witness} calls out for {name}, and others take it up. {opponent} hears it too.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.fight.stranger_steps_in',
    category: 'collateral_success',
    name: 'A Stranger Steps In',
    reachAffinity: [],
    severity: 'standard',
    requires: { inFight: true },
    effects: [{ type: 'fight_momentum', delta: 0.10 }],
    proseTemplates: [
      'A stranger steps in beside {name} for one exchange, and is gone before anyone can ask their name.',
      'Someone nobody knows takes a blow meant for {name}. Then they are gone.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.fight.learn_how_it_moves',
    category: 'collateral_success',
    name: 'You Learn How It Moves',
    reachAffinity: ['eye', 'iron'],
    severity: 'minor',
    requires: { inFight: true },
    effects: [{ type: 'fight_momentum', delta: 0.10 }],
    proseTemplates: [
      'The blow costs {name}, but it teaches them how {opponent} moves. The next one will be different.',
      '{name} takes the hit and sees the pattern in it. {opponent} always turns the same way.',
    ],
    significanceBoost: 0.0,
  },

  {
    id: 'complication.fight.ground_drinks_it',
    category: 'worsening_convergence',
    name: 'The Ground Drinks It',
    reachAffinity: [],
    severity: 'standard',
    requires: { inFight: true },
    effects: [{ type: 'sphere_pressure', sphere: 'entropy', magnitude: 0.05 }],
    proseTemplates: [
      'The blood spilled here soaks into the ground, and the ground takes it gladly.',
      'The earth under {name} drinks the blood. The place will remember this fight.',
    ],
    significanceBoost: 0.1,
  },

  {
    id: 'complication.fight.quarter_offered',
    category: 'partial_progress',
    name: 'Quarter Offered',
    reachAffinity: [],
    severity: 'standard',
    requires: { inFight: true },
    effects: [{ type: 'fight_offer_quarter' }],
    proseTemplates: [
      'For a breath the fighting stops, and quarter is offered to whoever is losing.',
      'Both sides step back. Someone has to decide whether this ends here.',
    ],
    significanceBoost: 0.1,
  },
];
