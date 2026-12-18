/**
 * Journey content — structural templates for hero's journey beats.
 *
 * Layer 1 of the 4-layer beat architecture. Each template defines:
 * - Dramatic shape (setup, tension, choices)
 * - State-driven variants (scored against StateSnapshot)
 * - Choices with effects
 *
 * Phase 2 starter set: 2-3 templates per phase.
 * Phase 6 target: 5-8 templates per phase.
 */

import type { JourneyBeatTemplate, StateSnapshot } from '../types/journeyEngine';
import {
  ORDEAL_COST_POUR,
  ORDEAL_COST_SHARE,
  ORDEAL_COST_STEADY,
  ORDEAL_LEAN_POUR,
  ORDEAL_LEAN_STEADY,
  ORDEAL_LEAN_WITHDRAW,
} from '../types/journeyEngine';

// ─── Scoring Helpers ────────────────────────────────────────────────

/** High power = primary reach > 30 and many traits */
function scorePowerHigh(s: StateSnapshot): number {
  return Math.min(1, (s.power.primaryReachLevel / 60) + (s.power.totalTraits / 10));
}

/** Low power = primary reach < 20 and few traits */
function scorePowerLow(s: StateSnapshot): number {
  return Math.max(0, 1 - (s.power.primaryReachLevel / 30) - (s.power.totalTraits / 8));
}

/** High influence = leading factions, many agreements */
function scoreInfluenceHigh(s: StateSnapshot): number {
  return Math.min(1, (s.influence.factionsLed * 0.3) + (s.influence.agreementsForged * 0.15) + (s.influence.locationsControlled * 0.2));
}

/** Lone wolf = no factions, no agreements, enemies */
function scoreLoneWolf(s: StateSnapshot): number {
  return Math.min(1,
    (s.influence.factionsLed === 0 ? 0.4 : 0) +
    (s.influence.agreementsForged === 0 ? 0.3 : 0) +
    (s.influence.enemiesMade * 0.15)
  );
}

/** Strong divine bond = high tier, high intervention */
function scoreDivineBond(s: StateSnapshot): number {
  return Math.min(1, (s.relationship.threadTier / 4) * 0.6 + s.relationship.interventionRatio * 0.4);
}

/** Distant divine = low tier or auto-resolve */
function scoreDistant(s: StateSnapshot): number {
  const modeScore = s.relationship.attentionMode === 'auto_resolve' ? 0.4 : 0;
  return Math.min(1, modeScore + (1 - s.relationship.threadTier / 4) * 0.6);
}

/** Ambitious = many active ambitions, completions */
function scoreAmbitious(s: StateSnapshot): number {
  return Math.min(1, (s.ambition.activeAmbitions * 0.3) + (s.ambition.completedMilestones * 0.2));
}

/** Generic middle-ground scorer (always returns moderate score) */
function scoreGeneric(_s: StateSnapshot): number {
  return 0.3;
}

// ─── Call Phase Templates ───────────────────────────────────────────

const CALL_AWAKENING: JourneyBeatTemplate = {
  id: 'call_awakening',
  validPhases: ['call'],
  description: 'The First feels something stirring — the divine thread pulls at their fate.',
  variants: [
    {
      key: 'ambitious_call',
      label: 'The Ambitious Awakening',
      score: scoreAmbitious,
      setupProse: 'The First has started wanting more than {they} {have}. Since you bound {them}, {they} keep{s} track of who holds power here and how it was won.',
      tensionProse: '{They} mean{s} to rise. What is undecided is how fast, and over whom.',
      choices: [
        {
          id: 'call_embrace',
          text: 'Embrace the call with open arms',
          godVoice: 'Yes. Rise, and let the world see what I have chosen.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { courage_prudence: 0.1 },
            consequenceProse: 'The First steps forward with divine confidence. {Their} eyes burn with purpose.',
          },
        },
        {
          id: 'call_cautious',
          text: 'Accept cautiously: prepare before acting',
          godVoice: 'Patience is not weakness. Gather your strength.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { eye: 0.05 },
            consequenceProse: 'The First takes stock of {their} surroundings, measuring the weight of destiny against the reality of {their} current means.',
          },
        },
        {
          id: 'call_step_back',
          text: 'Let {them} find {their} own way to answer',
          godVoice: '...',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The divine presence recedes. The First must discover {their} own path to greatness — or obscurity.',
          },
        },
      ],
    },
    {
      key: 'reluctant_call',
      label: 'The Reluctant Awakening',
      score: scorePowerLow,
      setupProse: 'The First has had a hard few years and does not see why a god would pick {them}. {They} {have} trouble enough keeping {themselves} fed.',
      tensionProse: '{They} {have} not refused you. {They} keep{s} looking toward the road out of town.',
      choices: [
        {
          id: 'call_encourage',
          text: 'Send a vision of what {they} could become',
          godVoice: 'See yourself through my eyes. You are not small.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { courage_prudence: 0.15 },
            consequenceProse: 'The First glimpses a future self — powerful, purposeful. The vision fades, but the warmth remains.',
          },
        },
        {
          id: 'call_push',
          text: 'Force {their} hand: create a crisis only {they} can solve',
          godVoice: 'No more hiding. The world needs you whether you agree or not.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { courage_prudence: 0.1, mercy_ruthlessness: -0.05 },
            consequenceProse: 'Circumstance conspires. The First is thrust into action not by choice but by necessity — and discovers {they} can rise to meet it.',
          },
        },
        {
          id: 'call_wait',
          text: 'Let {them} find {their} own reason to act',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'Silence from above. The First must decide for {themselves} whether destiny is worth answering.',
          },
        },
      ],
    },
  ],
};

