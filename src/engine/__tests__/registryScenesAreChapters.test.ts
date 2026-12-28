import { describe, expect, it } from 'vitest';
import { UNIFIED_ACTION_TEMPLATES, isEncounterShapedTemplate } from '../../data/unified-action-templates';
import { isEncounterAction } from '../chapterArchive';

/**
 * Agent players, 2026-12-28: a won faction quest promised "Legend 1/15" and the count
 * stayed at 0, because a third of the scenes a mortal walks into were not chapters to the
 * archive. Every scene in the registry is a chapter; verbs the god or a mortal casts are not.
 */
describe('registry scenes are chapters', () => {
  it('archives every scene a mortal walks into', () => {
    const missed = UNIFIED_ACTION_TEMPLATES
      .filter(t => isEncounterShapedTemplate(t) && !isEncounterAction(t.id))
      .map(t => t.id);
    expect(missed).toEqual([]);
  });

  it('keeps cast verbs out of the archive', () => {
    const verbs = UNIFIED_ACTION_TEMPLATES.filter(t => !isEncounterShapedTemplate(t) && isEncounterAction(t.id)).map(t => t.id);
    expect(verbs).toEqual([]);
  });

  it('holds no conditional the prose resolver cannot read', () => {
    const raw = UNIFIED_ACTION_TEMPLATES
      .filter(t => JSON.stringify(t).includes('{?!'))
      .map(t => t.id);
    expect(raw).toEqual([]);
  });
});
