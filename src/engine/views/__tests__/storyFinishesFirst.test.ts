import { describe, expect, it } from 'vitest';
import {
  STORY_IN_FLIGHT_HOLD_MAX_TICKS, chapterKeyOf, storyInFlight, waitsBehindStoryInFlight,
} from '../interruptRegistry';

const warlord = { actionId: 'a1', agentId: 'mirael', encounterId: 'warlords_tribute' };
const rite = { actionId: 'a2', agentId: 'hedor', encounterId: 'temple_rite' };

describe('a story finishes on screen before another opens (agent round 20)', () => {
  it('holds another chapter while one is in flight, never the chapter itself', () => {
    const key = chapterKeyOf(warlord);
    expect(waitsBehindStoryInFlight(rite, key, 100, 103)).toBe(true);
    expect(waitsBehindStoryInFlight(warlord, key, 100, 103)).toBe(false);
  });

  it('holds nothing when no chapter is in flight', () => {
    expect(storyInFlight(null, 100)).toBe(false);
    expect(waitsBehindStoryInFlight(rite, null, null, 100)).toBe(false);
  });

  it('lets the rest through when the chapter\'s next beat never comes', () => {
    const key = chapterKeyOf(warlord);
    expect(storyInFlight(100, 100 + STORY_IN_FLIGHT_HOLD_MAX_TICKS)).toBe(true);
    expect(storyInFlight(100, 101 + STORY_IN_FLIGHT_HOLD_MAX_TICKS)).toBe(false);
    expect(waitsBehindStoryInFlight(rite, key, 100, 101 + STORY_IN_FLIGHT_HOLD_MAX_TICKS)).toBe(false);
  });
});
