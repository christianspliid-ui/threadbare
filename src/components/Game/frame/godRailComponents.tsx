/**
 * GOD_RAIL_COMPONENTS — one body per god-rail section (THR-1894, frame plan § F2, § F6).
 *
 * `GOD_RAIL_SECTIONS` (`data/frame-registry.ts`) says which sections exist, in what
 * order and place; this map says how each one draws. It is a `Record<GodRailSectionId,
 * …>`, so a section listed without a body is a type error (Law 58). Adding a row: one
 * entry there, one body here, its data in `engine/views/godRail.ts`.
 */
import { GODS_CIRCLE_MARK, STANDS_WITH_HOVER, STANDS_WITH_NAME } from '../../../engine/godsCircle';
import { useSyncExternalStore, type ReactElement } from 'react';
import type { GameState } from '../../../types/gameState';
import { godRailSectionIcon, type GodRailSectionId } from '../../../data/frame-registry';
import { Chip } from '../../shared/Chip';
import { QuietSlot } from '../../shared/QuietSlot';
import type { GodRailVM } from '../../../engine/views/godRail';
import type { CodexRunStateFilter } from '../../Codex/codexRunState';
import { IdentityStrip } from '../ascendant-bar/IdentityStrip';
import { EssenceBlock } from '../ascendant-bar/EssenceBlock';
import { essenceRunsLow, getPricedSpheresVersion, hasSpentAnySphere, subscribePricedSpheres } from '../ascendant-bar/essenceDisplay';
import { SeatLine } from '../ascendant-bar/SeatLine';
import { HeldPlacesLine } from '../ascendant-bar/HeldPlacesLine';
import { ReachesBlock } from '../ascendant-bar/ReachesBlock';
import { SignaturesBlock } from '../ascendant-bar/SignaturesBlock';
import { CovenantsBlock } from '../ascendant-bar/CovenantsBlock';
import { MandateBlock } from '../ascendant-bar/MandateBlock';
import { HooksBlock } from '../ascendant-bar/HooksBlock';
import { AttentionPoolIndicator } from '../AttentionPoolIndicator';
import { EntityLink } from '../../shared/EntityLink';
import { Tooltip } from '../../shared/Tooltip';
import { sphereWord } from '../../../data/essence-format';
import { ESSENCE_HEADING_HOVER } from '../../../data/essence-refill-content';
import { REACH_EMPTY_COPY } from '../../../data/ascendant-bar-content';
import { ESSENCE_LABEL, ESSENCE_PRIMARY_LEAD, ESSENCE_PRIMARY_LINE_ON_SCREEN, YOUR_FIRST_LEAD, YOUR_FIRST_GONE_LEAD } from '../../../data/frame-content';
import { SectionLabel } from '../../shared/Section';
import { HandSection, type HandRest } from './HandSection';
import { NEWLY_REVEALED_STYLE } from '../GameView/openingReveal';
import { ATTENTION_GAUGE_SHOWN } from '../../../data/opening-reveal-table';
import { FirstUseCaption, FirstUseCaptionZone } from '../../shared/FirstUseCaption';

/** Everything a section body may read. */
export interface GodRailBag {
  vm: GodRailVM;
  gameState: GameState;
  /** Whether an opening-reveal surface has arrived (THR-1837); omitted means shown. */
  shown: (surface: string) => boolean;
  /** Whether a surface carries the gold reveal ring right now. */
  newly: (surface: string) => boolean;
  handRest: HandRest;
  onOpenSheet: () => void;
  onOpenMandate: () => void;
  onMove?: () => void;
  onInvestiture?: () => void;
  onReleaseControl?: (effectId: string) => void;
  onOpenCodex?: (filter?: CodexRunStateFilter) => void;
  onOpenAttachment?: (templateNodeId: string) => void;
  onCenterOnSeat?: (locationId: string) => void;
  onStandWith?: (actorId: string) => void;
}

