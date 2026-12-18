import { Fragment, createContext, useCallback, useContext, useId, useState, type CSSProperties, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import type {
  CardsSection,
  ChipDescriptor,
  ChipsSection,
  EventCardSection,
  LinksSection,
  NodeRef,
  PanelRow,
  PanelSection,
  PortraitSection,
  ProseSection,
  Section as DetailSection,
  SentencePart,
  TriggersSection,
} from '../../types/detailPage';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { Button } from './Button';
import { EntityLink } from './EntityLink';
import { BondStrip } from './BondStrip';
import { ENTITY_VISUAL_HERO_ASPECT } from './EntityVisual';
import { useRefRouterContext } from '../../contexts/RefRouterContext';
import type { IconName } from '../../data/icons/iconRegistry';
import { OddsPips } from './OddsPips';
import { DeltaCluster } from './DeltaCluster';
import {
  useDetailPageOpener,
  type OpenByRef,
} from '../../contexts/DetailPageOpenerContext';
import { Tooltip } from './Tooltip';
import { INSPECTOR_WORDS } from '../../data/view-content';
import { EXPLORE_WORDS } from '../../data/place-unveiling-content';
import { StepDots } from './StepDots';
import { CardActStripHead, CardActTileControls, liveOfferKeys, useCardActArming } from './CardActStrip';
import { FIGHT_CLOCK_PIP_SIZE, FIGHT_TOOLTIP_IDS } from '../../data/fight-screen-content';

interface SectionLabelProps {
  label: ReactNode;
  gold?: boolean;
  tier?: string;
  tooltipId?: string;
  icon?: IconName;
  /** THR-2122 (decision 4) — "words · n", tabular figures; 0 and 1 shown. Absent, no count. */
  count?: number;
  as?: 'div' | 'h2' | 'h3' | 'h4';
  className?: string;
  /** No bottom margin: the parent spaces it (SectionHeading, the hand). */
  flush?: boolean;
  /** Extra attributes on the heading element (SectionHeading's `data-heading-icon`). */
  attrs?: Record<string, string>;
  style?: CSSProperties;
}

/**
 * The one section heading (THR-2122 U3): the label rule — body face 700, `--text-xs`,
 * tertiary, sentence case, no tracking. `SectionHeading` and the hand delegate here.
 */
function SectionLabel({ tooltipId, ...props }: SectionLabelProps) {
  // THR-1909: a label that names a concept explains itself on hover (Law 17).
  if (tooltipId) {
    return (
      <Tooltip id={tooltipId}>
        <SectionLabel {...props} />
      </Tooltip>
    );
  }
  const { label, gold = false, tier, icon, count, as: Tag = 'div', className, flush = false, attrs, style } = props;
  // Notable / chronicle tiers add a thin gold underline (per plan §5.4). Routine
  // sections render with the default tertiary label.
  const decorate = tier === 'notable' || tier === 'chronicle';
  // "words · n" — one text run when the words are a string, so the heading reads (and is
  // found) as one phrase; the figures are tabular on the whole heading.
  const text: ReactNode =
    count === undefined ? label : typeof label === 'string' ? `${label} · ${count}` : <>{label}{` · ${count}`}</>;
  return (
    <Tag
      data-section-label=""
      className={className}
      style={{
        fontFamily: 'var(--font-body)',
        fontWeight: 700,
        fontSize: 'var(--text-xs)',
        color: gold ? 'var(--accent-gold)' : 'var(--text-tertiary)',
        letterSpacing: 0,
        ...(count !== undefined ? { fontVariantNumeric: 'tabular-nums' } : {}),
        margin: 0,
        marginBottom: flush ? 0 : 'var(--space-2)',
        borderBottom:
          gold || decorate ? '1px solid var(--accent-gold-dim, var(--border-gold))' : 'none',
        paddingBottom: gold || decorate ? 'var(--space-1)' : 0,
        // THR-2097 (rule R2): the concept's carved idea before the label, in the label's colour.
        ...(icon ? { display: 'flex', alignItems: 'center', gap: 'var(--space-2)' } : {}),
        ...style,
      }}
      {...(icon ? { 'data-section-icon': icon } : {})}
      {...attrs}
    >
      {icon && <Icon name={icon} size="chip" decorative />}
      {icon ? <span>{text}</span> : text}
    </Tag>
  );
}

/**
 * Every section's label, with its icon and tooltip — one call so no renderer drops either.
 * Detail sections draw no gold heading and no tier rule (THR-2118 § 3.2): the page's one
 * gold is the R5 highlight (Law 31). `section.gold` stays in the view model, unread here.
 */
function LabelOf({ section, label }: { section: DetailSection; label?: string }) {
  return <SectionLabel label={label ?? section.label} gold={false} tooltipId={section.labelTooltipId} icon={section.icon} />;
}

/**
 * THR-2122 (U1) — every section's frame: its label, its body, and the one between-section
 * distance (`--space-6`; the kill-criteria fallback is `--space-5`). Not a primitive.
 */
function SectionShell({
  section,
  shape,
  label = true,
  style,
  children,
  ...rest
}: {
  section: DetailSection;
  shape: string;
  label?: boolean;
  style?: CSSProperties;
  children?: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, 'style' | 'children'>) {
  return (
    <div {...rest} data-section-shape={shape} data-section-type={section.typeId} style={{ marginBottom: 'var(--space-6)', ...style }}>
      {label && <LabelOf section={section} />}
      {children}
    </div>
  );
}

/**
 * THR-2097 (rule R6) — a composed sentence: each fact a term that links (Law 21) or
 * explains itself on hover (Law 17), the rest plain text.
 */
function SentenceParts({ parts }: { parts: readonly SentencePart[] }) {
  return (
    <>
      {parts.map((part, i) => {
        if (typeof part === 'string') return <Fragment key={i}>{part}</Fragment>;
        if (part.ref) return <EntityLink key={i} id={part.ref.id} name={part.text} entityRef={part.ref} />;
        const term = <span className="term" data-sentence-term="">{part.text}</span>;
        return part.tooltipId ? <Tooltip key={i} id={part.tooltipId}>{term}</Tooltip> : <Fragment key={i}>{term}</Fragment>;
      })}
    </>
  );
}

/**
 * THR-2097 (rule R5) — the surface's one highlighted line: the icon in gold, a display-font
 * headline, the sentence under it. The page's one gold emphasis (Law 31).
 */
function HighlightBlock({ highlight, children }: { highlight: NonNullable<ProseSection['highlight']>; children?: ReactNode }) {
  return (
    <div
      data-highlight=""
      style={{ background: 'var(--bg-raised)', border: '1px solid var(--accent-gold-dim, var(--border-gold))', borderRadius: 'var(--radius-panel)', padding: 'var(--space-2) var(--space-3)', display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start' }}
    >
      <span style={{ color: 'var(--accent-gold)', display: 'inline-flex', flexShrink: 0 }}>
        <Icon name={highlight.icon} size="list" decorative />
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', color: 'var(--text-primary)', lineHeight: 1.2 }}>{highlight.headline}</div>
        {children}
      </div>
    </div>
  );
}

/**
 * Wrap "term" spans inside prose markup with click handlers that route through
 * the supplied `termRefs` map → `openByRef`. We render via dangerouslySetInnerHTML
 * (the prose system already produces sanitized markup), then attach delegated
 * click handlers in a span wrapper. This stays consistent with how the encounter
 * canonical doc §5.4 specifies keyword-tooltip wiring.
 */
function ProseSectionRenderer({ section }: { section: ProseSection }) {
  const open = useDetailPageOpener();
  const handleClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      const term = target.closest('[data-term]') as HTMLElement | null;
      if (!term) return;
      const placeholder = term.getAttribute('data-term');
      if (!placeholder || !section.termRefs) return;
      const ref = section.termRefs[placeholder];
      if (ref && open) open(ref);
    },
    [open, section.termRefs],
  );

  // THR-1876: a blank line separates paragraphs, so a moved multi-paragraph block (the
  // land page's prose) keeps its paragraphs. A one-paragraph section renders as before.
  const paragraphs = section.prose.split(/\n\n+/);
  const variant = section.variant ?? 'body';
  // THR-2122 (U1.3–4): UI prose on the ladder's Text step and the UI measure; lede and
  // quote are story prose (`--measure-prose`).
  const style = {
    color: variant === 'quote' ? 'var(--text-secondary)' : 'var(--text-primary)',
    lineHeight: 1.7,
    margin: 0,
    fontSize: variant === 'lede' ? 'var(--text-base)' : 'var(--text-sm)',
    fontStyle: variant === 'quote' ? ('italic' as const) : undefined,
    maxWidth: variant === 'body' ? 'var(--measure-ui)' : 'var(--measure-prose)',
  };
  let text: ReactNode;
  if (section.parts) {
    text = <div style={style}><SentenceParts parts={section.parts} /></div>;
  } else if (section.highlight && section.prose === escapeText(section.highlight.headline)) {
    // The headline already says it: the name is not said twice.
    text = null;
  } else if (paragraphs.length === 1) {
    text = <div onClick={handleClick} style={style} dangerouslySetInnerHTML={{ __html: section.prose }} />;
  } else {
    text = (
      <div onClick={handleClick} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {paragraphs.map((para, index) => (
          <p key={index} style={style} dangerouslySetInnerHTML={{ __html: para }} />
        ))}
      </div>
    );
  }
  if (section.highlight) text = <HighlightBlock highlight={section.highlight}>{text}</HighlightBlock>;
  if (section.bond) text = <BondStrip bond={section.bond}>{text}</BondStrip>;
  return <SectionShell section={section} shape="prose">{text}</SectionShell>;
}

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function ChipPill({ chip, open }: { chip: ChipDescriptor; open: OpenByRef | undefined }) {
  const clickable = Boolean(chip.clickRef && open);
  const handleClick = () => {
    if (clickable && chip.clickRef && open) open(chip.clickRef);
  };
  const pill = (
    <span
      {...(chip.dataKey ? { [`data-${chip.dataKey.attribute}`]: chip.dataKey.value } : {})}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? handleClick : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClick();
              }
            }
          : undefined
      }
      {...(chip.lead ? { 'data-chip-lead': '' } : {})}
      style={{
        padding: 'var(--space-1) var(--space-2)',
        borderRadius: 'var(--radius-control)',
        // THR-2097 (rule R7): the leading trait reads first — primary text, a heavier border.
        // A chip with no sphere draws a neutral edge — the force red read as a warning (THR-2097).
        border: `${chip.lead ? 2 : 1}px solid ${chip.sphere ? `var(--sphere-${chip.sphere}-bright, var(--border-gold))` : 'var(--border-medium, var(--border-gold))'}`,
        color: chip.sentiment === 'negative'
          ? 'var(--sphere-force-bright, #c0392b)'
          : chip.sentiment === 'positive'
            ? 'var(--sphere-life-bright, var(--accent-gold))'
            : chip.lead ? 'var(--text-primary)' : 'var(--text-secondary)',
        fontSize: 'var(--text-xs)',
        fontFamily: 'var(--font-body)',
        fontWeight: 700,
        cursor: clickable ? 'pointer' : 'default',
        userSelect: 'none',
      }}
    >
      {chip.label}
      {chip.flavour && <em style={{ marginLeft: 'var(--space-1)', opacity: 0.7 }}>{chip.flavour}</em>}
    </span>
  );

  // A chip that names a *concept* explains itself on hover (Law 17). The wrapper sets
  // `focusable={false}` because the pill already owns its own tab stop when it is
  // clickable, and a second one around the same box is two focus rings for one thing.
  if (!chip.tooltipId) return pill;
  return (
    <Tooltip id={chip.tooltipId} focusable={!clickable}>
      {pill}
    </Tooltip>
  );
}

