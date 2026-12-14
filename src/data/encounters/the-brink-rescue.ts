/**
 * The Brink Rescue — linear encounter with branching on the method.
 *
 * Someone is dying. The god senses the quintessence-thread pulling taut —
 * not breaking, not yet, but drawn to the limit that precedes breaking.
 * A fire, a drowning, a collapse: the specific disaster is local color.
 * The god's work is the same in any of them. The ward discovers itself
 * in the survivor's hands when they come back to themselves.
 *
 * Seeds: Hearthglass Ward on successful rescue.
 *
 * ─── The mortal decides (THR-2158, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `sacrifice_survival`: a Martyr (+1) goes into the disaster and threads the
 * survivor out, a Survivor (−1) stays at the perimeter and works through the
 * bystander with the rope. The god argues with a composed hand — two
 * pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `sacrifice_survival`. `positive` = Thread the Survivor Out,
 *   `negative` = Work Through the Bystander. Variants, aftermath and
 *   `stakes.arms` are keyed to the pole, because pole mode writes the bare key.
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - Step 1's old approach cards picked nothing; each arm now deals an ordinary
 *   hand from the god's Repertoire.
 */

import type { UnifiedActionTemplate, ActionStep, ActionStepBranch } from '../../types/unifiedAction';
import type {
  EncounterSupportBundle,
  EncounterSupportActorSpec,
  EncounterSupportLocationSpec,
} from '../../types/encounter';
import { parseEncounterContract } from '../encounter-contract-validators';
import type {
  EncounterChoiceReach,
  EncounterContract,
} from '../../types/encounter-contract';
import { MORAL_AXIS_POLES_BY_REACH, QUINTESSENCE_POLES } from '../../types/encounter-contract';
import { SEED_MAN_WHO_WAS_LED, SEED_SECOND_THRESHOLD } from './kept-promises';

// ─── Support Bundle ──────────────────────────────────────────────

const survivorSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'survivor',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['laborer', 'farmer', 'dockworker', 'villager'],
  supportRole: 'person_in_danger',
  spawnNpcRole: 'laborer',
  spawnName: 'Pell Osran',
};

const bystanderSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'bystander',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['neighbor', 'guard', 'merchant', 'villager'],
  supportRole: 'witness',
  spawnNpcRole: 'laborer',
  spawnName: 'Nessa Vert',
};

const siteSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'disaster_site',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'scene-only',
  sublocationTypeId: 'sublocation-type.ruins',
  fallbackName: 'The Disaster Site',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [
  survivorSpec,
  bystanderSpec,
  siteSpec,
];

// ─── Step Definitions ────────────────────────────────────────────

/**
 * Step 0: The Thread Pulls Taut.
 * The god senses the quintessence-thread about to break.
 * Difficulty 0 — perceiving the emergency is not the challenge.
 * The choice is how to act.
 */
