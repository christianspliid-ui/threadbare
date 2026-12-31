// @vitest-environment jsdom
/**
 * 2026-12-31 — agent rounds 17 and 18: a binding rite's hand was paid, another surface
 * took the foreground for a moment, and the rite came back at its first page with the
 * essence gone. The rite's progress is component state, so the host must not unmount a
 * rite that has shown until that rite is done.
 */
import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import type { GameState } from '../../../types/gameState';
import { resolveInterrupts, type InterruptSnapshot } from '../interruptRegistry';

vi.mock('../../ThreadingRite/ThreadingRite', () => ({
  ThreadingRite: () => {
    const [page, setPage] = useState(1);
    return <button data-testid="rite-page" onClick={() => setPage(page + 1)}>{page}</button>;
  },
}));

const { CeremonyHost } = await import('../hosts/CeremonyHost');

const closed: InterruptSnapshot = {
  interruptsSuppressed: false,
  encounterOpen: false,
  meetingPending: false,
  hasAscendantIdentity: true,
  premonitionPending: false,
  vignettePending: false,
  storyBeatPending: false,
  ascendantBeatEntered: false,
  choiceSetPending: false,
  emergenceDecisionPending: false,
  divineReceiptPending: false,
  momentPending: false,
  chapterLedgerOpen: false,
  courtOpen: false,
  popupQueued: false,
};

function host(rendering: boolean, rite: { agentId: string; tick: number } | null) {
  const resolution = resolveInterrupts({ ...closed, threadingRitePending: rendering });
  return (
    <CeremonyHost
      gameState={{ phase: 'playing', tick: 12, graph: { getNode: () => undefined }, seed: 1, essencePool: {} } as unknown as GameState}
      archetype={{ sphereAlignment: { primary: 'life' } } as never}
      harvestResult={null}
      handleWakeNewWorld={() => undefined}
      accountSaved={null}
      meetingState={null}
      ascendantIdentity={undefined}
      handleMeetingSpendEssence={() => undefined}
      handleMeetingComplete={() => undefined}
      handleMeetingClose={() => undefined}
      pendingRite={rite ? { ...rite, ascendantId: 'asc', ordinal: 2, shape: 'short' } as never : null}
      interruptResolution={resolution}
      handleRiteComplete={() => undefined}
      handleRiteWithoutHand={() => undefined}
    />
  );
}

describe('a rite under way keeps its place', () => {
  it('is hidden, not thrown away, while another surface holds the foreground', () => {
    const rite = { agentId: 'gerrit', tick: 10 };
    const view = render(host(true, rite));
    fireEvent.click(screen.getByTestId('rite-page'));
    expect(screen.getByTestId('rite-page').textContent).toBe('2');

    view.rerender(host(false, rite)); // something else cuts in
    expect(screen.getByTestId('rite-keeper').style.display).toBe('none');

    view.rerender(host(true, rite));
    expect(screen.getByTestId('rite-page').textContent).toBe('2');
    expect(screen.getByTestId('rite-keeper').style.display).toBe('contents');
  });

  it('never mounts a rite that has not had the foreground, and lets go of a finished one', () => {
    const view = render(host(false, { agentId: 'gerrit', tick: 10 }));
    expect(screen.queryByTestId('rite-page')).toBeNull();
    view.rerender(host(true, { agentId: 'gerrit', tick: 10 }));
    expect(screen.getByTestId('rite-page')).toBeTruthy();
    view.rerender(host(false, null));
    expect(screen.queryByTestId('rite-page')).toBeNull();
    // The next rite starts on its own first page.
    view.rerender(host(true, { agentId: 'corvin', tick: 40 }));
    expect(screen.getByTestId('rite-page').textContent).toBe('1');
  });
});