function ChipsSectionRenderer({ section }: { section: ChipsSection }) {
  const open = useDetailPageOpener();
  return (
    <SectionShell section={section} shape="chips">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        {section.chips.map((chip, index) => (
          <ChipPill key={`${chip.label}-${index}`} chip={chip} open={open} />
        ))}
      </div>
    </SectionShell>
  );
}

/** A story list (THR-1909): each entry its when-word, then its line. Not one click target. */
function EventListRenderer({ section, entries }: { section: EventCardSection; entries: NonNullable<EventCardSection['entries']> }) {
  return (
    <SectionShell section={section} shape="event-list">
      {entries.length === 0 ? (
        section.prose && <p style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', margin: 0, fontSize: 'var(--text-sm)' }}>{section.prose}</p>
      ) : (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          {entries.map((entry, index) => (
            <li key={`${entry.whenLabel}-${index}`} style={{ fontSize: 'var(--text-sm)', lineHeight: 1.5, minWidth: 0, overflowWrap: 'anywhere' }}>
              {entry.whenLabel && (
                <span style={{ color: 'var(--text-tertiary)', fontWeight: 700, marginRight: 'var(--space-2)' }}>{entry.whenLabel}</span>
              )}
              <span style={{ color: 'var(--text-secondary)' }}>{entry.prose}</span>
            </li>
          ))}
        </ol>
      )}
    </SectionShell>
  );
}