const CALL_FALLBACK: JourneyBeatTemplate = {
  id: 'call_fallback',
  validPhases: ['call'],
  description: 'Generic call — fate moves.',
  isFallback: true,
  variants: [
    {
      key: 'generic_call',
      label: 'The Thread Stirs',
      score: scoreGeneric,
      // THR-2198: the beat fires after the first chapters, so it names what has already
      // begun rather than announcing a start ("the journey begins" read out of order).
      setupProse: 'The First has carried your thread since the day you bound {them}, and people nearby have started to notice.',
      tensionProse: 'The First can go back to the old life or take the road, but not both for much longer.',
      choices: [
        {
          id: 'call_guide',
          text: 'Guide {them} gently toward {their} path',
          effects: { interventionType: 'supportive', consequenceProse: 'A gentle nudge. The road already under way finds its footing.' },
        },
        {
          id: 'call_observe',
          text: 'Watch and wait',
          effects: { interventionType: 'withdrawn', consequenceProse: 'The god watches. The mortal chooses.' },
        },
      ],
    },
  ],
};

// ─── Road of Trials Templates ───────────────────────────────────────

const TRIALS_RISING_STAR: JourneyBeatTemplate = {
  id: 'trials_rising_star',
  validPhases: ['road_of_trials'],
  description: 'The First is growing in power and reputation. Success breeds new challenges.',
  variants: [
    {
      key: 'rising_star',
      scenes: ['conflict', 'court'],
      label: 'Rising Star',
      score: (s) => scorePowerHigh(s) * 0.5 + scoreInfluenceHigh(s) * 0.5,
      setupProse: 'The First is known now. People repeat what {they} did, and some of the people listening would rather {they} had not done it.',
      tensionProse: 'One listener has decided to stop {them}. The two will meet soon, and not as friends.',
      choices: [
        {
          id: 'trials_diplomacy',
          text: 'Counsel diplomacy: turn the rival into an ally',
          godVoice: 'Strength need not crush. Sometimes it embraces.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { mercy_ruthlessness: 0.1 },
            reachChanges: { heart: 0.05 },
            consequenceProse: 'The First extends a hand where a fist was expected. The rival hesitates — and perhaps reconsiders.',
          },
        },
        {
          id: 'trials_confront',
          text: 'Embolden {them} to face the rival directly',
          godVoice: 'Show them what divine favor looks like.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { courage_prudence: 0.1 },
            reachChanges: { iron: 0.05 },
            consequenceProse: 'The First stands {their} ground. Whether through force or sheer presence, the rival learns the cost of opposition.',
          },
        },
        {
          id: 'trials_step_back',
          text: 'Let {them} handle this alone',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The First faces the challenge with only mortal resolve. The outcome will be {theirs} alone.',
          },
        },
      ],
    },
    {
      key: 'lonely_climb',
      scenes: ['travel', 'conflict'],
      label: 'The Lonely Climb',
      score: scoreLoneWolf,
      setupProse: 'The First has won more than those around {them}, and it has been noticed. Fewer people sit at {their} table than a year ago.',
      tensionProse: '{They} need{s} help with what comes next. Asking for it means trusting someone with a weakness.',
      choices: [
        {
          id: 'trials_send_ally',
          text: 'Arrange a fateful meeting with a potential companion',
          godVoice: 'Even gods do not walk alone. Why should you?',
          effects: {
            interventionType: 'supportive',
            reachChanges: { heart: 0.05 },
            consequenceProse: 'A chance encounter — or so it seems. The First finds an unexpected kindred spirit.',
          },
        },
        {
          id: 'trials_harden',
          text: 'Reinforce {their} self-reliance',
          godVoice: 'You need no one. You have me.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { preservation_transformation: -0.1 },
            consequenceProse: 'The First steels {themselves}. Alone is not the same as weak.',
          },
        },
        {
          id: 'trials_watch',
          text: 'Observe without intervening',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The First walks on, unaware of the eyes that watch from above.',
          },
        },
      ],
    },
  ],
};

const TRIALS_TEMPTATION: JourneyBeatTemplate = {
  id: 'trials_temptation',
  validPhases: ['road_of_trials'],
  description: 'The First faces a moral test — power offered at a cost.',
  variants: [
    {
      key: 'power_temptation',
      scenes: ['court', 'labour'],
      label: 'The Temptation of Power',
      score: (s) => scorePowerHigh(s) * 0.4 + scoreAmbitious(s) * 0.6,
      setupProse: 'The First has been offered a shortcut: money, a title or a safe place, for a price {they} would not have paid a year ago.',
      tensionProse: '{They} can take it and owe a debt of the wrong kind, or refuse and do the work the slow way.',
      choices: [
        {
          id: 'trials_warn',
          text: 'Send a warning: this gift has teeth',
          godVoice: 'What is freely given is rarely free. Look deeper.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { honesty_cunning: 0.1 },
            consequenceProse: 'The First hesitates, then looks past the gleaming surface. The trap reveals itself.',
          },
        },
        {
          id: 'trials_allow',
          text: 'Let {them} take it: sometimes the dark path teaches most',
          godVoice: 'Wisdom sometimes wears thorns.',
          effects: {
            interventionType: 'withdrawn',
            axiologicalShifts: { mercy_ruthlessness: -0.05 },
            consequenceProse: 'The First reaches out and takes what was offered. Only time will tell if the price was worth it.',
          },
        },
        {
          id: 'trials_redirect',
          text: 'Redirect {them} toward a harder but truer path',
          godVoice: 'Not that way. This way — and trust me.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { sacrifice_survival: 0.1 },
            reachChanges: { star: 0.03 },
            consequenceProse: 'The First turns away from the easy answer. The harder path opens before {them}, unmarked but honest.',
          },
        },
      ],
    },
  ],
};