const step0TheThreadPullsTaut: ActionStep = {
  reach: 'star',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The god felt it before it was visible: a quintessence-thread going taut in the weave of the settlement\'s ordinary morning. Not every thread in a settlement pulls like this. Most of them drift in the slow current of lives being lived without crisis, and the god had learned to distinguish between the tension of someone who is merely afraid and the tension of someone who is about to stop existing. This was the second kind. It had the specific vibration of a thread that was being drawn to its tensile limit — not fraying, not yet, but near enough that the difference between these two conditions would be decided in the next few minutes rather than the next few hours.\n\nThe disaster had begun with something ordinary, the way disasters usually begin. A cook-fire that spread when a spark caught the thatch of the building that shared a wall with the warehouse. A timber in the grain store that had been water-compromised for three seasons and had finally stopped holding. A section of dock that had been repaired once too often with wood that was not rated for the weight it was asked to carry. The specifics were local color; the god had seen the pattern enough times to recognize it in any setting. What mattered was that {cast:survivor} was inside whatever was collapsing or burning or flooding, and the settlement\'s morning was not going to produce anyone capable of getting him out before the thread broke.\n\n{cast:bystander} was already at the perimeter of the disaster, shouting in the direction of the entrance with the desperation of someone who has been shouting for long enough to know that shouting is insufficient and has not yet been presented with an alternative. She was holding a length of rope that she had grabbed from somewhere, because she was the kind of person who grabbed a length of rope from somewhere when something went wrong, but the rope was not usable at a safe distance from the fire or the collapse, and {cast:bystander} was a practical person who understood that going to where the rope was usable was a question of whether she trusted the structure to hold her long enough to be useful. She did not trust it. She was still holding the rope. She was still shouting.\n\nThe quintessence-thread pulled another degree toward its limit, and the god made its choice.',
  successAfterimage: 'The god perceived the thread pulling taut and chose how to act before it broke.',
  failureAfterimage: 'The god perceived the crisis but arrived at the moment of it without clarity about how to act.',
  successAtCostAfterimage: 'The god found the thread in time, and the smoke had already reached the mortal\'s lungs.',
  criticalSuccessAfterimage: 'The whole structure lay open to the god, every beam and every way out.',
  criticalFailureAfterimage: 'The thread blurred into heat and noise, and the mortal chose in a panic.',
  purposeLine: 'Find the thread',
  // THR-2158 — the fork's argument. Two specials, one per pole of
  // `sacrifice_survival`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'brink.hear_the_voice',
      name: 'Hear The Voice Inside',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'sacrifice_survival', toward: 'positive' },
      effectLine: 'Carry the trapped man\'s voice out through the smoke. A voice calling argues for going in.',
      bandProse: {
        success: '{actor} heard the man inside call out, and stepped toward the door.',
        failure: '{actor} heard a voice in the smoke, and the heat drowned it out.',
      },
    },
    {
      id: 'brink.show_the_rope',
      name: 'Show The Rope',
      sphere: 'order',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'sacrifice_survival', toward: 'negative' },
      effectLine: 'Point them at the woman at the edge with a coil of rope. Another pair of hands argues for staying out.',
      bandProse: {
        success: '{actor} saw the rope at the perimeter, and the plan in it.',
        failure: '{actor} saw the rope, and the woman holding it would not meet their eye.',
      },
    },
  ],
  deal: { count: 3, tags: ['peril', 'insight'] },
};

/**
 * Step 1 — Thread the Survivor Out variant.
 * The god works directly on the structural conditions — the path through
 * the smoke and collapse, the moment a beam holds that should not have held.
 * Star reach at difficulty (0.45) — working with physical forces is precise work.
 */
const step1ThreadTheSurvivorOut: ActionStep = {
  reach: 'star',
  duration: { min: 2, max: 3 },
  difficulty: 0.45,
  difficultyContext: 'intel_sensitive',
  onSuccess: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: 0.08 },
    },
  ],
  onFailure: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: -0.04 },
    },
  ],
  failBehavior: 'fail_action',
  purposeLine: 'Thread the way out',
  deal: { count: 4, tags: ['peril', 'might'] },
  narrativeTemplate:
    'The god\'s attention moved through the structure like water finding its level, reading the load distribution and the points of contact and the places where mass was bearing on compromised material. There was a path. There was almost always a path, if the one who needed it could find it without the three seconds of hesitation that the human mind requires when confronted with the experience of imminent structural failure. The god removed the hesitation.\n\n{cast:survivor} moved as if he knew where he was going, which was not precisely true but was close enough. The god\'s work was in the confidence — not the knowledge, which {cast:survivor} did not have, but the bone-certainty that the next step would hold and the following turn would lead toward air and light and the world on the other side of the smoke. When the crossbeam above him cracked — not broke, cracked, which was a different thing, enough to hold for eleven more seconds before it would no longer be a question of cracking — {cast:survivor} did not look up. He turned left instead of right, which the god had made feel like his own choice rather than a correction, and the eleven seconds were more than sufficient.\n\n{cast:bystander} had moved to the only position from which the rope was useful by the time {cast:survivor} reached the perimeter. She did not ask later how she had known to move there. She remembered deciding to do it, which was accurate as far as her memory of the event was concerned. The god had arranged the sequence of small conditions — a gap in the smoke that let her see the position, a shift in the crowd that cleared her path to it — that made her decision obvious in the moment she made it. {cast:survivor}\'s hands found the rope. The beam behind him completed its failure and brought down the section of wall it had been holding, which was load-bearing only for what was behind it, not for what was in front of it, which was now {cast:bystander}\'s rope and the open air of the settlement\'s morning.\n\n{cast:survivor} sat in the street and coughed and did not speak for some time. In his coat pocket, which he did not check until he was sitting in {cast:bystander}\'s kitchen an hour later with a cup of something warm, there was a small object he did not remember placing there: a bubble of glass with a coal-dark core, warm to the touch. He held it to the light and felt the warmth of it against his palm and could not explain what it was or where it had come from, but the explanation seemed less important than the fact of the warmth, which was present and specific and felt like something that had been given rather than found.',
  successAfterimage: 'The path through the collapse revealed itself to {cast:survivor} step by step. He came out with the ward in his pocket.',
  failureAfterimage: 'The god\'s thread through the structure could not find a path that held. The beam came down before {cast:survivor} reached it.',
  criticalSuccessAfterimage: 'The path did not just open — it held perfectly, every beam waiting its turn to fall until {cast:survivor} was clear. He walked out of a collapse that killed no one and should have killed everyone, dusted but unhurt, carrying a warmth in his pocket he could not account for. The settlement will call it a miracle. They will not be wrong.',
  criticalFailureAfterimage: 'The structure did not give the god the path it promised. A floor let go where the reading said it would hold, and {cast:survivor} went down with it into the dark and the heat. {cast:bystander}\'s rope came back empty. The settlement will remember a rescue that nearly worked, and the god will remember the exact reading that lied.',
};

