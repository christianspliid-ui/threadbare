import { describe, expect, it } from 'vitest';
import { ARCHETYPE_PORTRAITS, ARCHETYPE_PORTRAIT_GENDER, genderForArchetype } from '../portrait-assets';

describe('a person reads as their portrait shows', () => {
  it('names a gender only for archetypes that have a portrait', () => {
    for (const id of Object.keys(ARCHETYPE_PORTRAIT_GENDER)) {
      expect(ARCHETYPE_PORTRAITS[id as keyof typeof ARCHETYPE_PORTRAITS], id).toBeTruthy();
    }
  });

  it('gives a property to spread, and nothing where the picture does not say', () => {
    expect(genderForArchetype('seeker')).toEqual({ gender: 'female' });
    expect(genderForArchetype('maker')).toEqual({ gender: 'male' });
    expect(genderForArchetype('true_believer')).toEqual({});
    expect(genderForArchetype(undefined)).toEqual({});
    expect(genderForArchetype('no_such')).toEqual({});
  });
});