const TRIALS_FALLBACK: JourneyBeatTemplate = {
  id: 'trials_fallback',
  validPhases: ['road_of_trials'],
  description: 'Generic trial — the journey continues.',
  isFallback: true,
  variants: [
    {
      key: 'generic_trial',
      label: 'The Road Continues',
      score: scoreGeneric,
      setupProse: 'The First is on the road again, with the last trouble behind {them} and the next one not yet in sight.',
      tensionProse: 'There is a fork ahead and no one to ask. Either way will do; each leads somewhere different.',
      choices: [
        {
          id: 'trials_support',
          text: 'Offer divine guidance',
          effects: { interventionType: 'supportive', consequenceProse: 'The thread hums with warmth. The First feels less alone.' },
        },
        {
          id: 'trials_observe',
          text: 'Watch from above',
          effects: { interventionType: 'withdrawn', consequenceProse: 'The journey continues under mortal power alone.' },
        },
      ],
    },
  ],
};

// ─── Crisis Templates ───────────────────────────────────────────────

const CRISIS_SHADOW: JourneyBeatTemplate = {
  id: 'crisis_shadow',
  validPhases: ['crisis'],
  description: 'The archetype\'s shadow surfaces. Everything the First has built is threatened.',
  variants: [
    {
      key: 'hubris_crisis',
      scenes: ['court', 'conflict'],
      label: 'The Price of Hubris',
      score: (s) => scorePowerHigh(s) * 0.6 + scoreInfluenceHigh(s) * 0.4,
      setupProse: 'The First has won often enough to stop checking. {They} no longer ask{s} who is unhappy with how things stand.',
      tensionProse: 'It comes due in one week. An ally leaves, two enemies agree with each other, and the plan that always worked does not.',
      choices: [
        {
          id: 'crisis_shield',
          text: 'Shield {them} from the worst of it',
          godVoice: 'I will not watch you fall. Not yet.',
          effects: {
            interventionType: 'supportive',
            essenceCost: 2,
            axiologicalShifts: { preservation_transformation: 0.1 },
            consequenceProse: 'Divine grace softens the blow. The First survives the crisis humbled but intact.',
          },
        },
        {
          id: 'crisis_let_fall',
          text: 'Let the crisis run its course: {they} need{s} this lesson',
          godVoice: 'Pain is a teacher I cannot replace.',
          effects: {
            interventionType: 'withdrawn',
            axiologicalShifts: { preservation_transformation: 0.15, sacrifice_survival: 0.05 },
            consequenceProse: 'The tower crumbles. The First learns what foundations really hold.',
          },
        },
        {
          id: 'crisis_redirect',
          text: 'Turn the crisis into an opportunity',
          godVoice: 'See it differently. This is not an ending — it is a door.',
          effects: {
            interventionType: 'coercive',
            reachChanges: { eye: 0.05 },
            consequenceProse: 'Amid the wreckage, the First finds something unexpected: a path {they} never would have seen from the summit.',
          },
        },
      ],
    },
    {
      key: 'survival_crisis',
      scenes: ['conflict', 'travel', 'rest'],
      label: 'The Desperate Hour',
      score: scorePowerLow,
      setupProse: 'The First has nothing left. {Their} strength is spent, {their} allies are gone, and the people hunting {them} are close.',
      tensionProse: '{They} need{s} one reason to get up tomorrow. If {they} find{s} none, your thread ends here.',
      choices: [
        {
          id: 'crisis_surge',
          text: 'Pour divine energy into {them}: {they} must survive',
          godVoice: 'I chose you. I will not let you end here.',
          effects: {
            interventionType: 'supportive',
            essenceCost: 3,
            axiologicalShifts: { courage_prudence: 0.15 },
            consequenceProse: 'Light pours through the thread. The First gasps, steadies, and stands. Not strong — but alive. Enough.',
          },
        },
        {
          id: 'crisis_inner_strength',
          text: 'Whisper that {they} already {have} what {they} need{s}',
          godVoice: 'You have always been enough. Remember.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { preservation_transformation: -0.05, courage_prudence: 0.1 },
            consequenceProse: 'The words echo in the dark. The First reaches inward and finds a flame that was never quite extinguished.',
          },
        },
        {
          id: 'crisis_silence',
          text: 'Say nothing: this crucible will forge {them} or break {them}',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'Silence from the heavens. The First faces {their} darkest hour truly alone.',
          },
        },
      ],
    },
  ],
};

const CRISIS_FALLBACK: JourneyBeatTemplate = {
  id: 'crisis_fallback',
  validPhases: ['crisis'],
  description: 'Generic crisis — everything is tested.',
  isFallback: true,
  variants: [
    {
      key: 'generic_crisis',
      label: 'The Crucible',
      score: scoreGeneric,
      setupProse: 'The First sees now that everything so far was practice. The real test is in front of {them}.',
      tensionProse: 'It is the thing {they} fear{s} most, and there is no road around it.',
      choices: [
        {
          id: 'crisis_help',
          text: 'Stand with {them} in the darkness',
          effects: { interventionType: 'supportive', consequenceProse: 'The thread blazes. {They} {is} not alone.' },
        },
        {
          id: 'crisis_withdraw',
          text: 'Step back and let the crucible do its work',
          effects: { interventionType: 'withdrawn', consequenceProse: 'The fire burns. What emerges will be tested.' },
        },
      ],
    },
  ],
};

// ─── Ordeal Templates ───────────────────────────────────────────────

