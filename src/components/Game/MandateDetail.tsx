import type { WinPathView } from '../../engine/views/subjects/godSheet';
import { WIN_PATH_WORDS } from '../../data/win-path-content';
import type { MandateDeedRecord, MandateDefinition, MandateState } from '../../types/mandate';
import { EntityLink } from '../shared/EntityLink';
import { Modal } from '../shared/Modal';
import { ProgressBar } from '../shared/ProgressBar';
import { MANDATE_TYPE_COLORS, SENTIMENT_GREEN, SENTIMENT_NEGATIVE } from '../../data/uiColorPalette';
import { Tooltip } from '../shared/Tooltip';
import { Icon } from '../shared/Icon';
import { sphereWord } from '../shared/formatEssence';
import { MANDATE_RECENT_DEEDS_HEADING, mandateDeedLine } from '../../data/ascendant-bar-content';
import { MANDATE_RECENT_DEEDS_KEPT } from '../../data/game-config';
import type { RaceLeverView, RaceView } from '../../engine/views/subjects/godSheet';
import { RaceForecastLine, RaceLeverLine } from './RaceForecast';

interface MandateDetailProps {
  open: boolean;
  onClose: () => void;
  definition: MandateDefinition;
  state: MandateState;
  /**
   * Current simulation tick, so the stage and evaluation rows can read *how long ago*
   * instead of printing the engine's clock index (THR-1426). Optional so the modal
   * still renders in a fixture that has no clock — those rows then read `less than a
   * day`, which is English rather than a crash (NFP #4).
   */
  currentTick?: number;
  /** THR-2252 — which clock lands first at this pace; absent/null while the race is hidden. */
  race?: RaceView | null;
  /** THR-2252 — the one move (a chapter, or Stay); null when none is offered. */
  lever?: RaceLeverView | null;
  /** THR-2252 — the Stay lever's button: the same handler as the Doom dialog's "Stay it". */
  onStay?: () => void;
  /** Build twenty-four — every way to win; the Mandate is won by whichever fills first. */
  paths?: readonly WinPathView[];
}

/**
 * THR-2208 — one "last deeds" line. The mortal's name links to their page through the
 * ref router (Law 21); a nameless record reads the fallback line as plain text.
 */
