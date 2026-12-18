// @vitest-environment jsdom
/**
 * The nudge card's DOM, pinned — THR-1002.
 *
 * ─── Why this test exists, and why it was written *before* the change ───
 *
 * THR-1002 extracts the nudge card's zone stack into a shared `CardFace`
 * primitive so the action card can render the same face. The whole ticket moves
 * the action card *toward* the nudge card; the nudge card itself must not move
 * at all. This snapshot is the only available proof of that: it is written and
 * committed against the pre-extraction component, and it must pass **unchanged**
 * after `NudgeCard` becomes a thin adapter over `CardFace`.
 *
 * The plan states the failure reading explicitly (§ Kill criteria): *if the
 * snapshot fails after the extraction, the primitive is wrong, not the
 * snapshot.* Updating this file to match a changed face would destroy the only
 * evidence the extraction was faithful, so it is never the right fix.
 *
 * ─── The one update since, and the bar it had to clear (THR-1464) ───────
 *
 * The snapshots were re-recorded once, on 2026-09-11, when `CardFace`'s chip row
 * gained `flex-wrap: wrap`, `row-gap` and `margin-left: auto` to stop an
 * over-wide row painting its chips on top of the price. Three of the snapshot's
 * style strings changed; **no rendered geometry did**.
 *
 * That distinction is the bar, and it was met by measurement, not by argument:
 * the three declarations were injected into five live nudge cards on the deployed
 * build at 1920×1080, and the row, the right-hand group and the price badge all
 * came back byte-identical on `getBoundingClientRect` to sub-pixel precision
 * (`GEOMETRY_UNCHANGED: true` ×5). Each declaration is inert on a row that fits:
 * `flex-wrap` only engages on overflow, `row-gap` only applies across lines, and
 * an `auto` left margin on the last item of a `space-between` row puts it exactly
 * where `space-between` already had it.
 *
 * So the rule above stands unweakened, and this is what it takes to move the pin:
 * a *measured* demonstration on the real composed surface that the nudge face did
 * not move. "It should be a no-op" is not that demonstration — the measurement is.
 * Absent one, the failing snapshot still means the primitive is wrong.
 *
 * ─── The second update — a deliberate colour change (THR-1586) ──────────
 *
 * Re-recorded 2026-10-02. This one is not an extraction: THR-1586's plan decided
 * (director direction 2026-09-25, veto invited) that the Premonition's sphere tint
 * spreads to the card face, so a resting card that draws essence from a named
 * sphere now wears a sphere-coloured edge and ground, and every card carrying
 * `sphereTint` gains `data-sphere-tint`. The fixture's card is a Force nudge that
 * costs essence, so the five resting cases changed their border and background
 * colour strings; the selected and dimmed/disabled cases kept their style exactly
 * (state wins over tint) and gained only the attribute.
 *
 * Geometry was measured, not argued, against the bar above: on the styleguide at
 * 1920×1080 an untinted and a tinted card both measured 210×333.75 px with a 1px
 * border. Only colour values moved. Any future failure that is not a colour string
 * still means the primitive is wrong.
 *
 * ─── The third update — the marks hover (THR-1713) ─────────────────────
 *
 * Re-recorded 2026-10-06. THR-1713's plan (D4, decided under delegation) turns on
 * the card-mark tooltips for nudge cards: the sphere, cost and odds marks each
 * gain a `Tooltip` wrapper carrying `data-tooltip-id`, and the cost and odds
 * primitives drop their raw `title` (Law 17) while keeping `aria-label` (Law 11).
 * That is the whole diff — wrapper spans and two removed attributes.
 *
 * Geometry measured against the bar above: the first cut used inline-block
 * wrappers and grew the card 13px (a 27px line box around a 14px pip row), which
 * is why the wrappers render `fit` (inline-flex). After that, `?view=game&seeded
 * &size=medium&spawn=encounter.slice.unsafe_bridge` at 1920×1080 measured
 * 210×322.25 (four cards) and 210×298.25 (the wrapped fifth) on this branch and
 * on the deployed main build alike. Any future failure that is not a wrapper or
 * a retired `title` still means the primitive is wrong.
 *
 * ─── Why a hand-built card model is correct here, unusually ───
 *
 * This repo's `fixture_invents_both_sides` trap says a fixture that supplies
 * both halves of a contract verifies fiction. That trap binds tests asserting a
 * *pipeline's* behaviour — it does not bind this one, because the proposition
 * under test is not "the producer fills these fields correctly" but "given these
 * fields, the component emits exactly this DOM". The fields are the *input* to
 * the thing being pinned, so authoring them here is the point; the producer's
 * own correctness is pinned by `dealtCardProvenance.test.tsx` and the nudge-stage
 * model tests, which build through the real `buildNudgePhaseModel`.
 *
 * What does matter is **zone coverage**: a snapshot of a minimal card would
 * silently permit the extraction to drop the optional zones. So the fixtures
 * below exercise every branch in the component — keyword chip present and
 * absent, sphere present and absent, cost channels, provenance with and without
 * a tooltipped concept, the dimmed/blocked-reason arm, the selected arm, and the
 * designer-view arm. Each is its own snapshot, so a regression names the zone it
 * broke instead of dumping one unreadable diff.
 */

