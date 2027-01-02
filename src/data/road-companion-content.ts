/**
 * Words for the offer of new mortals from the First's road
 * (`src/engine/roadCompanions.ts`, shown by `AscendantBeatModal`).
 */

import type { CompanionCandidate } from '../engine/roadCompanions';
import { REACH_RUNG_PHRASES } from './domain-words';

export const COMPANION_COPY = {
  /** `{first}` → the First's short name. */
  eyebrow: 'On {first}\'s road',
  title: 'Who else will you bind?',
  prose:
    '{first} has not walked alone. Bind one of these people and their scenes come to you as ' +
    '{first}\'s do. Each mortal you hold makes the next cost more.',
  /** `{name}` → the mortal's name. */
  bind: 'Bind {name}',
  /** `{amount}`, `{sphere}` → the price; `{left}` what that pool holds afterwards. */
  price: '{amount} {sphere} essence, {left} left',
  cannotPay: 'You hold too little {sphere} essence',
  letGo: 'Let them go their own way',
  footer: 'The Mortal Thread card still binds anyone you can see, to watch from afar.',
  labels: {
    tie: 'Tie',
    strength: 'Best at',
    want: 'Wants',
    knownFor: 'Known for',
    trouble: 'Trouble',
  },
  /** Tie lines. `{first}`, `{scene}`, `{place}`. */
  tieFirstScene: 'Met {first} in {scene}.',
  tieFirstSceneLost: 'Was there when {first} lost {scene}.',
  tieFirstSceneAgain: 'Has crossed {first}\'s road more than once, last in {scene}.',
  tieTheirScene: 'Drew {first} into {scene}.',
  tieSamePlace: 'A stranger to {first}, within sight at {place}.',
  tieSamePlaceUnnamed: 'A stranger to {first}, within sight.',
  /** Trouble lines. `{other}`, `{first}`. */
  troubleEnemy: 'At odds with {other}.',
  troubleDebt: 'Owes {other} a favour.',
  troubleSharedLoss: 'Carries the loss they shared with {first}.',
  /** `{reach}` → the reach's name, `{label}` → the standing word, `{rung}` → its place among five. */
  strength: '{reach}: {label}, {rung}',
  chronicleTitle: 'A Thread Bound',
  /** `{name}` → the mortal's name. */
  chronicleBound: 'You bound {name}, met on your First\'s road.',
} as const;

function cap(word: string): string {
  return word.length ? word[0].toUpperCase() + word.slice(1) : word;
}

/** The lines one offered person is shown with. A null line is not drawn. */
export interface CompanionLines {
  /** "Alchemist of The Thieves Guild · Market District (The Bone Coast)". */
  readonly who: string;
  readonly tie: string;
  readonly strength: string | null;
  readonly want: string | null;
  readonly knownFor: string | null;
  readonly trouble: string | null;
}

export function companionLines(c: CompanionCandidate, firstName: string): CompanionLines {
  const fill = (t: string, extra: Record<string, string> = {}) => {
    let out = t.split('{first}').join(firstName);
    for (const [k, v] of Object.entries(extra)) out = out.split(`{${k}}`).join(v);
    return out;
  };
  const role = c.trade && c.factionName ? `${cap(c.trade)} of ${c.factionName}`
    : c.trade ? cap(c.trade) : c.factionName ?? '';
  const who = [role, c.placeName ?? ''].filter(Boolean).join(' · ');

  let tie: string;
  if (c.tie.kind === 'same_place') {
    tie = c.tie.templateName ? fill(COMPANION_COPY.tieSamePlace, { place: c.tie.templateName }) : fill(COMPANION_COPY.tieSamePlaceUnnamed);
  } else if (c.tie.kind === 'their_scene') {
    tie = fill(COMPANION_COPY.tieTheirScene, { scene: c.tie.templateName });
  } else if (c.tie.lost) {
    tie = fill(COMPANION_COPY.tieFirstSceneLost, { scene: c.tie.templateName });
  } else if (c.tie.sharedScenes > 1) {
    tie = fill(COMPANION_COPY.tieFirstSceneAgain, { scene: c.tie.templateName });
  } else {
    tie = fill(COMPANION_COPY.tieFirstScene, { scene: c.tie.templateName });
  }

  let trouble: string | null = null;
  if (c.trouble?.kind === 'enemy') trouble = fill(COMPANION_COPY.troubleEnemy, { other: c.trouble.otherName ?? '' });
  else if (c.trouble?.kind === 'debt') trouble = fill(COMPANION_COPY.troubleDebt, { other: c.trouble.otherName ?? '' });
  else if (c.shadow) trouble = c.shadow;
  else if (c.trouble?.kind === 'shared_loss') trouble = fill(COMPANION_COPY.troubleSharedLoss);

  return {
    who,
    tie,
    strength: c.strength ? fill(COMPANION_COPY.strength, { reach: cap(c.strength.reach), label: c.strength.label, rung: REACH_RUNG_PHRASES[c.strength.rung] ?? '' }) : null,
    want: c.want,
    knownFor: c.knownFor,
    trouble,
  };
}