function DeedLine({ deed }: { deed: MandateDeedRecord }) {
  const line = mandateDeedLine(deed.actorName, sphereWord(deed.sphere), deed.points);
  const name = deed.actorName?.trim();
  if (!name || !line.startsWith(name)) return <>{line}</>;
  return (
    <>
      <EntityLink id={deed.actorId} name={name} entityRef={{ kind: 'agent', id: deed.actorId }} />
      {line.slice(name.length)}
    </>
  );
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Hover on the Omens heading: what an omen checks and what it costs or pays. */
const OMENS_HOVER = {
  label: 'Omens',
  desc: 'Four times in the age the Doom checks whether you keep pace: your furthest way to win must be at least as full as the Doom\'s clock. An omen held with room to spare softens the Doom\'s next blow. An omen missed makes it land harder.',
};

function OmenPill({ checkpoint, result }: {
  checkpoint: NonNullable<MandateDefinition['checkpoints']>[number];
  result?: NonNullable<MandateState['checkpointResults']>[number];
}) {
  const label = result
    ? result.passed ? (result.exceeded ? 'Held, with room' : 'Held') : 'Missed'
    : `At Doom ${Math.round(checkpoint.doomProgressThreshold * 100)}%`;
  const tone = result
    ? result.passed ? SENTIMENT_GREEN : SENTIMENT_NEGATIVE
    : 'var(--text-muted)';
  const by = result?.heldByWay ? ` by ${WIN_PATH_WORDS.name[result.heldByWay]}` : '';
  return (
    <div
      data-testid={`mandate-omen-${checkpoint.index}`}
      style={{ flex: 1, minWidth: 0, padding: '8px 10px', borderRadius: '6px', backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)' }}
    >
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-primary)', fontWeight: 600 }}>{checkpoint.label}</div>
      <div style={{ fontSize: 'var(--text-xs)', color: tone, marginTop: 2 }}>{label}{by}</div>
    </div>
  );
}

const WAY_HEADING_STYLE = {
  fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 'var(--text-xs)',
  color: 'var(--text-tertiary)', marginBottom: '8px',
} as const;
const GOLD = 'var(--accent-gold, #d4a94a)';

/**
 * The Mandate window: the four ways to win, each with its count, what adds one, what it
 * still needs and the last things that moved it; then the omens. Rebuilt 2026-12-27 around
 * the ways (it led with sphere growth, a type tag, a stage and a court task no player
 * could act on).
 */
export function MandateDetail({ open, onClose, definition, state, currentTick: _currentTick, race, lever, onStay, paths }: MandateDetailProps) {
  const color = MANDATE_TYPE_COLORS[definition.type] ?? MANDATE_TYPE_COLORS.graph_state;
  const isSphereGrowth = definition.runtimeKind === 'sphere_growth';
  const deeds = (state.recentDeeds ?? []).slice(0, MANDATE_RECENT_DEEDS_KEPT);
  const checkpoints = definition.checkpoints ?? [];

  return (
    <Modal open={open} onClose={onClose} size="m" aria-label="Mandate">
      <Modal.Header onClose={onClose}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Icon name="mandate" size="list" decorative style={{ color, filter: `drop-shadow(0 0 6px ${color}80)` }} />
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', color: 'var(--text-primary)', letterSpacing: '0.03em' }}>
            {definition.name}
          </span>
        </div>
      </Modal.Header>

      <Modal.Body>
        <div style={{ marginBottom: '16px', paddingBottom: '14px', borderBottom: '1px solid var(--border-subtle)' }}>
          {/* The forecast, read from the way that leads, then the one move for that way. */}
          {race && (
            <div data-testid="mandate-detail-race" style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
              <RaceForecastLine race={race} />
              {lever && <RaceLeverLine lever={lever} onStay={onStay} color={color} />}
            </div>
          )}
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0, fontStyle: 'italic' }}>
            {definition.description}
          </p>
        </div>

        {paths && paths.length > 1 && (
          <div data-testid="mandate-win-paths" style={{ marginBottom: '18px' }}>
            <div style={WAY_HEADING_STYLE}>{WIN_PATH_WORDS.heading}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px 24px' }}>
              {paths.map((p) => (
                <div
                  key={p.id}
                  data-testid={`win-path-${p.id}`}
                  data-lead={p.lead ? 'true' : 'false'}
                  style={{
                    padding: '10px 12px', borderRadius: '6px', backgroundColor: 'rgba(255,255,255,0.03)',
                    border: `1px solid ${p.won ? GOLD : p.lead ? 'var(--text-secondary)' : 'var(--border-subtle)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: p.won ? GOLD : 'var(--text-primary)', display: 'inline-flex' }}><Icon name={p.icon} size="list" decorative /></span>
                    <span style={{ fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)', fontWeight: 700, color: p.won ? GOLD : 'var(--text-primary)' }}>{p.name}</span>
                    <span
                      data-testid={`win-path-${p.id}-percent`}
                      style={{ marginLeft: 'auto', fontSize: 'var(--text-sm)', fontWeight: 700, color: p.won ? GOLD : 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}
                    >
                      {p.won ? WIN_PATH_WORDS.wonTag : p.reading}
                    </span>
                  </div>
                  <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 2, overflow: 'hidden', margin: '8px 0' }}>
                    <div style={{ height: '100%', width: `${Math.round(p.barFill * 100)}%`, background: p.won ? GOLD : p.lead ? 'var(--text-primary)' : 'var(--text-secondary)' }} />
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.45 }}>{p.rule}</div>
                  {p.needs && (
                    <div data-testid={`win-path-${p.id}-needs`} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-primary)', lineHeight: 1.45, marginTop: 4 }}>{p.needs}</div>
                  )}
                  {p.id === 'spheres' && isSphereGrowth && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                      <SphereBar label={definition.primarySphere ? sphereWord(definition.primarySphere) : 'Primary'} delta={state.primaryDelta} target={definition.primaryTargetDelta} />
                      <SphereBar label={definition.secondarySphere ? sphereWord(definition.secondarySphere) : 'Secondary'} delta={state.secondaryDelta} target={definition.secondaryTargetDelta} />
                    </div>
                  )}
                  {p.gains.length > 0 && (
                    <div data-testid={`win-path-${p.id}-gains`} style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
                      {p.gains.map((line, i) => (
                        <div key={i} style={{ fontSize: 'var(--text-xs)', color: i === 0 ? 'var(--text-primary)' : 'var(--text-secondary)', lineHeight: 1.5, fontVariantNumeric: 'tabular-nums' }}>{line}</div>
                      ))}
                    </div>
                  )}
                  {/* THR-2208 — what raised the spheres: the last deeds of mortals bound to you. */}
                  {p.id === 'spheres' && isSphereGrowth && deeds.length > 0 && (
                    <div data-testid="mandate-recent-deeds" style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 700 }}>{MANDATE_RECENT_DEEDS_HEADING}</div>
                      {deeds.map((deed) => (
                        <div key={`${deed.tick}:${deed.actorId}`} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          <DeedLine deed={deed} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 8 }}>
              {WIN_PATH_WORDS.footer}
            </div>
          </div>
        )}

        {/* A window opened without the ways (an old fixture) still shows what raised the spheres. */}
        {!(paths && paths.length > 1) && isSphereGrowth && deeds.length > 0 && (
          <div data-testid="mandate-recent-deeds" style={{ marginBottom: '18px' }}>
            <div style={WAY_HEADING_STYLE}>{MANDATE_RECENT_DEEDS_HEADING}</div>
            {deeds.map((deed) => (
              <div key={`${deed.tick}:${deed.actorId}`} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                <DeedLine deed={deed} />
              </div>
            ))}
          </div>
        )}

        {isSphereGrowth && checkpoints.length > 0 && (
          <div data-testid="mandate-omens">
            <div style={{ ...WAY_HEADING_STYLE, display: 'flex', alignItems: 'center', gap: 16 }}>
              <Tooltip label={OMENS_HOVER.label} desc={OMENS_HOVER.desc}>{OMENS_HOVER.label}</Tooltip>
              <span style={{ marginLeft: 'auto', fontWeight: 400, color: (state.counterOmensEarned ?? 0) > 0 ? SENTIMENT_GREEN : 'var(--text-muted)' }}>
                <Tooltip id="ui.counter_omens">Counter-omens</Tooltip> {state.counterOmensEarned ?? 0}
              </span>
              <span style={{ fontWeight: 400, color: (state.doomSeverityPenalties ?? 0) > 0 ? SENTIMENT_NEGATIVE : 'var(--text-muted)' }}>
                <Tooltip id="ui.doom_debt">Doom debt</Tooltip> {state.doomSeverityPenalties ?? 0}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {checkpoints.map((checkpoint) => (
                <OmenPill
                  key={checkpoint.index}
                  checkpoint={checkpoint}
                  result={state.checkpointResults?.find((result) => result.index === checkpoint.index)}
                />
              ))}
            </div>
          </div>
        )}
      </Modal.Body>
    </Modal>
  );
}

/** One of the god's two spheres, as its part of Remembrance's one total. The two parts add up. */
function SphereBar({ label, delta, target }: { label: string; delta: number | undefined; target: number | undefined }) {
  const fill = target && target > 0 ? clamp01((delta ?? 0) / target) : 0;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr 36px', alignItems: 'center', gap: 6, fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
      <span>{label}</span>
      <ProgressBar progress={fill} color="var(--text-secondary)" />
      <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>+{Math.round(fill * 100)}%</span>
    </div>
  );
}