import { describe, expect, it, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { NudgeCard } from '../shells/NudgePhaseShell';
import type { NudgeHandCard } from '../useNudgeHand';

// ─── Fixtures ─────────────────────────────────────────────────────

/**
 * The ordinary card: every common zone populated, nothing exotic. Deliberately
 * carries no `imageTag`, so the art resolver misses and the face renders its
 * `EntityVisual` gradient+glyph fallback — the branch that must survive, since a
 * 404 on a registered path degrades into exactly this.
 */
const BASE: NudgeHandCard = {
  id: 'nudge.steady_hand',
  libraryCardId: 'card.boost',
  keyword: 'Boost',
  keywordIconName: 'boost',
  job: 'odds',
  jobIconName: 'boost',
  jobLabel: 'Better odds',
  name: 'Steady The Hand',
  effectLine: 'His grip stops shaking.',
  essenceCost: 2,
  sphere: 'force',
  state: 'playable',
  forecastDelta: 0.08,
  selected: false,
  interactive: true,
};

function card(overrides: Partial<NudgeHandCard>): NudgeHandCard {
  return { ...BASE, ...overrides };
}

function renderCard(model: NudgeHandCard, designerView = false) {
  const { container } = render(
    <NudgeCard card={model} designerView={designerView} onToggle={() => {}} />,
  );
  return container.firstElementChild;
}

// ─── The pins ─────────────────────────────────────────────────────

describe('NudgeCard DOM (pre-extraction pin — THR-1002)', () => {
  afterEach(cleanup);

  it('renders the ordinary card', () => {
    expect(renderCard(BASE)).toMatchSnapshot();
  });

  it('renders a selected card', () => {
    expect(renderCard(card({ selected: true }))).toMatchSnapshot();
  });

  it('renders a dimmed card with its reason', () => {
    expect(
      renderCard(
        card({
          state: 'dimmed',
          blockedCode: 'essence_unavailable',
          blockedReason: 'Not enough essence.',
          interactive: false,
        }),
      ),
    ).toMatchSnapshot();
  });

  it('renders a chipless one-off card with no sphere', () => {
    // A one-off authored option is in no library: no keyword, no icon, and the
    // empty <span /> placeholder has to stay so the price remains right-aligned
    // across a row of mixed cards.
    expect(
      renderCard(
        card({ libraryCardId: undefined, keyword: undefined, keywordIconName: undefined, job: undefined, jobIconName: undefined, jobLabel: undefined, sphere: undefined }),
      ),
    ).toMatchSnapshot();
  });

  it('renders alternate cost channels', () => {
    expect(
      renderCard(
        card({
          costChannels: [
            // The two real channel ids (`nudge-card-display.ts`) — a made-up id
            // would pin a DOM the producer cannot emit.
            { id: 'detection', icon: '⚖', label: 'Mortals may notice', delta: 0.05 },
            { id: 'doom', icon: '☼', label: 'The clock eases', delta: -0.04 },
          ],
        }),
      ),
    ).toMatchSnapshot();
  });

  it('renders provenance with a tooltipped concept', () => {
    expect(
      renderCard(
        card({
          provenance: {
            prefix: 'From your repertoire',
            conceptLabel: 'Darkness',
            conceptTooltipId: 'sphere.darkness',
            suffix: 'signature',
            // Required by the model and assembled from the parts by
            // construction: it is the accessible name, so omitting it here
            // would pin a DOM the producer never emits.
            text: 'From your repertoire — Darkness signature',
          },
        }),
      ),
    ).toMatchSnapshot();
  });

  it('renders provenance without a concept', () => {
    expect(
      renderCard(card({ provenance: { prefix: 'From your repertoire', text: 'From your repertoire' } })),
    ).toMatchSnapshot();
  });

  it('renders the designer view line', () => {
    expect(
      renderCard(card({ discounted: true, riderLabel: 'waxing' }), true),
    ).toMatchSnapshot();
  });
});
