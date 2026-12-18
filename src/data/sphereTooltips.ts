/**
 * Sphere Tooltip Registry — narrative concept descriptions for all 8 creation spheres
 * and 4 foundation forces (chaos, order, light, darkness).
 *
 * These are NEVER shown as numbers. All player-facing sphere info is prose.
 * Used by ProseKeyword (IPK) component for keyword hover tooltips.
 *
 * Design doc: Docs/plans/2026-03-28-world-soul-connection-design.md
 */

import type { SphereName } from '../types';

// ─── Creation Sphere Tooltips ─────────────────────────────────────────────────

export const SPHERE_TOOLTIPS: Record<SphereName, string> = {
  // Foundation Spheres
  chaos:
    'One of the four foundations: change and disorder. It breaks what is settled. Too much and nothing lasts.',
  order:
    'One of the four foundations: structure and law. It builds states and keeps promises binding. Too much and nothing changes.',
  light:
    'One of the four foundations: truth in the open. It exposes secrets and lies. Too much and nothing stays hidden.',
  darkness:
    'One of the four foundations: secrecy. It shelters secrets and long plans. Too much and no one, god or mortal, can be sure of anything.',
  // Creation Spheres
  force:
    'Strength, fighting and direct action. Strong here: warriors do well. Opposes Energy, allies with Matter.',
  matter:
    'Earth, craft and things that last. Strong here: buildings stand and the land is slow to change. Opposes Spirit, allies with Force.',
  energy:
    'Motion and change. Strong here: trade moves and news travels fast. Opposes Force, allies with Life.',
  life:
    'Growth and healing. Strong here: harvests are good and wounds close fast. Opposes Entropy, allies with Energy.',
  mind:
    'Thought, knowledge and planning. Strong here: scholars and schemers do well. Opposes Time, allies with Spirit.',
  spirit:
    'Faith, instinct and the unseen. Strong here: prayers are answered more often. Opposes Matter, allies with Mind.',
  time:
    'Patience, memory and prophecy. Strong here: old customs hold and omens are heeded. Opposes Mind, allies with Entropy.',
  entropy:
    'Decay and endings. Strong here: old things fail and are replaced, or are not. Opposes Life, allies with Time.',
};

// ─── Foundation Force Tooltips ────────────────────────────────────────────────

export const FOUNDATION_TOOLTIPS: Record<string, string> = {
  chaos:
    'One of the four foundations: change and disorder. It breaks what is settled. Too much and nothing lasts.',
  order:
    'One of the four foundations: structure and law. It builds states and keeps promises binding. Too much and nothing changes.',
  light:
    'One of the four foundations: truth in the open. It exposes secrets and lies. Too much and nothing stays hidden.',
  darkness:
    'One of the four foundations: secrecy. It shelters secrets and long plans. Too much and no one, god or mortal, can be sure of anything.',
};