function EventCardSectionRenderer({ section }: { section: EventCardSection }) {
  const open = useDetailPageOpener();
  if (section.entries) return <EventListRenderer section={section} entries={section.entries} />;
  const eventRef = section.eventRef;
  const clickable = Boolean(open && eventRef);
  const handleClick = () => {
    if (clickable && open && eventRef) open(eventRef);
  };
  // THR-2122 (decision 3): framed only while it opens something — a box is for a thing you
  // press (THR-2120 § 3). Unclickable, it is a section like any other.
  const frame: CSSProperties = clickable
    ? {
        border: '1px solid var(--border-gold)',
        borderRadius: 'var(--radius-panel)',
        padding: 'var(--space-2) var(--space-3)',
        background: 'var(--bg-raised)',
        cursor: 'pointer',
      }
    : {};
  return (
    <SectionShell
      section={section}
      shape="event-card"
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? handleClick : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClick();
              }
            }
          : undefined
      }
      style={frame}
    >
      <div
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--text-tertiary)',
          fontFamily: 'var(--font-body)',
          fontWeight: 700,
          marginBottom: 'var(--space-2)',
        }}
      >
        {section.whenLabel}
      </div>
      <p
        style={{
          color: 'var(--text-secondary)',
          fontStyle: 'italic',
          lineHeight: 1.6,
          margin: 0,
          fontSize: 'var(--text-sm)',
          maxWidth: 'var(--measure-ui)',
        }}
      >
        {section.prose}
      </p>
    </SectionShell>
  );
}

