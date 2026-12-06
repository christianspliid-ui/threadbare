import { describe, it, expect } from 'vitest';
import { isLinkableFirstName } from '../narrativeLinker';

describe('isLinkableFirstName', () => {
  it('links a real first name', () => {
    expect(isLinkableFirstName('Kael')).toBe(true);
    expect(isLinkableFirstName('Oda')).toBe(true);
  });

  it('never links the article of a name like "the Father"', () => {
    expect(isLinkableFirstName('the')).toBe(false);
    expect(isLinkableFirstName('The')).toBe(false);
    expect(isLinkableFirstName('Old')).toBe(false);
  });

  it('never links a lowercase or too-short word', () => {
    expect(isLinkableFirstName('pilgrim')).toBe(false);
    expect(isLinkableFirstName('Al')).toBe(false);
  });
});