const ORDEAL_PEAK: JourneyBeatTemplate = {
  id: 'ordeal_peak',
  validPhases: ['ordeal'],
  description: 'The Ordeal — the single most important moment in the arc. Determines the Return.',
  variants: [
    {
      key: 'ordeal_mighty',
      scenes: ['conflict', 'court'],
      label: 'The Ordeal of the Mighty',
      score: (s) => scorePowerHigh(s) * 0.5 + scoreInfluenceHigh(s) * 0.3 + scoreDivineBond(s) * 0.2,
      setupProse: 'The First has reached the end of the road {they} set out on. {They} {is} stronger than {they} {have} ever been, and it may not be enough.',
      tensionProse: 'Strength alone will not do it. Something has to be given up, and {they} must choose what.',
      choices: [
        // THR-2226 — each choice is a lean on the roll, never a result (Law 10).
        {
          id: 'ordeal_direct',
          text: 'Pour everything into the thread',
          godVoice: 'This is MY champion. The world will know it.',
          effects: {
            interventionType: 'coercive',
            essenceCost: ORDEAL_COST_POUR,
            ordealLean: ORDEAL_LEAN_POUR,
            consequenceProse: 'You poured yourself into the thread. The First staggered through on borrowed strength, bloodied and still standing.',
            consequenceByOutcome: {
              triumph: 'Divine power surged through the thread. The First blazed with borrowed glory, and the ordeal broke before {them}.',
              scraped_through: 'You poured yourself into the thread. The First staggered through on borrowed strength, bloodied and still standing.',
              broken: 'You poured yourself into the thread, and still {they} broke.',
            },
          },
        },
        {
          id: 'ordeal_guide',
          text: 'Steady the thread',
          godVoice: 'You can do this. I believe in you.',
          effects: {
            interventionType: 'supportive',
            essenceCost: ORDEAL_COST_STEADY,
            ordealLean: ORDEAL_LEAN_STEADY,
            consequenceProse: 'A whisper of guidance at the crucial moment. The First stumbled, recovered, and pushed through, battered but standing.',
            consequenceByOutcome: {
              triumph: 'A whisper of guidance at the crucial moment, and The First found the rest alone. {They} came through clean.',
              scraped_through: 'A whisper of guidance at the crucial moment. The First stumbled, recovered, and pushed through, battered but standing.',
              broken: 'You steadied the thread, and it was not enough. The First broke under the ordeal.',
            },
          },
        },
        {
          id: 'ordeal_withdraw',
          text: 'Step back: this must be {theirs}',
          effects: {
            interventionType: 'withdrawn',
            ordealLean: ORDEAL_LEAN_WITHDRAW,
            consequenceProse: 'You stepped back. The First scraped through on mortal will alone, and carries the scars.',
            consequenceByOutcome: {
              triumph: 'You stepped back. The First faced the ordeal with nothing but mortal will, and won.',
              scraped_through: 'You stepped back. The First scraped through on mortal will alone, and carries the scars.',
              broken: 'You stepped back. The First faced the ordeal alone and broke. What breaks can be reforged, but the scars remain.',
            },
          },
        },
      ],
    },
    {
      key: 'ordeal_humble',
      scenes: ['worship', 'labour', 'rest'],
      label: 'The Ordeal of the Humble',
      score: (s) => scorePowerLow(s) * 0.4 + scoreDistant(s) * 0.3 + scoreGeneric(s) * 0.3,
      setupProse: 'The First\'s hardest day is not a battle. {They} {have} never been strong, and today strength is no use anyway.',
      tensionProse: '{They} must keep going when stopping would be easier. {They} {is} far from you here, and your reach is thin.',
      choices: [
        // THR-2226 — each choice is a lean on the roll, never a result (Law 10).
        {
          id: 'ordeal_pour_in',
          text: 'Pour everything into the thread',
          godVoice: 'I will not lose you. Whatever it costs.',
          effects: {
            interventionType: 'supportive',
            essenceCost: ORDEAL_COST_POUR,
            ordealLean: ORDEAL_LEAN_POUR,
            consequenceProse: 'The thread blazed white-hot. The First held the line by the narrowest margin, and came out changed.',
            consequenceByOutcome: {
              triumph: 'The thread blazed white-hot. The First stood when no one expected {them} to, and endured.',
              scraped_through: 'The thread blazed white-hot. The First held the line by the narrowest margin, and came out changed.',
              broken: 'You poured yourself into the thread, and still {they} broke. What was shattered may yet be remade.',
            },
          },
        },
        {
          id: 'ordeal_steady',
          text: 'Steady the thread',
          godVoice: 'I am here. You are not alone in this.',
          effects: {
            interventionType: 'supportive',
            essenceCost: ORDEAL_COST_STEADY,
            ordealLean: ORDEAL_LEAN_STEADY,
            consequenceProse: 'Not enough to turn the tide, but enough to hold the line. The First scraped through by the narrowest margin.',
            consequenceByOutcome: {
              triumph: 'You steadied the thread, and The First turned the tide with {their} own hands.',
              scraped_through: 'Not enough to turn the tide, but enough to hold the line. The First scraped through by the narrowest margin.',
              broken: 'You steadied the thread, and it held, but The First did not. {They} broke.',
            },
          },
        },
        {
          id: 'ordeal_trust',
          text: 'Step back: this must be {theirs}',
          effects: {
            interventionType: 'withdrawn',
            ordealLean: ORDEAL_LEAN_WITHDRAW,
            consequenceProse: 'You stepped back. The First scraped through alone, by the narrowest margin.',
            consequenceByOutcome: {
              triumph: 'You stepped back, and The First had grown enough. {They} came through alone.',
              scraped_through: 'You stepped back. The First scraped through alone, by the narrowest margin.',
              broken: 'You stepped back. The First broke. Breaking is not ending, and what was shattered may yet be remade.',
            },
          },
        },
      ],
    },
  ],
};

// ─── Return Templates ───────────────────────────────────────────────

