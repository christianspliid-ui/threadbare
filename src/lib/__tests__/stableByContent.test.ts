import { describe, it, expect } from 'vitest';
import { contentSignature, keepIfSameContent } from '../stableByContent';

describe('keeping a value while its content is unchanged', () => {
  it('hands back the earlier object for a new object with the same content', () => {
    const first = keepIfSameContent(null, [{ name: 'Harrowgate', hexCol: 3, hexRow: 4 }]);
    const again = keepIfSameContent(first, [{ name: 'Harrowgate', hexCol: 3, hexRow: 4 }]);
    expect(again.value).toBe(first.value);
  });

  it('takes the new object when the content differs', () => {
    const first = keepIfSameContent(null, [{ name: 'Harrowgate', locationType: 'town' }]);
    const next = [{ name: 'Harrowgate', locationType: 'city' }];
    expect(keepIfSameContent(first, next).value).toBe(next);
  });

  it('reads inside a Map and a Set, which plain JSON would call equal', () => {
    const a = { hexRealmId: new Map([['1,1', 'faction_1']]), ids: new Set(['a']) };
    const b = { hexRealmId: new Map([['1,1', 'faction_2']]), ids: new Set(['a']) };
    const c = { hexRealmId: new Map([['1,1', 'faction_1']]), ids: new Set(['b']) };
    expect(contentSignature(a)).not.toBe(contentSignature(b));
    expect(contentSignature(a)).not.toBe(contentSignature(c));
    expect(contentSignature(a)).toBe(contentSignature({ hexRealmId: new Map([['1,1', 'faction_1']]), ids: new Set(['a']) }));
  });

  it('never calls an unreadable value unchanged', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(contentSignature(loop)).not.toBe(contentSignature(loop));
  });
});
