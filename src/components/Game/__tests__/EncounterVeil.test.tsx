// @vitest-environment jsdom
import { SCENE_KEYS_ON_SCREEN } from '../../../data/nudge-stage-content';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { readFileSync } from 'node:fs';
import { dirname as dirnamePath, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AFTERMATH_CONTINUE_LABEL, EncounterVeil, type EncounterVeilFrame } from '../EncounterVeil';
import { Modal, MODAL_Z_ABOVE_INTERRUPT } from '../../shared/Modal';
import type { EncounterStageModel } from '../encounter-stage/types';
import {
  resetNudgeDesignerView,
  setNudgeDesignerView,
} from '../encounter-stage/designerView';
import { buildSimpleEncounterStageModel } from '../encounter-stage/adapters/buildSimpleEncounterStageModel';
import {
  CONSEQUENCE_LEGEND_STORE_KEY,
  DELTA_CLUSTER_WORDS,
  buildAftermathConsequences,
  deltaClusterLegendWord,
} from '../encounter-stage/adapters/buildAftermathConsequences';
import type { ChipSentenceLinker } from '../encounter-stage/adapters/buildAftermathConsequences';
import { SLICE_GRATEFUL_KIN } from '../../../data/encounters/vertical-slice';
import { UNIFIED_ACTION_TEMPLATES } from '../../../data/unified-action-templates';
import { buildUnifiedEncounterStageModel } from '../encounter-stage/adapters/buildUnifiedEncounterStageModel';
import type { EncounterSupportBinding } from '../../../types/encounter';
import { isDefaultSupportSpec } from '../../../data/default-support-bundles';
import { WorldGraph } from '../../../engine/graph';
import type { UnifiedActionTemplate } from '../../../types/unifiedAction';
import type { GameState } from '../../../types/gameState';
import type { EncounterNotification } from '../../../types/encounterVisibility';
import type { ActiveEncounterDisplay } from '../encounterNotificationRuntime';

vi.mock('../../../services/narration/useNarration', () => ({
  useNarration: () => ({
    enabled: false,
    status: 'idle' as const,
    backendType: null,
    loadProgress: 0,
    error: null,
    isSpeaking: false,
    isLoading: false,
    isAvailable: false,
    init: vi.fn(),
    initWorker: vi.fn(),
    speak: vi.fn(),
    speakSections: vi.fn(),
    stop: vi.fn(),
    narrateChronicle: vi.fn(),
  }),
}));

const mockModel: EncounterStageModel = {
  header: {
    title: 'Gate Duty',
    subtitle: 'A test of authority',
    locationLabel: 'South Gate',
    threatLabel: 'moderate',
    threadTier: 'strong',
  },
  illustration: {
    src: '/concept-art/encounters/gate-duty.jpg',
    alt: 'A checkpoint at dusk',
    caption: 'The Checkpoint at Dusk',
  },
  scene: {
    situationProse: 'The torchlight gutters.',
    pressureProse: 'Time runs short.',
    noticeLines: [],
  },
  narrative: {
    paragraphs: [
      {
        id: 'p-0',
        segments: [{ text: 'The torchlight gutters as another caravan approaches.', emphasis: 'default' }],
      },
    ],
    references: [],
  },
  cast: [],
  factions: [],
  signals: [],
  choices: [
    {
      id: 'choice-support',
      label: 'Show mercy',
      intent: 'Let the grain through. The settlements are hungry.',
      essenceCost: 2,
      affordable: true,
      interventionType: 'supportive',
      godVoice: 'The hungry do not eat paperwork.',
      probabilityBoost: 0.2,
    },
    {
      id: 'choice-coerce',
      label: 'Seize it',
      intent: 'Hold the shipment. The truth matters more.',
      essenceCost: 4,
      affordable: true,
      interventionType: 'coercive',
      godVoice: 'Pull the thread.',
      probabilityBoost: 0.35,
    },
    {
      id: 'choice-withdraw',
      label: 'Step back',
      intent: 'Let Vasara decide alone.',
      essenceCost: 0,
      affordable: true,
      interventionType: 'withdrawn',
      probabilityBoost: 0,
    },
  ],
  falloutPreview: [],
  history: [
    { stepId: 'step-1', stepLabel: 'First Step', status: 'current' },
    { stepId: 'step-2', stepLabel: 'Second Step', status: 'future' },
  ],
  resourceSummary: { quintessence: 12 },
  resolutionReadout: {
    heading: 'Resolution Readout',
    current: {
      id: 'current:step-1',
      stepId: 'step-1',
      stepLabel: 'First Step',
      state: 'pending',
      reach: 'iron',
      reachLabel: 'Iron',
      difficulty: 45,
      difficultyLabel: '45/100',
      capability: 0.62,
      modifierTotal: 0.08,
      probability: 0.25,
      threshold: 25,
      forecastLabel: 'Perilous',
    },
    previous: [
      {
        id: 'resolved:step-0',
        stepId: 'step-0',
        stepLabel: 'Opening Clash',
        state: 'resolved',
        reach: 'heart',
        reachLabel: 'Heart',
        difficulty: 30,
        difficultyLabel: '30/100',
        capability: 0.7,
        modifierTotal: 0.1,
        probability: 0.5,
        threshold: 50,
        roll: 47,
        margin: -3,
        outcomeLabel: 'Success',
        nearMiss: true,
      },
    ],
  },
};

const defaultProps = {
  open: true,
  model: mockModel,
  threadTier: 'strong' as const,
  essence: 12,
  tick: 10,
  autoResolveTick: null as number | null,
  onIntervene: vi.fn(),
  onBoost: vi.fn(),
  onPeek: vi.fn(),
  onDisregard: vi.fn(),
  onAcknowledgeAftermath: vi.fn(),
  onAftermathReaction: vi.fn(),
};

describe('EncounterVeil', () => {
  it('renders when open is true', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('does not render when open is false', () => {
    render(<EncounterVeil {...defaultProps} open={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('displays encounter title', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.getByText('Gate Duty')).toBeInTheDocument();
  });

  it('displays narrative prose', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.getByText(/torchlight gutters/)).toBeInTheDocument();
  });

  it('displays all choice intents', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.getByText(/Let the grain through/)).toBeInTheDocument();
    expect(screen.getByText(/Hold the shipment/)).toBeInTheDocument();
    expect(screen.getByText(/Let Vasara decide/)).toBeInTheDocument();
  });

  it('falls back to onDisregard on Escape when the host wires no minimise', () => {
    render(<EncounterVeil {...defaultProps} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(defaultProps.onDisregard).toHaveBeenCalled();
  });

  // THR-1816 — a sheet opened over the veil takes the first Escape; the veil
  // stays, and the second Escape reaches it (Law 23 / Law 50).
  it('leaves the veil open when Escape closes a modal stacked above it', () => {
    const onMinimize = vi.fn();
    function Host() {
      const [sheetOpen, setSheetOpen] = useState(true);
      return (
        <>
          <EncounterVeil {...defaultProps} onMinimize={onMinimize} />
          <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} zIndex={MODAL_Z_ABOVE_INTERRUPT}>
            <Modal.Body>Agent sheet</Modal.Body>
          </Modal>
          <span data-testid="sheet-state">{sheetOpen ? 'open' : 'closed'}</span>
        </>
      );
    }
    render(<Host />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('sheet-state')).toHaveTextContent('closed');
    expect(onMinimize).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onMinimize).toHaveBeenCalledTimes(1);
  });

  // THR-1724 — Escape minimises the attended veil: the encounter stays pending
  // behind its badge rather than being disregarded.
  it('minimises rather than disregards on Escape when the host wires onMinimize', () => {
    const onMinimize = vi.fn();
    const onDisregard = vi.fn();
    render(<EncounterVeil {...defaultProps} onDisregard={onDisregard} onMinimize={onMinimize} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onMinimize).toHaveBeenCalledTimes(1);
    expect(onDisregard).not.toHaveBeenCalled();
  });

  /**
   * THR-1121 — the commit moved out of the footer and into the stage, and now
   * says `Play your hand, let fate answer` like every other commit in the nudge pattern. What it
   * *does* is unchanged, which is what this pins: select a choice, commit, and
   * `onIntervene` still receives that choice's id and price.
   */
  it('calls onIntervene with the selected choice when the stage commit is clicked', () => {
    const onIntervene = vi.fn();
    render(<EncounterVeil {...defaultProps} onIntervene={onIntervene} />);

    // Nothing selected: the commit is present but refuses.
    const commit = screen.getByTestId('stage-commit');
    expect(commit).toBeDisabled();
    fireEvent.click(commit);
    expect(onIntervene).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText(/Let the grain through/));
    expect(commit).toBeEnabled();
    fireEvent.click(commit);
    expect(onIntervene).toHaveBeenCalledWith('choice-support', 2);
  });

  /**
   * THR-2140 — a second click on the chosen option (often on its coloured
   * stance label) used to clear it and silently disarm Play. It now keeps the
   * selection; changing the choice is a click on another one. Play is pinned
   * to the bottom of the scroll column.
   */
  it('keeps the selection on a second click, including on the stance label, and pins Play', () => {
    const onIntervene = vi.fn();
    render(<EncounterVeil {...defaultProps} onIntervene={onIntervene} />);

    const commit = screen.getByTestId('stage-commit');
    const support = screen.getAllByTestId('veil-choice').find((r) => r.textContent?.includes('Let the grain through'))!;
    fireEvent.click(support);
    expect(commit).toBeEnabled();
    fireEvent.click(support);
    expect(commit).toBeEnabled();
    const stance = within(support).queryByTestId('choice-stance');
    if (stance) {
      fireEvent.click(stance);
      expect(commit).toBeEnabled();
    }
    fireEvent.click(commit);
    expect(onIntervene).toHaveBeenCalledWith('choice-support', 2);

    const pin = screen.getByTestId('stage-commit-pin');
    expect(pin.style.position).toBe('sticky');
    expect(pin.contains(commit)).toBe(true);
  });

  /**
   * THR-1720 — `affordable` used to be computed and never read, so a choice the
   * paying pool could not cover was committable. It now dims with its reason
   * (still readable and selectable), and the commit refuses while it is chosen.
   */
  it('dims an unaffordable choice with its reason and refuses to commit it', () => {
    const onIntervene = vi.fn();
    const model: EncounterStageModel = {
      ...mockModel,
      choices: mockModel.choices.map((c) =>
        c.id === 'choice-coerce' ? { ...c, affordable: false, payingSphere: 'life' } : c,
      ),
    };
    render(<EncounterVeil {...defaultProps} model={model} onIntervene={onIntervene} />);

    const rows = screen.getAllByTestId('veil-choice');
    const coerce = rows.find((r) => r.textContent?.includes('Hold the shipment'))!;
    const support = rows.find((r) => r.textContent?.includes('Let the grain through'))!;
    expect(coerce).toHaveAttribute('data-choice-affordable', 'false');
    expect(Number(coerce.style.opacity)).toBeLessThan(1);
    expect(within(coerce).getByTestId('choice-unaffordable-reason')).toHaveTextContent('Not enough Life essence');
    // Affordable rows are untouched.
    expect(support.style.opacity).toBe('1');
    expect(within(support).queryByTestId('choice-unaffordable-reason')).toBeNull();

    const commit = screen.getByTestId('stage-commit');
    fireEvent.click(coerce);
    expect(commit).toBeDisabled();
    fireEvent.click(commit);
    expect(onIntervene).not.toHaveBeenCalled();

    // Switching to a choice the pool covers re-enables the commit.
    fireEvent.click(support);
    expect(commit).toBeEnabled();
    fireEvent.click(commit);
    expect(onIntervene).toHaveBeenCalledWith('choice-support', 2);
  });

  /**
   * The legacy pair is gone as *labels*, not merely relocated — the director's
   * finding was about the words on screen ("the resume/intervene buttons bottom
   * right ... is a legacy UX pattern"), so absence is the assertion.
   */
  it('no longer renders the legacy Intervene / Resume pair', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.queryByText('Intervene')).toBeNull();
    expect(screen.queryByText('Resume')).toBeNull();
    // THR-1714 — choosing an option is playing your hand.
    expect(screen.getByText('Play your hand, let fate answer')).toBeInTheDocument();
  });

  /**
   * The commit is not a paid-odds purchase any more, so no stance may advertise
   * one. Falsified against the mock's own choices, which carry the boosts the
   * retired mechanic would have printed (0.2 and 0.35 ⇒ "+20%" / "+35%").
   */
  it('never prints a percentage success purchase beside a choice', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.queryByText(/\+\d+% success/)).toBeNull();
  });

  it('shows art title from illustration caption', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.getByText('The Checkpoint at Dusk')).toBeInTheDocument();
  });

  it('renders without illustration when model has none', () => {
    const noArtModel = { ...mockModel, illustration: undefined };
    render(<EncounterVeil {...defaultProps} model={noArtModel} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Gate Duty')).toBeInTheDocument();
  });

  // THR-1724 — the top-right tier whisper, its "Paused" suffix and the
  // threat line are gone: the pause is named by the time control (Law 52,
  // amended) and "threat" was a third difficulty vocabulary (Law 13).
  it('draws no thread-tier whisper, pause suffix or threat line', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.queryByText(/Strongly Threaded/i)).toBeNull();
    expect(screen.queryByText(/· Paused/)).toBeNull();
    expect(screen.queryByTestId('veil-threat-whisper')).toBeNull();
  });

  // THR-1724 — "Look away" is gone; nothing in the attended veil disregards.
  it('renders no Look away button', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.queryByRole('button', { name: /look away/i })).toBeNull();
  });

  it('displays step indicator', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.getByText(/1 of 2/)).toBeInTheDocument();
  });

  /**
   * THR-1124 — the readout is designer data, so the player must not receive it
   * even when the model carries it. Falsified against the mock's own readout,
   * which is fully populated: were the gate removed, `45/100`, `Roll 47 vs 50`
   * and two percentages would all be back on screen.
   */
  it('withholds the resolution readout from the player', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.queryByText('Resolution Readout')).toBeNull();
    expect(screen.queryByText(/Test: Iron vs 45\/100 difficulty/)).toBeNull();
    expect(screen.queryByText(/Roll 47 vs 50/)).toBeNull();
  });

  it('reaches the resolution readout in the designer view', () => {
    setNudgeDesignerView(true);
    try {
      render(<EncounterVeil {...defaultProps} />);
      expect(screen.getByText('Resolution Readout')).toBeInTheDocument();
      expect(screen.getByText(/Test: Iron vs 45\/100 difficulty/)).toBeInTheDocument();
      expect(screen.getByText(/Roll 47 vs 50/)).toBeInTheDocument();
    } finally {
      resetNudgeDesignerView();
    }
  });
});

