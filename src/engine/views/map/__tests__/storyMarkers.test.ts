import { describe, expect, it } from 'vitest';
import type { EncounterNotification } from '../../../../types/encounterVisibility';
import { STORY_MARKER_CONSTANTS, buildStoryScenes, storyScenesSignature } from '../storyMarkers';

function notif(over: Partial<EncounterNotification>): EncounterNotification {
  return {
    id: 'n1',
    agentId: 'kael',
    agentName: 'Kael',
    courtPosition: 'the_first',
    encounterId: 'encounter.healers_oath',
    encounterName: "The Healer's Oath",
    kind: 'encounter',
    prose: '',
    choices: [],
    createdTick: 10,
    autoResolveTick: null,
    viewed: false,
    resolved: false,
    hexCol: 4,
    hexRow: 7,
    ...over,
  } as EncounterNotification;
}

describe('buildStoryScenes', () => {
  it('marks a step that waits on the player as open, on its hex, and names the notification to open', () => {
    const [scene, ...rest] = buildStoryScenes([notif({})], 400);
    expect(rest).toHaveLength(0);
    expect(scene).toMatchObject({
      state: 'open', hexCol: 4, hexRow: 7, title: "The Healer's Oath",
      caption: STORY_MARKER_CONSTANTS.OPEN_CAPTION, notificationId: 'n1',
    });
  });

  it('says a scene on a fuse plays out alone instead of waiting', () => {
    const [mark] = buildStoryScenes([notif({ hexCol: 1, hexRow: 2, autoResolveTick: 18 })], 12);
    expect(mark.state).toBe('open');
    expect(mark.caption).toBe('plays out alone within the day');
  });

  it('folds the steps of one scene into one mark', () => {
    const scenes = buildStoryScenes([
      notif({ id: 's0', stepIndex: 0, resolved: true, createdTick: 10 }),
      notif({ id: 's1', stepIndex: 1, resolved: true, createdTick: 12 }),
      notif({ id: 's2', stepIndex: 2, createdTick: 14 }),
    ], 15);
    expect(scenes).toHaveLength(1);
    expect(scenes[0]).toMatchObject({ state: 'open', notificationId: 's2' });
  });

  it('keeps a finished scene for the keep window with how it went, then drops it', () => {
    const done = [
      notif({ id: 's0', resolved: true, createdTick: 10 }),
      notif({ id: 'a', kind: 'aftermath', createdTick: 12, outcomeBand: 'surge', badgeOnly: 'untouched_ending' }),
    ];
    const within = buildStoryScenes(done, 12 + STORY_MARKER_CONSTANTS.RESOLVED_KEEP_TICKS);
    expect(within).toHaveLength(1);
    expect(within[0]).toMatchObject({ state: 'resolved', caption: 'triumphed', notificationId: null });
    expect(buildStoryScenes(done, 13 + STORY_MARKER_CONSTANTS.RESOLVED_KEEP_TICKS)).toHaveLength(0);
  });

  it('reads an unknown band as "unfolded" and never treats a no-move record as open', () => {
    const [scene] = buildStoryScenes([notif({ resolved: true, noPlayerMove: true })], 11);
    expect(scene).toMatchObject({ state: 'resolved', caption: 'unfolded' });
    expect(buildStoryScenes([notif({ noPlayerMove: true })], 11)[0].state).toBe('resolved');
  });

  it('makes no mark for a notification without a hex, or for no notifications', () => {
    expect(buildStoryScenes([notif({ hexCol: undefined })], 10)).toEqual([]);
    expect(buildStoryScenes(undefined, 10)).toEqual([]);
  });

  it('puts open scenes first, then the newest, and caps the list', () => {
    const many = Array.from({ length: STORY_MARKER_CONSTANTS.MAX_SCENES + 3 }, (_, i) =>
      notif({ id: `r${i}`, encounterId: `e${i}`, resolved: true, createdTick: 20 + i }));
    const scenes = buildStoryScenes([...many, notif({ id: 'open', encounterId: 'waiting', createdTick: 1 })], 30);
    expect(scenes).toHaveLength(STORY_MARKER_CONSTANTS.MAX_SCENES);
    expect(scenes[0].notificationId).toBe('open');
    expect(scenes[1].id).toBe(`kael|e${STORY_MARKER_CONSTANTS.MAX_SCENES + 2}`);
  });

  it('gives the same signature while nothing a mark draws has changed', () => {
    const list = [notif({})];
    expect(storyScenesSignature(buildStoryScenes(list, 11))).toBe(storyScenesSignature(buildStoryScenes(list, 300)));
    expect(storyScenesSignature(buildStoryScenes([notif({ resolved: true })], 11)))
      .not.toBe(storyScenesSignature(buildStoryScenes(list, 11)));
  });
});
