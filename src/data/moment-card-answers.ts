/**
 * What each moment card did, when the step held and when it broke.
 *
 * A moment card (`MOMENT_MEMBERS` in nudge-card-library.ts) is dealt only into a
 * step of its own Reach, so its line can use that Reach's nouns outright. The same
 * rules as card-answer-content.ts: plain narration, `{name}` for the mortal,
 * pronouns only as `{they}` / `{them}` / `{their}` and never before a present-tense
 * verb, no numerals, no game words, and a `broke` line that leaves something standing.
 *
 * Kept in its own file because the library builds its band lines from it and
 * card-answer-content.ts reads the library.
 */

export interface MomentCardAnswer {
  readonly held: string;
  readonly broke: string;
}

export const MOMENT_CARD_ANSWERS: Readonly<Record<string, MomentCardAnswer>> = {
  'card.boost.moment.iron': {
    held: '{name}\'s arm did not shake on the stroke that mattered.',
    broke: '{name}\'s arm was steady. The stroke was simply answered by a better one.',
  },
  'card.mercy.moment.iron': {
    held: 'The one blade that got past {name}\'s guard met a buckle and skidded.',
    broke: 'The blade meant for {name}\'s neck turned on the collarbone. It will scar, and mend.',
  },
  'card.boost.moment.gold': {
    held: 'The scale settled a hair on {name}\'s side, and the seller did not look twice.',
    broke: 'The scale settled a hair on {name}\'s side. The seller reached for a different scale.',
  },
  'card.insurance.moment.gold': {
    held: '{name} bargained like someone with a second purse behind them. It was never opened.',
    broke: 'The deal went against {name}, and the loss was covered before it could spread.',
  },
  'card.veil.moment.shadow': {
    held: 'The shadow by the wall was a little wider than its lamp allowed. {name} fitted inside it.',
    broke: '{name} was found in the dark. Whoever found {them} saw one person and looked no further.',
  },
  'card.stumble.moment.shadow': {
    held: 'A cat went over a stack of pans in the next yard. The watcher went to see, and {name} went on.',
    broke: 'The watcher turned toward the noise, and turned back too soon for {name}.',
  },
  'card.boost.moment.veil': {
    held: 'The working wavered once in {name}\'s hands, and was held still from outside.',
    broke: 'The working was held steady for {name} as long as it could be. It was not long enough.',
  },
  'card.undertow.moment.veil': {
    held: 'The working wanted feeding and {name} let it take from {them}. It finished at once.',
    broke: 'The working took what {name} offered of {them}, and then did not finish.',
  },
  'card.boost.moment.heart': {
    held: '{name} opened {their} mouth without knowing the next word, and it was the right one.',
    broke: '{name} found the right word. The listener had stopped listening one sentence earlier.',
  },
  'card.stumble.moment.heart': {
    held: 'The one speaking against {name} began a sentence and could not find its end.',
    broke: 'The one speaking against {name} lost the thread, laughed at it, and won the room by laughing.',
  },
  'card.boost.moment.eye': {
    held: 'One mark on the page looked darker to {name} than the rest. It was the one.',
    broke: 'One mark looked darker to {name} than the rest. It was a true mark, and the wrong page.',
  },
  'card.insurance.moment.eye': {
    held: '{name} worked with a finger on the last sure thing, and never had to go back to it.',
    broke: '{name} lost the thread, and found the place it had been kept. The time is gone all the same.',
  },
  'card.heavy_hand.moment.stone': {
    held: 'The far end of the beam rose with nobody under it. {name}\'s crew will be talking about that.',
    broke: 'The far end of the beam rose with nobody under it, and {name}\'s end came down. The crew saw both.',
  },
  'card.insurance.moment.stone': {
    held: 'The work was braced before {name} cut the first joint. The brace came off unmarked.',
    broke: 'It slipped, and stopped on the brace a hand above {name}\'s head. The day is lost and nobody is.',
  },
  'card.boost.moment.star': {
    held: '{name}\'s prayer went up as if somebody had held the door for it.',
    broke: '{name}\'s prayer was carried all the way up, and set down unanswered.',
  },
  'card.heavy_hand.moment.star': {
    held: 'The lamps of the shrine lit themselves while {name} was still kneeling. Nobody there will forget it.',
    broke: 'Every lamp in the shrine went out at {name}\'s last word. Nobody there will forget that either.',
  },
};