describe('lightly threaded', () => {
  const lightProps = {
    ...defaultProps,
    threadTier: 'light' as const,
    autoResolveTick: 16,
    tick: 12,
  };

  it('displays auto-resolve timer', () => {
    render(<EncounterVeil {...lightProps} />);
    expect(screen.getByText(/auto-resolves shortly/)).toBeInTheDocument();
  });

  it('shows no Lightly Threaded label (THR-1724)', () => {
    render(<EncounterVeil {...lightProps} />);
    expect(screen.queryByText(/Lightly Threaded/i)).toBeNull();
  });

  /**
   * THR-1068: the countdown must never run backwards past its deadline.
   *
   * Measured before the fix: a notification 37 ticks overdue rendered
   * "auto-resolves in -37 ticks". The engine now retires these records at their
   * deadline, so an overdue veil is unreachable in a live run — the clamp is
   * belt-and-braces on a surface that must not render a lie whenever its
   * upstream slips.
   */
  it('reads "auto-resolving now" at the deadline rather than "in 0 ticks"', () => {
    render(<EncounterVeil {...lightProps} tick={16} />);
    expect(screen.getByText(/auto-resolving now/)).toBeInTheDocument();
    expect(screen.queryByText(/auto-resolves /)).not.toBeInTheDocument();
  });

  it('clamps past the deadline instead of counting negative', () => {
    render(<EncounterVeil {...lightProps} tick={53} />);
    expect(screen.getByText(/auto-resolving now/)).toBeInTheDocument();
    expect(screen.queryByText(/-37/)).not.toBeInTheDocument();
  });

  it('words the nearest band rather than counting the last tick', () => {
    render(<EncounterVeil {...lightProps} tick={15} />);
    expect(screen.getByText(/auto-resolves in a moment/)).toBeInTheDocument();
  });

  /**
   * THR-1070: the strip was the last surface rendering a raw tick numeral, and
   * every routine review URL misses it — it needs `threadTier === 'light'` AND
   * a non-null `autoResolveTick`, which the `?spawn=` route never produces.
   * So the guard is a sweep of the whole live range rather than a spot check:
   * `RETINUE_VIGNETTE_TIMEOUT` is 8, so 0–8 is every state a player can reach.
   */
  it('renders no numeral anywhere in the strip across the full 0–8 tick range', () => {
    const deadline = 16;
    for (let remaining = 0; remaining <= 8; remaining++) {
      const { unmount } = render(
        <EncounterVeil {...lightProps} autoResolveTick={deadline} tick={deadline - remaining} />,
      );
      // The veil portals into document.body, so query via `screen`, not the
      // render container — the container is empty for a portalled tree.
      const label = screen.getByText(/auto-resolv/);
      expect(label.textContent).not.toMatch(/\d/);
      unmount();
    }
  });

  /**
   * THR-1070 browser-verify substitution (impediment #546 — `preview_start` is
   * refused in unattended runs, so the contractual 1920×1080 capture has no
   * reachable route this pass). #546's scope test allows a jsdom substitution
   * for a change that does not move layout, and pins that claim here rather
   * than asserting it in a commit message:
   *
   * The strip is `[flex:1 bar][gap][nowrap label]`, so the label's width is the
   * only thing that can move — and the widest wording the new scale can produce
   * ("auto-resolves before long") is one character wider than the widest the
   * numeral could ("auto-resolves in 8 ticks"). A one-character delta in a
   * `nowrap` label inside a self-sizing flex row cannot wrap, overflow, or
   * breach the viewport contract.
   */
  it('keeps the strip composition and nowrap label the numeral wording had', () => {
    render(<EncounterVeil {...lightProps} tick={10} />);
    const label = screen.getByText(/auto-resolves before long/);
    expect(label).toHaveStyle({ whiteSpace: 'nowrap' });

    const widestNew = 'auto-resolves before long'.length;
    const widestOld = 'auto-resolves in 8 ticks'.length;
    expect(Math.abs(widestNew - widestOld)).toBeLessThanOrEqual(1);

    // The timer bar still shares the row — the label did not displace it.
    const strip = label.parentElement!;
    expect(strip.children).toHaveLength(2);
  });
});

describe('watched tier', () => {
  const watchedProps = {
    ...defaultProps,
    threadTier: 'watched' as const,
  };

  it('shows peek gate initially', () => {
    render(<EncounterVeil {...watchedProps} />);
    expect(screen.getByText(/Peer Through the Thread/)).toBeInTheDocument();
  });

  it('calls onPeek when peek button is clicked', () => {
    const onPeek = vi.fn();
    render(<EncounterVeil {...watchedProps} onPeek={onPeek} />);
    fireEvent.click(screen.getByText(/Peer Through the Thread/));
    expect(onPeek).toHaveBeenCalled();
  });

  it('shows Watched label', () => {
    render(<EncounterVeil {...watchedProps} />);
    expect(screen.getByText(/Watched/)).toBeInTheDocument();
  });

  it('Law 46: every boost pip carries a >=24px hit area around its 12px dot', () => {
    render(<EncounterVeil {...watchedProps} />);
    fireEvent.click(screen.getByText(/Peer Through the Thread/));
    const pips = screen.getAllByRole('button', { name: /^Boost \d$/ });
    expect(pips).toHaveLength(5);
    for (const pip of pips) {
      // jsdom does not lay out, so the assertion is on the declared size —
      // which is what the fix changed. The composed rect is verified in the
      // browser pass (`getBoundingClientRect` on the shipped build).
      expect(pip.style.width).toBe('24px');
      expect(pip.style.height).toBe('24px');
      // The dot itself stayed small: padding grew, the visual did not.
      const dot = pip.querySelector('span');
      expect(dot?.style.width).toBe('12px');
    }
  });
});

// ── Law 44 — prefers-reduced-motion ────────────────────────────────

describe('reduced motion (Law 44)', () => {
  /**
   * jsdom has no `matchMedia`, so each arm installs one. The veil reads the
   * query through `usePrefersReducedMotion`, which is what makes an
   * inline-styled surface able to honour a media query at all.
   */
  const stubMatchMedia = (matches: boolean) => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? matches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  };

  afterEach(() => vi.unstubAllGlobals());

  /** The art layer is the element carrying the 8s zoom Law 44 names. */
  const artLayer = (container: HTMLElement | Document) =>
    (container as Document).querySelector<HTMLElement>(
      '[style*="gate-duty.jpg"]',
    ) ?? document.body.querySelector<HTMLElement>('[style*="gate-duty.jpg"]');

  it('keeps the ceremonial stagger and the slow zoom at full motion', () => {
    stubMatchMedia(false);
    render(<EncounterVeil {...defaultProps} />);
    const art = artLayer(document);
    expect(art).not.toBeNull();
    expect(art!.style.transition).toContain('transform 8s');
    expect(art!.style.transform).not.toBe('');
  });

  it('collapses the slow zoom to an --anim-fast fade under reduced motion', () => {
    stubMatchMedia(true);
    render(<EncounterVeil {...defaultProps} />);
    const art = artLayer(document);
    expect(art).not.toBeNull();
    expect(art!.style.transition).not.toContain('8s');
    expect(art!.style.transition).toContain('0.15s');
    // Law 44's second clause: the art still arrives, it just does not zoom.
    expect(art!.style.transform).toBe('');
  });

  it('still renders every beat under reduced motion — no information lost to a dropped stagger', () => {
    stubMatchMedia(true);
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Gate Duty')).toBeInTheDocument();
  });
});

