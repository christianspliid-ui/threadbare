import { describe, it, expect } from 'vitest';
import { followsFromHeader } from '../followsFromHeader';

const chosen = (label: string) => ({ spawnedFromSeedId: 'seed_act1_react_0', spawnedFromSeedLabel: label });

describe('a sequel scene says what it follows from', () => {
  it('a scene that arrived by itself carries no line', () => {
    expect(followsFromHeader(undefined, 'Kael')).toEqual({});
    expect(followsFromHeader({}, 'Kael')).toEqual({});
  });

  it('the premise becomes the line, closed with a full stop', () => {
    expect(followsFromHeader(chosen('The loan falls due'), 'Kael')).toEqual({ followsFrom: 'The loan falls due.' });
    expect(followsFromHeader(chosen('The watch comes asking.'), 'Kael')).toEqual({ followsFrom: 'The watch comes asking.' });
  });

  it('a work\'s deciding hour leads with the work, not with an earlier choice', () => {
    const header = followsFromHeader(
      { spawnedFromSeedId: 'seed_climax_p1', spawnedFromSeedLabel: 'Kael has spent a long while working to take the Hawkgate Road.' },
      'Kael',
    );
    expect(header).toEqual({
      followsFrom: 'Kael has spent a long while working to take the Hawkgate Road.',
      followsFromLead: 'A long work comes to its hour',
    });
  });

  it("fills the mortal's name and drops a label it cannot fill", () => {
    expect(followsFromHeader(chosen('Whoever paid knows {actor} lived'), 'Kael').followsFrom).toBe('Whoever paid knows Kael lived.');
    expect(followsFromHeader(chosen('{cast:tessaly} surveillance'), 'Kael')).toEqual({});
  });

  it('says nothing when the scene is not the story the label tells', () => {
    expect(followsFromHeader({ ...chosen('The loan falls due'), seedLabelTellsAnotherStory: true }, 'Kael')).toEqual({});
  });

  it('a seed the engine planted for itself gets no line', () => {
    expect(followsFromHeader({ spawnedFromSeedId: 'apotheosis_ind_1_300', spawnedFromSeedLabel: 'A mortal stands at the threshold of apotheosis' }, 'Kael')).toEqual({});
    expect(followsFromHeader({ spawnedFromSeedId: 'catalyst_x_ind_1_40', spawnedFromSeedLabel: 'the wake of Create an item' }, 'Kael')).toEqual({});
    expect(followsFromHeader(chosen('the wake of Create an item'), 'Kael')).toEqual({});
  });
});
