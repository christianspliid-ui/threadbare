import React, { useEffect, useMemo, useState } from 'react';
import { FirstUseCaption, FirstUseCaptionZone } from '../shared/FirstUseCaption';
import { dismissFirstUseCaption } from '../shared/firstUseCaptionStore';
import type { ThreadedNode, ThreadCategory, SustainedControlNode, SustainedControlCategory } from '../../engine/retinue';
import { groupThreadedNodes, SUSTAIN_BAR_MIN_VISIBLE_FRACTION, SUSTAIN_LAPSE_RISK_TIGHTENING_TICKS } from '../../engine/retinue';
import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import type { BalanceEvent } from '../../types/balanceEval';
import type { ActiveEncounterDisplay } from './encounterNotificationRuntime';
import { SectionHeading } from '../shared/SectionHeading';
import { RowPicture, rowDressingAttrs } from '../shared/RowPicture';
import { RailTitle } from './frame/RailTitle';
import { listHeadingIcon, type ListHeadingId } from '../../data/view-content';
import type { EntityVisualDescriptor } from '../../engine/views/entityVisualResolver';
import { Icon } from '../shared/Icon';
import { ICON_FOR_THREAD_ROW_MARK } from '../../data/icons/conceptIcons';
import { Tooltip } from '../shared/Tooltip';
import { resolveTooltip } from '../../engine/tooltipResolver';
import { ActivityIcon, type ActivityKind } from '../shared/ActivityIcon';
import { EncounterBadge } from './EncounterBadge';
import type { EncounterBadgeModel } from './encounterBadgeModel';
import { ThreadTugBadge } from './ThreadTugBadge';
import type { ThreadTugBadgeModel } from './threadTugBadgeModel';
import { CrossroadsBadge } from './CrossroadsBadge';
import type { CrossroadsBadgeModel } from './crossroadsBadgeModel';
import { EntityNoticeBadge } from './EntityNoticeBadge';
import type { EntityNoticeBadgeModel } from './entityNoticeBadgeModel';
import { MomentBadge } from './MomentBadge';
import type { MomentBadgeModel } from './momentBadgeModel';
import { SphereIcon, sphereFromReach } from '../shared/SphereIcon';
import {
  getSustainedStatusLabel,
  getChampionBadgeLabel,
  sustainFlowWord,
  sustainSummarySentences,
  LAPSE_WARNING_TOOLTIPS,
} from '../../data/sustained-control-status-prose';
import {
  getEncounterActivityIconKey,
  getSelectedEncounterPoolCandidate,
} from './encounterActivityPresentation';
import type { AgentStrategicSummary } from '../../engine/strategicPresentation';
import type { AppointmentBadgeModel } from './appointmentBadgeModel';
import type { EncounterStakesRowLine } from './encounterStakesRows';
import type { StoryRisk } from '../../engine/lossWear';
import { StoryMeter } from './StoryMeter';
import { STRATEGIC_BADGE_BG_OPACITY } from '../../engine/strategicPresentation';
import { TICKS_PER_DAY } from '../../data/attention-constants';
import { TIER_PROMOTION_THRESHOLDS } from '../../data/influence-content';
import { PAUSE_MODE_MIN_TIER } from '../../types/encounterVisibility';
import { THREAD_PIP_LABEL } from '../../data/frame-content';

/**
 * THR-2125 R2.3 — a thread row's name: Text 700 at `--text-sm`, sentence case, for every
 * category. It wraps (decision 5) and is never the part that truncates; the marks after it
 * keep `flexShrink: 0`.
 *
 * THR-2165 — the name never breaks mid-word. Its floor is its longest word: `minWidth`
 * stays at the flex default (`auto` = min-content) and `overflowWrap: 'break-word'`
 * (unlike `anywhere`) does not lower that min-content. The row it sits in sets
 * `flexWrap: 'wrap'` (`ROW_HEAD_WRAP`), so a busy row (four `9+` badges on a warm
 * world) moves its marks to a second line instead of squeezing the name to one glyph.
 */
const ROW_NAME_STYLE: React.CSSProperties = {
  fontFamily: 'var(--font-body)',
  fontSize: 'var(--text-sm)',
  fontWeight: 700,
  flex: '1 1 auto',
  overflowWrap: 'break-word',
};

/**
 * THR-2193 — a thread row's story line (doing, appointment, stakes/result, and the two
 * sustained-control status lines) shows whole up to this many lines (Law 57: a panel with
 * room grows before it cuts); past it, it clamps with an ellipsis. The whole sentence
 * stays in the tooltip. The rail scrolls inside itself when full (Law 33).
 *
 * The plan set 3; the 1920×1080 capture measured the rail's text column at ~198 px
 * (not the estimated ~230), where a live stakes sentence of ~140 characters needs 5
 * lines and clipped at 3. Raised to 5 per the plan's kill criterion.
 */
export const THREAD_STORY_LINE_MAX_LINES = 5;

/** THR-2193 — the shared wrap-then-clamp style for a row's story line (same pattern as ChroniclePanel). */
export const STORY_LINE_CLAMP: React.CSSProperties = {
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: THREAD_STORY_LINE_MAX_LINES,
  overflow: 'hidden',
  overflowWrap: 'break-word',
  minWidth: 0,
};

/** The narrowest the doing phrase gets beside its progress word before the word wraps below. */
const DOING_PHRASE_MIN_EM = 10;

/** THR-2165 — the head row of a thread row: its marks wrap below the name when they do not fit. */
const ROW_HEAD_WRAP: React.CSSProperties = { flexWrap: 'wrap', rowGap: 4 };

/** Used only if the three-line kill criterion fires (plan § Kill criteria). */
export const THREAD_NAME_MAX_LINES = 2;

/**
 * THR-1893 — the "A chapter waits" pip's predicate: an agent row with a pending
 * encounter. The Ledger strip's Threads count reads this too, so the strip and the
 * rows never disagree.
 */
export function threadHasWaitingChapter(
  node: { id: string; category: string },
  activeEncounters: ReadonlyMap<string, unknown> | undefined,
): boolean {
  return node.category === 'agent' && !!activeEncounters?.has(node.id);
}

/**
 * THR-2155 — the mortal rows the panel lists. A relic or a place the god threads
 * (Beat 2 threads a relic) is not a mortal, so it does not count. A dead mortal's
 * row does count: holding two mortal rows means the player has bound a second,
 * which is what the "bind another" caption teaches.
 */
export function countMortalThreads(nodes: ReadonlyArray<{ category: string }>): number {
  return nodes.filter(n => n.category === 'agent').length;
}

/**
 * THR-2155 — whether the "bind another" caption is owed: exactly one mortal
 * thread. Its `{name}` is The First's (the one row at `the_first`, else the one
 * mortal held).
 */
export function nextThreadCaption(
  nodes: ReadonlyArray<{ category: string; name: string; courtPosition: string | null }>,
): { show: boolean; firstName: string | undefined } {
  const mortals = nodes.filter(n => n.category === 'agent');
  if (mortals.length !== 1) return { show: false, firstName: undefined };
  const first = mortals.find(n => n.courtPosition === 'the_first') ?? mortals[0];
  return { show: true, firstName: first.name || undefined };
}

// ─── Section config ───────────────────────────────────────────────