describe('aftermath mode', () => {
  const aftermathModel: EncounterStageModel = {
    ...mockModel,
    aftermath: {
      title: 'Aftermath',
      overview: 'The grain passes through. Vasara watches the caravan disappear.',
      actorMoments: [
        {
          id: 'actor-1',
          actorName: 'Vasara',
          summaryLines: ['Gained a reputation for pragmatism.'],
        },
      ],
      changes: [
        {
          id: 'change-1',
          kind: 'reputation',
          title: "The Merchant's Debt",
          detail: 'The merchant remembers a kindness.',
          polarity: 'gain',
        },
      ],
    },
  };

  // THR-1856 — Escape on an aftermath is an acknowledgement, never a
  // disregard: the disregard path resolved only the record on screen, and a
  // sibling step notification reopened the same ending behind a black fade.
  it('acknowledges rather than disregards on Escape, even with a minimise wired', () => {
    const onDisregard = vi.fn();
    const onMinimize = vi.fn();
    const onAcknowledgeAftermath = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={aftermathModel}
        onDisregard={onDisregard}
        onMinimize={onMinimize}
        onAcknowledgeAftermath={onAcknowledgeAftermath}
      />,
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onAcknowledgeAftermath).toHaveBeenCalledTimes(1);
    expect(onDisregard).not.toHaveBeenCalled();
    expect(onMinimize).not.toHaveBeenCalled();
  });

  // THR-1856 — the reaction choice and the exit share one block pinned to the
  // bottom of the scroll column, so neither can sit below the fold.
  it('pins the reactions and the exit in one sticky block', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={{
          ...aftermathModel,
          aftermath: {
            ...aftermathModel.aftermath!,
            reactionPrompt: 'What does this leave behind?',
            reactions: [
              { id: 'r1', label: 'A debt' },
              { id: 'r2', label: 'A grudge' },
            ],
          },
        }}
      />,
    );
    const pinned = screen.getByTestId('aftermath-pinned-exit');
    expect(pinned.style.position).toBe('sticky');
    expect(pinned.style.bottom).toBe('0px');
    expect(within(pinned).getByText('Continue')).toBeInTheDocument();
    expect(within(pinned).getByText('A debt')).toBeInTheDocument();
    expect(within(pinned).getByText('A grudge')).toBeInTheDocument();
  });

  // THR-1856 — a wheel over the art or the void beside the column scrolls it.
  it('forwards a wheel outside the content column to the column', () => {
    render(<EncounterVeil {...defaultProps} model={aftermathModel} />);
    const column = screen.getByTestId('aftermath-content-column');
    fireEvent.wheel(screen.getByRole('dialog'), { deltaY: 120 });
    expect(column.scrollTop).toBe(120);
    // Inside the column the browser scrolls natively; nothing is added twice.
    fireEvent.wheel(screen.getByText('Continue'), { deltaY: 120 });
    expect(column.scrollTop).toBe(120);
  });

  // ── Encounter identity chrome (THR-1003) ─────────────────────────
  //
  // The ending is the last page of one encounter, so it must say which
  // encounter, whose, and how far the flow got. Before this, the aftermath
  // carried a bare "resolved" dot row and nothing else — a screen with no
  // stated relationship to the steps the player had just played.

  const identityModel: EncounterStageModel = {
    ...aftermathModel,
    header: {
      ...mockModel.header,
      agentName: 'Vasara Enkhet',
      focalActorId: 'agent-vasara',
      reachLabel: 'Iron',
    },
    history: [
      { stepId: 'step-1', stepLabel: 'First Step', status: 'resolved', outcome: 'success', outcomeWord: 'held' },
      { stepId: 'step-2', stepLabel: 'Second Step', status: 'resolved', outcome: 'failure', outcomeWord: 'slipped' },
    ],
  };

  it('names the encounter on the aftermath screen', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    expect(screen.getByTestId('aftermath-encounter-title')).toHaveTextContent('Gate Duty');
  });

  it('carries the agent context strip into the aftermath', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    const strip = screen.getByTestId('aftermath-context-strip');
    expect(strip).toHaveTextContent('Vasara Enkhet');
    expect(strip).toHaveTextContent('Iron');
    expect(strip).toHaveTextContent('South Gate');
  });

  it('shows the step flow as complete rather than as a bare "resolved" tag', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    expect(screen.getByText('all 2 resolved')).toBeInTheDocument();
    // Each step keeps its own outcome reading — the flow, not a summary badge.
    expect(screen.getByRole('button', { name: 'Step 1 — held' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step 2 — slipped' })).toBeInTheDocument();
  });

  it('reports the true count when the encounter ended before its last step', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={{
          ...identityModel,
          history: [
            { stepId: 'step-1', stepLabel: 'First Step', status: 'resolved', outcome: 'success', outcomeWord: 'held' },
            { stepId: 'step-2', stepLabel: 'Second Step', status: 'future' },
          ],
        }}
      />,
    );
    expect(screen.getByText('1 of 2 resolved')).toBeInTheDocument();
  });

  // ── Replay from the ending (THR-1136 §2) ─────────────────────────
  //
  // THR-1003 left these dots inert because the aftermath rendered no replay
  // view, and a control that does nothing is worse than no control. The
  // director overruled the premise — "all 2 resolved" while the resolved steps
  // cannot be opened is a dead end — so the fix gives them the view they were
  // missing rather than restoring the inertness.

  it('opens a resolved step from the aftermath navigator', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    const dot = screen.getByRole('button', { name: 'Step 1 — held' });
    expect(dot).toBeEnabled();

    fireEvent.click(dot);
    expect(screen.getByTestId('aftermath-step-replay')).toBeInTheDocument();
    // The ending's own body is out of the way while the past is on screen.
    expect(screen.queryByTestId('aftermath-section-label')).not.toBeInTheDocument();
  });

  it('keeps the encounter identity chrome visible during a replay', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    fireEvent.click(screen.getByRole('button', { name: 'Step 2 — slipped' }));

    // Only the ending is swapped out — the player never loses which encounter
    // and whose story they are reading.
    expect(screen.getByTestId('aftermath-encounter-title')).toHaveTextContent('Gate Duty');
    expect(screen.getByTestId('aftermath-context-strip')).toHaveTextContent('Vasara Enkhet');
    expect(screen.getByText('all 2 resolved')).toBeInTheDocument();
  });

  it('returns from a replay to the ending, not out of the encounter', () => {
    const onAcknowledge = vi.fn();
    render(
      <EncounterVeil {...defaultProps} model={identityModel} onAcknowledgeAftermath={onAcknowledge} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Step 1 — held' }));
    // The exit is deliberately absent mid-replay: two return-shaped controls
    // with different destinations on one screen is the Law 21 failure.
    expect(screen.queryByText('Continue')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /return/i }));
    expect(screen.getByTestId('aftermath-section-label')).toBeInTheDocument();
    expect(onAcknowledge).not.toHaveBeenCalled();
  });

  it('leaves an unresolved step shut — there is no past to replay', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={{
          ...identityModel,
          history: [
            { stepId: 'step-1', stepLabel: 'First Step', status: 'resolved', outcome: 'success', outcomeWord: 'held' },
            { stepId: 'step-2', stepLabel: 'Second Step', status: 'future' },
          ],
        }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Step 1 — held' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Step 2' })).toBeDisabled();
  });

  // ── The re-read says its own name (THR-1152) ─────────────────────
  //
  // THR-1136 §2 shipped the mechanism above and no affordance with it: the
  // entire control was a 7px dot beside the italic word "resolved". The
  // director played the single-step Bridge aftermath — one dot — and reported
  // the capability absent. These pin the words, because the words are the fix.

  const singleStepModel: EncounterStageModel = {
    ...identityModel,
    history: [
      { stepId: 'step-1', stepLabel: 'First Step', status: 'resolved', outcome: 'success', outcomeWord: 'held' },
    ],
  };

  it('names the re-read in words on a multi-step ending', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    const invitation = screen.getByTestId('step-replay-invitation');
    expect(invitation).toHaveTextContent('re-read the steps');
    // A button, so it is keyboard-reachable and announced as actionable —
    // which the bare dot never was in words.
    expect(invitation.tagName).toBe('BUTTON');
    expect(invitation).toBeEnabled();
  });

  it('offers the re-read on a single-step ending — the shape the director played', () => {
    render(<EncounterVeil {...defaultProps} model={singleStepModel} />);
    // One dot and the word "resolved" is exactly the surface that read as
    // having no control at all.
    expect(screen.getByText('resolved')).toBeInTheDocument();
    expect(screen.getByTestId('step-replay-invitation')).toHaveTextContent('re-read this step');
  });

  it('opens the replay from the named control, not only from the dot', () => {
    render(<EncounterVeil {...defaultProps} model={singleStepModel} />);
    fireEvent.click(screen.getByTestId('step-replay-invitation'));
    expect(screen.getByTestId('aftermath-step-replay')).toBeInTheDocument();
  });

  it('opens the earliest resolved step when several are available', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    fireEvent.click(screen.getByTestId('step-replay-invitation'));
    // Step 1, not step 2 — the flow is re-read from its beginning.
    expect(screen.getByTestId('aftermath-step-replay')).toHaveTextContent('First Step');
  });

  it('withdraws the invitation while a replay is open', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    fireEvent.click(screen.getByTestId('step-replay-invitation'));
    // `StepReplayView` owns the one return-shaped control on screen; a second
    // entrance beside it is the Law 21 failure the aftermath exit avoids.
    expect(screen.queryByTestId('step-replay-invitation')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /return/i }));
    expect(screen.getByTestId('step-replay-invitation')).toBeInTheDocument();
  });

  it('draws no invitation when nothing has resolved', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={{
          ...identityModel,
          history: [
            { stepId: 'step-1', stepLabel: 'First Step', status: 'future' },
            { stepId: 'step-2', stepLabel: 'Second Step', status: 'future' },
          ],
        }}
      />,
    );
    // THR-1003's rule survives the fix: a control that cannot act is not drawn.
    expect(screen.queryByTestId('step-replay-invitation')).not.toBeInTheDocument();
  });

  // ── Corner chrome removal (THR-1136 §1) ──────────────────────────

  it('drops the top-right tier label from the ending', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    // The thread-tier word is process chrome, and `· Aftermath` duplicated the
    // section marker the content column already opens with (THR-1003).
    expect(screen.queryByText(/Strongly Threaded/)).not.toBeInTheDocument();
    expect(screen.queryByText(/· Aftermath/)).not.toBeInTheDocument();
    // Falsifier: the marker the corner label duplicated is still there, so a
    // pass cannot mean the aftermath simply failed to render.
    expect(screen.getByTestId('aftermath-section-label')).toHaveTextContent('Aftermath');
  });

  it('keeps the aftermath section marker distinct from the encounter title', () => {
    render(<EncounterVeil {...defaultProps} model={identityModel} />);
    expect(screen.getByTestId('aftermath-section-label')).toHaveTextContent('Aftermath');
    expect(screen.getByTestId('aftermath-encounter-title')).not.toHaveTextContent('Aftermath');
  });

  it('displays aftermath overview prose', () => {
    render(<EncounterVeil {...defaultProps} model={aftermathModel} />);
    expect(screen.getByText(/grain passes through/)).toBeInTheDocument();
  });

  it('displays actor moments', () => {
    render(<EncounterVeil {...defaultProps} model={aftermathModel} />);
    expect(screen.getByText('Vasara')).toBeInTheDocument();
    expect(screen.getByText(/reputation for pragmatism/)).toBeInTheDocument();
  });

  it('displays aftermath changes', () => {
    render(<EncounterVeil {...defaultProps} model={aftermathModel} />);
    expect(screen.getByText("The Merchant's Debt")).toBeInTheDocument();
  });

  it('shows the Continue button (THR-1895: was "Return to the world")', () => {
    render(<EncounterVeil {...defaultProps} model={aftermathModel} />);
    expect(screen.getByText('Continue')).toBeInTheDocument();
  });

  it('calls onAcknowledgeAftermath when return button is clicked', () => {
    const onAcknowledge = vi.fn();
    render(<EncounterVeil {...defaultProps} model={aftermathModel} onAcknowledgeAftermath={onAcknowledge} />);
    fireEvent.click(screen.getByText('Continue'));
    expect(onAcknowledge).toHaveBeenCalled();
  });

  // ── Consequence chips (THR-971) ──────────────────────────────────
  //
  // The mockup's ending: what you got, what it cost, what it planted.

  const chipModel: EncounterStageModel = {
    ...aftermathModel,
    aftermath: {
      ...aftermathModel.aftermath!,
      consequences: [
        {
          id: 'c-prize',
          kind: 'prize',
          kindLabel: 'PRIZE',
          category: 'boon',
          categoryLabel: 'BOON',
          categoryTooltipId: 'ui.consequence.boon',
          sentence: { id: 'c-prize', segments: [{ text: 'A wrapped parcel changed hands.' }] },
          sentenceText: 'A wrapped parcel changed hands.',
          compact: false,
          tone: 'gain',
        },
        {
          id: 'c-seed',
          kind: 'seed',
          kindLabel: 'SEED',
          category: 'path',
          categoryLabel: 'PATH',
          categoryTooltipId: 'ui.consequence.path',
          sentence: {
            id: 'c-seed',
            segments: [
              { text: 'A promise made by ' },
              { text: 'Vasara', referenceId: 'cast:vasara', emphasis: 'strong', entityId: 'actor-1' },
              { text: ' falls due at the full moon.' },
            ],
          },
          sentenceText: 'A promise made by Vasara falls due at the full moon.',
          compact: false,
          tone: 'seed',
        },
      ],
    },
  };

  it('renders a chip per consequence, tagged with its story category (THR-1082)', () => {
    render(<EncounterVeil {...defaultProps} model={chipModel} />);
    expect(screen.getByTestId('aftermath-consequences')).toBeInTheDocument();
    // The wire kind still keys the testid — it is the engine's word for what
    // changed, and the plan keeps it rather than sweeping every fixture.
    expect(screen.getByTestId('consequence-chip-prize')).toBeInTheDocument();
    expect(screen.getByTestId('consequence-chip-seed')).toBeInTheDocument();
    // What the *player* reads is the story category. PRIZE/SEED were mechanical
    // buckets; BOON/PATH say what the change meant to the character. Scoped to
    // the chip because the first-contact legend names all four words too.
    expect(within(screen.getByTestId('consequence-chip-prize')).getByText('BOON')).toBeInTheDocument();
    expect(within(screen.getByTestId('consequence-chip-seed')).getByText('PATH')).toBeInTheDocument();
    expect(screen.queryByText('PRIZE')).not.toBeInTheDocument();
    expect(screen.queryByText('SEED')).not.toBeInTheDocument();
  });

  // ── The granted attachment is reachable (THR-1120) ────────────────
  //
  // Christian's THR-974 verdict: *"I am seeing no links to any reward or
  // penalty attachments anywhere."* A chip whose whole point is that something
  // real was granted must let the player reach that thing (Law 21).
  //
  // These assert the *surface as composed*, which is what the UI-pillar gate
  // asks for: that the chip draws a real control, that activating it hands the
  // host the template id and the kind that routes it, and — the half that keeps
  // the affordance honest — that a chip granting nothing draws no control at all.

  const grantChipModel: EncounterStageModel = {
    ...aftermathModel,
    aftermath: {
      ...aftermathModel.aftermath!,
      consequences: [
        {
          id: 'c-grant',
          kind: 'wound',
          kindLabel: 'WOUND',
          category: 'scar',
          categoryLabel: 'SCAR',
          categoryTooltipId: 'ui.consequence.scar',
          sentence: {
            id: 'c-grant',
            segments: [
              { text: 'They come off the bridge ' },
              {
                text: 'wounded',
                emphasis: 'accent',
                entityId: 'trait.condition.wounded',
                entityKind: 'attachment',
              },
              { text: ', and the leg will have opinions about stairs.' },
            ],
          },
          sentenceText: 'They come off the bridge wounded, and the leg will have opinions about stairs.',
          compact: false,
          tone: 'loss',
        },
      ],
    },
  };

  it('draws a real control on the granted attachment, and hands the host its template id', () => {
    const onSelectEntity = vi.fn();
    render(
      <EncounterVeil {...defaultProps} model={grantChipModel} onSelectEntity={onSelectEntity} />,
    );

    // getByRole('button') is load-bearing: a `role="link"` span would not match,
    // so this also pins the un-nested rendering a chip is supposed to take.
    const link = within(screen.getByTestId('consequence-chip-wound'))
      .getByRole('button', { name: 'wounded' });
    fireEvent.click(link);

    expect(onSelectEntity).toHaveBeenCalledWith('trait.condition.wounded', 'attachment');
  });

  // THR-2095 — the reported ending, as composed: Hesper won the step and the draw
  // dealt Cracked Ribs. It used to read BOON · CRACKED RIBS ▲ "Hesper gained Cracked
  // Ribs." It must read SCAR with a falling mark and say why.
  it('a harmful reward on a won step renders under SCAR with ▼ and a cause line, never BOON', () => {
    const consequences = buildAftermathConsequences({
      changes: [{
        id: 'a1:step:0:item:Cracked Ribs',
        kind: 'item',
        title: 'The scene cost something tangible',
        detail: 'Hesper came away marked by Cracked Ribs.',
        polarity: 'gain',
        direction: 'gain',
        stateNoun: { text: 'Cracked Ribs', visualKind: 'artifact', visualName: 'Cracked Ribs' },
        harmful: true,
        causeClause: 'Not cleanly: a blow landed in the struggle',
      }],
      reactions: [],
      enrich: (text: string) => text,
      link: (id: string, text: string) => ({ id, segments: [{ text }] }),
    });
    const model: EncounterStageModel = {
      ...aftermathModel,
      aftermath: { ...aftermathModel.aftermath!, consequences },
    };
    render(<EncounterVeil {...defaultProps} model={model} />);

    const chip = within(screen.getByTestId('consequence-chip-wound'));
    expect(chip.getByText('SCAR')).toBeInTheDocument();
    expect(chip.queryByText('BOON')).not.toBeInTheDocument();
    expect(chip.getByTestId('delta-cluster')).toHaveAttribute('data-direction', 'loss');
    expect(chip.getByText(/Not cleanly: a blow landed in the struggle/)).toBeInTheDocument();
    expect(screen.queryByTestId('consequence-chip-prize')).not.toBeInTheDocument();
  });

  it('leaves the grant as plain text when the host cannot open one', () => {
    // Fail-open, the rule NarrativeSegments already states for every kind: a
    // dead affordance that looks live is worse than no affordance.
    render(<EncounterVeil {...defaultProps} model={grantChipModel} onSelectEntity={undefined} />);

    const chip = within(screen.getByTestId('consequence-chip-wound'));
    expect(chip.queryByRole('button', { name: 'wounded' })).not.toBeInTheDocument();
    expect(chip.getByText('wounded')).toBeInTheDocument();
  });

  // ── THR-1122 — the hover tier on the chip's concept words ──────────────
  //
  // Law 17 holds on the surface *as composed*. The noun (`SCAR · WOUNDED`) is
  // the chip's most concentrated concept word and had neither tooltip nor link,
  // because the sentence-decoration path only ever reached words inside prose.

  const nounTooltipModel: EncounterStageModel = {
    ...grantChipModel,
    aftermath: {
      ...grantChipModel.aftermath!,
      consequences: [
        {
          ...grantChipModel.aftermath!.consequences![0],
          nounLabel: 'WOUNDED',
          nounTooltipId: 'attachment.trait.condition.wounded',
        },
      ],
    },
  };

  it('gives the chip noun its hover tier when the registry can explain it', () => {
    vi.useFakeTimers();
    try {
      render(<EncounterVeil {...defaultProps} model={nounTooltipModel} />);

      const noun = screen.getByTestId('consequence-chip-noun-wound-seg-0');
      expect(noun).toHaveTextContent('WOUNDED');
      // Focusable, so the hover tier is reachable from the keyboard too — a
      // tooltip nobody can open is inert by another name (Laws 17/23).
      expect(noun).toHaveAttribute('tabindex', '0');

      fireEvent.pointerEnter(noun);
      act(() => { vi.advanceTimersByTime(300); });

      // The copy comes from the registry, not from inline chip copy — the whole
      // point of routing it through `resolveTooltip`.
      const tip = screen.getByRole('tooltip');
      expect(tip).toHaveTextContent('Wounded');
      expect(tip).toHaveTextContent('injuries');
    } finally {
      vi.useRealTimers();
    }
  });

  // ── THR-1153 — the click tier on the chip's noun ───────────────────────
  //
  // Law 56's second clause makes the noun the chip's *referent* — the word that
  // names the graph object the ending changed. THR-1122 gave it a tooltip and
  // stopped there, so a chip could declare `entityId` on its `stateNoun` and the
  // noun still went nowhere, while the same object clicked through from inside
  // the sentence one line below. Reaching the backing is the whole point of the
  // anchor; a noun that only explains itself is the dead chip in a smaller frame.

  const nounAnchorModel: EncounterStageModel = {
    ...grantChipModel,
    aftermath: {
      ...grantChipModel.aftermath!,
      consequences: [
        {
          ...grantChipModel.aftermath!.consequences![0],
          nounLabel: 'WOUNDED',
          nounTooltipId: 'attachment.trait.condition.wounded',
          nounEntityId: 'trait.condition.wounded',
          nounEntityKind: 'attachment',
        },
      ],
    },
  };

  it('routes the chip noun to its anchor, and hands the host the declared id and kind', () => {
    const onSelectEntity = vi.fn();
    render(
      <EncounterVeil {...defaultProps} model={nounAnchorModel} onSelectEntity={onSelectEntity} />,
    );

    // `getByRole('button')` rather than the test id: the assertion is that the
    // noun is a real control, not merely an element that exists. A `role="link"`
    // span would not match either, which also pins the un-nested rendering.
    const noun = within(screen.getByTestId('consequence-chip-wound'))
      .getByRole('button', { name: 'WOUNDED' });
    fireEvent.click(noun);

    expect(onSelectEntity).toHaveBeenCalledWith('trait.condition.wounded', 'attachment');
  });

  it('leaves the noun as text when the host cannot open the anchor', () => {
    // The fail-open half (Law 21). A host with no `onSelectEntity` cannot route
    // an attachment, so the noun must stay text — a dead affordance that looks
    // live is worse than no affordance. It keeps its hover tier regardless.
    render(
      <EncounterVeil {...defaultProps} model={nounAnchorModel} onSelectEntity={undefined} />,
    );

    const chip = within(screen.getByTestId('consequence-chip-wound'));
    expect(chip.queryByRole('button', { name: 'WOUNDED' })).not.toBeInTheDocument();
    expect(screen.getByTestId('consequence-chip-noun-wound-seg-0')).toHaveTextContent('WOUNDED');
  });

  // ── THR-1130 — the noun must reach the *debtor*, not the creditor ──────
  //
  // The surface half of the `$target` sentinel. THR-1153 (above) proved a
  // declared anchor becomes a control; this proves the anchor the author now
  // declares resolves to the right *person*. `favor_creation` writes
  // `owes_favor` with debtor = target, creditor = actor, so The Grateful Kin's
  // chip is a sentence about the innkeeper — and it shipped anchored to
  // `$actor`, which routes the click to the traveler reading the chip. Christian,
  // playing it 2026-08-17: *"the bond… the roof they are owed: again this simply
  // doesn't communicate what game state has changed."*
  //
  // A unit test on `resolveAnchorDeclaration` alone would not have caught the
  // shipped defect, because the wrong sentinel resolves perfectly well. What
  // makes this evidence is the assertion on *which id* reaches the host.

  const debtorAnchorModel: EncounterStageModel = {
    ...grantChipModel,
    aftermath: {
      ...grantChipModel.aftermath!,
      consequences: [
        {
          ...grantChipModel.aftermath!.consequences![0],
          nounLabel: 'A FAVOUR OWED',
          // What `resolveAnchorDeclaration` produced from `$target` — the
          // adapter resolves the sentinel before the model reaches the veil.
          nounEntityId: 'agent_innkeeper',
          nounEntityKind: 'agent',
        },
      ],
    },
  };

  it('routes the chip noun to the debtor the ending wrote, not the acting agent', () => {
    // An `agent` anchor routes through `onSelectAgent` (the agent drawer), not
    // `onSelectEntity` — see `EncounterVeil`'s `openEntity`, where only the
    // attachment kinds take the entity path.
    const onSelectAgent = vi.fn();
    render(
      <EncounterVeil {...defaultProps} model={debtorAnchorModel} onSelectAgent={onSelectAgent} />,
    );

    const noun = within(screen.getByTestId('consequence-chip-wound'))
      .getByRole('button', { name: 'A FAVOUR OWED' });
    fireEvent.click(noun);

    expect(onSelectAgent).toHaveBeenCalledWith('agent_innkeeper');
    // The assertion that would have failed on the shipped content: the acting
    // agent is the *other* end of this edge and must never be what the noun opens.
    expect(onSelectAgent).not.toHaveBeenCalledWith('agent_traveler');
  });

  it('draws no control on a noun that declares no anchor', () => {
    // The falsification case for the whole change: strip `nounEntityId` and the
    // control must disappear. Without this, the test above would pass just as
    // well on a noun that had been made unconditionally clickable — which would
    // put a link on the 29 chips whose referent is still scene fiction.
    const noAnchor: EncounterStageModel = {
      ...nounAnchorModel,
      aftermath: {
        ...nounAnchorModel.aftermath!,
        consequences: [
          {
            ...nounAnchorModel.aftermath!.consequences![0],
            nounEntityId: undefined,
            nounEntityKind: undefined,
          },
        ],
      },
    };
    render(<EncounterVeil {...defaultProps} model={noAnchor} onSelectEntity={vi.fn()} />);

    const chip = within(screen.getByTestId('consequence-chip-wound'));
    expect(chip.queryByRole('button', { name: 'WOUNDED' })).not.toBeInTheDocument();
    // Still explained, still reachable by keyboard — only the navigation is absent.
    expect(screen.getByTestId('consequence-chip-noun-wound-seg-0'))
      .toHaveAttribute('tabindex', '0');
  });

  // THR-1164 — the surface half of the sentinel route. Nineteen shipped chips
  // name "The Dawn", and a faction node is minted per world, so what the author
  // wrote was `$faction:holy_order_dawn` and what must arrive here is the node
  // id this world resolved it to. The assertion is deliberately that the raw
  // sentinel never reaches the host: handing `openEntity` a `$`-prefixed string
  // would open nothing while looking exactly like a working link (Law 21).
  it('opens the faction sheet for a resolved faction noun, never the sentinel', () => {
    const factionNoun: EncounterStageModel = {
      ...grantChipModel,
      aftermath: {
        ...grantChipModel.aftermath!,
        consequences: [
          {
            ...grantChipModel.aftermath!.consequences![0],
            nounLabel: 'THE DAWN',
            nounTooltipId: undefined,
            // What `resolveAnchorDeclaration` produced from '$faction:holy_order_dawn'.
            nounEntityId: 'actor.faction.dawn.7',
            nounEntityKind: 'faction',
          },
        ],
      },
    };
    const onSelectEntity = vi.fn();
    render(
      <EncounterVeil {...defaultProps} model={factionNoun} onSelectEntity={onSelectEntity} />,
    );

    const noun = within(screen.getByTestId('consequence-chip-wound'))
      .getByRole('button', { name: 'THE DAWN' });
    fireEvent.click(noun);

    expect(onSelectEntity).toHaveBeenCalledWith('actor.faction.dawn.7', 'faction');
    const [[handedId]] = onSelectEntity.mock.calls;
    expect(handedId).not.toMatch(/^\$/);
  });

  // ── THR-1275 — the noun must reach the *possession*, not the holder ────
  //
  // The surface half of the `$artifact` sentinel. `spawn_artifact` keys its node
  // `artifact_spawned_<encounterId>_<reactionId>_<i>_<tick>`, so no author could
  // write it and the only literal the gate accepts is an attachment template —
  // which an artifact is not. Every `possession` chip in the corpus was therefore
  // forced to anchor the *holder*: the brief discipline's "don't make every chip
  // about a person" enforced structurally, in the wrong direction. The package
  // critic's P1 finding on The Beast in the Granary.
  //
  // Same reason THR-1130 needed a surface arm rather than a unit test alone: the
  // wrong anchor resolves perfectly well, so what makes this evidence is *which
  // id* reaches the host.

  const possessionAnchorModel: EncounterStageModel = {
    ...grantChipModel,
    aftermath: {
      ...grantChipModel.aftermath!,
      consequences: [
        {
          ...grantChipModel.aftermath!.consequences![0],
          nounLabel: 'THE GRANARY KEY',
          nounTooltipId: undefined,
          // What `resolveAnchorDeclaration` produced from '$artifact' — the
          // adapter resolves the sentinel before the model reaches the veil.
          nounEntityId: 'artifact_spawned_the_beast_1',
          nounEntityKind: 'artifact',
        },
      ],
    },
  };

  it('opens the minted artifact for a possession noun, never the holder or the sentinel', () => {
    const onSelectEntity = vi.fn();
    const onSelectAgent = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={possessionAnchorModel}
        onSelectEntity={onSelectEntity}
        onSelectAgent={onSelectAgent}
      />,
    );

    const noun = within(screen.getByTestId('consequence-chip-wound'))
      .getByRole('button', { name: 'THE GRANARY KEY' });
    fireEvent.click(noun);

    expect(onSelectEntity).toHaveBeenCalledWith('artifact_spawned_the_beast_1', 'artifact');
    // The assertion that fails on the pre-fix shape: with no `$artifact` sentinel
    // the only anchor an author could reach for was the holder, which routes to
    // the agent drawer instead of the artifact's own sheet.
    expect(onSelectAgent).not.toHaveBeenCalled();
    const [[handedId]] = onSelectEntity.mock.calls;
    expect(handedId).not.toMatch(/^\$/);
  });

  it('leaves a possession noun as text when the sentinel resolved to nothing', () => {
    // The fail-open half (NFP #4, Law 21). An encounter that minted no artifact
    // resolves `$artifact` to `undefined`, and the chip must then render as the
    // plain text it was before it declared anything — not a control into nowhere.
    const unmintedNoun: EncounterStageModel = {
      ...possessionAnchorModel,
      aftermath: {
        ...possessionAnchorModel.aftermath!,
        consequences: [
          {
            ...possessionAnchorModel.aftermath!.consequences![0],
            nounEntityId: undefined,
            nounEntityKind: undefined,
          },
        ],
      },
    };
    render(<EncounterVeil {...defaultProps} model={unmintedNoun} onSelectEntity={vi.fn()} />);

    const chip = within(screen.getByTestId('consequence-chip-wound'));
    expect(chip.queryByRole('button', { name: 'THE GRANARY KEY' })).not.toBeInTheDocument();
    expect(screen.getByTestId('consequence-chip-noun-wound-seg-0'))
      .toHaveTextContent('THE GRANARY KEY');
  });

  it('leaves the noun plain when the registry cannot explain it', () => {
    // The falsification half. An id the registry cannot answer must render as
    // plain text — never as an underline into nothing (Law 21), and never as
    // the raw id (Law 14).
    const unresolvable: EncounterStageModel = {
      ...nounTooltipModel,
      aftermath: {
        ...nounTooltipModel.aftermath!,
        consequences: [
          {
            ...nounTooltipModel.aftermath!.consequences![0],
            nounTooltipId: 'attachment.no.such.template',
          },
        ],
      },
    };
    render(<EncounterVeil {...defaultProps} model={unresolvable} />);

    const noun = screen.getByTestId('consequence-chip-noun-wound-seg-0');
    expect(noun).toHaveTextContent('WOUNDED');
    expect(noun).not.toHaveTextContent('no.such.template');
    expect(noun).not.toHaveAttribute('tabindex');
  });

  it('draws no control on a chip that granted nothing graph-real', () => {
    // The absence half of the Done-when. The pre-existing PRIZE chip names a
    // parcel and grants no node, so it must render exactly as it always did.
    render(<EncounterVeil {...defaultProps} model={chipModel} onSelectEntity={vi.fn()} />);

    const chip = within(screen.getByTestId('consequence-chip-prize'));
    expect(chip.queryByRole('button')).not.toBeInTheDocument();
    expect(chip.getByText('A wrapped parcel changed hands.')).toBeInTheDocument();
  });

  // ── Reading order reaches the screen (THR-1136 §4) ───────────────
  //
  // Built through the real adapter rather than from a hand-written chip list:
  // every other test in this block fixes `consequences` by hand, which would
  // make an order assertion a test of the fixture. The reported defect was a
  // live ending drawing BOON/BOND/BOON/BOND, so what has to be proven is that
  // the sort survives all the way to the DOM.
  it('draws consequence chips grouped by story category, not in change-set order', () => {
    const sortedModel: EncounterStageModel = {
      ...aftermathModel,
      aftermath: {
        ...aftermathModel.aftermath!,
        consequences: buildAftermathConsequences({
          changes: [
            { id: 'p', kind: 'future_hook', title: 'p', detail: 'A road opens.', polarity: 'info' },
            { id: 'b', kind: 'item', title: 'b', detail: 'A parcel changed hands.', polarity: 'gain' },
            { id: 'n', kind: 'reputation', title: 'n', detail: 'They are spoken of.', polarity: 'gain' },
            { id: 's', kind: 'trait', title: 's', detail: 'A limp remains.', polarity: 'loss' },
          ],
          enrich: (t) => t,
          link: (id, text) => ({ id, segments: [{ text }] }),
        }),
      },
    };
    render(<EncounterVeil {...defaultProps} model={sortedModel} />);

    const drawn = screen
      .getByTestId('aftermath-consequences')
      .querySelectorAll('[data-consequence-category]');
    expect([...drawn].map((el) => el.getAttribute('data-consequence-category')))
      .toEqual(['scar', 'bond', 'boon', 'path']);
  });

  // ── The category word's own hover tier (THR-1136 §3a) ────────────
  //
  // The legend below teaches the vocabulary once and is dismissable, and Law 51
  // keeps that dismissal across sessions — so after "got it", a player facing
  // `BOON · EYE` had no way left to ask what BOON meant, on any ending, ever.
  // Law 17 holds on the surface as composed, and the chip is the surface.

  it('LAW 17: the chip category word answers for itself, independent of the legend', () => {
    vi.useFakeTimers();
    try {
      // Legend dismissed — the exact state the defect was reported from.
      localStorage.setItem(CONSEQUENCE_LEGEND_STORE_KEY, 'true');
      render(<EncounterVeil {...defaultProps} model={chipModel} />);
      expect(screen.queryByTestId('consequence-legend')).not.toBeInTheDocument();

      const category = screen.getAllByTestId(/^consequence-chip-category-/)[0];
      expect(category).toHaveAttribute('tabindex', '0');

      fireEvent.pointerEnter(category);
      act(() => { vi.advanceTimersByTime(300); });

      // Registry copy, the same entry the legend reads — one set of words.
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
      localStorage.clear();
    }
  });

  it('LAW 12: introduces the category vocabulary on first contact (THR-1082)', () => {
    render(<EncounterVeil {...defaultProps} model={chipModel} />);
    // 2026-12-17 — Christian: explanations are hovers; each row's word and triangles carry it.
    if (!SCENE_KEYS_ON_SCREEN) {
      expect(screen.queryByTestId('consequence-legend')).toBeNull();
      return;
    }
    const legend = screen.getByTestId('consequence-legend');
    expect(legend).toBeInTheDocument();
    // 2026-12-16 — the kinds this ending shows, each with its meaning; the
    // tooltip on every row's word still names the rest.
    const shown = new Set(chipModel.aftermath!.consequences!.map((c) => c.categoryLabel));
    for (const word of ['SCAR', 'BOND', 'BOON', 'PATH']) {
      if (shown.has(word)) expect(within(legend).getByText(word)).toBeInTheDocument();
      else expect(within(legend).queryByText(word)).toBeNull();
    }
  });

  it('THR-1789: the legend teaches the ▲ cluster with the three size words from DELTA_CLUSTER_WORDS', () => {
    render(<EncounterVeil {...defaultProps} model={chipModel} />);
    // 2026-12-17 — Christian: explanations are hovers; each row's word and triangles carry it.
    if (!SCENE_KEYS_ON_SCREEN) {
      expect(screen.queryByTestId('consequence-legend')).toBeNull();
      return;
    }
    const entry = within(screen.getByTestId('consequence-legend')).getByTestId('consequence-legend-delta');
    for (const count of [1, 2, 3]) {
      expect(within(entry).getByText(deltaClusterLegendWord(count))).toBeInTheDocument();
      expect(DELTA_CLUSTER_WORDS[count]).toContain(deltaClusterLegendWord(count));
    }
    expect(entry.textContent).toContain('▲▲▲');
  });

  // THR-1082 — the compact row. These assert the *surface*, not the adapter:
  // that the veil actually draws a tag and a cluster and withholds the sentence
  // for incidental drift, which is the change Christian's ruling asked for.
  const compactModel: EncounterStageModel = {
    ...aftermathModel,
    aftermath: {
      ...aftermathModel.aftermath!,
      consequences: [
        {
          id: 'c-growth',
          // `mark` is the *display* kind capability growth used to classify as —
          // the retired bucket. Kept as the fixture's wire kind precisely so
          // these assertions prove MARK no longer reaches the screen.
          kind: 'mark',
          kindLabel: 'MARK',
          category: 'boon',
          categoryLabel: 'BOON',
          categoryTooltipId: 'ui.consequence.boon',
          nounLabel: 'STONE',
          reachDomain: 'stone',
          sentence: { id: 'c-growth', segments: [{ text: "Vara's Stone grew steadily." }] },
          sentenceText: "Vara's Stone grew steadily.",
          compact: true,
          delta: { direction: 'gain', count: 2, label: 'Stone rose, a clear amount' },
          tone: 'gain',
        },
      ],
    },
  };

  it('names the changed state on the tag, so no chip says "something" (THR-1082)', () => {
    render(<EncounterVeil {...defaultProps} model={compactModel} />);
    const chip = screen.getByTestId('consequence-chip-mark');
    expect(within(chip).getByText('BOON')).toBeInTheDocument();
    expect(within(chip).getByText('STONE')).toBeInTheDocument();
  });

  it('withholds the sentence on a compact chip, keeping it in the hover tier (THR-1082)', () => {
    render(<EncounterVeil {...defaultProps} model={compactModel} />);
    // The adverb Christian called ungaugeable is off the screen...
    expect(screen.queryByText(/grew steadily/)).not.toBeInTheDocument();
    // ...but not destroyed: it rides the cluster's label, one hover away.
    const cluster = screen.getByTestId('delta-cluster');
    expect(cluster.getAttribute('aria-label')).toContain('Stone rose, a clear amount');
    expect(cluster.getAttribute('aria-label')).toContain('grew steadily');
  });

  it('draws the magnitude as marks the eye can count, never a numeral (THR-1082)', () => {
    render(<EncounterVeil {...defaultProps} model={compactModel} />);
    const cluster = screen.getByTestId('delta-cluster');
    expect(cluster).toHaveAttribute('data-count', '2');
    expect(cluster.textContent).toBe('▲▲');
    expect(cluster.textContent).not.toMatch(/\d/);
  });

  it('tiles a reach consequence with the shared reach glyph, not a guessed entity (THR-1082)', () => {
    render(<EncounterVeil {...defaultProps} model={compactModel} />);
    expect(screen.getByTestId('consequence-chip-reach-boon')).toBeInTheDocument();
  });

  it('falls back to the category shape when neither entity nor reach resolves (THR-1082, THR-2100)', () => {
    // `time` carries a display word but has no icon in REACH_TO_SPHERE — the exact
    // case that would render a glyph with an undefined sphere colour. (It replaced
    // `flesh` here when THR-1368 retired that Reach outright.)
    const unbackedReachModel: EncounterStageModel = {
      ...compactModel,
      aftermath: {
        ...compactModel.aftermath!,
        consequences: [{ ...compactModel.aftermath!.consequences![0], reachDomain: 'time' }],
      },
    };
    render(<EncounterVeil {...defaultProps} model={unbackedReachModel} />);
    expect(screen.queryByTestId('consequence-chip-reach-boon')).not.toBeInTheDocument();
    // THR-2100 (S4.3) — the carved boon shape, never a text glyph (✕ ◈ ✦ ◆).
    const tile = screen.getByTestId('consequence-chip-shape-boon');
    expect(tile.getAttribute('data-consequence-icon')).toBe('boon');
    expect(tile.querySelector('svg[data-icon="boon"]')).not.toBeNull();
    expect(tile.textContent).not.toMatch(/[✕◈✦◆]/);
  });

  // THR-2100 (S4.3, R3) — a relic gained or lost draws its painting and opens its page.
  it('a relic chip draws its painting and opens the relic page (THR-2100)', () => {
    const relicModel: EncounterStageModel = {
      ...compactModel,
      aftermath: {
        ...compactModel.aftermath!,
        consequences: [{
          ...compactModel.aftermath!.consequences![0],
          id: 'c-relic',
          kind: 'possession',
          category: 'boon',
          reachDomain: undefined,
          icon: { entityId: 'relic_1', kind: 'artifact', name: 'The Ember Blade', src: '/art/arms.jpg', routeKind: 'attachment' },
        } as never],
      },
    };
    const onSelectEntity = vi.fn();
    render(<EncounterVeil {...defaultProps} model={relicModel} onSelectEntity={onSelectEntity} />);
    const tile = screen.getByTestId('consequence-chip-relic');
    expect(tile.querySelector('img')?.getAttribute('src')).toBe('/art/arms.jpg');
    fireEvent.click(tile);
    expect(onSelectEntity).toHaveBeenCalledWith('relic_1', 'attachment');
  });

  it('the legend draws the carved category shapes, never the old glyphs (THR-2100)', () => {
    render(<EncounterVeil {...defaultProps} model={compactModel} />);
    // 2026-12-17 — Christian: explanations are hovers; each row's word and triangles carry it.
    if (!SCENE_KEYS_ON_SCREEN) {
      expect(screen.queryByTestId('consequence-legend')).toBeNull();
      return;
    }
    const legend = screen.getByTestId('consequence-legend');
    // 2026-12-16 — the legend keys the kinds this ending shows.
    const shown = new Set(compactModel.aftermath!.consequences!.map((c) => c.category));
    expect(shown.size).toBeGreaterThan(0);
    for (const shape of shown) {
      expect(legend.querySelector(`svg[data-icon="${shape}"]`), shape).not.toBeNull();
    }
    expect(legend.textContent).not.toMatch(/[✕◈✦◆]/);
  });

  it('names the planted follow-up in the seed chip', () => {
    render(<EncounterVeil {...defaultProps} model={chipModel} />);
    expect(screen.getByText(/falls due at the full moon/)).toBeInTheDocument();
  });

  it('suppresses the legacy changes block once chips render — never both', () => {
    render(<EncounterVeil {...defaultProps} model={chipModel} />);
    // Same underlying change set; the chip row replaces the old presentation.
    expect(screen.queryByText("The Merchant's Debt")).not.toBeInTheDocument();
  });

  it('still renders the legacy changes block when no chips are present', () => {
    render(<EncounterVeil {...defaultProps} model={aftermathModel} />);
    expect(screen.queryByTestId('aftermath-consequences')).not.toBeInTheDocument();
    expect(screen.getByText("The Merchant's Debt")).toBeInTheDocument();
  });

  it('makes a resolved entity inside a chip clickable', () => {
    const onSelectAgent = vi.fn();
    render(<EncounterVeil {...defaultProps} model={chipModel} onSelectAgent={onSelectAgent} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vasara' }));
    expect(onSelectAgent).toHaveBeenCalledWith('actor-1');
  });

  it('REGRESSION: a mounted veil can cross into aftermath without dropping a hook', () => {
    // The natural play path — an open encounter resolves and the same mounted
    // component re-renders in aftermath mode. `narratableProse` used to be
    // memoised *after* the aftermath early return, so this transition changed
    // the hook count and React threw "Rendered fewer hooks than expected",
    // sending the whole ending to the error boundary (THR-971).
    const { rerender } = render(<EncounterVeil {...defaultProps} model={mockModel} />);
    expect(() =>
      rerender(<EncounterVeil {...defaultProps} model={chipModel} />),
    ).not.toThrow();
    expect(screen.getByTestId('aftermath-consequences')).toBeInTheDocument();
  });

  it('FAIL-OPEN: renders an entity as plain text when no handler is wired', () => {
    render(<EncounterVeil {...defaultProps} model={chipModel} onSelectAgent={undefined} />);
    // Present as text, but never a dead link.
    expect(screen.getByText('Vasara', { selector: 'span' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vasara' })).not.toBeInTheDocument();
  });

  // ── Concept words on chips (THR-1033) ────────────────────────────
  //
  // The chip draws the "this word explains itself" underline, while the
  // explanation lives in the registry. Deciding on the *presence* of a tooltip
  // id rather than on whether it resolves is how every STANDING chip shipped
  // looking live and doing nothing — Law 21's named anti-pattern.
  describe('concept words (THR-1033)', () => {
    const conceptChipModel = (tooltipId: string): EncounterStageModel => ({
      ...aftermathModel,
      aftermath: {
        ...aftermathModel.aftermath!,
        consequences: [
          {
            id: 'c-standing',
            kind: 'standing',
            kindLabel: 'STANDING',
            category: 'bond',
            categoryLabel: 'BOND',
            categoryTooltipId: 'ui.consequence.bond',
            sentence: {
              id: 'c-standing',
              segments: [
                { text: "Vara's " },
                { text: 'standing', emphasis: 'accent', tooltipId },
                { text: ' rose sharply.' },
              ],
            },
            sentenceText: "Vara's standing rose sharply.",
            // Not compact: this fixture exists to prove the sentence's concept
            // words stay keyboard-reachable, which a compact chip has none of.
            compact: false,
            tone: 'gain',
          },
        ],
      },
    });

    it('LAW 17: a resolvable concept word is keyboard-reachable so its tooltip can open', () => {
      render(<EncounterVeil {...defaultProps} model={conceptChipModel('ui.standing')} />);
      const word = screen.getByText('standing', { selector: 'span' });
      expect(word).toHaveAttribute('tabindex', '0');
    });

    it('LAW 21: an unresolvable concept id renders as plain prose, not a dead underline', () => {
      // `ui.reputation` shipped dangling once (THR-1033); THR-1789 registered it,
      // so the dead id here is one no registry entry will ever hold.
      render(<EncounterVeil {...defaultProps} model={conceptChipModel('ui.no_such_concept')} />);
      const word = screen.getByText('standing', { selector: 'span' });
      // Not focusable, and not styled as though hovering it would explain it.
      expect(word).not.toHaveAttribute('tabindex');
      expect(word.style.borderBottom).toBe('');
    });

    it('the word itself survives either way — fail-open never drops content', () => {
      render(<EncounterVeil {...defaultProps} model={conceptChipModel('ui.no_such_concept')} />);
      expect(screen.getByText(/rose sharply/)).toBeInTheDocument();
      expect(screen.getByText('standing', { selector: 'span' })).toBeInTheDocument();
    });
  });

  // ── Chip segments render through NarrativeSegments (THR-1105) ────
  //
  // All three tiers were already pinned before this block existed, and those
  // assertions pass unchanged through the substitution — which is the evidence
  // that matters: the click tier by `getByRole('button', { name: 'Vasara' })`
  // (line ~700), which would *not* match had the chips been handed `nested`,
  // since that draws a `role="link"` span rather than a button; the hover and
  // plain tiers by the Law 17/21 cases just above. What is genuinely new is the
  // per-segment test ids the shared renderer emits, so pin only that rather
  // than restating coverage that already holds.
  describe('chip segments through the shared renderer (THR-1105)', () => {
    it('emits per-segment test ids so a chip sentence is inspectable (NFP #2)', () => {
      render(<EncounterVeil {...defaultProps} model={chipModel} />);
      const chip = screen.getByTestId('consequence-chip-seed');
      expect(within(chip).getByTestId('consequence-chip-seed-seg-0')).toBeInTheDocument();
      expect(within(chip).getByTestId('consequence-chip-seed-seg-1')).toHaveTextContent('Vasara');
      expect(within(chip).getByTestId('consequence-chip-seed-seg-2')).toBeInTheDocument();
    });

    it('emits no segment ids for a compact chip, which draws no sentence (THR-1082 held)', () => {
      render(<EncounterVeil {...defaultProps} model={compactModel} />);
      expect(screen.queryByTestId('consequence-chip-mark-seg-0')).not.toBeInTheDocument();
    });
  });

  // ── Aftermath reactions (THR-1029) ───────────────────────────────
  //
  // Director review of `encounter.slice.unsafe_bridge`: a prompt asking which
  // consequence to keep, one button under it, and no statement of what the pick
  // entails. Two defects — the authored `intent` was dropped at render (Law 1 /
  // Law 16), and a lone reaction posed as a choice (Law 25).

  const reactionModel = (
    reactions: NonNullable<EncounterStageModel['aftermath']>['reactions'],
  ): EncounterStageModel => ({
    ...aftermathModel,
    aftermath: {
      ...aftermathModel.aftermath!,
      reactionPrompt: 'Choose what to carry forward.',
      reactions,
    },
  });

  const loneReaction = [
    {
      id: 'slice.bridge.walk_on',
      label: 'Walk on',
      intent: 'The road goes on from either bank.',
    },
  ];

  const twoReactions = [
    ...loneReaction,
    {
      id: 'slice.bridge.look_back',
      label: 'Look back at the span',
      intent: 'Fix the crossing in memory before the planks are gone.',
    },
  ];

  it('renders a reaction label AND its authored intent — the sentence is not dropped', () => {
    render(<EncounterVeil {...defaultProps} model={reactionModel(loneReaction)} />);
    expect(screen.getByTestId('aftermath-reaction-label-slice.bridge.walk_on'))
      .toHaveTextContent('Walk on');
    expect(screen.getByTestId('aftermath-reaction-intent-slice.bridge.walk_on'))
      .toHaveTextContent('The road goes on from either bank.');
  });

  it('does not pose a choice when there is only one reaction (Law 25)', () => {
    render(<EncounterVeil {...defaultProps} model={reactionModel(loneReaction)} />);
    expect(screen.queryByTestId('aftermath-reaction-prompt')).not.toBeInTheDocument();
    // Asserted on the copy as well as the testid: a regression that re-rendered
    // the prompt without the hook would otherwise pass this vacuously.
    expect(screen.queryByText('Choose what to carry forward.')).not.toBeInTheDocument();
    // The control itself stays: it consumes marks and resolves the notification,
    // which the footer's plain acknowledge does not do.
    expect(screen.getByTestId('aftermath-reaction-label-slice.bridge.walk_on')).toBeInTheDocument();
  });

  it('renders the prompt once there are genuinely two paths', () => {
    render(<EncounterVeil {...defaultProps} model={reactionModel(twoReactions)} />);
    expect(screen.getByTestId('aftermath-reaction-prompt'))
      .toHaveTextContent('Choose what to carry forward.');
    expect(screen.getByTestId('aftermath-reaction-intent-slice.bridge.look_back'))
      .toHaveTextContent('Fix the crossing in memory');
  });

  it('fires the reaction handler with the chosen id', () => {
    const onAftermathReaction = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(twoReactions)}
        onAftermathReaction={onAftermathReaction}
      />,
    );
    fireEvent.click(screen.getByTestId('aftermath-reaction-label-slice.bridge.look_back'));
    expect(onAftermathReaction).toHaveBeenCalledWith('slice.bridge.look_back');
  });

  // ── THR-1477: the pick no longer closes the veil ──────────────────
  //
  // The encounter stays open after a reaction is taken so the player can open
  // the character sheet and see what the ending wrote. That makes the spent
  // choice a rendering problem: buttons that still look pickable after the
  // decision is made are exactly the Law 21 dead control this ticket removes.

  it('leaves every reaction live while no pick has been taken (THR-1477 control arm)', () => {
    const onAftermathReaction = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(twoReactions)}
        onAftermathReaction={onAftermathReaction}
      />,
    );
    // Falsifies the guard below: without this arm a rendering that disabled
    // every reaction unconditionally would pass the spent-choice assertions.
    const live = screen.getByTestId('aftermath-reaction-label-slice.bridge.look_back').closest('button')!;
    expect(live).not.toBeDisabled();
    expect(screen.queryByTestId('aftermath-reaction-taken')).not.toBeInTheDocument();
    expect(screen.getByTestId('aftermath-reaction-prompt')).toBeInTheDocument();
  });

  it('marks the taken reaction and makes the whole set inert once a pick lands (THR-1477)', () => {
    const onAftermathReaction = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(twoReactions)}
        aftermathReactionTakenId="slice.bridge.look_back"
        onAftermathReaction={onAftermathReaction}
      />,
    );

    const taken = screen.getByTestId('aftermath-reaction-taken');
    expect(taken).toHaveAttribute('aria-label', 'Look back at the span — chosen');

    // Both buttons — the taken one and the road not taken — stop being pickable.
    for (const id of ['slice.bridge.walk_on', 'slice.bridge.look_back']) {
      expect(screen.getByTestId(`aftermath-reaction-label-${id}`).closest('button')).toBeDisabled();
    }

    // And a second click cannot re-apply the reaction.
    fireEvent.click(screen.getByTestId('aftermath-reaction-label-slice.bridge.look_back'));
    expect(onAftermathReaction).not.toHaveBeenCalled();
  });

  it('drops the choice prompt once the choice is answered (THR-1477, Law 25)', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(twoReactions)}
        aftermathReactionTakenId="slice.bridge.walk_on"
      />,
    );
    expect(screen.queryByTestId('aftermath-reaction-prompt')).not.toBeInTheDocument();
    // THR-2166 — dropped from sight and from the accessibility tree, but it keeps its space.
    const spent = screen.getByTestId('aftermath-reaction-prompt-spent');
    expect(spent.style.visibility).toBe('hidden');
    expect(spent.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('status', { name: /Choose what to carry forward/ })).not.toBeInTheDocument();
  });

  it('Continue does not move when a reaction is picked: the prompt line keeps its space (THR-2166)', () => {
    // jsdom has no layout, so the box is pinned by its causes: every node above Continue
    // in the aftermath column stays mounted with the same box-affecting style.
    const boxStyle = (el: HTMLElement) =>
      [el.tagName, el.style.marginTop, el.style.marginBottom, el.style.padding, el.style.fontSize, el.style.lineHeight, el.style.display].join('|');
    const shape = () => {
      const cont = screen.getByRole('button', { name: AFTERMATH_CONTINUE_LABEL });
      const nodes: string[] = [];
      let n: Element | null = cont;
      while (n && n !== document.body) {
        let sib = n.previousElementSibling;
        while (sib) { nodes.push(boxStyle(sib as HTMLElement) + '#' + sib.childElementCount); sib = sib.previousElementSibling; }
        n = n.parentElement;
      }
      return nodes;
    };
    const { rerender } = render(<EncounterVeil {...defaultProps} model={reactionModel(twoReactions)} />);
    const before = shape();
    expect(screen.getByTestId('aftermath-reaction-prompt')).toBeInTheDocument();
    rerender(<EncounterVeil {...defaultProps} model={reactionModel(twoReactions)} aftermathReactionTakenId="slice.bridge.walk_on" />);
    expect(shape()).toEqual(before);
  });

  it('keeps "Continue" as the exit after a pick — the encounter is escapable (THR-1477)', () => {
    const onAcknowledgeAftermath = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(twoReactions)}
        aftermathReactionTakenId="slice.bridge.walk_on"
        onAcknowledgeAftermath={onAcknowledgeAftermath}
      />,
    );
    fireEvent.click(screen.getByText('Continue'));
    expect(onAcknowledgeAftermath).toHaveBeenCalled();
  });

  it('says in words when a pick did not land, and keeps the choices live (THR-1777)', () => {
    const { rerender } = render(
      <EncounterVeil {...defaultProps} model={reactionModel(twoReactions)} />,
    );
    // Control arm: no refusal, no line.
    expect(screen.queryByTestId('aftermath-reaction-error')).not.toBeInTheDocument();

    rerender(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(twoReactions)}
        aftermathReactionError="This choice could not take hold."
      />,
    );
    const line = screen.getByTestId('aftermath-reaction-error');
    expect(line).toHaveTextContent('This choice could not take hold.');
    expect(line).toHaveAttribute('role', 'status');
    expect(screen.getByTestId('aftermath-reaction-label-slice.bridge.walk_on').closest('button')).not.toBeDisabled();
  });

  it('FAIL-SOFT: a reaction with no authored intent still renders its label', () => {
    render(<EncounterVeil {...defaultProps} model={reactionModel([{ id: 'r1', label: 'Move on' }])} />);
    expect(screen.getByTestId('aftermath-reaction-label-r1')).toHaveTextContent('Move on');
    expect(screen.queryByTestId('aftermath-reaction-intent-r1')).not.toBeInTheDocument();
  });

  // ── Reaction entity links (THR-1084) ─────────────────────────────
  //
  // The defect: one modal named the same person twice — gold and clickable in
  // the SEED change-detail line, flat text in the reaction directly beneath it
  // (Laws 1, 21). Every assertion below fails on the pre-THR-1084 veil, which
  // rendered `reaction.label` as a bare string and had nowhere to put a link.
  //
  // The nested-interaction decision under test: the entity is a `role="link"`
  // span that stops propagation, so the button's own pick still fires on every
  // other pixel of the option. A nested `<button>` would be invalid HTML.

  const LINKED_LABEL = {
    id: 'reaction-r1-label',
    segments: [
      { text: 'Deepen the connection to ' },
      { text: 'Councilor Maevis Drent', entityId: 'agent-maevis', entityKind: 'agent' as const },
      { text: '.' },
    ],
  };

  const linkedReaction = [{ id: 'r1', label: 'Deepen the connection to Councilor Maevis Drent.', labelSegments: LINKED_LABEL }];

  it('renders an entity named in a reaction label as a link routed by kind', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(linkedReaction)}
        onSelectAgent={vi.fn()}
      />,
    );
    const link = screen.getByTestId('aftermath-reaction-label-r1-seg-1');
    expect(link).toHaveAttribute('role', 'link');
    expect(link).toHaveTextContent('Councilor Maevis Drent');
    // Keyboard-reachable, per Law 17/23 — a link nobody can focus is inert.
    expect(link).toHaveAttribute('tabindex', '0');
    // NOT a nested <button>: that is invalid HTML inside the reaction button.
    expect(link.tagName).toBe('SPAN');
  });

  it('opens the entity on click WITHOUT also firing the reaction pick', () => {
    const onSelectAgent = vi.fn();
    const onAftermathReaction = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(linkedReaction)}
        onSelectAgent={onSelectAgent}
        onAftermathReaction={onAftermathReaction}
      />,
    );
    fireEvent.click(screen.getByTestId('aftermath-reaction-label-r1-seg-1'));
    expect(onSelectAgent).toHaveBeenCalledWith('agent-maevis');
    // The whole point of `nested`: the pick must not fire alongside it.
    expect(onAftermathReaction).not.toHaveBeenCalled();
  });

  it('opens the entity on Enter WITHOUT also firing the reaction pick', () => {
    const onSelectAgent = vi.fn();
    const onAftermathReaction = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(linkedReaction)}
        onSelectAgent={onSelectAgent}
        onAftermathReaction={onAftermathReaction}
      />,
    );
    fireEvent.keyDown(screen.getByTestId('aftermath-reaction-label-r1-seg-1'), { key: 'Enter' });
    expect(onSelectAgent).toHaveBeenCalledWith('agent-maevis');
    expect(onAftermathReaction).not.toHaveBeenCalled();
  });

  it('KEEPS the button as the pick target — a click on non-entity prose still picks', () => {
    const onSelectAgent = vi.fn();
    const onAftermathReaction = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel(linkedReaction)}
        onSelectAgent={onSelectAgent}
        onAftermathReaction={onAftermathReaction}
      />,
    );
    fireEvent.click(screen.getByTestId('aftermath-reaction-label-r1-seg-0'));
    expect(onAftermathReaction).toHaveBeenCalledWith('r1');
    expect(onSelectAgent).not.toHaveBeenCalled();
  });

  it('FAIL-OPEN: an entity the host cannot open stays plain text, never a dead link', () => {
    // No `onSelectAgent` wired ⇒ no page to route to ⇒ no affordance drawn.
    render(<EncounterVeil {...defaultProps} model={reactionModel(linkedReaction)} />);
    const seg = screen.getByTestId('aftermath-reaction-label-r1-seg-1');
    expect(seg).not.toHaveAttribute('role', 'link');
    expect(seg).not.toHaveAttribute('tabindex');
    expect(seg).toHaveTextContent('Councilor Maevis Drent');
  });

  it('links an entity named in the reaction INTENT too', () => {
    const onSelectAgent = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={reactionModel([
          {
            id: 'r1',
            label: 'Move on',
            intent: 'Councilor Maevis Drent remembers the favour.',
            intentSegments: {
              id: 'reaction-r1-intent',
              segments: [
                { text: 'Councilor Maevis Drent', entityId: 'agent-maevis', entityKind: 'agent' as const },
                { text: ' remembers the favour.' },
              ],
            },
          },
        ])}
        onSelectAgent={onSelectAgent}
      />,
    );
    fireEvent.click(screen.getByTestId('aftermath-reaction-intent-r1-seg-0'));
    expect(onSelectAgent).toHaveBeenCalledWith('agent-maevis');
  });

  it('FALLBACK: a reaction with no segments renders its plain label unchanged', () => {
    render(<EncounterVeil {...defaultProps} model={reactionModel(loneReaction)} />);
    expect(screen.getByTestId('aftermath-reaction-label-slice.bridge.walk_on'))
      .toHaveTextContent('Walk on');
    expect(screen.queryByTestId('aftermath-reaction-label-slice.bridge.walk_on-seg-0'))
      .not.toBeInTheDocument();
  });

  // ── THR-1205 — the chip states one signal, and states it exactly ────────
  //
  // Browser-verify substitution (unattended run, no startable dev server):
  // these assert the *rendered surface* built from the real authored content,
  // which is the half a pure adapter test cannot reach — the colour the arrow
  // is painted in, the words the tag actually shows, and the magnitude drawn
  // beside them.
  //
  // The defect, from the director's review screenshot of the Grateful Kin
  // ending: the `critical_failure` BOND chip painted red under an up arrow
  // (*"it is red, and with a red arrow up, signifying bad? arrow up or down? i
  // am confused"*), and named a mechanic with no place attached, so the only
  // thing carrying the effect was the flavour prose underneath it.
  describe('the Grateful Kin welcome states one exact effect (THR-1205)', () => {
    const BANDS = [
      { band: 'critical_success', chipId: 'slice.kin.a_standing_welcome_well', marks: '3' },
      { band: 'success', chipId: 'slice.kin.a_standing_welcome', marks: '2' },
      { band: 'success_at_cost', chipId: 'slice.kin.a_standing_welcome_dearly', marks: '2' },
      { band: 'critical_failure', chipId: 'slice.kin.a_cooler_welcome', marks: '1' },
    ] as const;

    /**
     * Find an authored change by id anywhere in the template.
     *
     * Structural rather than path-based on purpose: aftermath sits at several
     * depths (`aftermathConfig.fallback.changes`, each `byOutcome` band's
     * `changes`, and per-variant blocks), and that shape has moved before. A
     * hard-coded path silently finds nothing when a container is renamed, which
     * turns these assertions into a guard that cannot fail.
     */
    function findChange(root: unknown, id: string, seen = new Set<unknown>()): unknown {
      if (typeof root !== 'object' || root === null || seen.has(root)) return undefined;
      seen.add(root);
      if (!Array.isArray(root) && (root as { id?: unknown }).id === id
        && typeof (root as { detail?: unknown }).detail === 'string') {
        return root;
      }
      for (const value of Object.values(root as Record<string, unknown>)) {
        const hit = findChange(value, id, seen);
        if (hit) return hit;
      }
      return undefined;
    }

    function veilModelFor(chipId: string): EncounterStageModel {
      const change = findChange(SLICE_GRATEFUL_KIN, chipId);
      expect(change, `${chipId} must still be authored on The Grateful Kin`).toBeDefined();
      const consequences = buildAftermathConsequences({
        changes: [change as never],
        // The one placeholder these chips carry, resolved the way the live
        // enricher resolves it — this beat's town.
        enrich: (text: string) => text.replace(/\{target\}/g, 'Sacred Grove'),
        link: (id, text) => ({ id, segments: [{ text }] }),
      });
      return {
        ...chipModel,
        aftermath: { ...chipModel.aftermath!, consequences },
      };
    }

    it.each(BANDS)(
      'renders $band as a green rise of $marks, naming the reputation and the place',
      ({ chipId, marks }) => {
        render(<EncounterVeil {...defaultProps} model={veilModelFor(chipId)} />);

        const chip = screen.getByTestId('consequence-chip-standing');
        const cluster = within(chip).getByTestId('delta-cluster');

        // The arrow points up on every band — the welcome is granted even when
        // the thanks is fumbled; only how wide the door opens changes.
        expect(cluster).toHaveAttribute('data-direction', 'gain');
        expect(cluster).toHaveAttribute('data-count', marks);

        // …and it is painted with the *gain* token, never the loss one. This is
        // the assertion the shipped defect fails: red glyphs under an up arrow.
        expect(cluster.getAttribute('style')).toContain('--veil-gain-rgb');
        expect(cluster.getAttribute('style')).not.toContain('--veil-loss-rgb');

        // The exact effect, on the chip, in game vocabulary — the mechanic noun
        // plus the place it applies at, legible without reading the sentence.
        //
        // THR-1206 — the mechanic noun is `reputation`, not the bespoke `a standing
        // welcome` this band used to name. The director's ruling retired custom
        // concepts from player surfaces, and the write behind the chip moved with it:
        // the band now writes a `reputation_with` edge the Location Profile reads, so
        // the chip is reporting the mechanism that actually ran (Law 56).
        expect(within(chip).getByText('BOND')).toBeInTheDocument();
        expect(
          within(chip).getByText('REPUTATION WITH SACRED GROVE'),
        ).toBeInTheDocument();

        // The cluster's spoken reading says the same thing, so the hover and
        // screen-reader tiers do not fall back to the bare mechanic.
        expect(cluster.getAttribute('aria-label')).toContain('Sacred Grove');
      },
    );

    it('scales the drawn magnitude with the band, so warm and fumbled do not read alike', () => {
      // The falsification the per-band cases cannot make on their own: before
      // this, every band drew a single triangle, so all four chips were
      // identical at a glance and the only thing telling them apart was prose.
      const counts = BANDS.map(({ chipId }) => {
        const { unmount } = render(
          <EncounterVeil {...defaultProps} model={veilModelFor(chipId)} />,
        );
        const count = screen.getByTestId('delta-cluster').getAttribute('data-count');
        unmount();
        return count;
      });
      expect(new Set(counts).size).toBeGreaterThan(1);
      expect(counts).toEqual(['3', '2', '2', '1']);
    });

    /**
     * THR-1416 — the tag column's ceiling, asserted on the real component.
     *
     * This is the sanctioned jsdom substitution for the browser capture (an
     * unattended run cannot start a dev server), so it asserts what jsdom can
     * actually see: that the shipped constant reaches the DOM on a chip built
     * from the authored template. jsdom has no layout engine, so the *wrap* it
     * governs was measured separately in a real engine at the row's true
     * geometry (540px container, Palatino 16px / 0.16em) — the table on
     * `CONSEQUENCE_TAG_MAX_PX` records it.
     *
     * The literal is written out rather than imported from the component: an
     * assertion against the constant it is guarding passes for every possible
     * value, which is the shape that lets a silent retune ship unnoticed.
     */
    it('caps the tag column at the tuned ceiling so a long noun cannot wrap to four lines', () => {
      render(<EncounterVeil {...defaultProps} model={veilModelFor('slice.kin.a_cooler_welcome')} />);

      const tag = screen.getByTestId('consequence-chip-tag-bond');
      expect(tag).toHaveStyle({ maxWidth: '210px', minWidth: '74px' });

      // The cap only means anything while the tag is the element carrying the
      // long text — if the noun ever moved out of this span, the assertion above
      // would still pass while governing nothing.
      expect(tag.textContent).toContain('REPUTATION WITH SACRED GROVE');
    });
  });

});

