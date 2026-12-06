/**
 * EncounterStakesLine — THR-1727.
 *
 * The encounter's one-sentence stakes line, in the veil's subtitle slot under the
 * title row: `[lead], [actor] must [goal] — or [risk].`
 *
 * Replaces two texts that used to sit at the top of the veil: the template's
 * hand-written summary (`template.description`) and the THR-972 motive intro line
 * (`NudgeMotiveIntro`, retired). The line keeps the subtitle's typography; the
 * acting mortal's name, and the place the `chance` lead names, are links to their
 * own cards (Laws 1 and 21).
 *
 * Plan: `Docs/plans/2026-10-04-thr-1727-encounter-stakes-line.md` § UI pillar
 */

import type { CSSProperties, ReactNode } from 'react';
import { EntityLink } from '../../../shared/EntityLink';
import type { EncounterStageStakesLineModel } from '../types';
import { STAKES_AIM_LABEL, STAKES_RISK_LABEL, STAKES_RISK_SEAM } from '../../../../data/nudge-stage-content';

/** Width of the label column, so the aim and the risk start on one edge. */
const STAKES_LABEL_WIDTH_PX = 44;
/** Space between the aim row and the risk row. */
const STAKES_ROW_GAP_PX = 4;
const STAKES_ROW_STYLE: CSSProperties = { display: 'flex', alignItems: 'baseline' };
const STAKES_LABEL_STYLE: CSSProperties = {
  flex: `0 0 ${STAKES_LABEL_WIDTH_PX}px`,
  fontSize: 'var(--text-xs)',
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--veil-text-whisper)',
};
/** The risk's label wears the loss colour the aftermath uses for what was lost. */
const STAKES_RISK_LABEL_COLOR = 'rgb(var(--veil-loss-rgb) / var(--veil-loss-text-alpha))';

export interface EncounterStakesLineProps {
  line: EncounterStageStakesLineModel;
  style?: CSSProperties;
  onSelectAgent?: (agentId: string) => void;
  onSelectLocation?: (locationId: string) => void;
}

interface LinkSpan {
  readonly name: string;
  readonly render: () => ReactNode;
}

/**
 * Split `text` at the first occurrence of each linked name, in reading order. A
 * name the text does not contain (enrichment reworded it) simply stays unlinked.
 */
function linkify(text: string, spans: readonly LinkSpan[]): ReactNode[] {
  const hits = spans
    .map(span => ({ span, at: span.name ? text.indexOf(span.name) : -1 }))
    .filter(h => h.at >= 0)
    .sort((a, b) => a.at - b.at);

  const out: ReactNode[] = [];
  let cursor = 0;
  for (const { span, at } of hits) {
    if (at < cursor) continue; // overlapping names: the earlier one wins
    if (at > cursor) out.push(text.slice(cursor, at));
    out.push(<span key={`${span.name}@${at}`}>{span.render()}</span>);
    cursor = at + span.name.length;
  }
  if (cursor < text.length) out.push(text.slice(cursor));
  return out;
}

export function EncounterStakesLine({ line, style, onSelectAgent, onSelectLocation }: EncounterStakesLineProps) {
  const spans: LinkSpan[] = [
    {
      name: line.actorName,
      render: () => (
        <EntityLink
          id={line.actorId}
          name={line.actorName}
          entityRef={{ kind: 'agent', id: line.actorId }}
          onOpenEntity={onSelectAgent}
        />
      ),
    },
  ];
  if (line.locationId && line.locationName) {
    const locationId = line.locationId;
    spans.push({
      name: line.locationName,
      render: () => (
        <EntityLink
          id={locationId}
          name={line.locationName!}
          entityRef={{ kind: 'location', id: locationId }}
          onOpenEntity={onSelectLocation}
        />
      ),
    });
  }

  // 2026-12-06 — the sentence is one formula, `… must [goal] — or [risk].` Read as
  // one line the risk hid in its tail. Split at the seam it becomes two labelled
  // rows, so what is hoped for and what is at risk can be found at a glance. A
  // line without the seam (a reworded one) stays whole.
  const seamAt = line.text.indexOf(STAKES_RISK_SEAM);
  if (seamAt < 0) {
    return (
      <div
        data-testid="encounter-stakes-line"
        data-stage-now=""
        data-lead-source={line.leadSource}
        style={style}
      >
        {linkify(line.text, spans)}
      </div>
    );
  }
  const aim = line.text.slice(0, seamAt);
  const risk = line.text.slice(seamAt + STAKES_RISK_SEAM.length);
  return (
    <div
      data-testid="encounter-stakes-line"
      data-stage-now=""
      data-lead-source={line.leadSource}
      data-stakes-split=""
      aria-label={line.text}
      style={style}
    >
      <div data-testid="encounter-stakes-aim" style={STAKES_ROW_STYLE}>
        <span aria-hidden="true" style={STAKES_LABEL_STYLE}>{STAKES_AIM_LABEL}</span>
        <span>{linkify(aim, spans)}</span>
      </div>
      <div data-testid="encounter-stakes-risk" style={{ ...STAKES_ROW_STYLE, marginTop: STAKES_ROW_GAP_PX }}>
        <span aria-hidden="true" style={{ ...STAKES_LABEL_STYLE, color: STAKES_RISK_LABEL_COLOR }}>{STAKES_RISK_LABEL}</span>
        <span>or {linkify(risk, spans)}</span>
      </div>
    </div>
  );
}