/**
 * Keys for the right-bar threads panel sections. Includes the five existing
 * thread categories plus two new sustained-control sections (THR-418):
 *  - `hex`: hex-level sustained controls (claims, wards, cultivations).
 *  - `source`: sublocation-level sustained controls (sanctified springs etc.).
 *
 * Location-targeted sustained controls fold into the existing `location` section
 * via `sustainedControlsByLocationId` rather than getting their own section.
 */
type ThreadSectionKey = ThreadCategory | 'hex' | 'source';

const SECTION_ORDER: ThreadSectionKey[] = [
  'agent', 'location', 'faction', 'army', 'artifact',
  'hex', 'source',
];

const SECTION_LABELS: Record<ThreadSectionKey, string> = {
  agent: 'Agents',
  location: 'Locations',
  faction: 'Factions',
  army: 'Armies',
  artifact: 'Artifacts',
  hex: 'Hexes',
  source: 'Sources',
};

/** THR-2103 (S7.3) — each section's row in `LIST_HEADING_ICONS` (Law 58). */
const SECTION_HEADING_IDS: Record<ThreadSectionKey, ListHeadingId> = {
  agent: 'threadsAgents',
  location: 'threadsLocations',
  faction: 'threadsFactions',
  army: 'threadsArmies',
  artifact: 'threadsArtifacts',
  hex: 'threadsHexes',
  source: 'threadsSources',
};

/**
 * Thread categories whose rows can carry an entity-notice badge.
 *
 * Agents came first (THR-666); factions joined when faction-scoped news stopped
 * toasting globally (THR-667). Kept as a set rather than inlined equality checks
 * so the next anchor kind is one entry, in one place, matching
 * `EntityNoticeAnchorKind` on the engine side.
 */
const NOTICE_BADGE_CATEGORIES: ReadonlySet<ThreadSectionKey> = new Set<ThreadSectionKey>([
  'agent', 'faction',
]);

const SUSTAINED_CATEGORY_ICON: Record<SustainedControlCategory, ActivityKind> = {
  hex: 'hex-claim',
  source: 'source-bound',
  location: 'claim-flag',
};

// ─── Props ────────────────────────────────────────────────────────

interface ThreadsPanelProps {
  threadedNodes: ThreadedNode[];
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string, category: ThreadCategory) => void;
  onCenterOnHex: (locationIdOrHexCoords: string) => void;
  onZoomToLocation?: (locationId: string) => void;
  /** False while Mortal Thread is not in the hand (the bind lesson): the "bind another" caption waits. Absent = true. */
  canBindAnother?: boolean;
  activeEncounters?: Map<string, { encounter: ActiveEncounterDisplay; template: UnifiedActionTemplate }>;
  agentEncounterDecisions?: Map<string, BalanceEvent>;
  onToggleAttentionMode?: (threadEdgeId: string) => AttentionToggleOutcome | void;
  /** Per-agent strategic summaries for badge display. Only agents with strategic activity will have entries. */
  agentStrategicSummaries?: Map<string, AgentStrategicSummary>;
  /**
   * THR-664: pending encounter notifications keyed by the thread row they anchor
   * to. Replaces the global encounter toast queue — encounter activity shows on
   * the entity's own card.
   */
  encounterBadges?: Map<string, EncounterBadgeModel>;
  /** Opens the encounter modal for a badge's primary notification. */
  onOpenEncounterBadge?: (badge: EncounterBadgeModel) => void;
  /**
   * THR-665: unattended thread tugs keyed by the row they anchor to. Replaces the
   * map's tug vibration — the shaping-tier signal shows on the entity's own card.
   */
  tugBadges?: Map<string, ThreadTugBadgeModel>;
  /** Attends a tug badge's primary tug and selects the agent. */
  onAttendTugBadge?: (badge: ThreadTugBadgeModel) => void;
  /** THR-1928: threaded mortals torn between roads, keyed by agent id (the Crossroads). */
  crossroadsBadges?: Map<string, CrossroadsBadgeModel>;
  /** Opens the torn mortal's page at the Crossroads row. */
  onOpenCrossroadsBadge?: (badge: CrossroadsBadgeModel) => void;
  /**
   * THR-666: per-agent beats (becomings, complications, milestones) keyed by the
   * row they anchor to. Replaces their global toasts — unthreaded agents never
   * appear here, since the threading gate drops their notifications upstream.
   * THR-667: also keyed by faction node id, for beats inside a threaded faction.
   */
  noticeBadges?: Map<string, EntityNoticeBadgeModel>;
  /** Opens the anchor's thread and clears its pending notices. */
  onOpenNoticeBadge?: (badge: EntityNoticeBadgeModel) => void;
  /**
   * THR-1299 slice 4: unacknowledged moments of a mortal's long work keyed by
   * agent id. The recovery route for what an interrupt already showed, and the
   * only route for badge-tier moments (foundings, a muted mortal's news).
   */
  momentBadges?: Map<string, MomentBadgeModel>;
  /** Opens the badge's newest record in the moment card. Clears nothing. */
  onOpenMomentBadge?: (badge: MomentBadgeModel) => void;
  /**
   * THR-1479: the clock line for a mortal holding an appointment, keyed by agent
   * id — *keeps a promise at the Crossroads · four days*. Read off the seed
   * queue, so the row cannot disagree with the sheet about the same meeting.
   */
  appointmentBadges?: Map<string, AppointmentBadgeModel>;
  /**
   * THR-1727: the line an agent row names its story by, keyed by agent id — the
   * opening stakes line while an encounter is live, the result line once it
   * resolves, until the next encounter replaces it.
   */
  encounterStakesLines?: Map<string, EncounterStakesRowLine>;
  /** 2026-12-26: how near each held mortal's story is to ending (`storyRiskOf`), by agent id. */
  storyRisks?: Map<string, StoryRisk>;
  /**
   * Sustained-control rows from `getSustainedControlNodes`. THR-418 — renders Hexes
   * and Sources sections in the right-bar plus a folded "claim status" line on
   * location rows when an effect targets a thread'd location.
   *
   * Optional for backward compat: when undefined, no new sections appear.
   */
  sustainedControls?: SustainedControlNode[];
  /**
   * Optional callback invoked when a champion chip is clicked (agent rows).
   * Typically opens AgentProfileModal at the appropriate tab.
   */
  onChampionChipClick?: (agentId: string) => void;
  /**
   * THR-2103 (S7.1) — each threaded row's picture, keyed by node id, resolved by the host
   * (`LedgerRail`) so the panel never reads the graph: a mortal's face (knowledge-gated,
   * Law 8), a place's picture, a faction's arms, an army's or relic's tile. A row with no
   * entry draws without a picture.
   */
  threadVisuals?: Readonly<Record<string, EntityVisualDescriptor | null>>;
}

// ─── Compact row props ────────────────────────────────────────────