// ─── THR-1041: cast strip and fallout preview ───────────────────────
//
// Both models were built by the adapter and read by no component, so every
// assertion below fails on the pre-THR-1041 veil — the strips did not exist.
// The `mockModel` above ships `cast: []` and `falloutPreview: []`, which is
// also the empty-state arm: absent data must render nothing at all rather than
// an empty labelled container.

describe('EncounterVeil — cast strip (THR-1041)', () => {
  const boundCast = [
    { id: 'tessaly', name: 'Tessaly the Broker', role: 'subject' as const, roleLabel: 'broker', nodeId: 'npc.tessaly', reused: true },
    { id: 'carin', name: 'Carin Harken', role: 'witness' as const, roleLabel: 'witness', nodeId: 'npc.carin', reused: false },
  ];

  function castModel(cast: EncounterStageModel['cast']): EncounterStageModel {
    return { ...mockModel, cast };
  }

  it('renders nothing when the encounter binds no cast', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.queryByTestId('veil-cast-strip')).not.toBeInTheDocument();
  });

  it('renders a chip per bound actor, with name and role', () => {
    render(<EncounterVeil {...defaultProps} model={castModel(boundCast)} />);
    expect(screen.getByTestId('veil-cast-strip')).toBeInTheDocument();
    expect(screen.getByTestId('veil-cast-chip-tessaly')).toHaveTextContent('Tessaly the Broker');
    expect(screen.getByTestId('veil-cast-chip-tessaly')).toHaveTextContent('broker');
    expect(screen.getByTestId('veil-cast-chip-carin')).toHaveTextContent('Carin Harken');
  });

  // Law 1's link half: a named concept the player cannot go look at is only
  // half-present. Law 21's half: the control must not exist when the
  // destination does not.
  it('routes a chip click to the agent surface', () => {
    const onSelectAgent = vi.fn();
    render(<EncounterVeil {...defaultProps} model={castModel(boundCast)} onSelectAgent={onSelectAgent} />);
    fireEvent.click(screen.getByTestId('veil-cast-chip-tessaly'));
    expect(onSelectAgent).toHaveBeenCalledWith('npc.tessaly');
  });

  it('LAW 21: an unbound cast member renders as a name, not a dead link', () => {
    const onSelectAgent = vi.fn();
    render(
      <EncounterVeil
        {...defaultProps}
        model={castModel([{ id: 'ghost', name: 'A waiting stranger', role: 'witness', roleLabel: 'witness' }])}
        onSelectAgent={onSelectAgent}
      />,
    );
    const chip = screen.getByTestId('veil-cast-chip-ghost');
    expect(chip).toHaveTextContent('A waiting stranger');
    expect(chip).toBeDisabled();
    fireEvent.click(chip);
    expect(onSelectAgent).not.toHaveBeenCalled();
  });

  // ─── THR-1465 ────────────────────────────────────────────────────
  // An unbound spec falls back to its `spawnName`, which for a generic walk-on
  // *is* its role — so the chip said "Wayside Keeper / Wayside Keeper", the same
  // words twice with one of them dressed as a person's name (Laws 13/14).
  it('LAWS 13/14: a role line identical to the name is not rendered twice', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={castModel([
          { id: 'keeper', name: 'Wayside Keeper', role: 'subject', roleLabel: 'Wayside Keeper' },
        ])}
      />,
    );
    const chip = screen.getByTestId('veil-cast-chip-keeper');
    expect(chip).toHaveTextContent('Wayside Keeper');
    // The words appear once in the chip's own text, and the accessible label
    // does not repeat them either.
    expect(chip.textContent?.match(/Wayside Keeper/gu) ?? []).toHaveLength(1);
    expect(chip).toHaveAttribute('aria-label', 'Wayside Keeper');
  });

  // Case alone is not a second fact: `spawnName` and `supportRoleWord` are
  // different producers, so the two strings can differ only in casing.
  it('LAWS 13/14: the duplicate check ignores case and spacing', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={castModel([
          { id: 'outrider', name: 'Road Outrider', role: 'support', roleLabel: 'road  outrider' },
        ])}
      />,
    );
    const chip = screen.getByTestId('veil-cast-chip-outrider');
    expect(chip).toHaveAttribute('aria-label', 'Road Outrider');
    expect(chip.textContent?.toLowerCase().match(/outrider/gu) ?? []).toHaveLength(1);
  });

  // The falsification arm — a genuinely different role still gets both lines,
  // so the collapse above is not just "never render the role".
  it('LAWS 13/14: a role that differs from the name still renders both lines', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={castModel([
          { id: 'ghost', name: 'A waiting stranger', role: 'witness', roleLabel: 'witness' },
        ])}
      />,
    );
    const chip = screen.getByTestId('veil-cast-chip-ghost');
    expect(chip).toHaveTextContent('A waiting stranger');
    expect(chip).toHaveTextContent('witness');
    expect(chip).toHaveAttribute('aria-label', 'A waiting stranger — witness');
  });

  it('LAW 21: no handler wired means no live link, however well-bound the cast', () => {
    render(<EncounterVeil {...defaultProps} model={castModel(boundCast)} />);
    expect(screen.getByTestId('veil-cast-chip-tessaly')).toBeDisabled();
  });

  // LAW 17: the hover explanation goes through the Tooltip primitive; `title`
  // is permitted only as the assistive-tech duplicate of `aria-label`. A chip
  // whose `title` says something `aria-label` does not is the retired
  // raw-`title` tooltip pattern wearing a different name.
  it('LAW 17: title duplicates aria-label and carries no separate explanation', () => {
    render(<EncounterVeil {...defaultProps} model={castModel(boundCast)} />);
    const chip = screen.getByTestId('veil-cast-chip-tessaly');
    expect(chip.getAttribute('title')).toBe(chip.getAttribute('aria-label'));
    expect(chip.getAttribute('title')).not.toMatch(/already/i);
  });

  it('names reuse provenance in the hover explanation', () => {
    vi.useFakeTimers();
    try {
      render(<EncounterVeil {...defaultProps} model={castModel(boundCast)} />);
      fireEvent.pointerEnter(screen.getByTestId('veil-cast-chip-tessaly'));
      act(() => { vi.advanceTimersByTime(300); });
      expect(screen.getByRole('tooltip')).toHaveTextContent('Already part of this world');
    } finally {
      vi.useRealTimers();
    }
  });

  it('FAIL-SOFT: a member with no roleLabel falls back to the mapped role', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={castModel([{ id: 'plain', name: 'Someone', role: 'authority', nodeId: 'npc.x' }])}
      />,
    );
    expect(screen.getByTestId('veil-cast-chip-plain')).toHaveTextContent('authority');
  });
});

