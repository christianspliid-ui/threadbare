import { useState, useCallback, useEffect } from 'react';
import type { RemembranceFragment, HungerDefinition } from '../../types/remembrance';
import { getSphereColor } from '../../data/sphereIcons';
import { deriveAlignmentFromPoints, presetFromAlignment, type SpherePoints } from '../../engine/spherePoints';
import { describeSpherePour } from './sphereBuy';
import { COLD_OPEN_UNNAMED } from '../../data/cold-open-content';

interface RevealBeatProps {
  originFragment: RemembranceFragment;
  driveFragment: RemembranceFragment;
  hunger: HungerDefinition;
  mortalName: string;
  courtType: string;
  /** THR-1749: the bought sphere vector; absent → the hunger's preset. */
  spherePoints?: SpherePoints;
  suggestedDivineName: string;
  onComplete: (divineName: string) => void;
}

const COURT_LABELS: Record<string, string> = {
  high_house: 'a High House',
  circle: 'a Circle',
  web: 'a Web',
  abyss: 'an Abyss',
};

export function RevealBeat({
  originFragment,
  driveFragment,
  hunger,
  mortalName,
  courtType,
  spherePoints,
  suggestedDivineName,
  onComplete,
}: RevealBeatProps) {
  const [divineName, setDivineName] = useState('');
  const [phase, setPhase] = useState(0); // 0=hidden, 1=image, 2=mortal, 3=origin, 4=drive, 5=hunger, 6=spheres, 7=naming

  // Staggered reveal — each line materializes from darkness
  useEffect(() => {
    const delays = [300, 1200, 2200, 3200, 4200, 5200, 6200];
    const timers = delays.map((d, i) => setTimeout(() => setPhase(i + 1), d));
    return () => timers.forEach(clearTimeout);
  }, []);

  const handleAscend = useCallback(() => {
    const name = divineName.trim() || suggestedDivineName;
    onComplete(name);
  }, [divineName, suggestedDivineName, onComplete]);

  const points = spherePoints ?? presetFromAlignment(hunger.sphereAlignment);
  const derived = deriveAlignmentFromPoints(points) ?? hunger.sphereAlignment;
  const pourWords = describeSpherePour(points);
  const primaryColor = getSphereColor(derived.primary);

  const lineStyle = (idx: number, color: string) => ({
    fontFamily: 'var(--font-prose)' as const,
    fontStyle: 'italic' as const,
    color,
    opacity: phase >= idx ? 1 : 0,
    transform: phase >= idx ? 'translateY(0)' : 'translateY(8px)',
    transition: 'opacity 1s ease, transform 1s ease',
  });

  return (
    <div className="h-screen relative overflow-hidden"
         style={{ background: '#0a0a0f' }}>

      {/* Full-bleed hunger art as background */}
      <div
        className="absolute inset-0 transition-all duration-1500"
        style={{
          backgroundImage: `url(${hunger.imageAssetPath})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: phase >= 1 ? 0.4 : 0,
          maskImage: 'radial-gradient(ellipse 90% 85% at 50% 30%, black 20%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 90% 85% at 50% 30%, black 20%, transparent 75%)',
        }}
      />

      {/* Content overlay — centered text over the art */}
      <div className="absolute inset-0 flex flex-col items-center justify-center"
           style={{ zIndex: 10 }}>

        {/* Identity lines */}
        <div className="max-w-2xl text-center" style={{ lineHeight: '2.2' }}>

          {/* A god that left its old name blank is not "called The Unnamed": that is
              the placeholder for the divine name it is about to choose. */}
          {mortalName.trim() !== '' && mortalName !== COLD_OPEN_UNNAMED && (
            <p className="mb-3" style={{ ...lineStyle(2, 'rgba(168,168,175,0.85)'), fontSize: '1.3rem' }}>
              You were called <strong style={{ color: '#e8e0f0', fontWeight: 'normal', fontSize: '1.5rem' }}>{mortalName}</strong>.
            </p>
          )}

          <p className="mb-3" style={{ ...lineStyle(3, 'rgba(168,168,175,0.75)'), fontSize: '1.15rem', lineHeight: '1.8' }}>
            {originFragment.prose}
          </p>

          <p className="mb-5" style={{ ...lineStyle(4, 'rgba(200,160,175,0.8)'), fontSize: '1.15rem', lineHeight: '1.8' }}>
            {driveFragment.prose}
          </p>

          <p className="mb-1" style={{ ...lineStyle(5, 'rgba(222,206,148,0.9)'), fontSize: '1.4rem' }}>
            Now you hunger to <strong style={{ fontWeight: 'normal' }}>{hunger.name}</strong>.
          </p>
          <p className="mb-5" style={{ ...lineStyle(5, 'rgba(195,180,155,0.7)'), fontSize: '1.1rem' }}>
            {hunger.mandateDirection}.
          </p>

          <p style={{ ...lineStyle(6, primaryColor), fontSize: '1.2rem', opacity: phase >= 6 ? 0.85 : 0 }}>
            {pourWords.pour}{pourWords.stir ? ` ${pourWords.stir}` : ''}{' '}
            Your court is {COURT_LABELS[courtType] ?? courtType}.
          </p>
        </div>

        {/* Divine naming — appears last */}
        <div className="mt-10 text-center transition-all duration-1000"
             style={{
               opacity: phase >= 7 ? 1 : 0,
               transform: phase >= 7 ? 'translateY(0)' : 'translateY(12px)',
               pointerEvents: phase >= 7 ? 'auto' : 'none',
             }}>
          <p className="mb-4"
             style={{
               fontFamily: 'var(--font-prose)',
               fontStyle: 'italic',
               fontSize: '1.15rem',
               color: 'rgba(168,152,184,0.75)',
               letterSpacing: '0.06em',
             }}>
            The mortals will need a name for what you are.
          </p>
          <input
            type="text"
            value={divineName}
            onChange={e => setDivineName(e.target.value)}
            placeholder={suggestedDivineName}
            data-testid="divine-name-input"
            className="block mx-auto mb-6 text-center text-lg outline-none"
            style={{
              width: '380px',
              background: 'transparent',
              border: 'none',
              borderBottom: `1px solid ${primaryColor}30`,
              padding: '12px 0',
              color: '#e8e0f0',
              fontFamily: 'var(--font-prose)',
              fontStyle: 'italic',
              fontSize: '1.3rem',
              letterSpacing: '0.04em',
            }}
          />
          <button
            type="button"
            onClick={handleAscend}
            data-testid="ascend-button"
            className="cursor-pointer transition-all duration-500"
            style={{
              background: 'transparent',
              border: 'none',
              fontFamily: 'var(--font-prose)',
              fontStyle: 'italic',
              fontSize: '1.3rem',
              color: primaryColor,
              opacity: 0.85,
              letterSpacing: '0.1em',
            }}
          >
            Ascend
          </button>
        </div>
      </div>
    </div>
  );
}