interface CompactThreadRowProps {
  node: ThreadedNode;
  isSelected: boolean;
  onNodeSelect: (nodeId: string, category: ThreadCategory) => void;
  onCenterOnHex: (locationId: string) => void;
  activeEncounters?: Map<string, { encounter: ActiveEncounterDisplay; template: UnifiedActionTemplate }>;
  agentEncounterDecision?: BalanceEvent;
  onToggleAttentionMode?: (threadEdgeId: string) => AttentionToggleOutcome | void;
  /** Strategic summary for this agent, if they have active strategic activity. */
  strategicSummary?: AgentStrategicSummary;
  /** THR-1479: the appointment clock line for this mortal, if they hold one. */
  appointmentBadge?: AppointmentBadgeModel;
  /** THR-1727: the row's stakes line (live) or result line (resolved), if any. */
  encounterStakesLine?: EncounterStakesRowLine;
  /** 2026-12-26: the row's quintessence meter, for a mortal the god holds. */
  storyRisk?: StoryRisk;
  /** THR-664: pending encounter notifications anchored to this row, if any. */
  encounterBadge?: EncounterBadgeModel;
  /** Opens the encounter modal for the badge's primary notification. */
  onOpenEncounterBadge?: (badge: EncounterBadgeModel) => void;
  /** THR-665: unattended thread tug anchored to this row, if any. */
  tugBadge?: ThreadTugBadgeModel;
  /** Attends the tug badge's primary tug and selects the agent. */
  onAttendTugBadge?: (badge: ThreadTugBadgeModel) => void;
  /** THR-1928: the torn badge, if this mortal is torn between roads. */
  crossroadsBadge?: CrossroadsBadgeModel;
  onOpenCrossroadsBadge?: (badge: CrossroadsBadgeModel) => void;
  /** THR-666/THR-667: unread notices anchored to this row (agent or faction), if any. */
  noticeBadge?: EntityNoticeBadgeModel;
  /** Opens the anchor's thread and clears its pending notices. */
  onOpenNoticeBadge?: (badge: EntityNoticeBadgeModel) => void;
  /** THR-1299: unacknowledged moments of this mortal's long work, if any. */
  momentBadge?: MomentBadgeModel;
  /** Opens the badge's newest record in the moment card. */
  onOpenMomentBadge?: (badge: MomentBadgeModel) => void;
  /**
   * THR-418: optional click handler for the champion chip on agent rows.
   * When omitted, the chip renders as a static badge with no click affordance.
   */
  onChampionChipClick?: (agentId: string) => void;
  /**
   * THR-418: location rows can carry a one-line "claim status" derived from
   * any sustained controls targeting them. Optional.
   */
  locationClaimStatus?: string | null;
  /** THR-2103 — the row's picture (decision 3: it replaces the initials medallion). */
  visual?: EntityVisualDescriptor | null;
}

// ─── Utility functions ────────────────────────────────────────────

// THR-1008: `EncounterPoolModal` and its five formatters lived here until this
// commit. THR-664 removed the row button that opened them on 2026-07-19 and said
// so in its own message — "EncounterPoolModal is retained per the ticket's
// cleanup rule but now has no entry point" — because the agent detail panel's
// Encounter Pool section was verified a superset. The state was only ever set to
// `null`, so `<Modal open={state !== null}>` could never open, and the raw
// magnitudes THR-1008 was filed against ("Score 0.42 · completion 65%", the
// pipe-delimited meta strip) had not reached a player since. Deleting the copy
// removes those two findings at source; the live surface they described is
// `EncounterDecisionPanel` in ThreadDetailView, gated in the same commit.
//
// Fallout: `groupEncounterPoolCandidates` survives — ThreadDetailView now uses
// it to collapse the ranked pool for normal play. `summarizeEncounterPoolDominance`
// did not, and was pruned with its tests by THR-1089's dead-code sweep.

// ─── Sub-components ───────────────────────────────────────────────

/**
 * What a toggle click returned (THR-1715). `ok: false` carries the refusal's
 * reason so the toggle can say why (Law 47) instead of doing nothing visible.
 */
export type AttentionToggleOutcome = { ok: true } | { ok: false; reason: string };

/** Registry id for a refusal reason's explanation; unknown reasons fall back to the generic. */
const ATTENTION_REFUSAL_TOOLTIP: Record<string, string> = {
  thread_too_thin: 'ui.attention.thread_too_thin',
};

/** Days a new thread is held before its mortal can stop the world. */
const DAYS_UNTIL_A_THREAD_CAN_ASK = Math.ceil(TIER_PROMOTION_THRESHOLDS[PAUSE_MODE_MIN_TIER] / TICKS_PER_DAY);

function fillName(text: string | undefined, name: string): string {
  return (text ?? '').replace(/{name}/g, name);
}

/** Switch track geometry (THR-1783, NFP #1) — a knob that slides is what says "control", not "status". */
const ATTENTION_SWITCH_TRACK_W = 22;
const ATTENTION_SWITCH_TRACK_H = 12;
const ATTENTION_SWITCH_KNOB = 8;

/**
 * The attention toggle (THR-1715 U1). Reads the true mode after every click:
 * **Asks you** (pause — her important moments stop the world) or **Lives on**
 * (auto — her moments resolve on their own). Copy comes from the tooltip
 * registry (Law 17); a refused click shakes and shows its reason (Law 47).
 *
 * THR-1783: warm playtesters (3/3) read the old dot-plus-label as a status and
 * flipped it by accident. It now wears a switch — a bordered pill with a sliding
 * knob — and says so to assistive tech (`role="switch"`, checked = Asks you).
 */
export function AutoToggle({ asking, name, onToggle }: {
  asking: boolean;
  name: string;
  onToggle: () => AttentionToggleOutcome | void;
}) {
  const [hov, setHov] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const entry = resolveTooltip(asking ? 'ui.attention.asks' : 'ui.attention.lives_on');
  const label = entry?.label ?? (asking ? 'Asks you' : 'Lives on');
  const otherLabel = resolveTooltip(asking ? 'ui.attention.lives_on' : 'ui.attention.asks')?.label
    ?? (asking ? 'Lives on' : 'Asks you');
  const switchHint = (resolveTooltip('ui.attention.switch_hint')?.desc ?? '').replace(/{other}/g, otherLabel);
  const refusalEntry = refusal
    ? resolveTooltip(ATTENTION_REFUSAL_TOOLTIP[refusal] ?? 'ui.attention.thread_too_thin')
    : null;
  return (
    <Tooltip
      label={refusalEntry?.label ?? label}
      desc={refusalEntry
        ? fillName(refusalEntry.desc, name).replace(/{days}/g, String(DAYS_UNTIL_A_THREAD_CAN_ASK))
        : [fillName(entry?.desc, name), switchHint].filter(Boolean).join(' ')}
      focusable={false}
    >
      <button
        key={shakeKey}
        type="button"
        role="switch"
        aria-checked={asking}
        data-testid="attention-toggle"
        data-attention-mode={asking ? 'pause' : 'auto_resolve'}
        className={refusal ? 'anim-shake-no' : undefined}
        onClick={(e) => {
          e.stopPropagation();
          const outcome = onToggle();
          if (outcome && !outcome.ok) {
            setRefusal(outcome.reason);
            setShakeKey(k => k + 1);
          } else {
            setRefusal(null);
          }
        }}
        onMouseEnter={() => setHov(true)}
        onMouseLeave={() => setHov(false)}
        aria-label={asking
          ? `${label}: ${name}'s important moments stop the world. Click so they resolve on their own.`
          : `${label}: ${name}'s moments resolve on their own. Click so they stop and ask you.`}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          padding: '2px 8px 2px 4px',
          background: hov ? 'var(--bg-hover)' : 'transparent',
          border: `1px solid ${hov ? 'var(--border-gold-strong)' : 'var(--border-medium)'}`,
          borderRadius: 999,
          color: asking ? 'var(--text-secondary)' : 'var(--text-muted)',
          fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)',
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        <span aria-hidden data-testid="attention-toggle-track" style={{
          position: 'relative', flexShrink: 0,
          width: ATTENTION_SWITCH_TRACK_W, height: ATTENTION_SWITCH_TRACK_H,
          borderRadius: ATTENTION_SWITCH_TRACK_H / 2,
          background: asking ? 'var(--accent-gold-dim)' : 'transparent',
          border: `1px solid ${asking ? 'var(--accent-gold-dim)' : 'currentColor'}`,
          boxSizing: 'border-box',
        }}>
          <span style={{
            position: 'absolute', top: '50%',
            left: asking ? ATTENTION_SWITCH_TRACK_W - ATTENTION_SWITCH_KNOB - 3 : 1,
            width: ATTENTION_SWITCH_KNOB, height: ATTENTION_SWITCH_KNOB,
            marginTop: -ATTENTION_SWITCH_KNOB / 2,
            borderRadius: '50%',
            background: asking ? 'var(--bg-deep)' : 'currentColor',
            transition: 'left 120ms ease-out',
          }} />
        </span>
        {label}
      </button>
    </Tooltip>
  );
}