describe('EncounterVeil — fallout preview (THR-1041)', () => {
  it('renders nothing when the step puts nothing on record', () => {
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.queryByTestId('veil-fallout-preview')).not.toBeInTheDocument();
  });

  it('renders one chip per authored stake', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={{
          ...mockModel,
          falloutPreview: [
            { kind: 'reputation', label: 'Reputation may increase on success' },
            { kind: 'reputation', label: 'Reputation may decrease on failure' },
          ],
        }}
      />,
    );
    const preview = screen.getByTestId('veil-fallout-preview');
    expect(preview).toHaveTextContent('At stake');
    expect(preview).toHaveTextContent('Reputation may increase on success');
    expect(preview).toHaveTextContent('Reputation may decrease on failure');
  });

  // NFP #5 / the veil's whole premise: the stage narrates, it does not report.
  it('shows the authored label and no numeral', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={{ ...mockModel, falloutPreview: [{ kind: 'reputation', label: 'Reputation may increase on success' }] }}
      />,
    );
    const preview = screen.getByTestId('veil-fallout-preview');
    expect(preview.textContent).not.toMatch(/[-+]?\d/);
  });
});

/**
 * THR-1124 — the ticket's Done-when, asserted against the *real* producer.
 *
 * The mock-model tests above pin the gate; these pin the thing the gate exists
 * for. Deliberately built from `buildSimpleEncounterStageModel` — the only
 * producer of `resolutionReadout` — rather than a fixture, because a
 * hand-written model would let this test agree with itself while the adapter
 * emitted anything at all. The assertion is a blanket sweep of the rendered
 * dialog for a `%`: what Law 13 forbids, and what no restructuring inside the
 * block may reintroduce.
 *
 * **Asserted at `strong`, not at `watched` as the ticket's Done-when said.**
 * The ticket reasoned that THR-1121 left this adapter serving the `watched`
 * tier, so `watched` is where a player meets it — true of the *model*, false of
 * the *render*. `EncounterVeil` returns a peek shell for `watched` (the early
 * return at the "Watched tier rendering path"), whose whole text is a threat
 * word, a background line, a peek offer and an essence cost; it never reaches
 * `ResolutionReadoutBlock` at all. A no-`%` sweep at `watched` therefore passes
 * against the unfixed code too — a vacuous gate, and the exact failure this
 * repo keeps logging. `strong` renders the full stage body, so it is the tier
 * where the assertion can fail, which is the only kind worth committing. The
 * `watched` case is pinned below as the peek shell it is, so the next reader
 * inherits the finding rather than re-deriving it.
 */