const RETURN_CONVERGENCE: JourneyBeatTemplate = {
  id: 'return_convergence',
  validPhases: ['return'],
  description: 'The Return — dramatic conclusion of the arc. Outcome determined by peak-end model.',
  variants: [
    {
      key: 'triumphant_return',
      label: 'Triumphant Return',
      score: (s) => scorePowerHigh(s) * 0.3 + scoreInfluenceHigh(s) * 0.3 + scoreDivineBond(s) * 0.4,
      setupProse: 'The First comes home. {They} left unsure of {themselves}; {they} come{s} back having been tested and having held.',
      tensionProse: 'Home has changed while {they} travelled, and {they} {have} changed more. What happens now is up to {them}.',
      choices: [
        {
          id: 'return_bless',
          text: 'Bless {their} return: let the world know your champion',
          godVoice: 'You have exceeded even my hopes. Go now, and be magnificent.',
          effects: {
            interventionType: 'supportive',
            consequenceProse: 'The First returns wreathed in subtle glory. Those who see {them} know: this is someone touched by something greater.',
          },
        },
        {
          id: 'return_release',
          text: 'Release {them} from the intensity of the thread: {they} {have} earned {their} freedom',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The thread loosens. Not severed, but relaxed. The First is free to choose {their} own path, carrying the journey\'s lessons.',
          },
        },
      ],
    },
    {
      key: 'bittersweet_return',
      label: 'Bittersweet Return',
      score: (s) => scoreDistant(s) * 0.4 + scoreLoneWolf(s) * 0.3 + scoreGeneric(s) * 0.3,
      setupProse: 'The First comes home alive. It cost more than anyone planned, and it shows in {their} face and {their} scars.',
      tensionProse: 'It was not a triumph. {They} met the worst of it and did not break, and {they} know{s} it.',
      choices: [
        {
          id: 'return_comfort',
          text: 'Offer comfort through the thread: {they} {have} done enough',
          godVoice: 'Rest now. You have carried more than any mortal should.',
          effects: {
            interventionType: 'supportive',
            consequenceProse: 'Warmth flows through the thread. The First exhales a breath {they} {have} been holding since the ordeal.',
          },
        },
        {
          id: 'return_quiet',
          text: 'Let {them} find {their} own peace',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'Silence. The First finds {their} own way home, carrying the weight of everything that happened.',
          },
        },
      ],
    },
  ],
};

// ─── Phase 6: Additional Call Templates ──────────────────────────────

const CALL_DIVINE_SPARK: JourneyBeatTemplate = {
  id: 'call_divine_spark',
  validPhases: ['call'],
  description: 'The thread ignites — the mortal feels the god\'s attention for the first time.',
  variants: [
    {
      key: 'spark_devoted',
      scenes: ['worship', 'rest'],
      label: 'The Devoted Spark',
      score: scoreDivineBond,
      setupProse: 'The First feels warmth with no fire near. For a moment {they} see{s} the valley from above, every roof and road at once, the way you see it.',
      tensionProse: 'Then it is gone. {They} know{s} someone is watching, and that it wants something from {them}.',
      choices: [
        {
          id: 'spark_reveal',
          text: 'Reveal more of yourself: show {them} the scope of what is at stake',
          godVoice: 'I have watched worlds rise and fall. This one — your world — matters to me.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { sacrifice_survival: 0.1 },
            reachChanges: { star: 0.05 },
            consequenceProse: 'The First glimpses the cosmic tapestry. {They} see{s} {their} own thread, small but bright, woven into something immense.',
          },
        },
        {
          id: 'spark_mystery',
          text: 'Remain mysterious: let wonder drive {them} forward',
          godVoice: '...',
          effects: {
            interventionType: 'withdrawn',
            reachChanges: { eye: 0.03 },
            consequenceProse: 'The divine presence recedes into mystery. The First is left with questions that burn brighter than answers.',
          },
        },
      ],
    },
  ],
};

const CALL_BURDEN: JourneyBeatTemplate = {
  id: 'call_burden',
  validPhases: ['call'],
  description: 'The call arrives as a weight — responsibility, not invitation.',
  variants: [
    {
      key: 'burden_influential',
      scenes: ['court', 'labour'],
      label: 'The Weight of Expectations',
      score: scoreInfluenceHigh,
      setupProse: 'The First already has people who depend on {them}. Now there is your thread as well, and it pulls the other way.',
      tensionProse: '{They} cannot say what the thread is. Sooner or later {they} must choose which duty comes first.',
      choices: [
        {
          id: 'burden_ease',
          text: 'Lighten {their} burden: arrange mortal affairs to free {them}',
          godVoice: 'Your old life will not suffer. I have seen to it.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { heart: 0.05 },
            consequenceProse: 'Circumstances shift. Responsibilities find new shoulders. The First is freed, slowly, to pursue the greater calling.',
          },
        },
        {
          id: 'burden_demand',
          text: 'Demand {they} choose: the thread or the world',
          godVoice: 'You cannot serve two masters. Choose.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { sacrifice_survival: 0.15 },
            consequenceProse: 'The ultimatum hangs in the air. The First stares at everything {they} built and wonders what it was all for.',
          },
        },
        {
          id: 'burden_let_carry',
          text: 'Let {them} carry both: mortal and divine',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'No relief comes. The First must find a way to hold two worlds together — or watch one collapse.',
          },
        },
      ],
    },
  ],
};