// ─── CompactThreadRow ─────────────────────────────────────────────

function CompactThreadRow({
  node,
  isSelected,
  onNodeSelect,
  onCenterOnHex,
  activeEncounters,
  agentEncounterDecision,
  onToggleAttentionMode,
  strategicSummary,
  appointmentBadge,
  encounterStakesLine,
  storyRisk,
  encounterBadge,
  onOpenEncounterBadge,
  tugBadge,
  onAttendTugBadge,
  crossroadsBadge,
  onOpenCrossroadsBadge,
  noticeBadge,
  onOpenNoticeBadge,
  momentBadge,
  onOpenMomentBadge,
  onChampionChipClick,
  locationClaimStatus,
  visual,
}: CompactThreadRowProps) {
  // THR-418: champion-chip presence only matters for agent rows.
  const championTemplateId = node.category === 'agent' ? node.championTemplateId : null;
  const championLabel = championTemplateId ? getChampionBadgeLabel(championTemplateId) : null;
  const [hovered, setHovered] = useState(false);
  const isDormant = node.category === 'agent' && node.courtPosition === 'dormant';

  // Sphere for border color and portrait tint
  const sphere: string | null =
    node.category === 'agent' ? (sphereFromReach(node.primaryDomain) ?? null)
    : node.category === 'faction' ? (node.dominantSphere ?? null)
    : null;

  const borderColor = isDormant
    ? 'var(--text-muted)'
    : sphere
      ? (isSelected ? `var(--sphere-${sphere}-bright)` : `var(--sphere-${sphere})`)
      : 'var(--accent-gold-dim)';

  // Agent-specific encounter data
  const agentEncounter =
    node.category === 'agent' && activeEncounters
      ? activeEncounters.get(node.id)
      : undefined;
  const encounterDecisionCandidate = node.category === 'agent'
    ? getSelectedEncounterPoolCandidate(agentEncounterDecision)
    : null;

  // Activity icon kind (agents only)
  const activityKind = node.category === 'agent'
    ? (agentEncounter
        ? getEncounterActivityIconKey(agentEncounter.template.encounterType)
        : encounterDecisionCandidate
          ? getEncounterActivityIconKey(
              encounterDecisionCandidate.encounterType,
              agentEncounterDecision?.decisionType,
            )
          : 'hourglass' as const)
    : null;

  // Strategic badge — the calling replaces the family glyph (THR-1299 slice 5) and draws its
  // carved icon (THR-1907).
  const familyPresentation = strategicSummary
    ? { icon: strategicSummary.calling.icon, color: strategicSummary.calling.color, label: strategicSummary.calling.title }
    : null;
  // The row's doing-line (THR-1434): what the mortal is in the middle of, in words —
  // the work as a phrase plus the progress or the trouble word (composed once in
  // `getAgentStrategicSummary`, so the sheet says the same); else what they hold,
  // "and more" rather than a count (Law 13); else nothing — never an "idle" label.
  const strategicBadgeText = strategicSummary
    ? (() => {
        if (strategicSummary.activeProject) {
          return strategicSummary.activeProject.doingLine;
        }
        if (strategicSummary.primaryControl) {
          const suffix = strategicSummary.controlCount > 1 ? ' and more' : '';
          return `holds ${strategicSummary.primaryControl.targetName}${suffix}`;
        }
        return null;
      })()
    : null;
  // The tooltip says the whole of it: the activity line the world composed.
  const strategicBadgeDesc = strategicSummary?.activeProject
    ? strategicSummary.activeProject.displayName
    : strategicBadgeText ?? undefined;

  // Secondary info line
  let secondaryInfo = '';
  let eyeLocationId: string | null = null;

  if (node.category === 'agent') {
    // THR-664: the location line is gone from agent rows — it duplicates the
    // detail panel and the row needs the space for the encounter badge. The zoom
    // affordance still resolves to the same location.
    eyeLocationId = node.locationId;
  } else if (node.category === 'location') {
    secondaryInfo = node.controllingFaction
      ? node.controllingFaction + ' \u00b7 ' + node.prosperityLabel
      : node.prosperityLabel;
    eyeLocationId = node.id;
  } else if (node.category === 'faction') {
    const spherePart = node.dominantSphere ? node.dominantSphere + ' sphere \u00b7 ' : '';
    secondaryInfo = spherePart + node.territoryCount + ' hexes \u00b7 ' + node.memberCount + ' members';
  } else if (node.category === 'army') {
    secondaryInfo = node.size + ' strong \u00b7 ' + node.objective;
  } else if (node.category === 'artifact') {
    if (node.bearerName) {
      secondaryInfo = 'Carried by ' + node.bearerName;
    } else if (node.locationName) {
      secondaryInfo = 'In ' + node.locationName + ' vaults';
    } else {
      secondaryInfo = '(location unknown)';
    }
  }

  // Strength bar color: sphere-tinted when healthy, yellow/red when damaged
  const strengthBarColor = sphere && node.threadStrength > 0.5
    ? `var(--sphere-${sphere})`
    : node.threadStrength > 0.25 ? '#e0a020' : '#b03030';

  return (
    <div
      role="listitem"
      aria-selected={isSelected}
      data-testid="thread-entry"
      {...rowDressingAttrs(visual, visual !== undefined)}
      onClick={() => onNodeSelect(node.id, node.category)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderLeft: `3px solid ${borderColor}`,
        borderTop: `1px solid ${isSelected ? 'rgba(212,160,64,0.3)' : 'var(--border-subtle)'}`,
        borderRight: `1px solid ${isSelected ? 'rgba(212,160,64,0.3)' : 'var(--border-subtle)'}`,
        borderBottom: `1px solid ${isSelected ? 'rgba(212,160,64,0.3)' : 'var(--border-subtle)'}`,
        borderRadius: 4,
        background: isSelected ? 'var(--accent-gold-glow)' : hovered ? 'var(--bg-hover)' : 'var(--bg-surface)',
        outline: isSelected ? '1px solid var(--border-accent)' : 'none',
        opacity: isDormant ? 0.5 : 1,
        cursor: 'pointer',
        transition: 'background-color .15s ease',
        marginBottom: 2,
      }}
    >
      {/* Main row: picture + content */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 12px 10px 9px' }}>
        {/* THR-2103 (decision 3): every row's picture at chip size — the face (or the
            designed tile, or the silhouette below `recognised`) replaces the initials. */}
        <RowPicture visual={visual} testId="thread-visual" />

        {/* Content column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
          {/* Row 1: name · strategic glyph · activity icon · zoom · sphere icon */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, ...ROW_HEAD_WRAP }}>
            {/* Priority pip — visible when this thread has a pending encounter (THR-340 §5.8) */}
            {threadHasWaitingChapter(node, activeEncounters) && agentEncounter && (
              <Tooltip id="ui.thread_priority_pip">
                <span
                  data-testid="thread-priority-pip"
                  aria-label={THREAD_PIP_LABEL}
                  style={{
                    display: 'inline-block',
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    backgroundColor: 'var(--accent-gold, #d4a040)',
                    boxShadow: '0 0 6px var(--accent-gold, #d4a040)',
                    flexShrink: 0,
                    animation: 'mark-pulse 1.6s ease-in-out infinite',
                  }}
                />
              </Tooltip>
            )}
            {/* THR-2125 R2.3 — the row's name is its whole job: Text 700, wraps, never cut. */}
            <span
              data-row-name=""
              style={{
                ...ROW_NAME_STYLE,
                color: isSelected ? 'var(--accent-gold)' : 'var(--text-primary)',
              }}
            >
              {node.name}
            </span>

            {/* The calling's icon */}
            {familyPresentation && (
              <Tooltip
                label={familyPresentation.label}
                desc={strategicBadgeDesc}
              >
                <span
                  data-testid="thread-calling-icon"
                  style={{ display: 'inline-flex', color: familyPresentation.color, flexShrink: 0, lineHeight: 1 }}
                >
                  <Icon name={familyPresentation.icon} size="floor" decorative />
                </span>
              </Tooltip>
            )}

            {/* Activity icon — agents only */}
            {node.category === 'agent' && activityKind && (
              <ActivityIcon kind={activityKind} size={18} color="var(--text-secondary)" />
            )}

            {/* THR-664: encounter badge — the row's encounter affordance. Pending
                beats and unread aftermath surface here instead of a global toast. */}
            {encounterBadge && onOpenEncounterBadge && (
              <EncounterBadge badge={encounterBadge} onOpen={onOpenEncounterBadge} />
            )}

            {/* THR-665: tug badge — the row's "about to happen" affordance. Replaces
                the map's tug vibration; clicking attends the tug for its stated cost. */}
            {tugBadge && onAttendTugBadge && (
              <ThreadTugBadge badge={tugBadge} onAttend={onAttendTugBadge} />
            )}

            {/* THR-1928: torn badge — this mortal is torn between roads; clicking opens
                their page at the Crossroads row. A badge, never an interrupt (Law 15). */}
            {crossroadsBadge && onOpenCrossroadsBadge && (
              <CrossroadsBadge badge={crossroadsBadge} onOpen={onOpenCrossroadsBadge} />
            )}

            {/* THR-666: notice badge — word of this agent. Becomings, complications
                and milestones land here instead of the global toast queue; agents
                the player holds no thread to never produce one. THR-667: faction
                rows carry the same badge, for shifts inside the faction. */}
            {noticeBadge && onOpenNoticeBadge && (
              <EntityNoticeBadge badge={noticeBadge} onOpen={onOpenNoticeBadge} />
            )}

            {/* THR-1299: moment badge — their long work turned. The recovery route
                for a moment the interrupt already showed, and the only route for
                badge-tier ones. Opens the same card; clears nothing. */}
            {momentBadge && onOpenMomentBadge && (
              <MomentBadge badge={momentBadge} onOpen={onOpenMomentBadge} />
            )}

            {/* Zoom to location */}
            {eyeLocationId && (
              <button
                type="button"
                aria-label={`Center map on ${node.name}`}
                onClick={(e) => { e.stopPropagation(); onCenterOnHex(eyeLocationId!); }}
                style={{
                  width: 22, height: 22, padding: 0,
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="6" />
                  <path d="M11 8 L11 14 M8 11 L14 11" />
                  <path d="M20 20 L16 16" />
                </svg>
              </button>
            )}

            {/* Sphere icon — agents only */}
            {node.category === 'agent' && sphere && (
              <SphereIcon sphere={sphere} size={16} />
            )}

            {/* 2026-12-26: how much of this mortal is left, and the chance a loss ends it. */}
            {node.category === 'agent' && storyRisk && (
              <StoryMeter risk={storyRisk} name={node.name} />
            )}
          </div>

          {/* Row 2: secondary info */}
          {secondaryInfo && (
            <div
              className="truncate"
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: 'var(--text-sm)',
                color: 'var(--text-tertiary)',
                lineHeight: 1.4,
              }}
            >
              {secondaryInfo}
            </div>
          )}

          {/* THR-418 — claim status on location rows when a sustained control targets this location */}
          {node.category === 'location' && locationClaimStatus && (
            <div
              data-testid="location-claim-status"
              style={{
                ...STORY_LINE_CLAMP,
                fontFamily: 'var(--font-body)',
                fontSize: 'var(--text-xs)',
                fontStyle: 'italic',
                color: 'var(--text-tertiary)',
                lineHeight: 1.3,
              }}
            >
              {locationClaimStatus}
            </div>
          )}

          {/* THR-418 — champion chip on agent rows when championEffectId is set */}
          {node.category === 'agent' && championLabel && (
            <div>
              <button
                type="button"
                data-testid="champion-chip"
                data-champion-template-id={championTemplateId ?? ''}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onChampionChipClick) onChampionChipClick(node.id);
                }}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  padding: '1px 6px',
                  border: '1px solid var(--accent-gold)',
                  borderRadius: 999,
                  fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)', // THR-2125 R2.4
                  color: 'var(--accent-gold)',
                  backgroundColor: 'transparent',
                  cursor: onChampionChipClick ? 'pointer' : 'default',
                }}
                aria-label={`${championLabel} — open their page`}
              >
                <Icon name={ICON_FOR_THREAD_ROW_MARK.champion} size="floor" decorative /> {championLabel}
              </button>
            </div>
          )}

          {/* THR-2229 — a First the Return took out of the god's hand reads the ending's
              word ("Gone", "Transcended"), never "Aspect". */}
          {node.category === 'agent' && node.endingWord && (
            <div>
              <span
                data-testid="thread-ending-word"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  padding: '1px 6px',
                  border: '1px solid var(--border-subtle, var(--text-tertiary))',
                  borderRadius: 'var(--radius-chip)',
                  fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)',
                  color: 'var(--text-secondary)',
                  backgroundColor: 'transparent',
                }}
              >
                {node.endingWord}
              </span>
            </div>
          )}

          {/* THR-479 — Aspect badge on agent rows for living Aspects of the god */}
          {node.category === 'agent' && node.isAspect && !node.endingWord && (
            <div>
              <Tooltip id="ui.aspect_badge">
                <span
                  data-testid="aspect-badge"
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '1px 6px',
                    border: '1px solid var(--sphere-star-bright, var(--accent-gold))',
                    borderRadius: 999,
                    fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)', // THR-2125 R2.4
                    color: 'var(--sphere-star-bright, var(--accent-gold))',
                    backgroundColor: 'transparent',
                  }}
                  aria-label="An aspect of the god — the apex beyond the five tiers"
                >
                  <Icon name={ICON_FOR_THREAD_ROW_MARK.aspect} size="floor" decorative /> Aspect
                </span>
              </Tooltip>
            </div>
          )}

          {/* Strategic badge row (agents with active strategic activity) */}
          {node.category === 'agent' && strategicBadgeText && familyPresentation && (
            <Tooltip label={familyPresentation.label} desc={strategicBadgeDesc}>
              <div
                data-testid="thread-doing-line"
                style={{
                  padding: '1px 4px',
                  borderRadius: 4,
                  // THR-2193: the line wraps rather than cuts while the rail has room (Law 57),
                  // up to THREAD_STORY_LINE_MAX_LINES; a hit area a pointer can land on (Law 46).
                  minHeight: 24,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontFamily: 'var(--font-body)',
                  fontSize: 'var(--text-xs)',
                  lineHeight: 1.2,
                  color: familyPresentation.color,
                  backgroundColor: `color-mix(in srgb, ${familyPresentation.color} ${Math.round(STRATEGIC_BADGE_BG_OPACITY * 100)}%, transparent)`,
                }}
              >
                <Icon name={familyPresentation.icon} size="floor" decorative style={{ flexShrink: 0 }} />
                {strategicSummary?.activeProject ? (
                  // THR-2193: phrase and word share an inner box aligned to its bottom, so the
                  // word sits on the phrase's last line however many lines the phrase wraps to.
                  // A long word used to squeeze the phrase into a column a word or two wide; the
                  // phrase now keeps DOING_PHRASE_MIN_EM and the word drops below it instead.
                  <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 4, minWidth: 0, flex: '1 1 auto' }}>
                    {/* THR-1962: the phrase wraps and, past the cap, clamps; the progress word
                        never cuts — it is the part the player needs (Law 57). */}
                    <span data-testid="thread-doing-phrase" style={{ ...STORY_LINE_CLAMP, flex: `1 1 ${DOING_PHRASE_MIN_EM}em` }}>{strategicSummary.activeProject.phrase}</span>
                    <span data-testid="thread-doing-word" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                      — {strategicSummary.activeProject.word}
                    </span>
                  </span>
                ) : (
                  <span data-testid="thread-doing-phrase" style={STORY_LINE_CLAMP}>{strategicBadgeText}</span>
                )}
              </div>
            </Tooltip>
          )}

          {/* THR-1479: the appointment clock line — a promise to be somewhere by
              a time, in words; the regime on hover. Same shape as the doing-line
              above: it wraps before it cuts (Law 57, THR-2193). */}
          {node.category === 'agent' && appointmentBadge && (
            <Tooltip label="A promise to keep" desc={appointmentBadge.desc}>
              <div
                data-testid="thread-appointment-line"
                data-appointment-regime={appointmentBadge.readout.regime}
                style={{
                  padding: '1px 4px',
                  borderRadius: 4,
                  minHeight: 24,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontFamily: 'var(--font-body)',
                  fontSize: 'var(--text-xs)',
                  lineHeight: 1.2,
                  color: appointmentBadge.readout.broken ? 'var(--text-danger, var(--text-muted))' : 'var(--text-secondary)',
                  backgroundColor: 'color-mix(in srgb, var(--text-secondary) 8%, transparent)',
                }}
              >
                <Icon name={ICON_FOR_THREAD_ROW_MARK.appointment} size="floor" decorative style={{ flexShrink: 0 }} />
                <span data-testid="thread-appointment-text" style={STORY_LINE_CLAMP}>{appointmentBadge.text}</span>
              </div>
            </Tooltip>
          )}

          {/* THR-1727: the story line — what this mortal's encounter is about while
              it runs, and how it ended after. Same shape as the doing-line: it
              wraps before it cuts (Law 57, THR-2193); the whole sentence on hover (Law 55). */}
          {node.category === 'agent' && encounterStakesLine && (
            <Tooltip
              label={encounterStakesLine.kind === 'result' ? 'How it ended' : 'What is at stake'}
              desc={encounterStakesLine.text}
            >
              <div
                data-testid="thread-stakes-line"
                data-stakes-kind={encounterStakesLine.kind}
                style={{
                  padding: '1px 4px',
                  minHeight: 24,
                  display: 'flex',
                  alignItems: 'center',
                  fontFamily: 'var(--font-body)',
                  fontSize: 'var(--text-xs)',
                  fontStyle: 'italic',
                  lineHeight: 1.2,
                  color: 'var(--text-secondary)',
                }}
              >
                <span data-testid="thread-stakes-text" style={STORY_LINE_CLAMP}>{encounterStakesLine.text}</span>
              </div>
            </Tooltip>
          )}

          {/* Row 3: auto toggle (agents only).
              THR-664 removed the encounter-pool button and the action chip — both
              duplicate the agent detail panel, and the encounter affordance is now
              the badge in row 1. */}
          {node.category === 'agent' && node.courtPosition && onToggleAttentionMode && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <div style={{ marginLeft: 'auto' }}>
                <FirstUseCaptionZone id="asks_you">
                  <AutoToggle
                    asking={node.attentionMode === 'pause'}
                    name={node.name}
                    onToggle={() => onToggleAttentionMode(node.threadEdgeId)}
                  />
                </FirstUseCaptionZone>
              </div>
            </div>
          )}
          {/* THR-1986 — "Asks you" says The First's chapters keep happening either way.
              One row only: the caption store limits by id, so a caption on every court
              row would break the two-at-once rule. */}
          {node.category === 'agent' && node.courtPosition === 'the_first' && onToggleAttentionMode && (
            <FirstUseCaption id="asks_you" name={node.name} />
          )}
        </div>
      </div>

      {/* Thread strength bar — full-width band at the bottom of the row */}
      {node.threadStrength < 1.0 && (
        <div style={{
          position: 'relative', height: 2, borderRadius: 1,
          backgroundColor: 'rgba(255,255,255,0.07)',
          overflow: 'hidden',
        }}>
          <div style={{
            position: 'absolute', left: 0, top: 0, bottom: 0,
            width: `${Math.round(node.threadStrength * 100)}%`,
            backgroundColor: strengthBarColor,
            transition: 'width 0.6s ease, background-color 0.4s ease',
          }} />
        </div>
      )}
    </div>
  );
}