describe('EncounterVeil — Law 13 on the simple adapter (THR-1124)', () => {
  afterEach(() => resetNudgeDesignerView());

  function buildAdapterModel(
    threadTier: 'strong' | 'watched',
    overrides: Partial<Parameters<typeof buildSimpleEncounterStageModel>[0]> = {},
  ): EncounterStageModel {
    const graph = new WorldGraph();
    graph.addNode({ id: 'agent-1', name: 'Vasara the Unbowed', type: 'actor', properties: {} });

    return buildSimpleEncounterStageModel({
      notification: {
        id: 'notif-1',
        agentId: 'agent-1',
        agentName: 'Vasara',
        courtPosition: 'the_first',
        encounterId: 'test.encounter',
        encounterName: 'Test Encounter',
        prose: 'A test encounter unfolds.',
        choices: [],
        createdTick: 10,
        autoResolveTick: null,
        viewed: false,
        resolved: false,
      } as EncounterNotification,
      encounter: {
        encounterId: 'test.encounter',
        actorId: 'agent-1',
        currentStepIndex: 0,
        status: 'awaiting_choice',
        history: [],
        resolutionHistory: [],
        startedTick: 10,
        sourceSystem: 'legacy_encounter',
      } as ActiveEncounterDisplay,
      template: {
        id: 'test.encounter',
        name: 'Test Encounter',
        intrinsicTier: 'background',
        rarityTier: 2,
        reach: 'iron',
        crudType: 'read',
        scale: 'local',
        apCost: 1,
        actorAffinities: ['individual'],
        motivations: [],
        locationSubtypes: [],
        narrativeTemplates: {
          initiation: 'A test encounter unfolds.',
          success: 'You succeeded.',
          failure: 'You failed.',
        },
        steps: [
          {
            reach: 'iron',
            difficulty: 0.5,
            duration: { min: 1, max: 1 },
            onSuccess: [],
            onFailure: [],
            failBehavior: 'continue_weakened',
          },
        ],
      } as UnifiedActionTemplate,
      agentName: 'Vasara the Unbowed',
      agentId: 'agent-1',
      graph,
      threadTier,
      essence: 10,
      tick: 12,
      ...overrides,
    });
  }

  /**
   * THR-1720 — the adapter prices a choice against the pool the commit handler
   * charges. Against the twelve pools summed, a choice the handler will refuse
   * read affordable, so the veil offered a commit the game then rejected.
   */
  it('prices a choice against the paying sphere, not the summed pool', () => {
    const base = buildAdapterModel('strong');
    const notification = {
      ...({} as EncounterNotification),
      id: 'notif-1', agentId: 'agent-1', agentName: 'Vasara', courtPosition: 'the_first',
      encounterId: 'test.encounter', encounterName: 'Test Encounter', prose: 'A test encounter unfolds.',
      createdTick: 10, autoResolveTick: null, viewed: false, resolved: false,
      choices: [{ id: 'c-dear', text: 'Hold the gate', essenceCost: 5, interventionType: 'supportive', probabilityBoost: 0 }],
    } as EncounterNotification;
    const gameState = { essencePool: { life: 1, force: 40 } } as unknown as GameState;
    const priced = buildAdapterModel('strong', { notification, essence: 41, gameState, payingSphere: 'life' });
    expect(priced.choices[0]).toMatchObject({ affordable: false, payingSphere: 'life' });
    // Without a paying sphere the old summed reading is kept (41 covers 5).
    const summed = buildAdapterModel('strong', { notification, essence: 41 });
    expect(summed.choices[0].affordable).toBe(true);
    expect(base.choices).toEqual([]);
  });

  it('the adapter still produces the readout — the model is not what changed', () => {
    expect(buildAdapterModel('strong').resolutionReadout).toBeDefined();
  });

  it('renders no percentage anywhere on the player-facing veil', () => {
    render(
      <EncounterVeil {...defaultProps} model={buildAdapterModel('strong')} threadTier="strong" />,
    );
    expect(screen.getByRole('dialog').textContent).not.toMatch(/%/);
  });

  it('renders the numbers again once the designer view is on', () => {
    setNudgeDesignerView(true);
    render(
      <EncounterVeil {...defaultProps} model={buildAdapterModel('strong')} threadTier="strong" />,
    );
    expect(screen.getByRole('dialog').textContent).toMatch(/%/);
  });

  /**
   * Why the sweep above runs at `strong`. This is the tier the ticket named,
   * and it cannot carry the assertion: the peek shell has no stage body, so it
   * shows no readout with the gate, without the gate, and in the designer view
   * alike. Pinned so a future reader does not "fix" the test by moving it here.
   */
  it('watched tier is a peek shell that never reaches the readout, gate or no gate', () => {
    setNudgeDesignerView(true);
    render(
      <EncounterVeil {...defaultProps} model={buildAdapterModel('watched')} threadTier="watched" />,
    );
    expect(screen.getByRole('dialog').textContent).toMatch(/Peer Through the Thread/);
    expect(screen.queryByText('Resolution Readout')).toBeNull();
  });
});

