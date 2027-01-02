import { describe, expect, it } from 'vitest';
import { WIN_PATH_WORDS, goalPaceOf } from '../win-path-content';

// Agent round 26: nobody could say whether they were on track. A won story's row now does.
describe('the row a won story leaves for Legend', () => {
  it('says the goal the first time, and the pace after that', () => {
    expect(WIN_PATH_WORDS.storyCounted(1, 20, 'ahead')).toMatch(/^1\/20\. Win 20 stories .* the age is yours\.$/);
    expect(WIN_PATH_WORDS.storyCounted(5, 20, 'ahead')).toBe('5/20 stories toward winning the age. You are ahead of the Doom.');
    expect(WIN_PATH_WORDS.storyCounted(5, 20, 'behind')).toBe('5/20 stories toward winning the age. The Doom is ahead of you.');
  });
  it('reads the fullest way against the Doom, as the omens do', () => {
    expect(goalPaceOf([0.25, 0.1], 0.25)).toBe('ahead');
    expect(goalPaceOf([0.25, 0.1], 0.3)).toBe('behind');
    expect(goalPaceOf([0.1, 0.5], 0.3)).toBe('ahead');
    expect(goalPaceOf([Number.NaN], 0.1)).toBe('behind');
  });
});