// ─── SustainedControlRow (THR-418) ────────────────────────────────

interface SustainedControlRowProps {
  node: SustainedControlNode;
  onCenterOnHex: (hexLabel: string) => void;
}

// THR-1008: the sustain hover used to read
// `−12 per tick · +5 per tick (net −7) / Active 40 ticks / Runway: ~6 ticks`.
// Every figure in it is a raw magnitude on a player-facing surface (Law 13), and
// the `Runway:` / `Active` heads are the key:value strip Law 16 outlaws. It now
// bands through `sustainSummarySentences`; the raw numbers stay in the trace.

/**
 * The sustained-control row's status line: authored status prose, then the
 * per-turn flow as words. The row used to append `⤓ 12/tick` / `⤒ 5/tick` here
 * — raw magnitudes on a player-facing surface (THR-1008, Law 13). The glyphs
 * survive as the direction cue; only the figures became words.
 *
 * The lapse warning wraps the whole line rather than sitting in a `title=`, so
 * the copy renders through the one tooltip component (Law 17) — the prose still
 * lives in its content table, `LAPSE_WARNING_TOOLTIPS`.
 */
function StatusLine({
  statusLabel,
  lapseTooltip,
  costWord,
  incomeWord,
}: {
  statusLabel: string;
  lapseTooltip: string | null;
  costWord: string | null;
  incomeWord: string | null;
}) {
  const line = (
    <div
      data-testid="sustained-status-line"
      style={{
        ...STORY_LINE_CLAMP,
        fontFamily: 'var(--font-body)',
        fontSize: 'var(--text-xs)',
        fontStyle: 'italic',
        color: 'var(--text-tertiary)',
        lineHeight: 1.3,
      }}
    >
      {statusLabel}
      {costWord && (
        <span style={{ marginLeft: 6, color: 'var(--text-muted)', fontStyle: 'normal' }}>
          {costWord} draw
        </span>
      )}
      {incomeWord && (
        <span style={{ marginLeft: 6, color: 'var(--accent-gold)', fontStyle: 'normal' }}>
          {incomeWord} return
        </span>
      )}
    </div>
  );

  if (!lapseTooltip) return line;
  return <Tooltip label="Lapsing" desc={lapseTooltip}>{line}</Tooltip>;
}

