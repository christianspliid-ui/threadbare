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
          text: 'Tell {them} to go after it',
          godVoice: 'Yes. Go and get it. I chose you because you want things.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { courage_prudence: 0.1 },
            consequenceProse: 'By evening the First had made a list of four people to see, and had seen the first of the four. {They} did not ask for anything yet. {They} let it be known that {they} soon would.',
          },
        },
        {
          id: 'call_cautious',
          text: 'Tell {them} to look around before acting',
          godVoice: 'Not yet. Find out who you are dealing with first.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { eye: 0.05 },
            consequenceProse: 'The First spent the week listening. {They} know{s} now who owes money, who is ill, and which door is never locked. Nobody noticed {them} finding out.',
          },
        },
        {
          id: 'call_step_back',
          text: 'Let {them} find {their} own way to answer',
          godVoice: 'This one is yours.',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. The First waited a while for a sign, then shrugged and went to work without one.',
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
          text: 'Show {them} what {they} could become',
          godVoice: 'Look. That is you, some years from now. You are not small.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { courage_prudence: 0.15 },
            consequenceProse: 'The First saw {themselves} in a good coat, at the head of a table, with people waiting for {them} to speak. Then it was gone, and there was the washing-up. {They} did it standing a little straighter.',
          },
        },
        {
          id: 'call_push',
          text: 'Force {their} hand: start a trouble only {they} can end',
          godVoice: 'No more hiding. I am sorry about the barn.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { courage_prudence: 0.1, mercy_ruthlessness: -0.05 },
            consequenceProse: 'A barn caught fire in the night, and the First was the only one awake. {They} got two children and a horse out. In the morning people looked at {them} differently, and {they} had stopped looking at the road out of town.',
          },
        },
        {
          id: 'call_wait',
          text: 'Let {them} find {their} own reason to act',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. The First went another month as before. Then one morning {they} packed a bag, and {they} could not have told you why. It stands beside the door.',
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
          text: 'Nudge {them} toward the road',
          // The nudge leans them a little toward the road; watching leaves them as they are (agent round 20:
          // both choices changed nothing, and the screen said nothing).
          effects: { interventionType: 'supportive', axiologicalShifts: { courage_prudence: 0.05 }, consequenceProse: 'A letter that had been lost for a year turned up under a drawer. The First read it twice, and then asked a neighbor what a good pair of boots costs.' },
        },
        {
          id: 'call_observe',
          text: 'Watch and wait',
          effects: { interventionType: 'withdrawn', consequenceProse: 'You watched. The First sharpened the good knife and asked a carter how far the road goes. The carter did not know.' },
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
      setupProse: 'There is a song about the First now. It is not a good song, but people know the words, and one of the people who knows the words has been telling everyone that it is a lie.',
      tensionProse: 'The rival has money and two brothers, and has let it be known where to be found. The First will have to answer somehow.',
      choices: [
        {
          id: 'trials_diplomacy',
          text: 'Turn {them} toward making peace with the rival',
          godVoice: 'Buy the first drink. It is cheaper than the other thing.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { mercy_ruthlessness: 0.1 },
            reachChanges: { heart: 0.05 },
            consequenceProse: 'The First walked into the rival\'s own tavern and bought the first round. It was a long, stiff evening. At the end of it the rival paid for the last one.',
          },
        },
        {
          id: 'trials_confront',
          text: 'Give {them} the nerve to face the rival openly',
          godVoice: 'Go on. I am standing behind you.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { courage_prudence: 0.1 },
            reachChanges: { iron: 0.05 },
            consequenceProse: 'The First stopped the rival in the middle of the street, at noon, and said it out loud. The rival looked at the crowd, and then found somewhere else to be. It will not be forgotten.',
          },
        },
        {
          id: 'trials_step_back',
          text: 'Let {them} handle this alone',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You kept out of it. The First met the rival behind the stables with nobody watching. Both came away limping, and neither will say who won.',
          },
        },
      ],
    },
    {
      key: 'lonely_climb',
      scenes: ['travel', 'conflict'],
      label: 'The Lonely Climb',
      score: scoreLoneWolf,
      setupProse: 'The First has done better than the friends {they} started with. Last year six people came to {their} table on feast day. This year it was two, and one of the two wanted a loan.',
      tensionProse: 'The next job cannot be done by one person. Asking for help means telling somebody what {they} cannot do.',
      choices: [
        {
          id: 'trials_send_ally',
          text: 'Put a possible friend in {their} way',
          godVoice: 'You do not have to like everyone. Try this one.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { heart: 0.05 },
            consequenceProse: 'It rained, and there was one dry table at the inn, and somebody was already sitting at it. By the time it stopped raining the First had told a stranger more than {they} had told anyone in a year.',
          },
        },
        {
          id: 'trials_harden',
          text: 'Teach {them} to manage alone',
          godVoice: 'You do not need anyone. You have me.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { preservation_transformation: -0.1 },
            consequenceProse: 'The First did it alone, and it took three times as long. {They} {is} proud of that. {They} {have} stopped laying a second place at the table.',
          },
        },
        {
          id: 'trials_watch',
          text: 'Observe without intervening',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You watched. The First got as far as somebody\'s door, stood there with a hand raised, and went home again.',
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
      setupProse: 'A well-dressed woman has offered the First a house, rent free, for as long as {they} like{s}. She wants a small favor for it now and then. She did not say what sort.',
      tensionProse: 'It is a good house. A year ago {they} would have said no before she had finished.',
      choices: [
        {
          id: 'trials_warn',
          text: 'Send a warning: this gift has teeth',
          godVoice: 'Ask who had this before you, and where that person is now.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { honesty_cunning: 0.1 },
            consequenceProse: 'The First asked who had been given the same offer before. Nobody wanted to say. {They} found the last one working off the debt in a quarry, and sent the offer back unopened.',
          },
        },
        {
          id: 'trials_allow',
          text: 'Let {them} take it and learn what it costs',
          godVoice: 'Take it, then. You will learn more from this than from me.',
          effects: {
            interventionType: 'withdrawn',
            axiologicalShifts: { mercy_ruthlessness: -0.05 },
            consequenceProse: 'The First said yes before {they} had finished thinking. She smiled and said there was no hurry about the favor. {They} {have} been listening for a knock at the door since.',
          },
        },
        {
          id: 'trials_redirect',
          text: 'Steer {them} to the slow, honest way',
          godVoice: 'Not that way. This one. I know how long it is.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { sacrifice_survival: 0.1 },
            reachChanges: { star: 0.03 },
            consequenceProse: 'The First turned it down and took the slow way: early mornings, small wages, and nobody\'s thanks. In a month {they} had blisters and owed nothing to anyone.',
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
      setupProse: 'The road splits at an inn. The innkeeper says the left fork is shorter, and that two carts have been robbed on it this month. The right fork adds three days.',
      tensionProse: 'The First has food for four days and has to be there in five. {They} {have} been looking at the signpost for some time.',
      choices: [
        {
          id: 'trials_support',
          text: 'Turn {them} toward the safe road',
          effects: { interventionType: 'supportive', consequenceProse: 'The First took the long road and could not have said why. On the second day {they} shared a fire with a carter who had been robbed on the short one. {They} arrived late, hungry, and with everything {they} owned.' },
        },
        {
          id: 'trials_observe',
          text: 'Let {them} choose a road',
          effects: { interventionType: 'withdrawn', consequenceProse: 'The First took the short road and walked it fast. Three men stepped out of the trees, looked {them} over, and stepped back in. {They} {have} been wondering since what the three saw.' },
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
          godVoice: 'I will not watch you fall. Not this week.',
          effects: {
            interventionType: 'supportive',
            essenceCost: 2,
            axiologicalShifts: { preservation_transformation: 0.1 },
            consequenceProse: 'The worst of it missed. A letter went astray, and a witness changed his mind. The First lost the ally and kept the house, and knows that it was not {their} own doing.',
          },
        },
        {
          id: 'crisis_let_fall',
          text: 'Let the crisis run its course: {they} need{s} this lesson',
          godVoice: 'I told you to check. You will check next time.',
          effects: {
            interventionType: 'withdrawn',
            axiologicalShifts: { preservation_transformation: 0.15, sacrifice_survival: 0.05 },
            consequenceProse: 'It was a very bad week. At the end of it the First sat down and, for the first time in a year, asked somebody what {they} had done wrong.',
          },
        },
        {
          id: 'crisis_redirect',
          text: 'Show {them} what the wreck is good for',
          godVoice: 'Look at what is still standing. Start there.',
          effects: {
            interventionType: 'coercive',
            reachChanges: { eye: 0.05 },
            consequenceProse: 'With the plan in ruins, the First noticed who had stayed to help clear up. There were three, and {they} would not have guessed any of the three. {They} {have} begun again with those.',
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
          text: 'Pour strength into {them}: {they} must live',
          godVoice: 'Get up. I chose you, and I am not finished.',
          effects: {
            interventionType: 'supportive',
            essenceCost: 3,
            axiologicalShifts: { courage_prudence: 0.15 },
            consequenceProse: 'The First got up. {They} should not have been able to. {They} walked all night on a leg that would not hold {them} the day before, and by sunrise the hunters had lost the trail.',
          },
        },
        {
          id: 'crisis_inner_strength',
          text: 'Remind {them} what {they} {have} already come through',
          godVoice: 'You have been this tired before. Remember what you did then.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { preservation_transformation: -0.05, courage_prudence: 0.1 },
            consequenceProse: 'The First remembered another winter, a worse one, and how it had ended. {They} ate the last of the bread, tied up {their} boots, and went on.',
          },
        },
        {
          id: 'crisis_silence',
          text: 'Say nothing, and see if {they} get{s} up',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. The First asked you twice, out loud. Then {they} got up without an answer, and {they} {have} not asked you for anything since.',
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
          text: 'Stay with {them} through the night',
          effects: { interventionType: 'supportive', consequenceProse: 'You stayed. The First could feel it, the way one can tell that somebody is in the next room. {They} went and did the thing {they} feared, and {their} hands only shook afterward.' },
        },
        {
          id: 'crisis_withdraw',
          text: 'Step back and let {them} face it alone',
          effects: { interventionType: 'withdrawn', consequenceProse: 'You stepped back. The First did it badly, and late, and alone. But {they} did it, and it cannot be done to {them} again.' },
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
          godVoice: 'This one is mine. Let everybody see it.',
          effects: {
            interventionType: 'coercive',
            essenceCost: ORDEAL_COST_POUR,
            ordealLean: ORDEAL_LEAN_POUR,
            consequenceProse: 'You gave the thread everything you had. The First came out the other side on strength that was not {their} own, bleeding, and still on {their} feet.',
            consequenceByOutcome: {
              triumph: 'You gave the thread everything you had. The First walked through it as if it had been built for {them}, and no two of the people watching will tell it the same way.',
              scraped_through: 'You gave the thread everything you had. The First came out the other side on strength that was not {their} own, bleeding, and still on {their} feet.',
              broken: 'You gave the thread everything you had, and still {they} broke.',
            },
          },
        },
        {
          id: 'ordeal_guide',
          text: 'Steady the thread',
          godVoice: 'You can do this. I have seen you do harder things.',
          effects: {
            interventionType: 'supportive',
            essenceCost: ORDEAL_COST_STEADY,
            ordealLean: ORDEAL_LEAN_STEADY,
            consequenceProse: 'You said one word at the right moment. The First stumbled, caught {themselves}, and got through, limping.',
            consequenceByOutcome: {
              triumph: 'You said one word at the right moment, and the First did the rest alone. {They} came through without a scratch.',
              scraped_through: 'You said one word at the right moment. The First stumbled, caught {themselves}, and got through, limping.',
              broken: 'You held the thread steady, and it was not enough. The First broke.',
            },
          },
        },
        {
          id: 'ordeal_withdraw',
          text: 'Step back: this must be {theirs}',
          effects: {
            interventionType: 'withdrawn',
            ordealLean: ORDEAL_LEAN_WITHDRAW,
            consequenceProse: 'You stepped back. The First got through on stubbornness alone, and has the scars to show for it.',
            consequenceByOutcome: {
              triumph: 'You stepped back. The First did it with nothing but what {they} had brought, and won.',
              scraped_through: 'You stepped back. The First got through on stubbornness alone, and has the scars to show for it.',
              broken: 'You stepped back. The First met it alone and broke. {They} may mend. The scars will stay.',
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
          godVoice: 'I will not lose you, whatever it costs me.',
          effects: {
            interventionType: 'supportive',
            essenceCost: ORDEAL_COST_POUR,
            ordealLean: ORDEAL_LEAN_POUR,
            consequenceProse: 'The thread burned to hold. The First lasted, barely, and will not be quite the same.',
            consequenceByOutcome: {
              triumph: 'The thread burned to hold. Nobody had expected the First to last until noon, and {they} {is} the only one still standing.',
              scraped_through: 'The thread burned to hold. The First lasted, barely, and will not be quite the same.',
              broken: 'You gave the thread everything you had, and still {they} broke. {They} may mend, in time.',
            },
          },
        },
        {
          id: 'ordeal_steady',
          text: 'Steady the thread',
          godVoice: 'I am here. Keep going.',
          effects: {
            interventionType: 'supportive',
            essenceCost: ORDEAL_COST_STEADY,
            ordealLean: ORDEAL_LEAN_STEADY,
            consequenceProse: 'It was not enough to win with. It was enough to hold on with. The First got through by very little.',
            consequenceByOutcome: {
              triumph: 'You held the thread steady, and the First did it with {their} own two hands.',
              scraped_through: 'It was not enough to win with. It was enough to hold on with. The First got through by very little.',
              broken: 'You held the thread steady, and it held. The First did not.',
            },
          },
        },
        {
          id: 'ordeal_trust',
          text: 'Step back: this must be {theirs}',
          effects: {
            interventionType: 'withdrawn',
            ordealLean: ORDEAL_LEAN_WITHDRAW,
            consequenceProse: 'You stepped back. The First got through alone, by very little.',
            consequenceByOutcome: {
              triumph: 'You stepped back, and the First had grown enough. {They} came through alone.',
              scraped_through: 'You stepped back. The First got through alone, by very little.',
              broken: 'You stepped back. The First broke. {They} {is} alive, and may mend in time.',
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
          text: 'Let everybody know whose champion {they} {is}',
          godVoice: 'You did better than I hoped. Go in by the front gate.',
          effects: {
            interventionType: 'supportive',
            consequenceProse: 'Every bell in the town rang when the First came through the gate, and there was nobody on the ropes. People got out of {their} way, and here and there a hat came off.',
          },
        },
        {
          id: 'return_release',
          text: 'Loosen the thread: {they} {have} earned some freedom',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You let the thread go slack. The First stood in the square for a while, waiting to feel which way to go, and felt nothing. Then {they} laughed and went to find {their} own supper.',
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
          text: 'Tell {them} that it is over',
          godVoice: 'That is enough. Sit down. You did it.',
          effects: {
            interventionType: 'supportive',
            consequenceProse: 'The First sat down on {their} own doorstep and slept there until noon, and nobody had the heart to wake {them}.',
          },
        },
        {
          id: 'return_quiet',
          text: 'Let {them} find {their} own peace',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You left {them} in peace. The First hung up {their} coat, lit the stove, and sat looking at it. The neighbors have been told that {they} will talk about it when {they} {is} ready.',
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
          text: 'Show {them} more: how much there is to lose',
          godVoice: 'I have seen worlds end. I would like to keep this one.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { sacrifice_survival: 0.1 },
            reachChanges: { star: 0.05 },
            consequenceProse: 'The First saw all of it, every road and roof, and the edge where it was coming apart. {They} had to sit down. When {they} got up {they} went straight to work.',
          },
        },
        {
          id: 'spark_mystery',
          text: 'Say no more, and let {them} wonder',
          godVoice: 'Later.',
          effects: {
            interventionType: 'withdrawn',
            reachChanges: { eye: 0.03 },
            consequenceProse: 'You said no more. The First has climbed the same hill three evenings running to see if it happens again.',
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
          text: 'Take some of the weight off {them}',
          godVoice: 'They will manage without you for a while. I have seen to it.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { heart: 0.05 },
            consequenceProse: 'A cousin nobody had heard from in years arrived, and turned out to be good at accounts. By the end of the month the First was no longer needed every day, and did not know what to do with {their} hands.',
          },
        },
        {
          id: 'burden_demand',
          text: 'Make {them} choose: the thread or the old life',
          godVoice: 'You cannot serve us both. Choose.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { sacrifice_survival: 0.15 },
            consequenceProse: 'The First gave the keys to somebody else. {They} did it politely, in front of everyone, and did not come out of {their} room until the next day.',
          },
        },
        {
          id: 'burden_let_carry',
          text: 'Let {them} carry both',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. The First does both, and sleeps four hours a night. People have started to ask if {they} {is} ill.',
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
          text: 'Help {them} read the signs',
          godVoice: 'Look again. What burned in the dream?',
          effects: {
            interventionType: 'supportive',
            reachChanges: { eye: 0.05 },
            consequenceProse: 'It was the mill that burned in the dream. The First went to look at it and found the wheel shaft running hot enough to smoke. {They} {have} stopped being frightened of the dreams, and begun to write each one down.',
          },
        },
        {
          id: 'prophecy_obscure',
          text: 'Send stranger signs',
          godVoice: 'Not yet. Keep looking.',
          effects: {
            interventionType: 'coercive',
            reachChanges: { veil: 0.03 },
            consequenceProse: 'The next morning every dog in the street sat facing the First\'s door. The neighbors have noticed too, and one of the neighbors has moved.',
          },
        },
        {
          id: 'prophecy_silence',
          text: 'Send nothing more',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'No more signs came. The First buried the bird, turned the mirror to the wall, and decided for {themselves} what it had meant.',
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
      setupProse: 'The First has had the same companion on the road for weeks, and the two have got used to each other. Yesterday a letter came. The companion\'s father is dying, ten days in the wrong direction.',
      tensionProse: 'The companion has packed, and has not asked {them} to come. To go along means leaving the road you set.',
      choices: [
        {
          id: 'bond_preserve',
          text: 'Allow the detour: {they} may go along',
          godVoice: 'Go. The road will still be there.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { mercy_ruthlessness: 0.1 },
            reachChanges: { heart: 0.05 },
            consequenceProse: 'The First went along. It cost ten days, and there was a funeral at the end of it. The two came back together and do not need to talk much now.',
          },
        },
        {
          id: 'bond_break',
          text: 'Pull the thread tight: the road comes first',
          godVoice: 'I did not choose you to keep somebody company.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { sacrifice_survival: 0.1 },
            consequenceProse: 'The two shook hands at the crossroads, and the First went on alone. {They} {have} walked faster since, and {have} not told a joke.',
          },
        },
        {
          id: 'bond_let_choose',
          text: 'Let {them} decide',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. The First sat at the crossroads until dark, tossed a coin, looked at it, and went the other way.',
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
      setupProse: 'In the middle of a fight on a bridge, the First shouted, and a man three yards away was thrown into the river. Nobody had touched him.',
      tensionProse: '{They} {have} no idea how {they} did it. The people standing closest to {them} would like to know if it will happen again.',
      choices: [
        {
          id: 'discovery_guide',
          text: 'Show {them} how to hold it in',
          godVoice: 'Slowly. Breathe out first. Again.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { veil: 0.05 },
            consequenceProse: 'The First practiced in an empty barn, where there was nothing to hurt. After a week {they} could put out a candle across the room without knocking over the table.',
          },
        },
        {
          id: 'discovery_unleash',
          text: 'Let it run loose',
          godVoice: 'Let go.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { courage_prudence: 0.1 },
            consequenceProse: 'The First let go. When the dust came down the fight was over, and so was the bridge. {They} won. The people {they} won it for are keeping a few steps back.',
          },
        },
        {
          id: 'discovery_suppress',
          text: 'Leave {them} to work it out',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. It did not happen again. The First has told nobody, and keeps {their} hands in {their} pockets when {they} {is} angry.',
          },
        },
      ],
    },
    {
      key: 'discovery_secret',
      scenes: ['travel', 'worship', 'labour'],
      label: 'What the Clerk Said',
      score: (s: StateSnapshot) => scoreGeneric(s) * 0.5 + scoreLoneWolf(s) * 0.5,
      setupProse: 'An old customs clerk was dying at the inn, and the First was the one who sat with him. He said the town\'s grain store had been sold off two years ago, and that the sacks in it were full of sand. He said who had been paid.',
      tensionProse: 'Another clerk had said so once, and was found in the river. The First must decide who to tell, if anyone.',
      choices: [
        {
          id: 'secret_protect',
          text: 'Help {them} keep it safe, and stay alive',
          godVoice: 'Write it down, hide it, and look as if he only talked about his sister.',
          effects: {
            interventionType: 'supportive',
            reachChanges: { eye: 0.05 },
            axiologicalShifts: { honesty_cunning: 0.05 },
            consequenceProse: 'The First wrote down the clerk\'s figures and hid the page behind a loose brick. A week later a polite man came to ask what the clerk had talked about at the end. "His sister," said the First.',
          },
        },
        {
          id: 'secret_share',
          text: 'Get {them} to say it aloud',
          godVoice: 'Say it at the well, on market day, and loudly.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { honesty_cunning: 0.15 },
            consequenceProse: 'The First said it at the well on market day. By noon the store had been opened and there was sand all over the square. Half the town buys {them} drinks now. The mayor\'s brother has stopped saying good morning.',
          },
        },
        {
          id: 'secret_leave',
          text: 'Leave {them} alone with it',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. The First told nobody and slept badly. {They} {have} been to look at the sacks twice, and {have} not yet put a knife in one.',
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
          text: 'Show {them} why it was done',
          godVoice: 'It was done out of fear. Go and see for yourself.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { mercy_ruthlessness: 0.15 },
            reachChanges: { eye: 0.05 },
            consequenceProse: 'The First went to see the friend who had done it, and found a house stripped of its furniture and a child with a cough. It did not make it right. {They} left some money on the step and did not knock.',
          },
        },
        {
          id: 'betrayal_strike',
          text: 'Help {them} hit back, hard',
          godVoice: 'Let everyone see what this costs.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { mercy_ruthlessness: -0.15 },
            reachChanges: { iron: 0.05 },
            consequenceProse: 'The First read the traitor\'s letters aloud in the square, all eleven. The traitor left town that night. A few people cheered. Rather more went home and burned some letters.',
          },
        },
        {
          id: 'betrayal_endure',
          text: 'Say nothing, and let {them} bear it',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. The First changed the locks. {They} still say{s} good morning to everyone, and {they} {have} stopped saying anything else.',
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
          text: 'Admit that you have pushed {them}',
          godVoice: 'I have pushed you. Sometimes I was wrong. I never meant you harm.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { honesty_cunning: 0.15, preservation_transformation: 0.1 },
            consequenceProse: 'The First thought about that for a long while. "All right," {they} said, to the empty room. It is not forgiveness. But {they} put the knife back in the drawer, and the thread is whole.',
          },
        },
        {
          id: 'faith_reassert',
          text: 'Remind {them} what is coming',
          godVoice: 'Doubt me if you like. The Doom is still coming, and it does not care what you think of me.',
          effects: {
            interventionType: 'coercive',
            axiologicalShifts: { preservation_transformation: -0.1 },
            consequenceProse: 'The First looked north, where the sky has been wrong for a month, and went back to work. {They} still work{s} for you. {They} no longer say{s} good night to you.',
          },
        },
        {
          id: 'faith_release',
          text: 'Let go: if {they} stay{s}, it is by choice',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You let go. For nine days the First did as {they} liked, and most of it was sleeping. On the tenth {they} picked up the thread {themselves}.',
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
          text: 'Come as close as you can',
          godVoice: 'I am here. I am not going anywhere.',
          effects: {
            interventionType: 'supportive',
            essenceCost: 3,
            axiologicalShifts: { courage_prudence: 0.15 },
            consequenceProse: 'It was as bright as noon in the ditch where the First was lying, and it was the middle of the night. {They} cried for a while. Then {they} got up and started walking.',
          },
        },
        {
          id: 'isolation_ember',
          text: 'Give {them} the smallest sign',
          godVoice: 'Still here.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { courage_prudence: 0.1 },
            consequenceProse: 'The First\'s hands got warm. That was all. {They} held {their} hands against {their} face until morning, and in the morning {they} went on.',
          },
        },
        {
          id: 'isolation_dark',
          text: 'Let {them} get through the night alone',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You did nothing. The First counted to a thousand, and then did it again. It got light in the end. {They} {have} a good idea now of who {they} {is}, and it is not somebody who needs you.',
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
          godVoice: 'I will pay what you cannot.',
          effects: {
            interventionType: 'coercive',
            essenceCost: ORDEAL_COST_POUR,
            ordealLean: ORDEAL_LEAN_POUR,
            consequenceProse: 'You paid what you could. The First paid the rest, and lost something {they} will not get back.',
            consequenceByOutcome: {
              triumph: 'You paid it for {them}, out of your own strength. The First came through with everything {they} went in with, and does not know what it cost you.',
              scraped_through: 'You paid what you could. The First paid the rest, and lost something {they} will not get back.',
              broken: 'You gave the thread everything you had, and still {they} broke. The price was taken from {them} all the same.',
            },
          },
        },
        {
          id: 'ordeal_share_burden',
          text: 'Pay half of it',
          godVoice: 'Half each. Ready?',
          effects: {
            interventionType: 'supportive',
            essenceCost: ORDEAL_COST_SHARE,
            ordealLean: ORDEAL_LEAN_STEADY,
            consequenceProse: 'You each paid half. You are weaker for it, and so {is} {they}, and you are both still here.',
            consequenceByOutcome: {
              triumph: 'You each paid half, and it was enough. The First came through with {their} head up.',
              scraped_through: 'You each paid half. You are weaker for it, and so {is} {they}, and you are both still here.',
              broken: 'You each paid half, and the First broke under {their} share of it.',
            },
          },
        },
        {
          id: 'ordeal_let_pay',
          text: 'Step back: this must be {theirs}',
          effects: {
            interventionType: 'withdrawn',
            ordealLean: ORDEAL_LEAN_WITHDRAW,
            consequenceProse: 'You stepped back. The First gave up something {they} cannot get back, and got through.',
            consequenceByOutcome: {
              triumph: 'You stepped back. The First paid all of it alone, and did not look back at what {they} left.',
              scraped_through: 'You stepped back. The First gave up something {they} cannot get back, and got through.',
              broken: 'You stepped back. The First paid with everything, and broke.',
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
          text: 'Name {them} as your champion',
          godVoice: 'This is who I chose. Take a good look.',
          effects: {
            interventionType: 'supportive',
            consequenceProse: 'You said it so that everybody heard, in the market and the fields and the cells under the courthouse. The First went red to the ears. Nobody will ask {them} again who {they} {is}.',
          },
        },
        {
          id: 'return_quiet_end',
          text: 'Say nothing, and let people look',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You said nothing. The First went back to {their} old seat at the inn. Someone else was in it, looked up, and moved.',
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
          text: 'Mend what you can',
          godVoice: 'I cannot undo it. I can carry some of it.',
          effects: {
            interventionType: 'supportive',
            consequenceProse: 'It still hurts. But the First slept through the night, for the first time since, and woke up hungry.',
          },
        },
        {
          id: 'return_honor_scars',
          text: 'Make {their} scars a mark of honor',
          godVoice: 'You stood there when others ran. Let everybody see it.',
          effects: {
            interventionType: 'supportive',
            axiologicalShifts: { courage_prudence: 0.1 },
            consequenceProse: 'The First rolled up {their} sleeves at the inn, and the room went quiet, and then somebody stood up. Then all of the room did. The children on that street now play at having scars, with charcoal.',
          },
        },
        {
          id: 'return_let_heal',
          text: 'Leave it to time',
          effects: {
            interventionType: 'withdrawn',
            consequenceProse: 'You left it to time. The First has taken to mending nets in the mornings. {They} {is} slow at it, and does not like to be helped.',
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