function PanelSectionRenderer({ section }: { section: PanelSection }) {
  const sentimentColor = (sentiment?: 'positive' | 'negative' | 'neutral') => {
    if (sentiment === 'positive') return 'var(--sphere-life-bright, var(--accent-gold))';
    if (sentiment === 'negative') return 'var(--sphere-force-bright, #c0392b)';
    return 'var(--text-secondary)';
  };

  // THR-2122 (U2) — the facts block: a right-aligned label column flush against its values
  // across one fixed seam (THR-2119 rule 1). Rows group by space, no per-row rule (decision 2).
  return (
    <SectionShell section={section} shape="panel">
      <div
        data-facts-block=""
        style={{
          display: 'grid',
          gridTemplateColumns: 'max-content minmax(0, 1fr)',
          columnGap: 'var(--space-3)',
          rowGap: 'var(--space-2)',
          alignItems: 'baseline',
        }}
      >
        {section.rows.map((row, index) => row.poles && row.meter != null && Number.isFinite(row.meter) ? (
          <PoleBarRow key={`${row.left}-${index}`} row={row} poles={row.poles} meter={row.meter} />
        ) : (
          <div key={`${row.left}-${index}`} data-facts-row="" style={{ display: 'contents' }}>
            <span data-facts-label="" style={FACTS_LABEL_STYLE}>{row.left}</span>
            <span style={{ fontSize: 'var(--text-sm)', minWidth: 0 }}>
              <PanelValue row={row} color={sentimentColor(row.sentiment)} />
            </span>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

/** The facts block's label cell: the label rule, right-aligned on the seam (THR-2122 U2). */
const FACTS_LABEL_STYLE: CSSProperties = {
  justifySelf: 'end',
  textAlign: 'right',
  fontSize: 'var(--text-xs)',
  fontWeight: 700,
  color: 'var(--text-tertiary)',
};

/** Width of a two-pole bar's track (NFP #1, THR-2097). */
export const POLE_BAR_TRACK_W = '8rem';

/**
 * A scale between two words (THR-2097, rule R7): the left word, a track with a marker at the
 * row's position, the right word — then the leaning word, kept visible (THR-1876 § D6: "the
 * word is always there"). Never a numeral (Law 13). The leaning word is also the bar's name.
 */
function PoleBarRow({ row, poles, meter }: { row: PanelRow; poles: [string, string]; meter: number }) {
  const at = Math.max(0, Math.min(1, meter));
  // THR-2122 (decision 1): the first pole word sits in the facts block's label column; the
  // track, the second pole word and the leaning word in the value column.
  return (
    <div data-pole-bar="" style={{ display: 'contents' }}>
      <span style={{ ...FACTS_LABEL_STYLE, fontWeight: 400 }}>{poles[0]}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', minWidth: 0, flexWrap: 'wrap', alignSelf: 'center' }}>
        <span
          role="img"
          aria-label={row.right}
          // Sizes, not spacing: the track's 4px height.
          style={{ position: 'relative', width: POLE_BAR_TRACK_W, height: '4px', borderRadius: 'var(--radius-control)', background: 'var(--bg-deep)', flexShrink: 0 }}
        >
          <span
            data-pole-marker=""
            // Size, not spacing: the 10px marker dot.
            style={{ position: 'absolute', top: '50%', left: `${at * 100}%`, width: '10px', height: '10px', borderRadius: '50%', background: 'var(--text-secondary)', transform: 'translate(-50%, -50%)' }}
          />
        </span>
        <span style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)' }}>{poles[1]}</span>
        <span style={{ color: 'var(--text-primary)', fontStyle: 'italic', fontSize: 'var(--text-sm)' }}>{row.right}</span>
      </span>
    </div>
  );
}

/**
 * A facts row's value (THR-1876 § D6). A row naming a world thing is an identity chip
 * (Law 1, 21); a row with a proportion draws a bar beside its word — the word is always
 * there, never a numeral (Law 13); a row with a tooltip explains itself (Law 17).
 */
function PanelValue({ row, color }: { row: PanelRow; color: string }) {
  const word = row.ref ? (
    <Chip role="identity" size="sm" target={row.ref} label={row.right} tooltipId={row.tooltipId ?? row.ref.tooltipId} />
  ) : (
    <span style={{ color }}>{row.right}</span>
  );
  const withTip = row.tooltipId && !row.ref ? <Tooltip id={row.tooltipId}>{word}</Tooltip> : word;
  if (row.meter == null || !Number.isFinite(row.meter)) return withTip;
  const fill = Math.max(0, Math.min(1, row.meter));
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
      {withTip}
      <span
        aria-hidden="true"
        data-meter=""
        // Sizes, not spacing: the meter's 4rem × 4px bar.
        style={{ width: '4rem', height: '4px', borderRadius: 'var(--radius-control)', background: 'var(--bg-deep)', overflow: 'hidden' }}
      >
        <span style={{ display: 'block', width: `${fill * 100}%`, height: '100%', background: 'var(--text-secondary)' }} />
      </span>
    </span>
  );
}

/**
 * Links — named world things, each an identity chip and one plain fact (THR-1876 § D6).
 * The shape Connections and *In this land* render through. A grouped section shows each
 * group under its own label and count.
 */
/**
 * 2026-12-17 — what a host offers a town's "Inside" row: a walk through the town that finds
 * more Places. Absent (every surface but the game's Inspector), the row has no button.
 */
export interface PlaceExploreHandler {
  explore: (townId: string) => { ok: boolean; message: string };
}
export const PlaceExploreContext = createContext<PlaceExploreHandler | null>(null);

function ExploreTown({ explore }: { explore: NonNullable<LinksSection['explore']> }) {
  const handler = useContext(PlaceExploreContext);
  const [said, setSaid] = useState<string | null>(null);
  if (!handler) return null;
  const hover = EXPLORE_WORDS.hover.replace('{n}', String(explore.veiled)).replace('{town}', explore.townName);
  const desc = explore.walking
    ? EXPLORE_WORDS.walking.replace('{town}', explore.townName)
    : explore.presenceHere ? hover : `${EXPLORE_WORDS.notHere.replace('{town}', explore.townName)} ${hover}`;
  const live = explore.presenceHere && !explore.walking;
  return (
    <div data-explore-town={explore.townId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
      <Tooltip label={EXPLORE_WORDS.button} desc={desc}>
        <span data-explore-walking={explore.walking ? 'true' : undefined} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: live ? 1 : 0.6 }}>
          <Button variant="ghost" size="sm" data-explore-press="" onClick={() => setSaid(handler.explore(explore.townId).message || null)}>
            <Icon name="place-within" size="floor" decorative /> {EXPLORE_WORDS.button}
          </Button>
          <span data-explore-veiled={explore.veiled} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{explore.veiled}</span>
        </span>
      </Tooltip>
      {said && <span role="status" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{said}</span>}
    </div>
  );
}

function LinksSectionRenderer({ section }: { section: LinksSection }) {
  const groups = section.groups ?? [{ label: '', rows: section.rows, total: section.rows.length }];
  // 2026-12-17: a long list (a town's Places) keeps its first rows and offers the rest.
  const [open, setOpen] = useState(false);
  const fold = section.foldAfter;
  return (
    <SectionShell section={section} shape="links">
      {groups.map((group, gi) => {
        const folded = !open && fold !== undefined && group.rows.length > fold;
        return (
          <div key={`${group.label}-${gi}`} style={{ marginBottom: 'var(--space-3)' }}>
            {group.label && (
              // THR-2122 (U3.5): a Text 700 row over its group, not a second label rank.
              <div data-links-group-label="" style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-1)' }}>
                {group.total > 1 ? `${group.label} · ${group.total}` : group.label}
              </div>
            )}
            <LinkRows rows={folded ? group.rows.slice(0, fold) : group.rows} />
            {folded && (
              <Button variant="ghost" size="sm" data-links-show-all="" onClick={() => setOpen(true)} style={{ marginTop: '4px' }}>
                {INSPECTOR_WORDS.showAll.replace('{n}', String(group.rows.length))}
              </Button>
            )}
          </div>
        );
      })}
      {section.explore && <ExploreTown explore={section.explore} />}
    </SectionShell>
  );
}

/**
 * THR-1913 — what a host adds to each world-ref row (the Inspector's card count and its
 * tray): `trailing` after the row's fact, `below` as a list item of its own under the row
 * (it renders nothing while closed). Absent — every surface but the Inspector in the game —
 * the row is chip and fact only (Law 25). Each returns an element, so the work it does
 * runs as that row mounts: a folded row never computes one.
 */
export interface LinkRowAccessory {
  /** `rowId` names this row on this page, unique even when two rows share one ref. */
  trailing: (row: LinksSection['rows'][number], rowId: string) => ReactNode;
  below: (row: LinksSection['rows'][number], rowId: string) => ReactNode;
  /**
   * THR-1914 — how an armed card sees this row: lit (castable), locked (lit dimmer) or dim
   * (not a target). Absent, or null, draws the row as usual.
   */
  rowState?: (row: LinksSection['rows'][number]) => LinkRowArmedState | null;
}

/** THR-1914 — an armed card's verdict on a row, as the row draws it. */
export type LinkRowArmedState = 'lit' | 'locked' | 'dim';

/** The row's opacity per armed verdict (NFP #1): lit full, locked dimmer, a non-target dimmest. */
export const LINK_ROW_ARMED_OPACITY: Readonly<Record<LinkRowArmedState, number>> = { lit: 1, locked: 0.7, dim: 0.4 };
export const LinkRowAccessoryContext = createContext<LinkRowAccessory | null>(null);

/** The rows of one links group: chip, then its fact. Shared with the Inspector's Connections block. */
export function LinkRows({ rows }: { rows: LinksSection['rows'] }) {
  const accessory = useContext(LinkRowAccessoryContext);
  const listId = useId();
  // Two rows may name one thing (a Location yielding two resources), so a row is its ref plus
  // which occurrence of that ref it is. Unlike the index, that holds when rows above it come
  // and go between ticks, so an open tray stays under the thing it was opened on.
  const seen = new Map<string, number>();
  const rowKeys = rows.map(row => {
    const ref = `${row.ref.kind}:${row.ref.id}`;
    const n = seen.get(ref) ?? 0;
    seen.set(ref, n + 1);
    return `${ref}:${n}`;
  });
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      {rows.map((row, index) => {
        const armed = accessory?.rowState?.(row) ?? null;
        return (
        <Fragment key={rowKeys[index]}>
          <li
            data-link-row={`${row.ref.kind}:${row.ref.id}`}
            data-armed={armed ?? undefined}
            style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', minWidth: 0, fontSize: 'var(--text-sm)', opacity: armed ? LINK_ROW_ARMED_OPACITY[armed] : undefined, transition: 'opacity var(--anim-fast)' }}
          >
            <Chip role="identity" size="sm" target={row.ref} label={row.name} tooltipId={row.ref.tooltipId} />
            {row.fact && <span style={{ color: 'var(--text-tertiary)', minWidth: 0, overflowWrap: 'anywhere' }}>{row.fact}</span>}
            {accessory?.trailing(row, `${listId}:${rowKeys[index]}`)}
          </li>
          {accessory?.below(row, `${listId}:${rowKeys[index]}`)}
        </Fragment>
        );
      })}
    </ul>
  );
}

