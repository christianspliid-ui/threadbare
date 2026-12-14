/**
 * Remembering — the god's past, one piece at a time (the cold open, 2026-12-11).
 *
 * The game opens on a mortal, so the questions that used to come first (who you were,
 * what you could not release, what you are called) arrive here, between the First's
 * scenes in spring. Each piece plays on the screen it always had; the option that fits
 * the god's hunger is offered first and the player may keep it or choose another.
 */
import { useMemo } from 'react';
import type { AscendantIdentity, RemembranceFragment, StirringImage } from '../../types/remembrance';
import type { RememberedChoice } from '../../engine/coldOpen';
import { driveOptionsFor, hungerOfIdentity, originOptionsFor } from '../../engine/coldOpen';
import { generateDivineName } from '../../engine/remembrance';
import { ORIGIN_FRAGMENTS, DRIVE_FRAGMENTS } from '../../data/remembrance-fragments';
import { STIRRING_IMAGES } from '../../data/stirring-images';
import { REMEMBERING_LEAD, type RememberingPiece } from '../../data/cold-open-content';
import { drawStirringBackdrop } from '../Remembrance/stirringBackdrop';
import { OriginBeat } from '../Remembrance/OriginBeat';
import { DriveBeat } from '../Remembrance/DriveBeat';
import { RevealBeat } from '../Remembrance/RevealBeat';
import { Overlay } from '../shared/Overlay';
import { surfaceHomeProps } from '../shared/surfaceHomes';

/** Only a choice closes a remembering. */
const STAY_OPEN = () => {};

interface RememberingProps {
  piece: RememberingPiece;
  identity: AscendantIdentity;
  seed: number;
  onRemember: (choice: RememberedChoice) => void;
}

export function Remembering({ piece, identity, seed, onRemember }: RememberingProps) {
  const hunger = useMemo(() => hungerOfIdentity(identity), [identity]);
  const stirring: StirringImage | null = useMemo(() => drawStirringBackdrop(STIRRING_IMAGES, seed), [seed]);
  const origin: RemembranceFragment | undefined = useMemo(
    () => ORIGIN_FRAGMENTS.find(f => f.id === identity.originFragmentId),
    [identity.originFragmentId],
  );
  const drive: RemembranceFragment | undefined = useMemo(
    () => DRIVE_FRAGMENTS.find(f => f.id === identity.driveFragmentId),
    [identity.driveFragmentId],
  );
  const origins = useMemo(() => originOptionsFor(hunger, stirring, seed), [hunger, stirring, seed]);
  const drives = useMemo(() => (origin ? driveOptionsFor(hunger, origin, seed) : []), [hunger, origin, seed]);
  const suggestedName = useMemo(
    () => (origin ? generateDivineName(hunger, origin, seed) : identity.divineName),
    [hunger, origin, seed, identity.divineName],
  );

  return (
    <Overlay
      open
      onClose={STAY_OPEN}
      label="You remember"
      {...surfaceHomeProps('remembering')}
      closeOnEscape={false}
      closeOnBackdrop={false}
      animation="none"
      surfaceClassName="relative"
      surfaceProps={{ 'data-testid': 'remembering', 'data-remembering-piece': piece }}
    >
      <p
        data-testid="remembering-lead"
        className="absolute left-0 right-0 text-center"
        style={{
          top: '1.4vh',
          zIndex: 30,
          pointerEvents: 'none',
          fontFamily: 'var(--font-prose)',
          fontStyle: 'italic',
          fontSize: '1.05rem',
          letterSpacing: '0.05em',
          color: 'rgb(var(--meeting-caption-rgb) / 0.85)',
        }}
      >
        {REMEMBERING_LEAD[piece]}
      </p>
      {piece === 'origin' && (
        <OriginBeat
          fragments={origins}
          backdrop={stirring}
          onSelect={(fragment, mortalName) => onRemember({ piece: 'origin', fragment, mortalName })}
        />
      )}
      {piece === 'drive' && (
        <DriveBeat fragments={drives} onSelect={fragment => onRemember({ piece: 'drive', fragment })} />
      )}
      {piece === 'name' && origin && drive && (
        <RevealBeat
          originFragment={origin}
          driveFragment={drive}
          hunger={hunger}
          mortalName={identity.mortalName}
          courtType={identity.courtType}
          spherePoints={identity.spherePoints}
          suggestedDivineName={suggestedName}
          onComplete={divineName => onRemember({ piece: 'name', divineName })}
        />
      )}
    </Overlay>
  );
}