// ── The live path gets the same words (THR-1152) ───────────────────
//
// The director's report names "finished **and** active steps": mid-encounter,
// with parallel threads running, the player must be able to re-read what
// already resolved and come back. The machinery was already there on this path
// too — only the discovery was missing, and it was missing on both.

describe('live step navigator — re-read affordance (THR-1152)', () => {
  const midEncounterModel: EncounterStageModel = {
    ...mockModel,
    history: [
      { stepId: 'step-1', stepLabel: 'First Step', status: 'resolved', outcome: 'success', outcomeWord: 'held' },
      { stepId: 'step-2', stepLabel: 'Second Step', status: 'current' },
    ],
  };

  it('names the re-read mid-encounter', () => {
    render(<EncounterVeil {...defaultProps} model={midEncounterModel} />);
    expect(screen.getByTestId('step-replay-invitation')).toHaveTextContent('re-read the finished step');
  });

  it('counts the finished steps in the label, not the whole flow', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={{
          ...mockModel,
          history: [
            { stepId: 'step-1', stepLabel: 'First Step', status: 'resolved', outcome: 'success', outcomeWord: 'held' },
            { stepId: 'step-2', stepLabel: 'Second Step', status: 'resolved', outcome: 'failure', outcomeWord: 'slipped' },
            { stepId: 'step-3', stepLabel: 'Third Step', status: 'current' },
          ],
        }}
      />,
    );
    expect(screen.getByTestId('step-replay-invitation')).toHaveTextContent('re-read the finished steps');
  });

  it('opens the resolved step and returns to the present', () => {
    render(<EncounterVeil {...defaultProps} model={midEncounterModel} />);
    fireEvent.click(screen.getByTestId('step-replay-invitation'));
    expect(screen.getByText('replaying 1 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /return/i }));
    // Back on step 2, the live position — not the step that was being re-read.
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
    expect(screen.getByTestId('step-replay-invitation')).toBeInTheDocument();
  });

  it('offers nothing on the opening step — the current step is not a past', () => {
    // `mockModel`'s own history: step 1 current, step 2 future. The current
    // step's dot is clickable, but as the way *back* to the present, so
    // counting it would invite a re-read of a step that has not happened.
    render(<EncounterVeil {...defaultProps} />);
    expect(screen.queryByTestId('step-replay-invitation')).not.toBeInTheDocument();
  });
});

// ── THR-1172 — the three-tier contract on the surface AS COMPOSED ──────────
//
// `narrativeSegmentTiers.test.tsx` pins the rule on the leaf renderer. This pins
// it where the director met it: a real chip, built by the real adapter, rendered
// through the real veil. The leaf test would still pass if the veil handed its
// chips somewhere else, so the composed assertion is the one that proves the fix
// reaches the screen.
//
// This is also the sanctioned **jsdom-render substitution** for the browser
// capture (CLAUDE.md § Browser-verify): this run could not start a dev server,
// so the evidence is the rendered DOM of every face the change produces.
describe('THR-1172 — an underline must earn itself (composed veil)', () => {
  /** Underlined ⇔ the element carries a bottom border. */
  const underlined = (el: Element) =>
    (el as HTMLElement).style.borderBottom !== '' &&
    (el as HTMLElement).style.borderBottom !== 'none';

  function veilWithChips(link: ChipSentenceLinker) {
    return {
      ...mockModel,
      aftermath: {
        title: 'Aftermath',
        overview: 'The bowl came unasked.',
        consequences: buildAftermathConsequences({
          changes: [
            {
              id: 'favour',
              kind: 'reputation',
              title: 'A Favour Owed',
              detail: 'They owe a favour now.',
              polarity: 'gain',
              category: 'bond',
              stateNoun: { text: 'a favour owed', tooltipId: 'ui.favour_owed' },
            },
          ],
          enrich: (t: string) => t,
          link,
        }),
      },
    } as unknown as EncounterStageModel;
  }

  it('a chip noun with a resolving concept tooltip is underlined on screen', () => {
    render(
      <EncounterVeil
        {...defaultProps}
        model={veilWithChips((id, text) => ({ id, segments: [{ text }] }))}
      />,
    );
    // The noun reaches the screen at all. It arrives upper-cased into the
    // `CATEGORY · NOUN` tag — the surface renders `stateNoun.text` raw, which is
    // why the authored string stays lower-case in the content file.
    const chips = screen.getByTestId('aftermath-consequences');
    expect(chips).toHaveTextContent('A FAVOUR OWED');
    // ...and it is marked, because `ui.favour_owed` now answers on hover.
    const marked = [...chips.querySelectorAll('span, button')].filter(
      el => el.textContent === 'A FAVOUR OWED' && underlined(el),
    );
    expect(marked.length).toBeGreaterThan(0);
  });

  it('a referenceId-only segment reaches the screen UNMARKED — the reported defect', () => {
    // Same chip, but the linker hands back the colon-grammar bookkeeping the
    // narrative linker really produces. Pre-fix this drew a full underline and
    // answered nothing; that is the pixel the director reported.
    render(
      <EncounterVeil
        {...defaultProps}
        model={veilWithChips((id, text) => ({
          id,
          segments: [{ text, referenceId: 'location:sacred_grove' }],
        }))}
      />,
    );
    const chips = screen.getByTestId('aftermath-consequences');
    expect(chips).toHaveTextContent('They owe a favour now.');
    const falselyMarked = [...chips.querySelectorAll('span, button')].filter(
      el => el.textContent === 'They owe a favour now.' && underlined(el),
    );
    expect(falselyMarked).toEqual([]);
  });
});