function IdentityBody({ vm, onOpenSheet, onStandWith }: GodRailBag): ReactElement | null {
  if (!vm.identity) return null;
  const { view, quintessence, first, stand } = vm.identity;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
      <IdentityStrip identity={view} quintessence={quintessence} treatment="breathe" onOpen={onOpenSheet} />
      {/* THR-1828 call 2 — after the bond, The First by name, as an identity link (Laws 1, 21, 56).
          THR-2099 (R6) — with their face: the identity chip, the same tile as their page header. */}
      {first && (
        <div
          data-testid="god-rail-your-first"
          {...(first.visual ? { 'data-rail-face': 'true' } : {})}
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}
        >
          {/* THR-2125 R1.4 — a sentence, not a label strip (Law 16); on the rail's one left edge. */}
          <span>{first.gone ? YOUR_FIRST_GONE_LEAD : YOUR_FIRST_LEAD}</span>
          {first.visual ? (
            <Chip role="identity" size="sm" target={{ kind: 'agent', id: first.id }} label={first.name} visual={first.visual} />
          ) : (
            <EntityLink id={first.id} name={first.name} entityRef={{ kind: 'agent', id: first.id }} />
          )}
        </div>
      )}
      {/* Whom the god stands with: the circle's mark, then each held mortal. The one stood with is gold;
          a press on another walks the presence to them. Words are in the hovers. */}
      {stand && (
        <div data-testid="god-rail-stands-with" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-1)', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
          <Tooltip label={STANDS_WITH_NAME} desc={stand.withId ? STANDS_WITH_HOVER.standing.split('{name}').join(stand.choices.find(c => c.standing)?.name ?? '') : STANDS_WITH_HOVER.nobody} focusable={false}>
            <span aria-label={STANDS_WITH_NAME} style={{ color: stand.withId ? 'var(--veil-gold)' : 'inherit', cursor: 'help' }}>{GODS_CIRCLE_MARK}</span>
          </Tooltip>
          {stand.choices.map(choice => (
            <Tooltip key={choice.id} label={choice.standing ? STANDS_WITH_NAME : choice.name} desc={(choice.standing ? STANDS_WITH_HOVER.standing : STANDS_WITH_HOVER.other).split('{name}').join(choice.name)}>
              <button
                className="focus-ring"
                data-testid="god-rail-stand-with"
                data-standing={choice.standing ? 'true' : 'false'}
                aria-pressed={choice.standing}
                disabled={!onStandWith || choice.standing}
                onClick={() => onStandWith?.(choice.id)}
                style={{
                  padding: '1px 8px',
                  borderRadius: 999,
                  border: `1px solid ${choice.standing ? 'var(--veil-gold)' : 'var(--border-subtle, rgba(255,255,255,0.18))'}`,
                  background: 'transparent',
                  color: choice.standing ? 'var(--veil-gold)' : 'var(--text-secondary)',
                  fontSize: 'var(--text-xs)',
                  cursor: choice.standing ? 'default' : 'pointer',
                }}
              >
                {choice.name}
              </button>
            </Tooltip>
          ))}
        </div>
      )}
    </div>
  );
}

function EssenceBody({ vm, shown, newly, onCenterOnSeat }: GodRailBag): ReactElement {
  const primary = vm.essence.primary;
  const att = vm.attention;
  const icon = godRailSectionIcon('essence');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      {/* THR-2099 (R2) — the heading's carved shape, read from its rail row.
          THR-2125 R1.2 — Legibility 1's one section heading, not a local label style. */}
      <Tooltip label={ESSENCE_HEADING_HOVER.label} desc={ESSENCE_HEADING_HOVER.desc} focusable={false}>
        <span data-testid="god-rail-essence-heading"><SectionLabel label={ESSENCE_LABEL} icon={icon ?? undefined} flush /></span>
      </Tooltip>
      {/* THR-2125 R1.3 — "Your primary sphere is Mind." on its own line (Law 16). */}
      {ESSENCE_PRIMARY_LINE_ON_SCREEN && primary && (
        <div data-testid="god-rail-primary" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
          {ESSENCE_PRIMARY_LEAD}{' '}
          <Tooltip id={`sphere.${primary}`} focusable={false}>
            <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{sphereWord(primary)}</span>
          </Tooltip>
          .
        </div>
      )}
      {/* THR-1792 — the god's seat, beside the essence it feeds. */}
      <SeatLine seat={vm.essence.seat} onCenter={onCenterOnSeat} />
      {/* The places the god has claimed, what each pays a day and the state it is in. */}
      <HeldPlacesLine line={vm.essence.places} onCenter={onCenterOnSeat} />
      {/* THR-1986 — the essence caption, until the player hovers or uses a row once. */}
      <EssenceWithCaptions rows={vm.essence.rows} wakeOnUse={!shown('essence_all')} />
      {/* THR-1894 — Attention moved here from the top bar, under the essence it spends beside.
          THR-2060 — hidden while nothing spends Attention (a gauge that never moves); the rail closes the gap.
          THR-2062 — shown once a mortal on *Lives on* is in the court, the only tug that costs Attention. */}
      {ATTENTION_GAUGE_SHOWN && shown('attention') && att.spendable && (
        <div
          data-testid="god-rail-attention"
          {...(newly('attention') ? { 'data-newly-revealed': 'true', style: NEWLY_REVEALED_STYLE } : {})}
        >
          <FirstUseCaptionZone id="attention">
            <AttentionPoolIndicator
              placement="rail"
              attentionPool={att.pool}
              attentionCapacity={att.capacity}
              attentionRegen={0}
            />
            <FirstUseCaption id="attention" />
          </FirstUseCaptionZone>
        </div>
      )}
    </div>
  );
}

