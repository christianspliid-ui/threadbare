/**
 * Card answers: what a card from the god's own repertoire did in this kind of moment.
 *
 * A dealt card's band line (`BAND_FRAGMENTS`) is scene-neutral by law, because one
 * line is appended in forty scenes: "They could see what was holding this together,
 * and where." Played runs showed the price of that: the same sentence under a
 * bargain, a fight and a vigil, and agent players who said the story did not
 * change with the card they played (NEXT.md, "Your hand shows in the story").
 *
 * A step always knows its Reach, the kind of act being tested. So each card type
 * has one line per Reach and side here: the same card reads as a priced scale in a
 * Gold step and as a guard dropped in an Iron one. `cardAnswerLine` is asked first
 * for a dealt card; a type or Reach with no row falls back to the band fragment,
 * so a card added tomorrow still reads.
 *
 * Rules for a line (the prose skill's, applied here):
 * - It says what happened, plainly, as a narrator, naming the mortal with `{name}`.
 *   Pronouns only as `{they}` / `{them}` / `{their}`, and never as the subject of a
 *   present-tense verb (write the past tense).
 * - It says what the card did, in the Reach's own nouns, without naming the scene's
 *   furniture (which Gold step this is, the line cannot know).
 * - `held` is read when the step held (any success band), `broke` when it did not.
 *   A `broke` line leaves something standing: a cost, a witness, a thing now known.
 * - No numerals and no game words (odds, roll, card, step).
 */

import type { ReachDomain } from '../types/traits';
import type { StepOutcome } from '../types/unifiedAction';
import { nudgeCardMember, type NudgeCardTypeId } from './nudge-card-library';
import { MOMENT_CARD_ANSWERS } from './moment-card-answers';

/** Kill switch: `false` restores the scene-neutral band fragment for every dealt card. */
export const CARD_ANSWERS_ENABLED: boolean = true;

export interface CardAnswer {
  readonly held: string;
  readonly broke: string;
}

/** The outcomes read as "the step held". Everything else reads the `broke` line. */
const HELD_OUTCOMES: ReadonlySet<StepOutcome> = new Set<StepOutcome>([
  'critical_success', 'success', 'success_at_cost',
]);

