import { NAME_SCENE_FOLLOWS_LEAD, NAME_SCENE_SEED_PREFIX } from '../../../data/name-scene-content';

/** The seed-id prefix `undertakingClimax.ts` stamps on a work's deciding hour. */
const WORK_CLIMAX_SEED_PREFIX = 'seed_climax_';
/** The lead a work's deciding hour shows instead of "An earlier choice comes due". */
export const WORK_CLIMAX_FOLLOWS_LEAD = 'A long work comes to its hour';
/** The seed-id prefix and lead of a big work's opening scene (`undertakingClimax.ts`). */
const WORK_OPENING_SEED_PREFIX = 'seed_opening_';
export const WORK_OPENING_FOLLOWS_LEAD = 'A long work begins';
/** The seed-id prefix `enemyReturns.ts` stamps on an old enemy's return. */
const ENEMY_RETURN_SEED_PREFIX = 'seed_enemy_';
/** The lead an old enemy's return shows. */
export const ENEMY_RETURN_FOLLOWS_LEAD = 'An old enemy comes back';

/** Tokens a seed label may carry that this view can fill with the mortal's name. */
const SEED_LABEL_NAME_TOKENS = /\{(?:actor|name)\}/gu;

/**
 * Seed-id prefixes whose label is a premise written for the player: a reaction chosen
 * in an aftermath (and the First's own chain), and a rival answering the god's hand.
 * Seeds the engine plants for its own bookkeeping (a granary, a catalyst's wake, the
 * apotheosis offer) carry working labels and get no line.
 */
const PLAYER_PREMISE_SEED_PREFIXES = ['seed_', 'detection.escalation'] as const;

/** A premise reads as a sentence: it opens on a capital and has more than one word. */
const PREMISE_SHAPE = /^\p{Lu}.*\s/u;

/**
 * The header's "an earlier choice comes due" line for a seed-spawned scene. A label
 * with a token left unfilled is dropped rather than shown with braces in it, and so is a
 * label about another story than the scene (agent players, round 7: a contested deed's return
 * stood over a scene about forging tools).
 */
export function followsFromHeader(
  seed: { spawnedFromSeedId?: string; spawnedFromSeedLabel?: string; seedLabelTellsAnotherStory?: boolean } | undefined,
  focalName: string | undefined,
): { followsFrom?: string; followsFromLead?: string } {
  const seedId = seed?.spawnedFromSeedId;
  const seedLabel = seed?.spawnedFromSeedLabel;
  if (!seedId || !seedLabel || seed?.seedLabelTellsAnotherStory) return {};
  if (!PLAYER_PREMISE_SEED_PREFIXES.some(prefix => seedId.startsWith(prefix))) return {};
  const filled = seedLabel.replace(SEED_LABEL_NAME_TOKENS, focalName ?? 'them').trim();
  if (filled.includes('{') || !PREMISE_SHAPE.test(filled)) return {};
  const followsFrom = /[.!?]$/u.test(filled) ? filled : `${filled}.`;
  // A work's deciding hour follows from the work, not from a choice in an ending.
  if (seedId.startsWith(WORK_OPENING_SEED_PREFIX)) return { followsFrom, followsFromLead: WORK_OPENING_FOLLOWS_LEAD };
  if (seedId.startsWith(WORK_CLIMAX_SEED_PREFIX)) return { followsFrom, followsFromLead: WORK_CLIMAX_FOLLOWS_LEAD };
  // An old enemy's return follows from a loss.
  if (seedId.startsWith(ENEMY_RETURN_SEED_PREFIX)) return { followsFrom, followsFromLead: ENEMY_RETURN_FOLLOWS_LEAD };
  if (seedId.startsWith(NAME_SCENE_SEED_PREFIX)) return { followsFrom, followsFromLead: NAME_SCENE_FOLLOWS_LEAD };
  return { followsFrom };
}