const CALL_PROPHECY: JourneyBeatTemplate = {
  id: 'call_prophecy',
  validPhases: ['call'],
  description: 'An omen arrives — the mortal sees their future reflected in the world.',
  variants: [
    {
      key: 'prophecy_generic',
      scenes: ['rest', 'worship'],
      label: 'The Omen',
      score: (s: StateSnapshot) => scoreGeneric(s) * 0.5 + scoreAmbitious(s) * 0.5,
      setupProse: 'A dead bird on the threshold. A stranger\'s face in the mirror. A dream of fire, and ash on the pillow in the morning.',
      tensionProse: 'The First knows these are signs and does not yet know of what. {They} {is} starting to pay attention.',
      choices: [
        {
          id: 'prophecy_interpret',
          text: 'Help {them} interpret the signs',
          godVoice: 'Look closer. The answer is already there.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { eye: 0.05 },
            consequenceProse: 'The symbols resolve into meaning. The First sees the shape of what is coming — and finds, surprisingly, that {they} {is} not afraid.',
          },
        },
        {
          id: 'prophecy_obscure',
          text: 'Deepen the mystery: let the omens grow stranger',
          godVoice: 'Not yet. You are not ready to understand.',
          effects: {
            interventionType: 'coercive',
            reachChanges: { veil: 0.03 },
            consequenceProse: 'The signs multiply but refuse to clarify. The First walks in a world pregnant with hidden meaning.',
          },
        },
        {
          id: 'prophecy_silence',
          text: 'Send no guidance: let {them} wrestle with uncertainty',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The omens remain opaque. The First must decide for {themselves} what it all means.',
          },
        },
      ],
    },
  ],
};

// ─── Phase 6: Additional Trials Templates ────────────────────────────

const TRIALS_BOND_TEST: JourneyBeatTemplate = {
  id: 'trials_bond_test',
  validPhases: ['road_of_trials'],
  description: 'A key relationship is tested. The First must choose between loyalty and progress.',
  variants: [
    {
      key: 'bond_divine',
      scenes: ['travel', 'rest'],
      label: 'The Bond Tested',
      score: scoreDivineBond,
      setupProse: 'The First has found a companion on the road and no longer decides anything alone. The companion has been called away.',
      tensionProse: 'To follow means leaving the road you set. To stay on it means losing the companion.',
      choices: [
        {
          id: 'bond_preserve',
          text: 'Bend the thread: allow a detour to preserve the bond',
          godVoice: 'The journey can wait. This cannot.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { mercy_ruthlessness: 0.1 },
            reachChanges: { heart: 0.05 },
            consequenceProse: 'The path bends. Time is lost, but something more valuable is preserved.',
          },
        },
        {
          id: 'bond_break',
          text: 'Tighten the thread: the mission comes first',
          godVoice: 'You were chosen for a reason. That reason is not friendship.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { sacrifice_survival: 0.1 },
            consequenceProse: 'The First turns away from the companion. The thread hums with purpose — but something within the First goes quiet.',
          },
        },
        {
          id: 'bond_let_choose',
          text: 'Let {them} decide: this is a mortal choice',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The First stands at the fork and chooses with nothing but {their} own heart to guide {them}.',
          },
        },
      ],
    },
  ],
};

const TRIALS_DISCOVERY: JourneyBeatTemplate = {
  id: 'trials_discovery',
  validPhases: ['road_of_trials'],
  description: 'The First discovers a hidden truth about themselves or the world.',
  variants: [
    {
      key: 'discovery_power',
      scenes: ['conflict', 'labour'],
      label: 'The Hidden Talent',
      score: (s: StateSnapshot) => scorePowerHigh(s) * 0.3 + scoreAmbitious(s) * 0.7,
      setupProse: 'In the middle of a fight, the First does something {they} did not know {they} could do. It is strong, and {they} cannot control it.',
      tensionProse: 'It could win the next fight for {them}. It could also hurt whoever stands closest.',
      choices: [
        {
          id: 'discovery_guide',
          text: 'Guide the awakening: shape it before it spirals',
          godVoice: 'Easy. Slowly. Let me show you what you are.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { veil: 0.05 },
            consequenceProse: 'Under divine tutelage, the wild power finds form. It is small yet, but controlled — and growing.',
          },
        },
        {
          id: 'discovery_unleash',
          text: 'Let it explode: see what {they} become{s} without limits',
          godVoice: 'Let go.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { courage_prudence: 0.1 },
            consequenceProse: 'The power erupts. The trial ends in devastation — the enemy, the terrain, and something inside the First are all remade.',
          },
        },
        {
          id: 'discovery_suppress',
          text: 'Let {them} figure it out naturally',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The power flickers and subsides, untamed. The First files it away — a weapon for another day.',
          },
        },
      ],
    },
    {
      key: 'discovery_secret',
      scenes: ['travel', 'worship', 'labour'],
      label: 'The World\'s Secret',
      score: (s: StateSnapshot) => scoreGeneric(s) * 0.5 + scoreLoneWolf(s) * 0.5,
      setupProse: 'The First has learned something not meant for {them}: from a scroll in a ruin, or a dying stranger, or a pattern only {they} can see.',
      tensionProse: 'People have been killed to keep it quiet. {They} must decide who to tell, if anyone.',
      choices: [
        {
          id: 'secret_protect',
          text: 'Help {them} understand the danger and protect the knowledge',
          godVoice: 'That truth has teeth. Guard it carefully.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { eye: 0.05 },
            axiologicalShifts: { honesty_cunning: 0.05 },
            consequenceProse: 'The First learns to hold a secret that could reshape the world — and begins to understand why some truths are kept hidden.',
          },
        },
        {
          id: 'secret_share',
          text: 'Encourage {them} to spread the truth: knowledge should be free',
          godVoice: 'Secrets are chains. Break them.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { honesty_cunning: 0.15 },
            consequenceProse: 'The First speaks the truth aloud. The world shifts. Allies appear. So do enemies.',
          },
        },
        {
          id: 'secret_leave',
          text: 'Let {them} wrestle with it alone',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The truth sits heavy. The First carries it forward, unsure what to do but unable to put it down.',
          },
        },
      ],
    },
  ],
};

// ─── Phase 6: Additional Crisis Templates ────────────────────────────

