/**
 * The quintessence meter on a held mortal's rail row (2026-12-26).
 *
 * Losses wear a held mortal's quintessence down and a worn mortal's lost story can be
 * the last (`engine/lossWear.ts`), and nothing on screen showed either. Agent players,
 * round 7: "the two things that can end my game are the two I can't see."
 *
 * A mark and a number on screen, the words in the hover (Christian, 2026-12-11): five
 * segments for the bar, and the roll's own chance as a percent once it is above zero.
 * The colour follows the chance, never the bar alone, so it lights only when a loss
 * can really end the story.
 */
import type { StoryRisk } from '../../engine/lossWear';
import { chancePercent } from '../../engine/lossWear';
import { Tooltip } from '../shared/Tooltip';

/** Segments in the meter. */
export const STORY_METER_SEGMENTS = 5;
/** From this chance up the meter reads as danger, below it as a warning. */
export const STORY_METER_DANGER_CHANCE = 0.5;

export const STORY_METER_LABEL = 'Quintessence';
export const STORY_METER_HOVER = {
  safe: 'How much of {name} is left. Lost stories wear it down and won ones mend it. A lost story cannot be {name}\'s last yet.',
  risk: 'How much of {name} is left. If {name} loses the next story, there is about a {percent}% chance it is the last; a disaster takes more. Won stories mend it.',
} as const;

/** Filled segments for a ratio: a mortal with anything left shows at least one. Pure. */
export function storyMeterFilled(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 0;
  return Math.max(1, Math.min(STORY_METER_SEGMENTS, Math.round(ratio * STORY_METER_SEGMENTS)));
}

export type StoryMeterTone = 'calm' | 'warning' | 'danger';

/** Pure. */
export function storyMeterTone(chance: number): StoryMeterTone {
  if (!(chance > 0)) return 'calm';
  return chance >= STORY_METER_DANGER_CHANCE ? 'danger' : 'warning';
}

const TONE_COLOR: Record<StoryMeterTone, string> = {
  calm: 'var(--text-secondary)',
  warning: 'var(--warning)',
  danger: 'var(--negative)',
};

/** The meter's bars alone, for a place that carries its own number and hover (the scene's At stake chip). */
export function StoryMeterMark({ filled, color }: { filled: number; color: string }) {
  return (
    <span style={{ display: 'inline-flex', gap: 2 }} aria-hidden="true">
      {Array.from({ length: STORY_METER_SEGMENTS }, (_, i) => (
        <span
          key={i}
          style={{
            width: 7,
            height: 9,
            borderRadius: 1,
            border: `1px solid ${color}`,
            backgroundColor: i < filled ? color : 'transparent',
            opacity: i < filled ? 1 : 0.45,
          }}
        />
      ))}
    </span>
  );
}

export function StoryMeter({ risk, name }: { risk: StoryRisk; name: string }) {
  const filled = storyMeterFilled(risk.ratio);
  const tone = storyMeterTone(risk.nextLossChance);
  const percent = chancePercent(risk.nextLossChance);
  const color = TONE_COLOR[tone];
  const desc = (percent > 0 ? STORY_METER_HOVER.risk : STORY_METER_HOVER.safe)
    .replace(/\{name\}/g, name)
    .replace('{percent}', String(percent));
  return (
    <Tooltip label={`${STORY_METER_LABEL} · ${filled} of ${STORY_METER_SEGMENTS}`} desc={desc}>
      <span
        data-testid="thread-story-meter"
        data-story-meter-filled={filled}
        data-story-meter-tone={tone}
        aria-label={`${STORY_METER_LABEL} ${filled} of ${STORY_METER_SEGMENTS}${percent > 0 ? `, ${percent}% chance the next lost story is the last` : ''}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}
      >
        <StoryMeterMark filled={filled} color={color} />
        {percent > 0 && (
          <span
            data-testid="thread-story-meter-chance"
            style={{ fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)', fontWeight: 700, color, fontVariantNumeric: 'tabular-nums' }}
          >
            {percent}%
          </span>
        )}
      </span>
    </Tooltip>
  );
}