function SustainedControlRow({ node, onCenterOnHex }: SustainedControlRowProps) {
  const [hovered, setHovered] = useState(false);
  const sphere = node.primarySphere;
  const borderColor = sphere
    ? `var(--sphere-${sphere})`
    : 'var(--accent-gold-dim)';

  // Sustain-bar fraction: runway / TIGHTENING threshold, clamped to [MIN_VISIBLE, 1].
  let barFraction = 1;
  if (Number.isFinite(node.runwayTicks)) {
    barFraction = Math.max(
      SUSTAIN_BAR_MIN_VISIBLE_FRACTION,
      Math.min(1, node.runwayTicks / SUSTAIN_LAPSE_RISK_TIGHTENING_TICKS),
    );
  }

  const barColor = node.lapseRisk === 'critical'
    ? '#b03030'
    : node.lapseRisk === 'tightening'
      ? '#e0a020'
      : sphere
        ? `var(--sphere-${sphere})`
        : 'var(--accent-gold-dim)';

  const statusLabel = getSustainedStatusLabel(node.templateId, node.lapseRisk);
  const hexLabel = `${node.hexCol},${node.hexRow}`;

  const showLapseTooltip = node.lapseRisk === 'critical';
  const lapseTooltip = LAPSE_WARNING_TOOLTIPS[node.category];

  return (
    <div
      role="listitem"
      data-testid="sustained-control-row"
      data-effect-id={node.effectId}
      data-template-id={node.templateId}
      data-lapse-risk={node.lapseRisk}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderLeft: `3px solid ${borderColor}`,
        borderTop: '1px solid var(--border-subtle)',
        borderRight: '1px solid var(--border-subtle)',
        borderBottom: '1px solid var(--border-subtle)',
        borderRadius: 4,
        background: hovered ? 'var(--bg-hover)' : 'var(--bg-surface)',
        marginBottom: 2,
      }}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 12px 8px 9px' }}>
        <div style={{ paddingTop: 2, flexShrink: 0 }}>
          <ActivityIcon kind={SUSTAINED_CATEGORY_ICON[node.category]} size={16} color="var(--text-secondary)" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, ...ROW_HEAD_WRAP }}>
            <span data-row-name="" style={{ ...ROW_NAME_STYLE, color: 'var(--text-primary)' }}>
              {node.displayName}
            </span>
            <button
              type="button"
              aria-label={`Center map on ${node.displayName}`}
              onClick={(e) => { e.stopPropagation(); onCenterOnHex(hexLabel); }}
              style={{
                width: 22, height: 22, padding: 0,
                background: 'transparent', border: 'none', cursor: 'pointer',
                color: 'var(--text-muted)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="6" />
                <path d="M11 8 L11 14 M8 11 L14 11" />
                <path d="M20 20 L16 16" />
              </svg>
            </button>
          </div>
          <StatusLine
            statusLabel={statusLabel}
            lapseTooltip={showLapseTooltip ? lapseTooltip : null}
            costWord={node.perTickCostTotal > 0 ? sustainFlowWord(node.perTickCostTotal) : null}
            incomeWord={node.perTickIncomeTotal > 0 ? sustainFlowWord(node.perTickIncomeTotal) : null}
          />
        </div>
      </div>
      <Tooltip id="ui.sustain_runway" desc={sustainSummarySentences(node)}>
      <div
        style={{
          position: 'relative', height: 2, borderRadius: 1,
          backgroundColor: 'rgba(255,255,255,0.07)',
          overflow: 'hidden',
        }}
      >
        <div
          data-testid="sustain-bar-fill"
          style={{
            position: 'absolute', left: 0, top: 0, bottom: 0,
            width: `${Math.round(barFraction * 100)}%`,
            backgroundColor: barColor,
            animation: node.lapseRisk === 'critical' ? 'mark-pulse 1.6s ease-in-out infinite' : undefined,
            transition: 'width 0.6s ease, background-color 0.4s ease',
          }}
        />
      </div>
      </Tooltip>
    </div>
  );
}