const CRISIS_BETRAYAL: JourneyBeatTemplate = {
  id: 'crisis_betrayal',
  validPhases: ['crisis'],
  description: 'A trusted ally turns against the First. Everything built is shaken.',
  variants: [
    {
      key: 'betrayal_social',
      scenes: ['court'],
      label: 'The Knife in the Back',
      score: (s: StateSnapshot) => scoreInfluenceHigh(s) * 0.6 + scoreDivineBond(s) * 0.4,
      setupProse: 'The First has been betrayed by someone {they} trusted, someone you had seemed to approve of.',
      tensionProse: 'Shared friends are choosing sides. Revenge can wait; first {they} {have} to get through the week.',
      choices: [
        {
          id: 'betrayal_heal',
          text: 'Reveal the betrayer\'s weakness: give the First a chance to understand why',
          godVoice: 'They did this from fear, not malice. See the whole truth.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { mercy_ruthlessness: 0.15 },
            reachChanges: { eye: 0.05 },
            consequenceProse: 'Understanding does not heal the wound, but it transforms rage into something more useful: clarity.',
          },
        },
        {
          id: 'betrayal_strike',
          text: 'Grant {them} the power to strike back, decisively',
          godVoice: 'Betrayal demands a response. Make it memorable.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { mercy_ruthlessness: -0.15 },
            reachChanges: { iron: 0.05 },
            consequenceProse: 'The First strikes with divine precision. The betrayer falls — and everyone who witnessed it takes note.',
          },
        },
        {
          id: 'betrayal_endure',
          text: 'Say nothing: let {them} process the loss alone',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The silence from above makes the mortal silence louder. The First must rebuild trust from the wreckage on {their} own.',
          },
        },
      ],
    },
  ],
};

const CRISIS_FAITH: JourneyBeatTemplate = {
  id: 'crisis_faith',
  validPhases: ['crisis'],
  description: 'The First questions the thread itself. Does divine guidance help or constrain?',
  variants: [
    {
      key: 'faith_distant',
      scenes: ['worship', 'rest'],
      label: 'The Crisis of Faith',
      score: scoreDistant,
      setupProse: 'The First has begun to ask whether your thread is a gift or a leash. {They} count{s} back through {their} choices and wonder{s} which were {their} own.',
      tensionProse: '{They} {is} close to cutting the thread and walking away from all of it.',
      choices: [
        {
          id: 'faith_honest',
          text: 'Speak honestly through the thread: acknowledge the tension',
          godVoice: 'I have guided you. Sometimes poorly. But never with malice.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { honesty_cunning: 0.15, preservation_transformation: 0.1 },
            consequenceProse: 'The honesty rings true. The First does not forgive — not yet — but the thread holds.',
          },
        },
        {
          id: 'faith_reassert',
          text: 'Reassert your authority: remind {them} of the stakes',
          godVoice: 'You may doubt me, but the Doom does not doubt. We do not have time for this.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { preservation_transformation: -0.1 },
            consequenceProse: 'The reminder of the Doom\'s approach cuts through the doubt. Purpose returns — but trust does not.',
          },
        },
        {
          id: 'faith_release',
          text: 'Loosen the thread entirely: if {they} stay{s}, it must be by choice',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'The divine presence dims to almost nothing. The First is alone with {their} doubt — and must find {their} own reasons to continue.',
          },
        },
      ],
    },
  ],
};

const CRISIS_ISOLATION: JourneyBeatTemplate = {
  id: 'crisis_isolation',
  validPhases: ['crisis'],
  description: 'The First is cut off from everything — allies, resources, and perhaps the thread itself.',
  variants: [
    {
      key: 'isolation_lone',
      scenes: ['travel', 'rest'],
      label: 'Alone in the Dark',
      score: scoreLoneWolf,
      setupProse: 'The First is alone. The last ally has left and the last safe house has burned. Only your thread is left.',
      tensionProse: 'No one is watching and no one will help. Tonight shows who {they} {is}.',
      choices: [
        {
          id: 'isolation_light',
          text: 'Blaze the thread to full brightness: be the light in {their} darkness',
          godVoice: 'I am still here. I will always be here.',
          effects: {
            interventionType: 'supportive',
            essenceCost: 3,
            axiologicalShifts: { courage_prudence: 0.15 },
            consequenceProse: 'The thread ignites. In the absolute darkness, divine light pours through like dawn. The First weeps — and stands.',
          },
        },
        {
          id: 'isolation_ember',
          text: 'Send the smallest pulse: enough to know {they} {is} not truly alone',
          godVoice: '...',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { courage_prudence: 0.1 },
            consequenceProse: 'A warmth. Almost imperceptible. But in the total dark, even a spark is a sun.',
          },
        },
        {
          id: 'isolation_dark',
          text: 'Let {them} face the darkness unaided',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'Nothing. The darkness is complete. The First must find the light within {themselves}, or not at all.',
          },
        },
      ],
    },
  ],
};

// ─── Phase 6: Additional Ordeal Template ─────────────────────────────