/**
 * Step 1 — Work Through the Bystander variant.
 * The god works on Nessa Vert — investing enough courage in the bystander
 * that she goes in with the rope. Iron/Heart reach at difficulty (0.40).
 */
const step1WorkThroughTheBystander: ActionStep = {
  reach: 'iron',
  duration: { min: 2, max: 3 },
  difficulty: 0.40,
  difficultyContext: 'intel_sensitive',
  onSuccess: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: 0.06 },
    },
  ],
  onFailure: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: -0.06 },
    },
  ],
  failBehavior: 'fail_action',
  purposeLine: 'Send the rescuer in',
  deal: { count: 4, tags: ['presence', 'peril'] },
  narrativeTemplate:
    'The god did not go into the structure. The god went into {cast:bystander} instead — not with force, not with override, but with the quality of attention that locates the source of courage in a person and shows it to them without making it larger than it already is. {cast:bystander} was already holding the rope. She had already assessed the structure and made a calculation about the risk of entering it. The calculation said no. The god did not change the calculation. The god found the part of her that had grabbed the rope before the calculation was finished and let it be seen by the rest of her, and let the rest of her make a different decision than the calculation would have produced on its own.\n\nShe went in through the gap in the east wall where the smoke was thinnest. The rope was tied to the iron ring of the grain store loading gate, which was structural and had not been involved in the fire or the collapse — the god had noticed this and placed the noticing where {cast:bystander} could act on it. She moved through the smoke with a cloth pressed to her face and the speed of someone who has decided that speed is the only variable she controls and has therefore decided to control it completely. She found {cast:survivor} in the inner room, conscious but disoriented, unable to determine which direction to move through the smoke to reach the outside.\n\nThe return was slower. {cast:survivor} was heavier than {cast:bystander} had accounted for and the footing was uncertain and the smoke was thicker coming back through a route that was now also carrying the heat of the fire on the structure\'s east side. But the god was still there, in the back of {cast:bystander}\'s spine where courage lives in the body, and the combination of that presence and her own stubbornness and the rope she had tied to a structural piece of iron was sufficient. They came out through the gap in the east wall with {cast:survivor}\'s arm over {cast:bystander}\'s shoulder and the rope wrapped twice around her wrist in case one of them fell.\n\n{cast:survivor} recovered in the street. {cast:bystander} sat down next to him and shook for a few minutes, which was the appropriate physiological response to what she had just done, and then stopped shaking, which was the appropriate response to finishing shaking. The god felt the quintessence-thread go slack and then return to its normal tension, which was different from the tautness of approach and felt, in the way that physics has no name for, like relief. In {cast:survivor}\'s coat pocket, which neither of them checked until later, the small glass object was warm against the cloth.',
  successAfterimage: '{cast:bystander} went in with the rope and came back with {cast:survivor}. The ward found its way into his pocket before anyone thought to put it there.',
  failureAfterimage: 'The god\'s investment in {cast:bystander}\'s courage was not enough to move her past the calculation. She held the rope and could not make herself cross the threshold.',
  criticalSuccessAfterimage: '{cast:bystander} went in on borrowed courage and came out owning it. She carried {cast:survivor} through the smoke as if she had done this all her life, and when the shaking passed she did not go back to being someone who stands at the edge holding a rope. The town found a new name for her. She kept it.',
  criticalFailureAfterimage: 'The courage the god found in {cast:bystander} was real, and it was not enough. She reached the threshold and her body would not carry her across it, and she stood in the gap of the east wall with the rope in her hands while the choice made itself. She will carry that failure longer than the fire held the house. So will the god, who asked it of her.',
};