/**
 * The pools with their first-use lines. On the quiet first map the essence line waits
 * for the player's first spend (the refill dots it points at arrive then too), and the
 * first pool to run low says so once, by name.
 */
function EssenceWithCaptions({ rows, wakeOnUse }: { rows: GodRailBag['vm']['essence']['rows']; wakeOnUse: boolean }): ReactElement {
  // Re-read when a pool is first priced or spent.
  useSyncExternalStore(subscribePricedSpheres, getPricedSpheresVersion, getPricedSpheresVersion);
  const lowRow = rows.find(r => !r.isElder && essenceRunsLow(r.level, r.cap));
  return (
    <FirstUseCaptionZone id="essence">
      <EssenceBlock rows={rows} wakeOnUse={wakeOnUse} />
      {lowRow && <FirstUseCaption id="essence_low" name={sphereWord(lowRow.sphere)} />}
      {(!wakeOnUse || hasSpentAnySphere()) && <FirstUseCaption id="essence" />}
    </FirstUseCaptionZone>
  );
}

function HandBody({ vm, shown, newly, handRest, onMove, onInvestiture }: GodRailBag): ReactElement {
  return (
    <HandSection
      hand={vm.hand}
      showMove={shown('move')}
      moveNewlyRevealed={newly('move')}
      showInvestiture={shown('investiture')}
      investitureNewlyRevealed={newly('investiture')}
      onMove={onMove}
      onInvestiture={onInvestiture}
      rest={handRest}
    />
  );
}

function ReachesBody({ vm, shown }: GodRailBag): ReactElement {
  // THR-1986 — Dominion arrives with the Reaches it is read with; its caption rides here.
  const captions = (
    <>
      <FirstUseCaption id="reaches" />
      {shown('dominion') && <FirstUseCaption id="dominion" />}
    </>
  );
  if (vm.bodies.reaches.length === 0) {
    // THR-2099 (R8) — the empty line in a quiet slot; the words are unchanged.
    return (
      <QuietSlot data-testid="god-rail-reaches-empty" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '4px 8px' }}>
        {REACH_EMPTY_COPY}{captions}
      </QuietSlot>
    );
  }
  return (
    <FirstUseCaptionZone id="reaches">
      <ReachesBlock rows={vm.bodies.reaches} />
      {captions}
    </FirstUseCaptionZone>
  );
}

function MandateBody({ vm, onOpenMandate }: GodRailBag): ReactElement | null {
  return vm.bodies.mandate ? <MandateBlock mandate={vm.bodies.mandate} onOpen={onOpenMandate} /> : null;
}

function CovenantsBody({ vm, onReleaseControl }: GodRailBag): ReactElement {
  return <CovenantsBlock rows={vm.bodies.covenants} onRelease={onReleaseControl} />;
}

function SignaturesBody({ vm, onOpenCodex }: GodRailBag): ReactElement {
  return <SignaturesBlock paths={vm.bodies.signatures} onOpenCodex={onOpenCodex} />;
}

function HooksBody({ gameState, onOpenAttachment }: GodRailBag): ReactElement {
  return <HooksBlock gameState={gameState} onOpenAttachment={onOpenAttachment} />;
}

export const GOD_RAIL_COMPONENTS: Record<GodRailSectionId, (bag: GodRailBag) => ReactElement | null> = {
  identity: IdentityBody,
  essence: EssenceBody,
  hand: HandBody,
  reaches: ReachesBody,
  mandate: MandateBody,
  covenants: CovenantsBody,
  signatures: SignaturesBody,
  hooks: HooksBody,
};
