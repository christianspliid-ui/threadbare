// @vitest-environment jsdom
/**
 * THR-2276 — the name field ends editing on a plain Enter only.
 *
 * Enter confirms a candidate in an input method editor (Chinese, Japanese,
 * Korean). That keydown carries `isComposing: true` (Safari reports keyCode 229)
 * and must not close the field.
 */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BondBeat } from '../BondBeat';
import type { NarrativeCandidate, SparkVision } from '../../../types/meetingEncounter';
import type { StoredHungerId } from '../../../types/hunger';

const CANDIDATE = {
  tempId: 'cand.0',
  name: 'Seren Vale',
  epithet: 'the apprentice',
  sphere: 'life',
  imageAssetPath: '',
  placeholderGradient: 'linear-gradient(#000, #111)',
} as unknown as NarrativeCandidate;

const VISION = {
  portraitAssetPath: '',
  portraitPlaceholder: 'linear-gradient(#000, #111)',
} as unknown as SparkVision;

function openNameField(): HTMLInputElement {
  render(
    <BondBeat
      candidate={CANDIDATE}
      vision={VISION}
      hungerId={'hunger.witness' as StoredHungerId}
      primarySphere="life"
      essencePool={{ life: 500 }}
      seed={7}
      onComplete={() => {}}
    />,
  );
  fireEvent.click(screen.getByTitle('Click to edit name'));
  return screen.getByRole('textbox') as HTMLInputElement;
}

describe('THR-2276 — Enter in the name field', () => {
  it('a plain Enter closes the field', () => {
    const input = openNameField();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('an Enter that confirms an IME candidate (isComposing) leaves the field open', () => {
    const input = openNameField();
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(screen.getByRole('textbox')).toBe(input);
  });

  it('an Enter reported as keyCode 229 (Safari after compositionend) leaves the field open', () => {
    const input = openNameField();
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(screen.getByRole('textbox')).toBe(input);
  });
});