const ORDEAL_SACRIFICE: JourneyBeatTemplate = {
  id: 'ordeal_sacrifice',
  validPhases: ['ordeal'],
  description: 'The Ordeal demands a sacrifice — something precious must be given up.',
  variants: [
    {
      key: 'ordeal_cost',
      label: 'The Ordeal of Sacrifice',
      score: (s: StateSnapshot) => scoreDivineBond(s) * 0.4 + scoreInfluenceHigh(s) * 0.3 + scoreAmbitious(s) * 0.3,
      setupProse: 'The First sees there is no way through that keeps everything. A bond, a belief or a part of {themselves} has to stay behind.',
      tensionProse: 'The rest of {their} story turns on this choice. What {they} give{s} up here decides who comes out the other side.',
      choices: [
        // THR-2226 — each choice is a lean on the roll, never a result (Law 10).
        {
          id: 'ordeal_bear_cost',
          text: 'Pour everything into the thread',
          godVoice: 'I will pay what you cannot. This is what gods are for.',
          effects: {
            interventionType: 'coercive',
            essenceCost: ORDEAL_COST_POUR,
            ordealLean: ORDEAL_LEAN_POUR,
            consequenceProse: 'Divine energy flooded the thread and paid part of the price. The First came through, short of something {they} will not get back.',
            consequenceByOutcome: {
              triumph: 'Divine energy flooded the thread. The sacrifice was paid in essence, not in mortal blood, and The First came through whole.',
              scraped_through: 'Divine energy flooded the thread and paid part of the price. The First came through, short of something {they} will not get back.',
              broken: 'You poured yourself into the thread, and still {they} broke. The ordeal took its price from {them} all the same.',
            },
          },
        },
        {
          id: 'ordeal_share_burden',
          text: 'Share the burden',
          godVoice: 'Together. We bear this together.',
          effects: {
            interventionType: 'supportive',
            essenceCost: ORDEAL_COST_SHARE,
            ordealLean: ORDEAL_LEAN_STEADY,
            consequenceProse: 'The sacrifice was split. Neither god nor mortal carried the full weight. Both are diminished, and both survived.',
            consequenceByOutcome: {
              triumph: 'The sacrifice was split, and it was enough. The First came through with {their} head high.',
              scraped_through: 'The sacrifice was split. Neither god nor mortal carried the full weight. Both are diminished, and both survived.',
              broken: 'You shared the burden, and The First broke under {their} half of it.',
            },
          },
        },
        {
          id: 'ordeal_let_pay',
          text: 'Step back: this must be {theirs}',
          effects: {
            interventionType: 'withdrawn',
            ordealLean: ORDEAL_LEAN_WITHDRAW,
            consequenceProse: 'You stepped back. The First gave up something {they} cannot get back, and passed the ordeal.',
            consequenceByOutcome: {
              triumph: 'You stepped back. The First paid the price alone, and passed the ordeal standing.',
              scraped_through: 'You stepped back. The First gave up something {they} cannot get back, and passed the ordeal.',
              broken: 'You stepped back. The First paid everything and broke. The cost is carved into {them}.',
            },
          },
        },
      ],
    },
  ],
};

// ─── Phase 6: Additional Return Template ─────────────────────────────

const RETURN_TRANSFORMATION: JourneyBeatTemplate = {
  id: 'return_transformation',
  validPhases: ['return'],
  description: 'The Return as transformation — the First is no longer who they were.',
  variants: [
    {
      key: 'return_changed',
      label: 'The Transformed Return',
      score: (s: StateSnapshot) => scorePowerHigh(s) * 0.3 + scoreDivineBond(s) * 0.4 + scoreAmbitious(s) * 0.3,
      setupProse: 'The First comes home changed. People who knew {them} before look twice and are not sure it is the same person.',
      tensionProse: '{They} {is} someone new, and {they} must decide what that person does next.',
      choices: [
        {
          id: 'return_crown',
          text: 'Crown {their} transformation: proclaim {them} as your champion',
          godVoice: 'Behold what faith and trial have forged. Be proud.',
          effects: {
            interventionType: 'supportive',
            consequenceProse: 'The divine proclamation echoes through the thread. The First stands revealed — transformed, tested, and claimed by something greater.',
          },
        },
        {
          id: 'return_quiet_end',
          text: 'Let the transformation speak for itself',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'No fanfare. The First returns quietly, and those who look closely see the change written in {their} eyes.',
          },
        },
      ],
    },
    {
      key: 'return_broken_beauty',
      label: 'The Scarred Return',
      score: (s: StateSnapshot) => scorePowerLow(s) * 0.4 + scoreDistant(s) * 0.3 + scoreLoneWolf(s) * 0.3,
      setupProse: 'The First comes back broken, but not ruined. The ordeal took something {they} needed, and what is left is honest.',
      tensionProse: '{They} come{s} back a survivor, not a conqueror, and the scars say what it cost.',
      choices: [
        {
          id: 'return_mend',
          text: 'Offer what healing you can through the thread',
          godVoice: 'I cannot undo what happened. But I can help you carry it.',
          effects: {
            interventionType: 'supportive',
            consequenceProse: 'The thread carries not power but compassion. The First feels the weight shift — not lighter, but shared.',
          },
        },
        {
          id: 'return_honor_scars',
          text: 'Honor {their} scars: make {them} marks of distinction, not shame',
          godVoice: 'These wounds are proof that you stood where others would have fled.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { courage_prudence: 0.1 },
            consequenceProse: 'The scars begin to shimmer — not healed, but transformed into something that commands respect rather than pity.',
          },
        },
        {
          id: 'return_let_heal',
          text: 'Let mortal time do what divine power cannot',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'Some wounds only time can heal. The First begins the slow, quiet work of learning to live with who {they} {have} become.',
          },
        },
      ],
    },
  ],
};

// ─── Export ──────────────────────────────────────────────────────────

/**
 * All journey beat templates — Phase 6 full set.
 * Indexed by ID for quick lookup.
 */
export const JOURNEY_BEAT_TEMPLATES: JourneyBeatTemplate[] = [
  // Call (5 templates)
  CALL_AWAKENING,
  CALL_FALLBACK,
  CALL_DIVINE_SPARK,
  CALL_BURDEN,
  CALL_PROPHECY,
  // Road of Trials (5 templates)
  TRIALS_RISING_STAR,
  TRIALS_TEMPTATION,
  TRIALS_FALLBACK,
  TRIALS_BOND_TEST,
  TRIALS_DISCOVERY,
  // Crisis (5 templates)
  CRISIS_SHADOW,
  CRISIS_FALLBACK,
  CRISIS_BETRAYAL,
  CRISIS_FAITH,
  CRISIS_ISOLATION,
  // Ordeal (2 templates, multiple variants)
  ORDEAL_PEAK,
  ORDEAL_SACRIFICE,
  // Return (2 templates, multiple variants)
  RETURN_CONVERGENCE,
  RETURN_TRANSFORMATION,
];