/**
 * Step 1: Branch point.
 */
const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2158 — the mortal decides; the fallback threads the survivor out.
  decidedBy: { axis: 'sacrifice_survival' },
  variants: {
    positive: step1ThreadTheSurvivorOut,
    negative: step1WorkThroughTheBystander,
  },
  fallback: { ...step1ThreadTheSurvivorOut },
};

// ─── Aftermath Config ────────────────────────────────────────────

/**
 * 2026-12-06 — the endings for a beam that came down first and a rescuer who froze.
 * Before these, a lost Brink Rescue showed the man at a kitchen table with a ward in
 * his pocket. A loss here gets him out late and hurt, and leaves someone who saw it.
 */
const THREAD_OUT_LOST = {
  overview:
    'The beam came down before {cast:survivor} reached the gap the god had opened for him. It did not kill him. It took the way out, and he found another by going through what was burning, which is a way out that a person pays for. They carried him to {cast:bystander}\'s kitchen on a door. He will keep the hands, the bonesetter says, and not much of their use. The settlement counted its dead that morning and found none, and went quiet anyway. A man had been led to an exit by something, everyone agreed, and the exit had closed.',
  changes: [
    {
      id: 'thread_lost_survivor_burned',
      kind: 'shell_state' as const,
      title: '{cast:survivor}',
      detail: 'Alive, and burned getting out the long way. He says something showed him a door and then it was not there.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:survivor',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'thread_lost_settlement_wary',
      kind: 'future_hook' as const,
      title: 'A Door That Closed',
      detail: 'The settlement is telling it as a warning: something reached into the fire for him and let go. They will be slower to follow a sign the next time.',
      polarity: 'loss' as const,
      concepts: [{ text: 'a sign', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: '{cast:survivor} is alive and maimed, and knows he was led. Choose what the god owes him.',
  reactions: [
    {
      id: 'thread_lost_react_tend',
      label: 'Stay with him through the healing.',
      intent: 'The rescue failed by a few seconds. The months after it are still open, and a burned man has needs a god can meet.',
      effects: [
        {
          kind: 'hidden_mark' as const,
          category: 'debt' as const,
          severity: 0.5,
          label: 'owes {cast:survivor} for a rescue that came a few seconds short',
          revealFamilies: ['liminal.quest', 'star', 'quintessence'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{cast:survivor} came out of the fire the long way, burned. Small mercies have been arriving at his bedside since.',
          significance: 0.6,
        },
      ],
      closeAfterSelection: true,
    },
    {
      id: 'thread_lost_react_withdraw',
      label: 'Withdraw, and let him blame the fire.',
      intent: 'He cannot name what led him. In time the story may settle into ordinary bad luck.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'star.negative', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{cast:survivor} was pulled from the fire with ruined hands. He tells anyone who sits with him that he was shown a door.',
          significance: 0.5,
        },
      ],
      closeAfterSelection: true,
    },
  ],
} as const;

const BYSTANDER_LOST = {
  overview:
    '{cast:bystander} got as far as the threshold with the rope in her hands, and the courage that had carried her there stopped at the heat like something that had never been hers. She stood. Two dockhands went past her and brought {cast:survivor} out between them, later than he should have come and worse for every breath of it. Nobody said anything to her. She coiled the rope and put it back on its peg and has not been seen at the well since. What she remembers is being certain, and then, in front of everyone, not.',
  changes: [
    {
      id: 'bystander_lost_froze',
      kind: 'shell_state' as const,
      title: '{cast:bystander}',
      detail: 'Was moved to the door of a burning building and left standing there when the push gave out. She knows the nerve was not her own.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:bystander',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'bystander_lost_survivor_late',
      kind: 'future_hook' as const,
      title: '{cast:survivor}, Brought Out Late',
      detail: 'He lived. His lungs took the smoke for longer than they should have, and he has been told who stood at the door.',
      polarity: 'loss' as const,
      concepts: [{ text: 'who stood at the door', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: '{cast:bystander} was pushed to the threshold and abandoned there. Choose what the god does about her.',
  reactions: [
    {
      id: 'bystander_lost_react_return',
      label: 'Go back to her.',
      intent: 'The courage was lent and then it failed. She should not carry that as a verdict on herself.',
      effects: [
        {
          kind: 'hidden_mark' as const,
          category: 'debt' as const,
          severity: 0.45,
          label: 'owes {cast:bystander} for a borrowed courage that failed her in public',
          revealFamilies: ['liminal.quest', 'iron', 'star'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{cast:bystander} froze at the door of the fire. Something has been keeping her company on the step since.',
          significance: 0.55,
        },
      ],
      closeAfterSelection: true,
    },
    {
      id: 'bystander_lost_react_leave',
      label: 'Leave her to it.',
      intent: 'She went further than she would have alone. What she makes of where she stopped is hers.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'star.negative', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{cast:bystander} no longer comes to the well. The settlement remembers who stood at the door while {cast:survivor} was still inside.',
          significance: 0.5,
        },
      ],
      closeAfterSelection: true,
    },
  ],
} as const;

const THREAD_OUT_AFTERMATH = {
  byOutcome: { failure: THREAD_OUT_LOST },
  overview:
    'The settlement\'s morning resumed around the disaster site the way mornings resume around disasters when the disaster has ended without fatalities: with the efficiency of people who have been frightened and are glad they don\'t have to process grief. The structure was a loss — or the section of dock was, or the warehouse, depending on which specific form the crisis had taken — and the loss was real and material and would require accounting. But {cast:survivor} was sitting in {cast:bystander}\'s kitchen drinking something warm, and no one had died, and that fact reorganized the morning around itself as the primary event.\n\n{cast:bystander} had not gone in. She had held the rope from the outside, which was the position she had been in when the crisis resolved, and when people asked her about it afterward she described her role accurately, without false modesty and without the inflation that witnesses sometimes apply to their own actions in crisis narratives. She had been there. She had had the rope. She had not gone in. What she also did not say — because she did not have language for it — was that at some point during the crisis she had felt certain, with a certainty she could not trace to any specific observation, that the rope was not going to be needed, that whoever was inside was going to find their own way out. This certainty had turned out to be correct, which she experienced as having been right rather than as having been told.',
  changes: [
    {
      id: 'thread_pell_survived',
      kind: 'shell_state' as const,
      title: '{cast:survivor}',
      detail: 'Alive. Carries the ward without knowing what it is. The quintessence-thread has returned to normal tension.',
      polarity: 'gain' as const,
    },
    {
      id: 'thread_nessa_present',
      kind: 'shell_state' as const,
      title: '{cast:bystander}',
      detail: 'Held the perimeter with a rope. Did not need to go in. She does not know why she was certain she did not need to.',
      polarity: 'mixed' as const,
    },
    {
      id: 'thread_ward_granted',
      kind: 'item' as const,
      title: 'Hearthglass Ward',
      detail: 'A bubble of furnace glass with a coal-dark core, warm to the touch. Placed in {cast:survivor}\'s pocket by the god\'s work through the structure. It will activate once to prevent quintessence loss, then shatter.',
      polarity: 'gain' as const,
    },
    {
      id: 'thread_settlement_remembers',
      kind: 'future_hook' as const,
      title: 'A Rescue Without Explanation',
      detail: 'No one can explain how {cast:survivor} found the exit. The settlement will discuss this quietly. The god may have planted a question about the nature of providence in the community.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt: '{cast:survivor} is alive. The thread has gone slack. What does the god do with what remains?',
  reactions: [
    {
      id: 'thread_react_release',
      label: 'Release the thread entirely.',
      intent: 'The god withdraws from {cast:survivor} and from the disaster site. The ward is in his pocket and it will do what it does when it is needed. There is no further claim on him. The quintessence-thread that pulled taut is now his own to manage.',
      effects: [
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The god releases its attention from the rescue. {cast:survivor} carries the ward into the ordinary morning.',
          significance: 0.4,
        },
      ],
      closeAfterSelection: true,
    },
    {
      id: 'thread_react_watch_survivor',
      label: 'Watch what he does with the extra morning.',
      intent: 'Someone who has just been given back a morning they were about to lose does something with it that they would not have done otherwise. The god stays close to {cast:survivor} — not invested, not directing, but watching what an unexpected survivor decides to do with the time they were almost out of.',
      effects: [
        {
          kind: 'hidden_mark' as const,
          category: 'debt' as const,
          severity: 0.3,
          label: '{cast:survivor} — survived by divine work. Watched for what he does with the extra time.',
          revealFamilies: ['liminal.quest', 'star', 'quintessence'],
        },
        // The held-open row above ("A Rescue Without Explanation") is kept here.
        SEED_MAN_WHO_WAS_LED,
      ],
      closeAfterSelection: true,
    },
  ],
} as const;

const BYSTANDER_AFTERMATH = {
  byOutcome: { failure: BYSTANDER_LOST },
  overview:
    '{cast:bystander} sat on the step outside her kitchen door for an hour after {cast:survivor} had stopped shaking. She was not shaking anymore herself, but she was also not quite ready to go back inside where the cup was and the warmth was and the ordinary texture of the morning before the disaster. What she was doing was processing the fact that she had gone into a burning building — or a collapsing one, or a flooding one — with a rope and come back out with {cast:survivor} and no injury more serious than smoke in her lungs that would clear by tomorrow. She had done this. She knew she had done this. She could not fully account for the certainty she had felt when she crossed the threshold, or where it had come from, or why it had stayed present through the entire route in and the slower route out.\n\n{cast:survivor}, inside at the kitchen table, was holding the glass object he had found in his pocket and not speaking. He was turning it over in his hands, feeling the warmth that persisted in the coal-dark core, and feeling, alongside the warmth, something he would later describe to {cast:bystander} as the sense that someone had been paying attention at the right moment. Not to him specifically — he was not important enough for that, he told her, which she told him was not the right way to think about it, which he did not know how to argue with but felt was correct. Something had been paying attention. Whatever had been paying attention had apparently decided he should keep being alive, which was a decision he was in full agreement with, though he was uncertain what had informed it.',
  changes: [
    {
      id: 'bystander_pell_survived',
      kind: 'shell_state' as const,
      title: '{cast:survivor}',
      detail: 'Alive, rescued by {cast:bystander}. Carries the ward without understanding it. The thread is slack.',
      polarity: 'gain' as const,
    },
    {
      id: 'bystander_nessa_marked',
      kind: 'shell_state' as const,
      title: '{cast:bystander}',
      detail: 'Did something she cannot fully explain. The courage that moved her past the threshold was real — it was also not entirely hers.',
      polarity: 'gain' as const,
    },
    {
      id: 'bystander_ward_placed',
      kind: 'item' as const,
      title: 'Hearthglass Ward',
      detail: 'Found in {cast:survivor}\'s pocket. No one put it there in any way either of them can account for.',
      polarity: 'gain' as const,
    },
    {
      id: 'bystander_nessa_changed',
      kind: 'future_hook' as const,
      title: '{cast:bystander}, Changed',
      detail: 'She went in. She came back. She cannot explain the certainty that let her do it. This experience will shape how she responds the next time something requires that quality of commitment.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt: '{cast:bystander} is on the step. {cast:survivor} is at the table with the ward in his hands. What does the god keep of this?',
  reactions: [
    {
      id: 'bystander_react_leave_them',
      label: 'Leave them to process it themselves.',
      intent: 'Whatever happened in the disaster site is now private between {cast:survivor} and {cast:bystander} and whatever they choose to say about it. The god withdraws its attention from both of them. The ward will do its work when needed. The question of where the courage came from is not one the god will answer.',
      effects: [
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The god releases its attention from the rescue. {cast:bystander} and {cast:survivor} sit with what happened in their own time.',
          significance: 0.4,
        },
      ],
      closeAfterSelection: true,
    },
    {
      id: 'bystander_react_keep_nessa',
      label: 'Keep a thread to {cast:bystander}.',
      intent: 'She crossed a threshold that most people do not cross. The god\'s attention was the margin that let her do it, but she chose to use the margin, which is the more important part. A person who has chosen to use divine attention to cross a threshold once may be willing to do so again, and may be worth finding the next time a rope is needed in an impossible place.',
      effects: [
        {
          kind: 'hidden_mark' as const,
          category: 'debt' as const,
          severity: 0.4,
          label: '{cast:bystander} — moved by divine courage through a threshold. Thread maintained for future need.',
          revealFamilies: ['liminal.quest', 'iron', 'star'],
        },
        // The held-open row above ("{cast:bystander}, Changed") is kept here.
        SEED_SECOND_THRESHOLD,
      ],
      closeAfterSelection: true,
    },
  ],
} as const;



const ENCOUNTER_CONTRACT_METADATA_KEY = '__encounter_contract_v1';
// THR-1725 — a beat with no authored factor lines carries none, never filler.
const DEFAULT_FORECAST_FACTORS = [] as const;
const DEFAULT_STATE_DESCRIPTOR = 'no descriptor';
const DEFAULT_TILTS_TOWARD = 'uncertain';

function toStepFallbackReach(template: UnifiedActionTemplate, stepIndex: number): EncounterChoiceReach {
  const step = template.steps[stepIndex] as UnifiedActionTemplate['steps'][number] | undefined;
  if (step && 'reach' in step && typeof step.reach === 'string') {
    return step.reach;
  }

  if (step && 'fallback' in step && step.fallback && typeof step.fallback.reach === 'string') {
    return step.fallback.reach;
  }

  return template.reach;
}

function encodeEncounterContractMetadata(contract: EncounterContract): string {
  return `${ENCOUNTER_CONTRACT_METADATA_KEY}:${JSON.stringify(contract)}`;
}

function buildFallbackEncounterChoice(template: UnifiedActionTemplate, stepIndex: number, reach: EncounterChoiceReach) {
  const poles = reach === 'quintessence' ? QUINTESSENCE_POLES : MORAL_AXIS_POLES_BY_REACH[reach];
  const step = template.steps[stepIndex] as UnifiedActionTemplate['steps'][number] | undefined;
  return {
    reach,
    cost: 'small_breath' as const,
    god_verb: `choice-${stepIndex + 1}`,
    agent_reaction: (step && 'successAfterimage' in step ? step.successAfterimage : undefined) || template.narrativeTemplates.success,
    tilts_toward: DEFAULT_TILTS_TOWARD,
    moral_axis_pole: poles[0],
    fail_forward: (step && 'failureAfterimage' in step ? step.failureAfterimage : undefined) || template.narrativeTemplates.failure,
  };
}

function buildLiteEncounterContract(template: UnifiedActionTemplate): EncounterContract {
  const stepIndexes = template.steps.map((_, index) => index);
  const capabilityAxisReach = template.reach === 'quintessence' ? 'star' : template.reach;

  const beats = stepIndexes.map((stepIndex) => {
    const stepReach = toStepFallbackReach(template, stepIndex);
    const step = template.steps[stepIndex] as UnifiedActionTemplate['steps'][number] | undefined;

    return {
      title: `Beat ${stepIndex + 1}`,
      forecast_factors: DEFAULT_FORECAST_FACTORS,
      prose: step && 'narrativeTemplate' in step ? (step.narrativeTemplate ?? template.narrativeTemplates.initiation) : template.narrativeTemplates.initiation,
      prose_tooltips: {},
      encounter_choices: [buildFallbackEncounterChoice(template, stepIndex, stepReach)],
    };
  });

  return parseEncounterContract({
    encounter: {
      id: template.id,
      protagonist: 'actor.placeholder',
      category: 'branching',
      rarity_tier: template.rarityTier,
      intrinsic_tier: template.intrinsicTier,
      place: {
        location: 'location.placeholder',
        ambient_state: {},
        painting: template.illustrationUrl ?? '/concept-art/encounters/placeholder.jpg',
      },
      cast: [],
      scene_state: {
        threads_in_play: [],
        factions_here: [],
        place_conditions: [],
        conditions_on_protagonist: [],
      },
      protagonist_view: {
        capability_axes: [capabilityAxisReach, capabilityAxisReach, capabilityAxisReach],
        items_relevant: [],
        vows_active_per_beat: {},
        callback_candidates: [],
        state_descriptor: template.description ?? DEFAULT_STATE_DESCRIPTOR,
      },
      beats,
      aftermath: {
        receipt: template.narrativeTemplates.success,
        changes: [],
      },
      ascendant_hand_filter: {
        eligible: [],
        rare_pulse: [],
      },
    },
  });
}

function withEncounterContract(template: UnifiedActionTemplate): UnifiedActionTemplate {
  const contract = buildLiteEncounterContract(template);
  return {
    ...template,
    illustrationAlt: encodeEncounterContractMetadata(contract),
  };
}

// ─── Template ────────────────────────────────────────────────────

export const BRINK_RESCUE_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'enc.brink_rescue',
  stakes: {
    goal: 'get the trapped man out before the building falls',
    risk: 'see the floor go down with him in it',
    won: 'got the trapped man out with the ward in his pocket',
    lost: 'saw the beam come down before he reached it',
    lostBadly: 'saw the floor go down with him into the heat',
    arms: {
      negative: {
        won: 'sent the rescuer in with the rope and got him out',
        lost: 'watched the rescuer freeze at the threshold',
      },
    },
  },
  rarityTier: 2,
  intrinsicTier: 'shaping',
  name: 'The Brink Rescue',
  reach: 'star',
  crudType: 'update',
  scale: 'local',

  steps: [step0TheThreadPullsTaut, step1Branch],

  apCost: 1,
  essenceCost: 2,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'hamlet', 'docks', 'mine'],
  motivations: ['mercy_ruthlessness', 'sacrifice_survival'],

  narrativeTemplates: {
    initiation:
      'A quintessence-thread pulls taut in the weave of the settlement\'s morning. ' +
      'Someone is about to stop existing inside a burning, flooding, or collapsing structure. ' +
      'The god senses the approach of the breaking point before it is visible.',
    success:
      'The god acts on the disaster — threading the survivor out directly or investing courage ' +
      'in a bystander with a rope — and the quintessence-thread returns to its ordinary tension. ' +
      'The ward finds its way into the survivor\'s pocket.',
    failure:
      'The intervention cannot find the path or cannot move the person who has the rope. ' +
      'The thread breaks. The morning becomes a different kind of morning.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationAlt: 'A settlement structure in partial collapse or fire, smoke rising, a bystander at the perimeter holding a coil of rope, and inside — barely visible through the haze — a figure that is still alive',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: THREAD_OUT_AFTERMATH,
      negative: BYSTANDER_AFTERMATH,
    },
    fallback: { ...THREAD_OUT_AFTERMATH },
  },

  description:
    'A quintessence-thread pulled taut in the settlement\'s morning weave: someone is dying inside a collapsing or burning structure. ' +
    'A god can thread the survivor out directly, or invest courage in a bystander who is already holding a rope.',
});

export const BRINK_RESCUE_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(BRINK_RESCUE_TEMPLATE);
