/**
 * WorldIntro — a short look at the world the god woke in (2026-12-17).
 *
 * Shown once in a cold open, right after the bond and before the map's first clear day.
 * Four small pages at most: where the First stands, what stood here before, what the
 * living remember, what is coming. Every name is a link, as in the Chronicle.
 */
import { useEffect, useRef, useState } from 'react';
import type { WorldIntroPage } from '../../engine/worldIntro';
import {
  WORLD_INTRO_DONE_LABEL,
  WORLD_INTRO_EYEBROW,
  WORLD_INTRO_NEXT_LABEL,
} from '../../data/world-intro-content';
import { Modal } from '../shared/Modal';
import { Button } from '../shared/Button';
import { PastLineText } from '../Game/PastLineText';

interface WorldIntroProps {
  pages: readonly WorldIntroPage[];
  /** A page came on screen: the map may turn to what it speaks of. */
  onPage?: (page: WorldIntroPage) => void;
  onDone: () => void;
}

export function WorldIntro({ pages, onPage, onDone }: WorldIntroProps) {
  const [index, setIndex] = useState(0);
  const page = pages[Math.min(index, pages.length - 1)];
  const last = index >= pages.length - 1;

  // The dialog focuses its first control, which here is a name in the text, and a focused
  // name opens its hover card over the page. Focus belongs on the button: Enter reads on.
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => buttonRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [page?.key]);

  useEffect(() => {
    if (page) onPage?.(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per page shown
  }, [page?.key]);

  if (!page) return null;
  return (
    <Modal open onClose={onDone} size="s" animation="anim-fade" aria-label={WORLD_INTRO_EYEBROW} context="story">
      <div data-testid="world-intro" data-world-intro-page={page.key} className="px-6 pt-5 pb-5">
        <p
          style={{
            margin: 0,
            fontFamily: 'var(--font-body)',
            fontSize: 'var(--text-xs)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--text-tertiary)',
          }}
        >
          {WORLD_INTRO_EYEBROW} · {index + 1}/{pages.length}
        </p>
        <h2
          data-testid="world-intro-title"
          style={{ margin: '6px 0 12px', fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', color: 'var(--text-primary)' }}
        >
          {page.title}
        </h2>
        <div className="flex flex-col gap-3" style={{ fontFamily: 'var(--font-prose)', fontSize: 'var(--text-base)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          {page.lines.map(line => <PastLineText key={line.id} line={line} testId="world-intro-line" />)}
        </div>
        <div className="flex justify-end" style={{ marginTop: '18px' }}>
          <Button
            ref={buttonRef}
            variant="primary"
            data-testid={last ? 'world-intro-done' : 'world-intro-continue'}
            onClick={() => (last ? onDone() : setIndex(i => i + 1))}
          >
            {last ? WORLD_INTRO_DONE_LABEL : WORLD_INTRO_NEXT_LABEL}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