// ─── ThreadsPanel ─────────────────────────────────────────────────

export const ThreadsPanel = React.memo(function ThreadsPanel({
  threadedNodes,
  selectedNodeId,
  onNodeSelect,
  onCenterOnHex,
  onZoomToLocation,
  canBindAnother = true,
  activeEncounters,
  agentEncounterDecisions,
  onToggleAttentionMode,
  agentStrategicSummaries,
  appointmentBadges,
  encounterStakesLines,
  storyRisks,
  encounterBadges,
  onOpenEncounterBadge,
  tugBadges,
  onAttendTugBadge,
  crossroadsBadges,
  onOpenCrossroadsBadge,
  noticeBadges,
  onOpenNoticeBadge,
  momentBadges,
  onOpenMomentBadge,
  sustainedControls,
  onChampionChipClick,
  threadVisuals,
}: ThreadsPanelProps) {
  // THR-418: bucket sustained controls by category and by parent location id (for folded-in
  // location-targeted effects). Source/hex buckets get their own sections; location targets
  // augment the existing Locations section with a one-line claim status.
  const sustainedByCategory = useMemo(() => {
    const byHex: SustainedControlNode[] = [];
    const bySource: SustainedControlNode[] = [];
    const byLocationId = new Map<string, SustainedControlNode[]>();
    for (const node of sustainedControls ?? []) {
      if (node.category === 'hex') {
        byHex.push(node);
      } else if (node.category === 'source') {
        bySource.push(node);
      } else if (node.category === 'location' && node.targetNodeId) {
        const existing = byLocationId.get(node.targetNodeId) ?? [];
        existing.push(node);
        byLocationId.set(node.targetNodeId, existing);
      }
    }
    return { byHex, bySource, byLocationId };
  }, [sustainedControls]);

  // Section default expansion: agents always open; sustained sections open when any row is
  // non-safe (the player needs to see at-risk controls); everything else collapsed.
  const initialExpansion = useMemo<Record<ThreadSectionKey, boolean>>(() => {
    const hexHasRisk = sustainedByCategory.byHex.some(n => n.lapseRisk !== 'safe');
    const sourceHasRisk = sustainedByCategory.bySource.some(n => n.lapseRisk !== 'safe');
    return {
      agent: true,
      location: false,
      faction: false,
      army: false,
      artifact: false,
      hex: hexHasRisk,
      source: sourceHasRisk,
    };
  // initialExpansion is the *first-render* default; subsequent toggles are user-driven.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [expandedSections, setExpandedSections] = useState<Record<ThreadSectionKey, boolean>>(initialExpansion);

  // Suppress unused-prop lint for onZoomToLocation — preserved in signature for callers
  void onZoomToLocation;

  const groups = groupThreadedNodes(threadedNodes);

  // THR-2155 — the "bind another" caption. Binding a second mortal is the use
  // that retires it for good (Law 51), as a hover or a press retires the others.
  const nextThread = nextThreadCaption(threadedNodes);
  const mortalThreads = countMortalThreads(threadedNodes);  useEffect(() => {
    if (mortalThreads >= 2) dismissFirstUseCaption('threads_next');
  }, [mortalThreads]);

  const toggleSection = (category: ThreadSectionKey) => {
    setExpandedSections(prev => ({ ...prev, [category]: !prev[category] }));
  };

  const sustainedCount = (sustainedControls ?? []).length;
  const totalCount = threadedNodes.length + sustainedCount;
  if (totalCount === 0) {
    return (
      <div data-testid="threads-panel-empty">
        <RailTitle>Threads</RailTitle>
        <div
          className="italic text-center animate-breathe"
          style={{
            fontSize: 'var(--text-xs)',
            color: 'var(--text-tertiary)',
            padding: 'var(--space-4)',
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 4 }}>No Threads</div>
          Play Mortal Thread on a mortal to bind one.
        </div>
      </div>
    );
  }

  return (
    <FirstUseCaptionZone id="threads">
      {/* THR-2125 R2.2 — no frame: the rail pads, the Title and the gap group (THR-2120 § 3). */}
      <div data-testid="threads-panel">
        <RailTitle icon="threadsTitle">Threads</RailTitle>
        {/* THR-1986 — what the panel holds, until the player uses it once. */}
        <FirstUseCaption id="threads" />
        {/* THR-2155 — how to bind a second mortal, only while the god holds one. */}
        {nextThread.show && canBindAnother && <FirstUseCaption id="threads_next" name={nextThread.firstName} />}

        {/* Sections */}
        {SECTION_ORDER.map((category) => {
          // For the existing 5 thread categories, source data is `groups[category]`.
          // For the new sustained sections (`hex`, `source`), it's a SustainedControlNode[].
          const isSustainedSection = category === 'hex' || category === 'source';
          const sustainedGroup: SustainedControlNode[] = category === 'hex'
            ? sustainedByCategory.byHex
            : category === 'source'
              ? sustainedByCategory.bySource
              : [];
          const threadGroup = isSustainedSection
            ? []
            : groups[category as ThreadCategory];
          const groupSize = isSustainedSection ? sustainedGroup.length : threadGroup.length;
          if (groupSize === 0) return null;

          const isExpanded = expandedSections[category];
          const label = SECTION_LABELS[category];

          return (
            <div key={category} style={{ marginBottom: 'var(--space-2)' }}>
              {/* Collapsible section header */}
              <div
                className="flex items-center gap-1 cursor-pointer select-none"
                onClick={() => toggleSection(category)}
                style={{ paddingLeft: 'var(--space-2)', paddingRight: 'var(--space-2)' }}
                data-testid={`threads-section-header-${category}`}
              >
                {/* The carved triangle points up at rest: turned right while folded, down while open (as the god rail's). */}
                {/* Aligned to the heading's line, not the ornamental rule's box (which carries its bottom margin). */}
                <span style={{ display: 'inline-flex', color: 'var(--text-tertiary)', flexShrink: 0, alignSelf: 'flex-start', marginTop: '0.3rem' }}>
                  <Icon name="disclosure" size="floor" decorative style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(90deg)' }} />
                </span>
                <SectionHeading ornamental count={groupSize} icon={listHeadingIcon(SECTION_HEADING_IDS[category])}>{label}</SectionHeading>
              </div>

              {/* Rows */}
              {isExpanded && (
                <div
                  role="list"
                  style={{ padding: '2px var(--space-2) 0' }}
                  data-testid={`threads-section-body-${category}`}
                >
                  {isSustainedSection
                    ? sustainedGroup.map((node) => (
                        <SustainedControlRow
                          key={node.effectId}
                          node={node}
                          onCenterOnHex={onCenterOnHex}
                        />
                      ))
                    : threadGroup.map((node) => {
                        const locationClaims = node.category === 'location'
                          ? sustainedByCategory.byLocationId.get(node.id)
                          : undefined;
                        const claimStatus = locationClaims && locationClaims.length > 0
                          ? getSustainedStatusLabel(locationClaims[0].templateId, locationClaims[0].lapseRisk)
                          : null;
                        return (
                          <CompactThreadRow
                            key={node.id}
                            node={node}
                            isSelected={node.id === selectedNodeId}
                            onNodeSelect={onNodeSelect}
                            onCenterOnHex={onCenterOnHex}
                            activeEncounters={activeEncounters}
                            agentEncounterDecision={node.category === 'agent' ? agentEncounterDecisions?.get(node.id) : undefined}
                            onToggleAttentionMode={onToggleAttentionMode}
                            strategicSummary={node.category === 'agent' ? agentStrategicSummaries?.get(node.id) : undefined}
                            appointmentBadge={node.category === 'agent' ? appointmentBadges?.get(node.id) : undefined}
                            encounterStakesLine={node.category === 'agent' ? encounterStakesLines?.get(node.id) : undefined}
                            storyRisk={node.category === 'agent' ? storyRisks?.get(node.id) : undefined}
                            encounterBadge={node.category === 'agent' ? encounterBadges?.get(node.id) : undefined}
                            onOpenEncounterBadge={onOpenEncounterBadge}
                            tugBadge={node.category === 'agent' ? tugBadges?.get(node.id) : undefined}
                            onAttendTugBadge={onAttendTugBadge}
                            crossroadsBadge={node.category === 'agent' ? crossroadsBadges?.get(node.id) : undefined}
                            onOpenCrossroadsBadge={onOpenCrossroadsBadge}
                            noticeBadge={NOTICE_BADGE_CATEGORIES.has(node.category) ? noticeBadges?.get(node.id) : undefined}
                            onOpenNoticeBadge={onOpenNoticeBadge}
                            momentBadge={node.category === 'agent' ? momentBadges?.get(node.id) : undefined}
                            onOpenMomentBadge={onOpenMomentBadge}
                            onChampionChipClick={onChampionChipClick}
                            locationClaimStatus={claimStatus}
                            visual={threadVisuals ? threadVisuals[node.id] ?? null : undefined}
                          />
                        );
                      })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </FirstUseCaptionZone>
  );
});
