import { useState, useCallback, useEffect, useRef } from 'react';
import type { RemembranceFragment, StirringImage } from '../../types/remembrance';
import { STIRRING_PROMPT } from '../../data/stirring-images';
import { FragmentCard, FRAGMENT_CAPTION_REST_COLOR } from './FragmentCard';
import {
  useRemembranceChoice,
  handleChoiceRowKeyDown,
  ChooseAgainButton,
  ORIGIN_NAMING_REVEAL_MS,
} from './remembranceChoice';

interface OriginBeatProps {
  fragments: RemembranceFragment[];
  onSelect: (fragment: RemembranceFragment, mortalName: string) => void;
  /**
   * THR-1989 — when Origin opens the flow: the seeded stirring image, drawn as a
   * dimmed backdrop under the "What echoes?" line. Absent, the screen is as before.
   */
  backdrop?: StirringImage | null;
  /** THR-1813 — the account notice, shown here when Origin is the first screen. */
  notice?: string;
}

/** THR-1989: how strongly the stirring backdrop shows behind the origin row. */
const ORIGIN_BACKDROP_OPACITY = 0.3;

/** Lifts the screen's words off the picture behind them. */
const PROMPT_SHADOW = '0 1px 8px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.4)';

/** The one instruction on the game's first screen. */
const ORIGIN_CHOOSE_HINT = 'Three memories. Choose the one that is yours.';

/** How strongly the name field's line shows. At 0.2 it did not read as a field. */
const NAME_FIELD_LINE_ALPHA = 0.55;