export const CARD_ANSWERS: Readonly<Partial<Record<NudgeCardTypeId, Readonly<Record<ReachDomain, CardAnswer>>>>> = {
  // ── Boost: a plain lean on the moment ───────────────────────────
  boost: {
    iron: {
      held: '{name} struck a breath before it was wise to, and the breath was there.',
      broke: '{name} was given the opening and it closed on {their} arm.',
    },
    gold: {
      held: 'The count came out in {name}\'s favor by exactly as much as was needed.',
      broke: 'The sum was leaned on, and the other side checked it twice.',
    },
    shadow: {
      held: 'The one board that would have creaked under {name} did not.',
      broke: 'The quiet held for {name} one pace less than the distance.',
    },
    veil: {
      held: 'The working took on the first attempt, which it does not usually do for {name}.',
      broke: 'The working was pushed, and pushed back at {name}.',
    },
    heart: {
      held: '{name} found the right word where there is usually a pause.',
      broke: 'The right word came to {name} and was said a little too warmly to be believed.',
    },
    eye: {
      held: '{name}\'s eye stopped on the one line that mattered.',
      broke: '{name}\'s eye was drawn to one line, and the answer was in the next.',
    },
    stone: {
      held: '{name}\'s hands held steady one hour past where they tire.',
      broke: 'The extra hour was given to {name}, and the work wanted two.',
    },
    star: {
      held: 'The prayer left {name} easily, like something already answered.',
      broke: 'The prayer left {name} easily. Nothing came back down.',
    },
  },

  // ── Heavy Hand: open force, and seen ────────────────────────────
  heavy_hand: {
    iron: {
      held: '{name} hit harder than {their} arm can. Everyone on the field saw it.',
      broke: 'The blow had a god in it and still fell short. Everyone on the field saw that too.',
    },
    gold: {
      held: 'The scale tipped for {name} with nobody touching it, in front of the whole stall.',
      broke: 'The scale jumped in plain sight, and the seller swept {their} goods back off it.',
    },
    shadow: {
      held: 'Every lamp near {name} went out at once. It worked, and it was not subtle.',
      broke: 'Every lamp went out at once, and that is what brought the watch running.',
    },
    veil: {
      held: 'The working answered {name} like a struck bell. It was heard a long way off.',
      broke: 'The working rang like a struck bell and cracked. It was heard a long way off.',
    },
    heart: {
      held: 'For one sentence {name} spoke with a voice too large for the room, and the room gave way.',
      broke: 'For one sentence {name}\'s voice was too large for the room. People stepped back from it.',
    },
    eye: {
      held: 'The answer was put into {name}\'s head whole. Others noticed {them} stop reading.',
      broke: 'The answer arrived whole and too bright to read. {name} was seen flinching from an empty page.',
    },
    stone: {
      held: 'The load moved as if two more were lifting beside {name}. The crew counted heads afterward.',
      broke: 'Something lifted with {name}, the rope parted anyway, and the crew counted heads afterward.',
    },
    star: {
      held: 'The sign {name} asked for came at once and in daylight. The whole shrine saw it.',
      broke: 'A sign came in daylight and it was the wrong one. The whole shrine saw it.',
    },
  },

  // ── Insurance: the worst is bought off at a price ───────────────
  insurance: {
    iron: {
      held: '{name}\'s guard was never broken, and never had to find out what was behind it.',
      broke: 'The blow that should have ended it took {name}\'s shield instead. The shield is gone.',
    },
    gold: {
      held: 'There was a second purse behind {name}\'s offer the whole time. It stayed shut.',
      broke: 'The deal went bad and stopped at a loss {name} can carry. Barely.',
    },
    shadow: {
      held: 'A way out had been left open behind {name}. It was not needed.',
      broke: '{name} was seen, and got out by the way left open. It will not be open twice.',
    },
    veil: {
      held: 'A ward stood around {name}\'s working from the start, and nothing tested it.',
      broke: 'The working turned on {name} and met the ward first. The ward did not survive it.',
    },
    heart: {
      held: 'Someone in the room had already decided to speak up for {name}. They never had to.',
      broke: 'It went badly, and one person in the room spoke up for {name}. That favor is now spent.',
    },
    eye: {
      held: '{name} had a second copy of the notes. The first copy was enough.',
      broke: 'The reading was wrong, and {name} had kept enough aside to start it again.',
    },
    stone: {
      held: 'The work was braced before {name} began, and the brace carried nothing.',
      broke: 'It gave way onto the brace and not onto {name}. The brace is firewood now.',
    },
    star: {
      held: 'An offering had been made ahead on {name}\'s behalf. Nothing was called in against it.',
      broke: 'The rite failed, and what had been offered ahead for {name} was taken as payment.',
    },
  },

  // ── Mercy: the worst ending is closed ───────────────────────────
  mercy: {
    iron: {
      held: 'No blade in that fight was going to reach {name}\'s throat. None needed stopping.',
      broke: 'The blade that had {name}\'s throat turned in the hand and took an ear.',
    },
    gold: {
      held: '{name} could not have been ruined in that bargain. It never came close.',
      broke: '{name} lost the bargain and kept the roof. The other side does not know why they stopped.',
    },
    shadow: {
      held: 'Nobody who mattered was going to turn around while {name} was there.',
      broke: '{name} was caught by the one guard who takes a coin and forgets a face.',
    },
    veil: {
      held: 'The working was never going to take more from {name} than {they} offered.',
      broke: 'The working failed, and let go of {name} before it had finished taking.',
    },
    heart: {
      held: 'Nothing {name} could have said in that room would have been unforgivable.',
      broke: '{name} said the wrong thing, and the one who should have heard it was looking away.',
    },
    eye: {
      held: 'The worst mistake open to {name} had been quietly taken off the page.',
      broke: '{name} read it wrong, but not so wrong that anyone will act on it.',
    },
    stone: {
      held: 'Whatever else happened, nothing was going to come down on {name}.',
      broke: 'It came down, and the one clear patch of ground was where {name} stood.',
    },
    star: {
      held: 'No answer {name} could have received that night would have broken {them}.',
      broke: 'The heavens said no to {name}, and said it gently.',
    },
  },

  // ── Gambit: the middle is thrown out ────────────────────────────
  gambit: {
    iron: {
      held: '{name} dropped {their} guard entirely to make the one cut, and made it.',
      broke: '{name} dropped {their} guard entirely to make the one cut, and the cut missed.',
    },
    gold: {
      held: '{name} put the whole purse on the table. The other side blinked first.',
      broke: '{name} put the whole purse on the table. The other side picked it up.',
    },
    shadow: {
      held: '{name} walked straight through the lit doorway as if expected, and was.',
      broke: '{name} walked straight through the lit doorway as if expected. Somebody asked by whom.',
    },
    veil: {
      held: '{name} spoke the working without its safeguards and it came out clean.',
      broke: '{name} spoke the working without its safeguards. They exist for a reason.',
    },
    heart: {
      held: '{name} said the thing nobody says aloud, and the room was grateful.',
      broke: '{name} said the thing nobody says aloud, and learned why nobody does.',
    },
    eye: {
      held: '{name} threw out every careful theory and named the wild one. It was right.',
      broke: '{name} threw out every careful theory and named the wild one in front of witnesses.',
    },
    stone: {
      held: '{name} pulled the last prop to see if it would stand alone. It stood.',
      broke: '{name} pulled the last prop to see if it would stand alone.',
    },
    star: {
      held: '{name} asked the heavens for all of it at once, and was not refused.',
      broke: '{name} asked the heavens for all of it at once. The silence afterward had weight.',
    },
  },

  // ── Long Game: a mark planted for later ─────────────────────────
  long_game: {
    iron: {
      held: 'Someone on the losing side looked at {name} for a long time before leaving.',
      broke: 'Someone on the winning side learned {name}\'s face and will know it again.',
    },
    gold: {
      held: 'A line about {name} went into a ledger that is kept for years.',
      broke: 'The deal fell through, and a line about {name} went into the ledger anyway.',
    },
    shadow: {
      held: '{name} left one thing out of place on purpose without knowing it. It will be found.',
      broke: '{name} left a trace behind. Somebody patient has it now.',
    },
    veil: {
      held: 'The working left a mark on {name} too faint to see yet.',
      broke: 'The working failed and still left its mark on {name}. That part took.',
    },
    heart: {
      held: 'One listener went home and repeated what {name} said, word for word.',
      broke: 'One listener went home and repeated how {name} failed, word for word.',
    },
    eye: {
      held: '{name} wrote down a detail that means nothing today.',
      broke: '{name} missed the answer and kept one detail that means nothing today.',
    },
    stone: {
      held: '{name} set one stone that will matter when the rest are gone.',
      broke: 'The work failed around one stone {name} set true. That one will still be there.',
    },
    star: {
      held: '{name} made a promise in the prayer that was heard and written down.',
      broke: 'The prayer went unanswered. The promise {name} made in it was kept on record.',
    },
  },

  // ── Whisper: something known that was not known before ──────────
  whisper: {
    iron: {
      held: '{name} knew which foot the next blow would come off, a moment before it did.',
      broke: '{name} knew where the blow was coming from, and was still too slow for it.',
    },
    gold: {
      held: '{name} knew what the other side had paid for it, and offered a little over that.',
      broke: '{name} knew the true price and said so. The seller did not enjoy being known.',
    },
    shadow: {
      held: '{name} knew which of the three doors nobody watches.',
      broke: '{name} knew the unwatched door. Tonight, for once, somebody was at it.',
    },
    veil: {
      held: '{name} saw what the working was really fastened to, and pulled there.',
      broke: '{name} saw what the working was fastened to. It was fastened too well.',
    },
    heart: {
      held: '{name} knew what the listener was afraid of, and never mentioned it. That was enough.',
      broke: '{name} knew what the listener was afraid of, and stepped on it.',
    },
    eye: {
      held: '{name} saw which part held up all the others, and started there.',
      broke: '{name} saw how the whole thing fitted together, and it did not help to know.',
    },
    stone: {
      held: '{name} knew where the weight really sat, and put {their} shoulder there.',
      broke: '{name} knew where the weight sat. Knowing did not make it lighter.',
    },
    star: {
      held: '{name} knew which of the old words was still listened to.',
      broke: '{name} knew which words are listened to, and now knows who is listening.',
    },
  },

  // ── Trait card: who they already are ────────────────────────────
  trait_card: {
    iron: {
      held: '{name} fought the way {they} always had. This time it was the right way.',
      broke: '{name} fought the way {they} always had, and the other one had seen it before.',
    },
    gold: {
      held: '{name} bargained plainly, as {they} always had, and it turned out that was worth something.',
      broke: '{name} bargained plainly, as {they} always had. The other side had priced that in.',
    },
    shadow: {
      held: '{name} did not pretend to be anyone else, and was overlooked for it.',
      broke: '{name} could not pass for anyone else, even for the length of a corridor.',
    },
    veil: {
      held: 'The working asked what {name} was. The honest answer suited it.',
      broke: 'The working asked what {name} was, and did not want the answer.',
    },
    heart: {
      held: '{name} said it the way {they} would say it at home, and was believed.',
      broke: '{name} said it the way {they} would at home. This was not home.',
    },
    eye: {
      held: '{name} looked at it the one way {they} knew how, and that was the way in.',
      broke: '{name} looked at it the one way {they} knew how. It wanted another.',
    },
    stone: {
      held: '{name} did the work at {their} own stubborn pace, and it was the right pace.',
      broke: '{name} would not change pace. The work did not wait.',
    },
    star: {
      held: '{name} came to the altar with empty hands. That was accepted.',
      broke: '{name} came to the altar with empty hands, and was asked for more.',
    },
  },

  // ── Bargain: free here, the world pays ──────────────────────────
  bargain: {
    iron: {
      held: 'The blow landed for {name} at no cost. Somewhere a wall that was standing is not.',
      broke: 'The world paid for {name}\'s blow and the blow missed. The debt stands.',
    },
    gold: {
      held: '{name} paid less than the thing was worth. The difference was taken from the season.',
      broke: 'The price was moved for {name} at the world\'s expense, and the deal still died.',
    },
    shadow: {
      held: 'The dark was deeper around {name} than the hour allowed. It was borrowed from later.',
      broke: 'Darkness was borrowed from later for {name}. It was not enough, and it is still owed.',
    },
    veil: {
      held: 'The working cost {name} nothing. That is not the same as costing nothing.',
      broke: 'The working failed {name} and the world was charged for it anyway.',
    },
    heart: {
      held: '{name} was believed without earning it. The trust came out of somebody else\'s share.',
      broke: 'Trust was taken from elsewhere and offered to {name}\'s listener, who would not have it.',
    },
    eye: {
      held: 'The answer came to {name} early. It was meant for a later year.',
      broke: 'An answer was taken from a later year for {name}, and {they} could not read it.',
    },
    stone: {
      held: 'The work went up fast under {name}\'s hands. The days it saved were not {name}\'s to spend.',
      broke: 'Days were spent that nobody owned, and {name}\'s work still fell behind.',
    },
    star: {
      held: 'The heavens answered {name} at once, and marked the ending down a little sooner.',
      broke: 'The ending was moved a little sooner on {name}\'s behalf, and bought no answer.',
    },
  },

  // ── Undertow: it works, and they are changed ────────────────────
  undertow: {
    iron: {
      held: '{name} struck at the one who was already down. It ended the fight.',
      broke: '{name} struck at the one who was already down, and lost anyway. Both things were seen.',
    },
    gold: {
      held: '{name} used what {they} knew about the seller\'s debts. The price came down at once.',
      broke: '{name} mentioned the seller\'s debts. The price went up, and the door closed.',
    },
    shadow: {
      held: '{name} let someone else be blamed for the noise, and walked on.',
      broke: '{name} tried to let someone else take the blame. They did not take it quietly.',
    },
    veil: {
      held: '{name} fed the working something {they} had sworn to keep. It took at once.',
      broke: '{name} fed the working something {they} had sworn to keep. It ate that and wanted more.',
    },
    heart: {
      held: '{name} told the lie that the room wanted. It went down like water.',
      broke: '{name} told the lie that the room wanted, and one person there knew the truth.',
    },
    eye: {
      held: '{name} read a letter addressed to someone else. The answer was in it.',
      broke: '{name} read a letter addressed to someone else. It was about something else entirely.',
    },
    stone: {
      held: '{name} used the cheaper mortar and finished by dark. Nobody will know for years.',
      broke: '{name} used the cheaper mortar. It showed before dark.',
    },
    star: {
      held: '{name} promised the heavens something that belongs to another. The promise was accepted.',
      broke: '{name} promised the heavens something that belongs to another, and was heard doing it.',
    },
  },

  // ── Stumble: whoever stands in the way falters ──────────────────
  stumble: {
    iron: {
      held: 'The other one\'s heel found the only loose stone in the yard. {name} did not wait.',
      broke: 'The other one slipped, caught the fall, and came up angrier at {name}.',
    },
    gold: {
      held: 'The other side lost the place in their own figures, and {name} supplied a number.',
      broke: 'The other side lost the place in their figures and started again from a higher one.',
    },
    shadow: {
      held: 'The watchman sneezed, wiped his eyes, and {name} was past him.',
      broke: 'The watchman stumbled against the door {name} was behind.',
    },
    veil: {
      held: 'Whatever resisted {name}\'s working lost its grip for a moment. A moment was enough.',
      broke: 'Whatever resisted the working slipped, recovered, and now knows {name} is there.',
    },
    heart: {
      held: 'The one arguing against {name} forgot a name at the worst time. The room noticed.',
      broke: 'The one arguing against {name} faltered, and the room felt sorry for them.',
    },
    eye: {
      held: 'Whoever hid it had made one careless mistake. {name} put a finger on it.',
      broke: 'There was one careless mistake in the hiding of it. {name} read straight past.',
    },
    stone: {
      held: 'The ground itself gave {name} a hand\'s width where there had been none.',
      broke: 'The ground shifted to help {name}, and took the footing with it.',
    },
    star: {
      held: 'The rival prayer faltered in the middle. {name}\'s was the one left standing.',
      broke: 'The rival prayer faltered and was begun again, louder than {name}\'s.',
    },
  },

  // ── Kindled Ambition: a new wanting ─────────────────────────────
  kindled_ambition: {
    iron: {
      held: '{name} won, and stood there afterward wanting a larger fight than this one.',
      broke: '{name} lost, and got up already meaning to come back for it.',
    },
    gold: {
      held: '{name} closed the deal and went on looking at the seller\'s whole stall.',
      broke: '{name} lost the deal. On the way out {they} counted what the stall must be worth.',
    },
    shadow: {
      held: '{name} got in and out clean, and has started to wonder what else is kept locked.',
      broke: '{name} was turned back at the door, and now wants badly to know what is behind it.',
    },
    veil: {
      held: 'The working obeyed {name}. {name} has begun to want the one beyond it.',
      broke: 'The working refused {name}. Nothing makes a person want a thing more.',
    },
    heart: {
      held: 'They listened to {name}. {name} noticed how many would listen, if asked.',
      broke: 'They did not listen. {name} left meaning to be someone they would listen to.',
    },
    eye: {
      held: '{name} found the answer, and under it a better question.',
      broke: '{name} found no answer, only a question that will not now leave {them} alone.',
    },
    stone: {
      held: '{name} finished it, stepped back, and saw how much taller it could have been.',
      broke: 'It fell short. {name} has already paced out where the next one will stand.',
    },
    star: {
      held: '{name} was answered, and has started to wonder what else could be asked.',
      broke: '{name} was not answered, and has decided to be heard.',
    },
  },

  // ── Omen: a sign that bends what comes next ─────────────────────
  omen: {
    iron: {
      held: 'A crow settled on the loser\'s helmet before the dust did. {name} saw it.',
      broke: 'A crow circled {name} twice and flew off east. Others saw which way it went.',
    },
    gold: {
      held: 'The last coin {name} was paid has a face on it that nobody can place.',
      broke: 'Every coin {name} counted back came up tails. The seller remarked on it.',
    },
    shadow: {
      held: 'On the way out {name} passed the same stranger twice, in two different streets.',
      broke: '{name}\'s shadow fell the wrong way under the lamp. That is what gave {them} away.',
    },
    veil: {
      held: 'When the working cleared, the smoke leaned toward the road and held there.',
      broke: 'The working failed in a shape. {name} will know the shape when it turns up again.',
    },
    heart: {
      held: 'A child in the room called {name} by a title nobody has given {them} yet.',
      broke: 'As {name} left, somebody\'s cup cracked untouched. People will tell that part.',
    },
    eye: {
      held: 'The same mark turned up three times in what {name} was reading. Then on the wall outside.',
      broke: '{name} found no answer on the page, and the same odd mark on three of them.',
    },
    stone: {
      held: 'Inside the last stone {name} split was the print of a leaf from no tree here.',
      broke: 'The crack in the failed work runs dead straight, and points at the hills.',
    },
    star: {
      held: 'A star fell while {name} was still praying, toward a place {they} had never been.',
      broke: 'No answer came, but one star went out while {name} watched. Others were watching too.',
    },
  },

  // ── Cache: something left where they will find it ───────────────
  cache: {
    iron: {
      held: 'Under the fallen one\'s cloak {name} found a thing nobody had mentioned.',
      broke: '{name} went down beside something half buried, and came up holding it.',
    },
    gold: {
      held: 'The goods {name} bought had something extra packed at the bottom.',
      broke: 'No deal was struck. Outside, somebody had dropped something by {name}\'s cart.',
    },
    shadow: {
      held: 'The hiding place {name} chose already had something hidden in it.',
      broke: 'Running, {name} put a hand into a gap in the wall and found it occupied.',
    },
    veil: {
      held: 'When the working cleared there was a thing on the ground that had not been there.',
      broke: 'The working failed and left something behind on the floor, like an apology.',
    },
    heart: {
      held: 'Someone pressed a small wrapped thing into {name}\'s hand at the door and would not explain.',
      broke: 'They sent {name} away. Someone ran after {them} with a small wrapped thing.',
    },
    eye: {
      held: 'Between two pages {name} found something flat that a reader long ago left there.',
      broke: 'The book told {name} nothing. What fell out of its binding might.',
    },
    stone: {
      held: 'Digging the footing, {name}\'s spade rang on something worth stopping for.',
      broke: 'When the work came down it laid open an old hollow, and the hollow was not empty.',
    },
    star: {
      held: 'On the altar after {name}\'s prayer lay a thing no one admits to having offered.',
      broke: 'The prayer went nowhere. On the way out {name} trod on something left at the threshold.',
    },
  },

  // ── Balm: a hurt put down ───────────────────────────────────────
  balm: {
    iron: {
      held: '{name} fought on the bad side as if it had never been hurt. By the end it was not.',
      broke: '{name} lost, and walked off the field without the old limp.',
    },
    gold: {
      held: 'Halfway through the haggling {name}\'s hands stopped shaking. They have not started again.',
      broke: 'The deal was lost. The ache {name} carried into it was gone by evening.',
    },
    shadow: {
      held: 'Waiting in the dark, {name} breathed without the catch for the first time in weeks.',
      broke: '{name} was seen and ran, and ran well. The old hurt was not there to slow {them}.',
    },
    veil: {
      held: 'The working passed through {name} and took the old hurt out with it.',
      broke: 'The working failed, and mended {name} on its way out. Nobody asked it to.',
    },
    heart: {
      held: 'Somebody in the room saw {name} was hurting and saw to it, without being asked.',
      broke: 'They would not hear {name} out. One of them dressed the wound first.',
    },
    eye: {
      held: 'The pain behind {name}\'s eyes lifted, and the page came clear with it.',
      broke: 'The page stayed dark to {name}. The pain behind {their} eyes did not.',
    },
    stone: {
      held: 'A day of that work should have broken {name}\'s back. It straightened it.',
      broke: 'The work beat {name}. {name} slept that night without the pain for once.',
    },
    star: {
      held: '{name} knelt hurting and got up whole. That was the answer, or part of it.',
      broke: 'What {name} asked for was not given. What {they} did not ask for was: the hurt is gone.',
    },
  },

  // ── Veil: the help leaves no trace ──────────────────────────────
  veil: {
    iron: {
      held: 'Everyone who watched will swear {name} won that with {their} own arm.',
      broke: '{name} lost, and nobody watching thought to ask who else had been in it.',
    },
    gold: {
      held: 'The seller went home sure the low price had been {their} own idea.',
      broke: 'The deal fell through like any other. Nobody looked up from it.',
    },
    shadow: {
      held: 'Nobody saw {name}. Nobody saw anything behind {name} either.',
      broke: '{name} was caught, alone. Nothing else in that dark was noticed.',
    },
    veil: {
      held: 'The working came out in {name}\'s own hand, with no second signature on it.',
      broke: 'The working failed as {name}\'s failures do. Nothing about it looked helped.',
    },
    heart: {
      held: 'The room remembers {name} being persuasive. It remembers nothing else.',
      broke: 'The room remembers {name} being wrong, and only {name}.',
    },
    eye: {
      held: '{name} believes {they} worked it out alone. So does everyone {they} told.',
      broke: '{name} blames {their} own eyes for missing it. Nobody blames anything else.',
    },
    stone: {
      held: 'The work stands, and every mark on it is from {name}\'s tools.',
      broke: 'The work fell the way overreached work falls. No one went looking for a reason.',
    },
    star: {
      held: '{name} was answered so quietly that even the priests heard only a prayer.',
      broke: 'The silence after {name}\'s prayer was an ordinary one. Nobody remarked on it.',
    },
  },

  // ── Favor: someone helps, and it is written down ────────────────
  favor: {
    iron: {
      held: 'A stranger\'s spear came between {name} and the worst of it. The stranger gave a name.',
      broke: 'Somebody dragged {name} clear and gave a name to remember. {name} will be asked to.',
    },
    gold: {
      held: 'A third party vouched for {name}\'s coin, and made sure {name} saw who.',
      broke: 'Someone covered {name}\'s shortfall on the way out, and kept the tally.',
    },
    shadow: {
      held: 'A door was left unlatched for {name} by someone who will mention it later.',
      broke: 'Somebody lied to the watch for {name}. Lies like that are lent, not given.',
    },
    veil: {
      held: 'Another hand steadied the working for {name}, and left its own mark on the work.',
      broke: 'Another hand caught the failing working before it caught {name}. That hand is owed.',
    },
    heart: {
      held: 'One respected voice said "hear {name} out", and the room did. That voice will call it in.',
      broke: 'One voice spoke up for {name} and lost standing by it. That is a debt now.',
    },
    eye: {
      held: 'Someone slid the right book across to {name} and tapped it twice, like a receipt.',
      broke: 'Someone corrected {name}\'s error before it travelled, and let {name} know it.',
    },
    stone: {
      held: 'A neighbor\'s crew lent {name} a morning. They will want an afternoon back.',
      broke: 'A neighbor\'s crew helped clear what fell. They counted the hours aloud.',
    },
    star: {
      held: 'An elder added a line to {name}\'s prayer. The elder\'s lines are never free.',
      broke: 'An elder finished the rite {name} could not. {name} was told what is expected in return.',
    },
  },

  // ── Compulsion: an urge that will be theirs by morning ──────────
  compulsion: {
    iron: {
      held: '{name} won, and could not after say why {they} kept looking at the far road.',
      broke: '{name} lost, and woke the next day wanting very much to be somewhere else.',
    },
    gold: {
      held: 'With the coin in hand, {name} found {they} wanted to spend it on the road.',
      broke: 'The deal was barely lost before {name} stopped caring. Something further off had {their} attention.',
    },
    shadow: {
      held: '{name} slipped away clean and did not go home. Something pulled the other way.',
      broke: '{name} was seen, and did not stay to argue. There was suddenly somewhere {they} needed to be.',
    },
    veil: {
      held: 'The working left {name} with an itch to see what lies past the next rise.',
      broke: 'The working gave {name} nothing but restlessness. By morning {they} called it {their} own.',
    },
    heart: {
      held: '{name} won the room over, and found {they} would rather be out of it, walking.',
      broke: 'The talk went nowhere. {name} went home thinking about places {they} had not seen.',
    },
    eye: {
      held: '{name} solved it and felt nothing. The next thing already had hold of {them}.',
      broke: '{name} put the unsolved thing down easily. A stranger notion had taken its place.',
    },
    stone: {
      held: '{name} set the last piece and did not stay to admire it.',
      broke: '{name} left the work unfinished, which is not like {them}. Something else was calling.',
    },
    star: {
      held: '{name} rose from prayer sure of where to go next, and unsure who had said so.',
      broke: 'Nothing answered {name}\'s prayer. On the walk home an urge did.',
    },
  },
};

/**
 * What a dealt card did on a step of this Reach, for the side the step landed on.
 * `undefined` (use the card's own band fragment) for a card the encounter authored,
 * an unknown card, a card type or Reach with no row, and when switched off.
 */
export function cardAnswerLine(
  libraryCardId: string | undefined,
  reach: ReachDomain | undefined,
  outcome: StepOutcome,
  enabled: boolean = CARD_ANSWERS_ENABLED,
): string | undefined {
  if (!enabled || !libraryCardId || !reach) return undefined;
  const member = nudgeCardMember(libraryCardId);
  // A moment card speaks for itself, in the Reach it was written for.
  const own = member?.reach === reach ? MOMENT_CARD_ANSWERS[libraryCardId] : undefined;
  const answer = own ?? (member ? CARD_ANSWERS[member.typeId]?.[reach] : undefined);
  if (!answer) return undefined;
  const line = HELD_OUTCOMES.has(outcome) ? answer.held : answer.broke;
  return line && line.trim() ? line : undefined;
}
