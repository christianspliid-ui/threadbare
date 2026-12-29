import { describe, expect, it } from 'vitest';
import { resolveEncounterImagePath } from '../encounterImageResolver';
import * as bond from '../meeting-bond-test';
import type { BondTest } from '../../types/meetingEncounter';

/** Agent round 15: the bond hand was eight cards with one picture. */
describe('the bond hand', () => {
  it('gives each of its cards a picture of its own', () => {
    const test = Object.values(bond).find((v): v is BondTest => Boolean(v && typeof v === 'object' && 'nudges' in v));
    expect(test).toBeDefined();
    const paths = test!.nudges.map((n) => resolveEncounterImagePath({ tag: n.imageTag, kind: 'nudge', sphere: n.sphere }));
    expect(paths.every(Boolean)).toBe(true);
    expect(new Set(paths).size).toBe(paths.length);
  });
});