export function OriginBeat({ fragments, onSelect, backdrop, notice }: OriginBeatProps) {
  const opensFlow = backdrop !== undefined;
  const [mortalName, setMortalName] = useState('');
  const [textVisible, setTextVisible] = useState(false);
  const [cardsVisible, setCardsVisible] = useState(false);
  // THR-1716 U4: one click chooses; the naming step appears after
  // ORIGIN_NAMING_REVEAL_MS. Until Continue, "Choose again" (or Escape) returns
  // to the row and a different origin can be chosen; a typed name is kept.
  const { chosen: selectedFragment, holdEnded: showNaming, choose, chooseAgain } =
    useRemembranceChoice<RemembranceFragment>({
      holdMs: ORIGIN_NAMING_REVEAL_MS,
      onHoldEnd: () => {},
      lockOnHoldEnd: false,
    });

  useEffect(() => {
    const t1 = setTimeout(() => setTextVisible(true), 200);
    const t2 = setTimeout(() => setCardsVisible(true), 800);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  // Agent round 23: two players typed a name and stayed "The Unnamed": the field had no
  // focus, no caret and a line too faint to read as a field. It takes the cursor when it
  // appears, so typing lands in it.
  const nameInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (showNaming) nameInputRef.current?.focus({ preventScroll: true });
  }, [showNaming]);

  const handleContinue = useCallback(() => {
    if (!selectedFragment) return;
    const name = mortalName.trim() || 'The Unnamed';
    onSelect(selectedFragment, name);
  }, [selectedFragment, mortalName, onSelect]);

  return (
    <div className="h-screen relative overflow-hidden"
         style={{ background: '#0a0a0f' }}>

      {/* THR-1989: the stirring image, no longer picked, is the backdrop */}
      {backdrop && (
        <div
          className="absolute inset-0 pointer-events-none"
          data-testid={`origin-backdrop-${backdrop.id}`}
          style={{
            backgroundImage: `url(${backdrop.imageAssetPath})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: selectedFragment ? 0 : ORIGIN_BACKDROP_OPACITY,
            filter: 'brightness(0.6)',
            maskImage: 'radial-gradient(ellipse 100% 100% at center, black 30%, transparent 90%)',
            WebkitMaskImage: 'radial-gradient(ellipse 100% 100% at center, black 30%, transparent 90%)',
            transition: 'opacity 1s ease',
          }}
        />
      )}

      {/* THR-1989: the opening line, moved here from the retired stirring pick */}
      {opensFlow && (
        <p className="absolute left-0 right-0 text-center"
           data-testid="origin-stirring-prompt"
           style={{
             top: '5vh',
             color: 'rgb(var(--premonition-whisper-text-rgb) / 0.82)',
             fontStyle: 'italic',
             fontFamily: 'var(--font-prose)',
             fontSize: 'var(--text-xl)',
             letterSpacing: '0.06em',
             textShadow: PROMPT_SHADOW,
             opacity: selectedFragment ? 0 : 1,
             transition: 'opacity 0.7s ease',
             zIndex: 20,
             pointerEvents: 'none',
           }}>
          {STIRRING_PROMPT}
          {notice && (
            <span role="status" data-testid="stirring-account-notice"
                  style={{ display: 'block', marginTop: '0.75rem', fontSize: 'var(--text-sm)', fontStyle: 'normal', letterSpacing: 0, color: 'var(--text-secondary)' }}>
              {notice}
            </span>
          )}
        </p>
      )}

      {/* Prompt */}
      <p className="absolute left-0 right-0 text-center"
         style={{
           top: opensFlow ? (notice ? 'calc(5vh + 5.5rem)' : 'calc(5vh + 3rem)') : '5vh',
           fontFamily: 'var(--font-prose)',
           fontStyle: 'italic',
           fontSize: '1.5rem',
           color: 'rgba(155,196,169,0.82)',
           textShadow: PROMPT_SHADOW,
           letterSpacing: '0.06em',
           opacity: textVisible && !selectedFragment ? 1 : 0,
           transform: textVisible ? 'translateY(0)' : 'translateY(12px)',
           transition: 'opacity 1s ease, transform 1s ease',
           zIndex: 20,
           pointerEvents: 'none',
         }}>
        You remember...
      </p>

      {/* 2026-12-06 — the first screen of the game never said its pictures were a
          choice. One plain line under the prompt, gone once a memory is chosen. */}
      <p className="absolute left-0 right-0 text-center"
         data-testid="origin-choose-hint"
         style={{
           top: opensFlow ? (notice ? 'calc(5vh + 8.3rem)' : 'calc(5vh + 5.8rem)') : 'calc(5vh + 2.8rem)',
           fontFamily: 'var(--font-body)',
           fontSize: 'var(--text-sm)',
           letterSpacing: '0.04em',
           color: FRAGMENT_CAPTION_REST_COLOR,
           textShadow: PROMPT_SHADOW,
           opacity: cardsVisible && !selectedFragment ? 1 : 0,
           transition: 'opacity 1s ease',
           zIndex: 20,
           pointerEvents: 'none',
         }}>
        {ORIGIN_CHOOSE_HINT}
      </p>

      {/* ── REST STATE: cards in a row ── */}
      {!selectedFragment && (
        <div className="absolute inset-0 flex items-center justify-center gap-8 px-[6vw]"
             onKeyDown={handleChoiceRowKeyDown}
             style={{
               opacity: cardsVisible ? 1 : 0,
               transform: cardsVisible ? 'translateY(0)' : 'translateY(20px)',
               // THR-1804: a hidden row takes no clicks (RevealBeat pattern).
               pointerEvents: cardsVisible ? 'auto' : 'none',
               transition: 'opacity 1s ease, transform 1s ease',
             }}>
          {fragments.map(fragment => (
            <FragmentCard
              key={fragment.id}
              prose={fragment.prose}
              imageAssetPath={fragment.imageAssetPath}
              selected={false}
              onClick={() => { if (cardsVisible) choose(fragment); }}
              accentColor="#8cb89a"
              testId={`origin-${fragment.id}`}
            />
          ))}
        </div>
      )}

      {/* ── CHOSEN STATE: full-bleed art ── */}
      {selectedFragment && (
        <>
          <div
            className="absolute inset-0"
            data-testid={`origin-chosen-${selectedFragment.id}`}
            style={{
              backgroundImage: `url(${selectedFragment.imageAssetPath})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              opacity: showNaming ? 0.5 : 0.8,
              transition: 'opacity 1s ease',
              maskImage: 'radial-gradient(ellipse 90% 85% at 50% 40%, black 25%, transparent 80%)',
              WebkitMaskImage: 'radial-gradient(ellipse 90% 85% at 50% 40%, black 25%, transparent 80%)',
            }}
          />

          {/* Bottom reading zone */}
          <div
            className="absolute bottom-0 left-0 right-0 flex flex-col items-center"
            style={{
              padding: '0 8vw 5vh',
              background: 'linear-gradient(to top, rgba(10,10,15,0.95) 0%, rgba(10,10,15,0.8) 30%, rgba(10,10,15,0.4) 60%, transparent 100%)',
              zIndex: 10,
              opacity: showNaming ? 0 : 1,
              transition: 'opacity 0.7s ease',
              pointerEvents: showNaming ? 'none' : 'auto',
            }}
          >
            <p style={{
              fontFamily: 'var(--font-prose)',
              fontStyle: 'italic',
              fontSize: '1.5rem',
              lineHeight: '1.85',
              color: 'rgba(212,196,158,0.88)',
              textShadow: PROMPT_SHADOW,
              maxWidth: '780px',
              textAlign: 'center',
              marginBottom: '16px',
            }}>
              {selectedFragment.prose}
            </p>
          </div>
        </>
      )}

      {/* Mortal naming — over the dimmed art */}
      <div
        className="absolute bottom-0 left-0 right-0 flex flex-col items-center text-center"
        style={{
          padding: '0 8vw 6vh',
          background: 'linear-gradient(to top, rgba(10,10,15,0.97) 0%, rgba(10,10,15,0.85) 40%, rgba(10,10,15,0.5) 70%, transparent 100%)',
          zIndex: 15,
          opacity: showNaming ? 1 : 0,
          transform: showNaming ? 'translateY(0)' : 'translateY(16px)',
          transition: 'opacity 0.7s ease, transform 0.7s ease',
          pointerEvents: showNaming ? 'auto' : 'none',
        }}
      >
        <p className="mb-4"
           style={{
             fontFamily: 'var(--font-prose)',
             fontStyle: 'italic',
             fontSize: '1.1rem',
             color: 'rgba(155,180,160,0.58)',
             textShadow: PROMPT_SHADOW,
             letterSpacing: '0.05em',
           }}>
          You had a name once.
        </p>
        <input
          ref={nameInputRef}
          type="text"
          value={mortalName}
          onChange={e => setMortalName(e.target.value)}
          onKeyDown={e => {
            // Enter submits the name, as it does in every other text field (THR-1604).
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleContinue();
          }}
          placeholder="What were you called?"
          data-testid="mortal-name-input"
          className="block mx-auto mb-5 text-center text-lg outline-none"
          style={{
            width: '320px',
            background: 'transparent',
            border: 'none',
            borderBottom: `1px solid rgba(155,196,169,${NAME_FIELD_LINE_ALPHA})`,
            padding: '12px 0',
            color: '#d0e8d8',
            caretColor: '#d0e8d8',
            fontFamily: 'var(--font-prose)',
            fontStyle: 'italic',
            fontSize: '1.1rem',
            letterSpacing: '0.04em',
          }}
        />
        <button
          type="button"
          onClick={handleContinue}
          disabled={!selectedFragment}
          data-testid="origin-continue"
          className="remembrance-choice cursor-pointer"
          style={{
            transition: 'color 0.3s ease',
            background: 'transparent',
            border: 'none',
            padding: '8px 0',
            fontFamily: 'var(--font-prose)',
            fontStyle: 'italic',
            fontSize: '1rem',
            color: selectedFragment ? 'rgba(155,196,169,0.6)' : 'rgba(155,196,169,0.15)',
            letterSpacing: '0.08em',
            cursor: selectedFragment ? 'pointer' : 'default',
          }}
        >
          Continue
        </button>
        {/* THR-1716: a different origin can still be chosen until Continue. */}
        <ChooseAgainButton onClick={chooseAgain} color="rgba(155,196,169,0.4)" />
      </div>
    </div>
  );
}