/**
 * THR-1410 — the footer strip (`◆ N essence · Look away`) is
 * `position: absolute; bottom: 0; z-index: 20` *over* the content column, so
 * the column has to reserve the strip's height at its bottom or the last
 * interactive element scrolls underneath it and stops taking clicks. It used to
 * reserve `8vh` — 86.4px at the 1920×1080 viewport contract, 8px short of the
 * strip's 94px — and one card of extra content put the authored-choice commit
 * under the strip entirely: `elementFromPoint` at the button's centre resolved
 * to the footer `div`, so the encounter could not be committed at all.
 *
 * jsdom has no layout engine, so this cannot re-measure the overlap; what it
 * pins is the invariant the overlap violated — **the column's bottom
 * reservation is at least the footer's height**, read off the two rendered
 * elements rather than off the constants, so a constant that changes on one
 * side only still fails here. Falsified by dropping `paddingBottom` from the
 * column (0 ≥ 94 fails) or by re-expressing it as a `vh` the shorthand then
 * overrides.
 */
/**
 * THR-1803 — the authored-choice footer stated all twelve pools summed
 * ("◆ 608 essence") beside per-sphere bars reading 45–55. It now states the
 * paying sphere's own pool and names it, as the nudge hand's budget line does.
 */
describe('EncounterVeil — footer states the paying pool (THR-1803)', () => {
  it('names the sphere the footer pool belongs to', () => {
    render(<EncounterVeil {...defaultProps} essence={45.7} essenceSphere="energy" />);
    expect(screen.getByTestId('veil-footer')).toHaveTextContent('45 Energy essence');
  });

  it('reads the bare pool when the caller names no sphere', () => {
    render(<EncounterVeil {...defaultProps} essence={12} />);
    const footer = screen.getByTestId('veil-footer');
    expect(footer).toHaveTextContent('12 essence');
    expect(footer.textContent).not.toMatch(/\d+ [A-Z][a-z]+ essence/);
  });
});

describe('EncounterVeil — footer clearance (THR-1410)', () => {
  const px = (value: string): number => {
    expect(value).toMatch(/^\d+(\.\d+)?px$/);
    return Number.parseFloat(value);
  };

  it('reserves at least the footer strip height below the scroll column', () => {
    render(<EncounterVeil {...defaultProps} />);

    const column = screen.getByTestId('veil-content-column');
    const footer = screen.getByTestId('veil-footer');

    const reserved = px(column.style.paddingBottom);
    const footerHeight = px(footer.style.minHeight);

    expect(reserved).toBeGreaterThanOrEqual(footerHeight);
  });

  it('keeps the commit control inside the column that reserves the clearance', () => {
    render(<EncounterVeil {...defaultProps} />);

    // The reservation only protects what it contains. If the commit ever moves
    // out of this column, the padding above stops being the thing that clears
    // it and this suite would otherwise keep passing while the bug returned.
    const column = screen.getByTestId('veil-content-column');
    expect(column.contains(screen.getByTestId('stage-commit'))).toBe(true);
  });

  it('does not let the padding shorthand override the bottom reservation', () => {
    render(<EncounterVeil {...defaultProps} />);

    // The column sets `padding` (shorthand) and `paddingBottom` (longhand) in
    // the same style object. Order decides which wins, and getting it backwards
    // silently restores the `vh` bottom that caused the bug.
    const column = screen.getByTestId('veil-content-column');
    expect(column.style.paddingBottom).not.toMatch(/vh$/);
    expect(px(column.style.paddingBottom)).toBeGreaterThan(0);
  });
});

// ─── THR-1465: the composed surface, end to end ────────────────────
//
// Browser-verify substitution (jsdom-render): this run could not start a dev
// server, so the screenshot is replaced by rendering the real component from a
// model the **real adapter** built out of the **real shipped template**. That is
// the same path the veil takes in the browser, minus the paint — so it proves
// what the census screenshot proved: which chips are on screen, what each says,
// and which can be opened.
describe('EncounterVeil — slice cast, composed surface (THR-1465)', () => {
  function sliceTemplate(id: string): UnifiedActionTemplate {
    const template = UNIFIED_ACTION_TEMPLATES.find(t => t.id === id);
    if (!template) throw new Error(`${id} is not in the live catalog`);
    return template;
  }

  function sliceGraph(): WorldGraph {
    const graph = new WorldGraph();
    graph.addNode({ id: 'agent.scout', type: 'actor', name: 'Kael the Scout', properties: { actorType: 'individual' } });
    graph.addNode({ id: 'loc.waystation', type: 'location', name: 'Northern Waystation', properties: {} });
    graph.addNode({ id: 'npc.hermit', type: 'actor', name: '老 Marrow', properties: { actorType: 'individual' } });
    return graph;
  }

  function renderSlice(id: string, supportBindings: EncounterSupportBinding[] = []) {
    const template = sliceTemplate(id);
    const model = buildUnifiedEncounterStageModel({
      template,
      activeAction: {
        actionId: 'ua_slice_veil',
        actorId: 'agent.scout',
        templateId: template.id,
        targetId: 'loc.waystation',
        scale: 'local',
        source: 'agent',
        startTick: 10,
        currentStep: 0,
        stepProgress: 0,
        stepDuration: 3,
        resolved: false,
        stepOutcomes: [],
        supportBindings,
      },
      notification: {
        id: 'notif-slice',
        agentId: 'agent.scout',
        agentName: 'Kael the Scout',
        courtPosition: 'the_first',
        encounterId: template.id,
        encounterName: template.name,
        prose: 'The road narrows.',
        choices: [],
        tick: 10,
        threadTier: 'strong',
      } as unknown as EncounterNotification,
      agentName: 'Kael the Scout',
      threadTier: 'strong',
      graph: sliceGraph(),
      essence: 10,
    });
    render(<EncounterVeil {...defaultProps} model={model} onSelectAgent={vi.fn()} />);
    return model;
  }

  /** Every cast chip on screen, as the THR-1465 census read them. */
  function domCensus() {
    return [...document.querySelectorAll<HTMLButtonElement>('[data-testid^="veil-cast-chip-"]')]
      .map(b => ({ label: b.getAttribute('aria-label'), disabled: b.disabled }));
  }

  const THE_THREE_STRANGERS = ['Wayside Keeper', 'Fellow Traveler', 'Road Outrider'];

  /**
   * The live condition THR-1465 measured: the encounter's **authored** cast is
   * bound (it materializes or reuses on trigger, which is why the census showed
   * the bridge keeper openable — THR-1466 later renamed her from the title-form
   * "The Keeper at the Crossing" to "Halda Brenn"), and the wayside **defaults** bind
   * nobody, because a wayside hex carries no hermit, wanderer or ranger to reuse.
   */
  function liveBindings(id: string): EncounterSupportBinding[] {
    return (sliceTemplate(id).supportBundle ?? [])
      .filter(spec => spec.kind === 'actor' && !isDefaultSupportSpec(spec))
      .map(spec => ({
        key: spec.key,
        nodeId: 'npc.hermit',
        kind: 'actor' as const,
        delivery: 'lazy-materialize-on-trigger' as const,
        persistence: 'must-persist' as const,
        reused: false,
      }));
  }

  it.each([
    'encounter.slice.unsafe_bridge',
    'encounter.slice.snow_on_the_pass',
    'encounter.slice.riders_behind_caravan',
    'encounter.slice.bargain_at_crossroads',
    'encounter.slice.swindled_family',
  ])('%s shows no unopenable chip, and none of the three strangers', (id) => {
    renderSlice(id, liveBindings(id));
    const census = domCensus();
    // Done-when 1: every chip either opens something or is not shown.
    expect(census.filter(c => c.disabled), `${id} census: ${JSON.stringify(census)}`).toEqual([]);
    // Done-when 2/3: the walk-ons are gone, name-duplicating labels with them.
    for (const stranger of THE_THREE_STRANGERS) {
      expect(document.body.textContent, `${id} still names ${stranger} in the scene row`)
        .not.toContain(stranger);
    }
  });

  it('The Swindled Family and Snow on the Pass render no scene row at all', () => {
    for (const id of ['encounter.slice.swindled_family', 'encounter.slice.snow_on_the_pass']) {
      renderSlice(id);
      expect(screen.queryByTestId('veil-cast-strip'), `${id} still renders a scene row`)
        .not.toBeInTheDocument();
      cleanup();
    }
  });

  // The row is not simply suppressed: give the world a hermit for the wayside
  // keeper to be, and the chip comes back — openable, under the world's name
  // for them rather than the archetype's.
  it('a default that binds is shown, openable, under the bound node\'s name', () => {
    renderSlice('encounter.slice.snow_on_the_pass', [
      { key: 'keeper', nodeId: 'npc.hermit', kind: 'actor', delivery: 'pre-seeded', persistence: 'must-persist', reused: true },
    ]);
    const census = domCensus();
    expect(census).toEqual([{ label: 'View 老 Marrow', disabled: false }]);
  });
});

// THR-1895 — the encounter plays on the Stage: the veil renders two columns into the
// frame its host supplies, and positions nothing itself (plan THR-1877 § D4).
describe('THR-1895 — the encounter on the Stage', () => {
  const veilSource = readFileSync(resolvePath(dirnamePath(fileURLToPath(import.meta.url)), '../EncounterVeil.tsx'), 'utf8');

  it('keeps no document.body portal, no full-screen inset and no 540 / 500 px caps', () => {
    expect(veilSource).not.toMatch(/createPortal\(/);
    expect(veilSource).not.toMatch(/VEIL_ROOT_INSET|SCENE_PROSE_MAX_WIDTH_PX|SCENE_SIDE_COLUMN_PX/);
    expect(veilSource).not.toMatch(/maxWidth:\s*(540|500)\b/);
  });

  it('hands every path to the frame as left and right columns', () => {
    const frames: EncounterVeilFrame[] = [];
    const renderFrame = (f: EncounterVeilFrame) => {
      frames.push(f);
      return <div data-testid={`frame-${f.path}`}>{f.left}{f.right}</div>;
    };
    const { unmount } = render(<EncounterVeil {...defaultProps} renderFrame={renderFrame} />);
    expect(screen.getByTestId('frame-step')).toBeInTheDocument();
    // The cast and *At stake* sit in the left column, apart from the prose.
    expect(within(screen.getByTestId('veil-left-column')).queryByTestId('veil-scene-prose')).toBeNull();
    unmount();

    const aftermath: EncounterStageModel = { ...mockModel, aftermath: { title: 'Aftermath', overview: 'It passed.' } };
    const second = render(<EncounterVeil {...defaultProps} model={aftermath} renderFrame={renderFrame} />);
    expect(screen.getByTestId('frame-aftermath')).toBeInTheDocument();
    expect(screen.getByText('Continue')).toBeInTheDocument();
    second.unmount();

    render(<EncounterVeil {...defaultProps} threadTier="watched" renderFrame={renderFrame} />);
    expect(screen.getByTestId('frame-watched')).toBeInTheDocument();
    expect(frames.map(f => f.label)).toContain('Gate Duty');
  });

  // Review gate, round 1: *At stake* is a forecast, so it never stands beside an ending.
  it('shows At stake on the step but not on the aftermath', () => {
    const fallout = [{ kind: 'reputation' as const, label: 'Reputation may decrease on failure' }];
    const step = render(<EncounterVeil {...defaultProps} model={{ ...mockModel, falloutPreview: fallout }} />);
    expect(screen.getByTestId('veil-fallout-preview')).toBeInTheDocument();
    step.unmount();
    render(
      <EncounterVeil
        {...defaultProps}
        model={{ ...mockModel, falloutPreview: fallout, aftermath: { title: 'Aftermath', overview: 'It passed.' } }}
      />,
    );
    expect(screen.queryByTestId('veil-fallout-preview')).toBeNull();
  });

  // Review gate, round 1: a left column long enough to scroll keeps its own wheel.
  it('does not scroll the scene when a wheel turns over a scrolling left column', () => {
    const fallout = [{ kind: 'reputation' as const, label: 'Reputation may decrease on failure' }];
    render(<EncounterVeil {...defaultProps} model={{ ...mockModel, falloutPreview: fallout }} />);
    const left = screen.getByTestId('veil-left-column');
    Object.defineProperty(left, 'scrollHeight', { configurable: true, value: 900 });
    Object.defineProperty(left, 'clientHeight', { configurable: true, value: 400 });
    const column = screen.getByTestId('veil-content-column');
    fireEvent.wheel(screen.getByTestId('veil-fallout-preview'), { deltaY: 120 });
    expect(column.scrollTop).toBe(0);
  });

  it('renders in place, never into a portal, when no host supplies a frame', () => {
    const { container } = render(<EncounterVeil {...defaultProps} />);
    expect(container.querySelector('[data-testid="encounter-veil-frame"]')).not.toBeNull();
  });
});

describe('THR-2100 — one face of the subject on the encounter', () => {
  const face = { tier: 'art' as const, src: '/portraits/vasara.png', glyph: 'V', gradientIndex: 0, alt: 'Vasara', kind: 'agent' as const };
  const withActor: EncounterStageModel = {
    ...mockModel,
    header: { ...mockModel.header, agentName: 'Vasara', focalActorId: 'agent-vasara', portraitUrl: '/portraits/vasara.png' },
  };

  it('draws the face in the left column under the scene picture, and drops the header chip', () => {
    const onSelectAgent = vi.fn();
    render(<EncounterVeil {...defaultProps} model={withActor} subjectVisual={face} onSelectAgent={onSelectAgent} />);
    const left = screen.getByTestId('veil-left-column');
    const portrait = within(left).getByTestId('stage-subject-portrait');
    expect(portrait.getAttribute('data-stage-face')).toBe('art');
    // Under the scene picture: the art comes first in the column.
    const art = within(left).getByTestId('veil-scene-art');
    expect(art.compareDocumentPosition(portrait) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // One face: the only portrait image of Vasara on the panel is the Stage face.
    expect(document.querySelectorAll('img[src="/portraits/vasara.png"]')).toHaveLength(1);
    fireEvent.click(within(portrait).getByRole('button'));
    expect(onSelectAgent).toHaveBeenCalledWith('agent-vasara');
  });

  it('without a Stage face the header keeps its chip (fail-soft)', () => {
    render(<EncounterVeil {...defaultProps} model={withActor} />);
    expect(screen.queryByTestId('stage-subject-portrait')).toBeNull();
    expect(document.querySelectorAll('img[src="/portraits/vasara.png"]').length).toBeGreaterThanOrEqual(1);
  });

  it('the title carries the encounter shape', () => {
    render(<EncounterVeil {...defaultProps} model={withActor} subjectVisual={face} />);
    expect(document.querySelector('[data-stage-label-icon="encounter"]')).not.toBeNull();
  });
});