/** "{lead} {name}" with the name a link (Law 21) — inline after a clock word ("slain by Vara"). */
function TileByLine({ byLine }: { byLine: NonNullable<CardsSection['tiles'][number]['byLine']> }) {
  return (
    <span data-tile-by="" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)' }}>
      <span>{byLine.lead}</span>
      <Chip role="identity" size="sm" target={byLine.ref} label={byLine.name} />
    </span>
  );
}

/** Cards — small tiles for conditions, works and powers (THR-1876 § D6). */
/** Art tiles per row in the Inspector's aside gallery (NFP #1, THR-2097). */
export const INSPECTOR_GALLERY_COLUMNS = 2;

/**
 * THR-2097 (rule R3) — a tile's own art as a 16:9 band over its name. With a ref it opens the
 * thing through the router (Law 21); without a router (the styleguide) it is a picture.
 */
function TileArt({ tile }: { tile: CardsSection['tiles'][number] }) {
  const router = useRefRouterContext();
  const image = tile.image;
  if (!image) return null;
  const target = tile.ref;
  const picture = <img src={image.src} alt={image.alt} loading="lazy" style={{ width: '100%', aspectRatio: ENTITY_VISUAL_HERO_ASPECT, objectFit: 'cover', display: 'block' }} />;
  // The tile clips its corners (overflow hidden), so the band bleeds to its edges square —
  // the tile's own padding (`--space-2` / `--space-3`) undone on three sides (THR-2122 U1.2).
  const bleed = { display: 'block', width: 'calc(100% + 2 * var(--space-3))', height: 'auto', margin: 'calc(-1 * var(--space-2)) calc(-1 * var(--space-3)) var(--space-2)', padding: 0, border: 'none', background: 'var(--bg-deep)', overflow: 'hidden' } as const;
  if (!target || !router) return <div data-tile-art="" style={bleed}>{picture}</div>;
  return (
    <Button variant="ghost" data-tile-art="" aria-label={tile.title} onClick={() => router.open(target, 'card', { via: 'detail-link' })} style={{ ...bleed, cursor: 'pointer' }}>
      {picture}
    </Button>
  );
}

