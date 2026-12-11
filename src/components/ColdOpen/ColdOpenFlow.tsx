/**
 * ColdOpenFlow — the front door's first screen (2026-12-11, "Open on the wall").
 *
 * No questions about the god. Three mortals are shown, each found by a different awake
 * hunger; the one the player reaches for decides the hunger, and the world wakes behind
 * her first scene. From the second game on, *The world remembers* still comes first.
 */
import { useCallback, useMemo, useState } from 'react';
import type { AscendantIdentity } from '../../types/remembrance';
import type { NarrativeCandidate } from '../../types/meetingEncounter';
import type { AccountRecord } from '../../types/account';
import { emptyAccount, wakeHunger } from '../../engine/accountRecord';
import { drawColdOpenOffers, identityFromColdOpen } from '../../engine/coldOpen';
import { STIRRING_IMAGES } from '../../data/stirring-images';
import { COLD_OPEN_SENSING_LINE, COLD_OPEN_UNNAMED } from '../../data/cold-open-content';
import { drawStirringBackdrop } from '../Remembrance/stirringBackdrop';
import { WorldRemembersBeat } from '../Remembrance/WorldRemembersBeat';
import { SensingBeat } from '../MeetTheFirst/SensingBeat';

interface ColdOpenFlowProps {
  seed: number;
  /** The record this world wakes from; absent → an empty one (a first game). */
  account?: AccountRecord;
  /** `account` carries the hunger woken on *The world remembers*, when one was. */
  onComplete: (identity: AscendantIdentity, account: AccountRecord, candidate: NarrativeCandidate) => void;
}

export function ColdOpenFlow({ seed, account: accountProp, onComplete }: ColdOpenFlowProps) {
  const baseAccount = useMemo(() => accountProp ?? emptyAccount(seed), [accountProp, seed]);
  const [account, setAccount] = useState<AccountRecord>(baseAccount);
  const [wokenHungerId, setWokenHungerId] = useState<string | null>(null);
  const [remembered, setRemembered] = useState(baseAccount.cycleCount === 0);

  const handleWorldRemembered = useCallback((woken: string | null) => {
    if (woken) {
      // Called once here, not inside a state updater: `wakeHunger` traces.
      setAccount(wakeHunger(account, woken));
      setWokenHungerId(woken);
    }
    setRemembered(true);
  }, [account]);

  const offers = useMemo(() => drawColdOpenOffers(account, seed, wokenHungerId), [account, seed, wokenHungerId]);
  const candidates = useMemo(() => offers.map(o => o.candidate), [offers]);

  const handleSelect = useCallback((candidate: NarrativeCandidate, index: number) => {
    const offer = offers[index];
    if (!offer) return;
    const identity = identityFromColdOpen(offer.hunger, account, drawStirringBackdrop(STIRRING_IMAGES, seed), seed, COLD_OPEN_UNNAMED);
    onComplete(identity, account, candidate);
  }, [offers, account, seed, onComplete]);

  if (!remembered) return <WorldRemembersBeat account={account} onContinue={handleWorldRemembered} />;
  return (
    <div data-testid="cold-open">
      <SensingBeat candidates={candidates} openingProse={COLD_OPEN_SENSING_LINE} onSelect={handleSelect} />
    </div>
  );
}