function CardsSectionRenderer({ section, inAside = false }: { section: CardsSection; inAside?: boolean }) {
  const columns = inAside ? `repeat(${INSPECTOR_GALLERY_COLUMNS}, minmax(0, 1fr))` : 'repeat(auto-fill, minmax(10rem, 1fr))';
  // THR-1928: one arm state per strip, so arming one road disarms the other.
  const act = section.act;
  const { armed, setArmed, disarm } = useCardActArming(liveOfferKeys(act, section.tiles));
  return (
    <SectionShell section={section} shape="cards">
      {act && <CardActStripHead strip={act} />}
      <div style={{ display: 'grid', gridTemplateColumns: columns, gap: 'var(--space-2)' }}>
        {section.tiles.map((tile, index) => (
          <div
            key={`${tile.title}-${index}`}
            {...(tile.image ? { 'data-art-tile': '' } : {})}
            {...(tile.marked ? { 'data-tile-marked': '' } : {})}
            style={{ border: tile.marked ? '2px solid var(--accent-gold)' : '1px solid var(--border-gold)', borderRadius: 'var(--radius-panel)', padding: 'var(--space-2) var(--space-3)', background: 'var(--bg-raised)', minWidth: 0, overflow: 'hidden' }}
          >
            <TileArt tile={tile} />
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 700 }}>
              {tile.kindWordTooltipId
                ? <Tooltip id={tile.kindWordTooltipId}><span>{tile.kindWord}</span></Tooltip>
                : tile.kindWordHover
                  ? <Tooltip label={tile.kindWordHover.label} desc={tile.kindWordHover.desc}><span data-tile-kind-hover="">{tile.kindWord}</span></Tooltip>
                  : tile.kindWord}
            </div>
            <div style={{ color: 'var(--text-primary)', fontSize: 'var(--text-sm)', fontWeight: 700, overflowWrap: 'anywhere' }}>
              {tile.ref
                ? <Chip role="identity" size="sm" target={tile.ref} label={tile.title} />
                : tile.titleTooltipId ? <Tooltip id={tile.titleTooltipId}><span>{tile.title}</span></Tooltip> : tile.title}
            </div>
            {tile.lines.map((line, li) => (
              <div key={li} style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', lineHeight: 1.5 }}>
                {/* THR-2182: the rank word's hover lists its ladder; the ▲ mark keeps its own. */}
                {li === 0 && tile.wordHover
                  ? <Tooltip label={tile.wordHover.label} desc={tile.wordHover.desc}><span data-tile-word-hover="">{line}</span></Tooltip>
                  : tile.lineHover?.line === li
                    ? <Tooltip label={tile.lineHover.label} desc={tile.lineHover.desc}><span data-tile-line-hover="">{line}</span></Tooltip>
                    : line}
                {/* THR-2149: a recent gain draws the Aftermath's ▲ cluster after the first line's word,
                    at DeltaCluster's default size — the Law 11 floor, since the count is the reading. */}
                {li === 0 && tile.mark && (
                  <Tooltip label={tile.mark.heading} desc={tile.mark.label}>
                    <span data-growth-steps={tile.mark.steps} style={{ marginLeft: 'var(--space-1)', lineHeight: 1 }}>
                      <DeltaCluster direction="gain" count={tile.mark.steps} label={tile.mark.label} />
                    </span>
                  </Tooltip>
                )}
              </div>
            ))}
            {tile.subline && <div data-tile-subline="" style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)', overflowWrap: 'anywhere' }}>{tile.subline}</div>}
            {tile.clock && (
              <div data-tile-clock="" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap', marginTop: 'var(--space-1)' }}>
                <Tooltip id={FIGHT_TOOLTIP_IDS.clock.tooltipId}>
                  <span style={{ display: 'inline-flex' }}>
                    <StepDots variant="magnitude" shape="square" totalSteps={tile.clock.size} currentStepIndex={tile.clock.filled} size={FIGHT_CLOCK_PIP_SIZE} ariaLabel={tile.clock.ariaLabel} />
                  </span>
                </Tooltip>
                <span style={{ fontStyle: 'italic', fontSize: 'var(--text-xs)', color: 'var(--text-primary)' }}>
                  {tile.clock.wordTooltipId ? <Tooltip id={tile.clock.wordTooltipId}><span>{tile.clock.word}</span></Tooltip> : tile.clock.word}
                </span>
                {tile.byLine && <TileByLine byLine={tile.byLine} />}
              </div>
            )}
            {tile.byLine && !tile.clock && <div><TileByLine byLine={tile.byLine} /></div>}
            {tile.durationWord && <div style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)' }}>{tile.durationWord}</div>}
            {act && <CardActTileControls strip={act} tile={tile} armed={armed} onArm={setArmed} onDisarm={disarm} />}
            {tile.meter != null && Number.isFinite(tile.meter) && (
              // Size, not spacing: the meter's 4px height.
              <div aria-hidden="true" data-meter="" style={{ marginTop: 'var(--space-1)', height: '4px', borderRadius: 'var(--radius-control)', background: 'var(--bg-deep)', overflow: 'hidden' }}>
                <div style={{ width: `${Math.max(0, Math.min(1, tile.meter)) * 100}%`, height: '100%', background: 'var(--text-secondary)' }} />
              </div>
            )}
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

function PortraitSectionRenderer({ section }: { section: PortraitSection }) {
  // THR-2079 — no art, no frame. The page header shows the subject through
  // EntityVisual; an empty box with the name in it is a broken state (UI Law 4).
  const url = section.portraitRef.url;
  // The side-by-side layout sits inside the shell; the label heads the words column.
  return (
    <SectionShell section={section} shape="portrait" label={false} style={{ display: 'flex', gap: 'var(--space-3)' }} data-testid="portrait-section">
      {url && (
        <div
          data-testid="portrait-section-frame"
          style={{
            // Sizes, not spacing: the portrait box (180 × 220).
            width: 180,
            height: 220,
            flexShrink: 0,
            background: 'var(--bg-deep)',
            border: '1px solid var(--border-gold)',
            borderRadius: 'var(--radius-control)',
            overflow: 'hidden',
          }}
        >
          <img
            src={url}
            alt={section.portraitRef.subject}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <LabelOf section={section} />
        {section.bodyProse && (
          <p style={{ color: 'var(--text-primary)', lineHeight: 1.7, margin: 0, fontSize: 'var(--text-sm)', maxWidth: 'var(--measure-ui)' }}>
            {section.bodyProse}
          </p>
        )}
      </div>
    </SectionShell>
  );
}

/**
 * Triggers — what an item does on its own, and how likely it is to do it (THR-1492).
 *
 * Moved here verbatim from `EntityCard`'s `trigger` block when that model retired. The
 * odds stay pips: Law 15 gives a probability a language, and the pips row annotates the
 * condition it belongs to rather than replacing it.
 */
function TriggersSectionRenderer({ section }: { section: TriggersSection }) {
  return (
    <SectionShell section={section} shape="triggers">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }} data-testid="trigger-block">
        {section.triggers.map((trigger, index) => (
          <div key={`${trigger.condition}-${index}`} style={{ fontSize: 'var(--text-sm)' }}>
            <div
              style={{
                color: 'var(--text-primary)',
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
              }}
            >
              <span>{trigger.condition}</span>
              <OddsPips value={trigger.probability} data-testid="trigger-odds-pips" />
            </div>
            {trigger.narrativeTemplate && (
              <div style={{ color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
                {trigger.narrativeTemplate}
              </div>
            )}
            <div style={{ color: 'var(--text-secondary)' }}>→ {trigger.effectSummary}</div>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

/**
 * One section. `inAside`: the Inspector draws it in the wide/Full aside (THR-2097,
 * `placement: 'aside'`) — a cards section then lays its tiles out as the gallery.
 */
export function Section({ section, inAside = false }: { section: DetailSection; inAside?: boolean }) {
  switch (section.kind) {
    case 'prose':
      return <ProseSectionRenderer section={section} />;
    case 'chips':
      return <ChipsSectionRenderer section={section} />;
    case 'event-card':
      return <EventCardSectionRenderer section={section} />;
    case 'panel':
      return <PanelSectionRenderer section={section} />;
    case 'portrait':
      return <PortraitSectionRenderer section={section} />;
    case 'triggers':
      return <TriggersSectionRenderer section={section} />;
    case 'links':
      return <LinksSectionRenderer section={section} />;
    case 'cards':
      return <CardsSectionRenderer section={section} inAside={inAside} />;
  }
}

/**
 * The section label treatment, exported since THR-1492 so a sheet that needs a labelled
 * container of its own JSX (rather than a data-driven `Section`) draws the same label
 * rather than forking one — Law 27, one rule in one place. `FactionSheet` is the first
 * caller; its local fork was the measured drift.
 */
export { SectionLabel };

// Re-export for convenience.
export type { NodeRef };
