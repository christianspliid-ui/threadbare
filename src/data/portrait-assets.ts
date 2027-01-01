/**
 * Portrait Asset Registry — maps archetype IDs to portrait image paths.
 *
 * Portraits are pre-generated images stored in public/portraits/.
 * Each archetype maps to one portrait file. Archetypes without a portrait
 * fall back to null (components render the gradient silhouette).
 */

import type { MonsterFamilyId } from '../types/monster';

/** All 19 archetype IDs for reference */
export type ArchetypeId =
  | 'tragic_hero' | 'trickster' | 'coming_of_age'
  | 'brooding_warrior' | 'fallen_noble' | 'true_believer'
  | 'schemer' | 'wanderer' | 'monster'
  | 'folk_hero' | 'reluctant_king' | 'oathkeeper'
  | 'poisoned_court' | 'doomed_innocent' | 'old_power'
  | 'kingmaker' | 'seeker' | 'maker' | 'noble_savage';

/**
 * Map archetype ID → portrait image path (relative to public/).
 * null = no portrait yet, use gradient silhouette fallback.
 */
export const ARCHETYPE_PORTRAITS: Record<ArchetypeId, string | null> = {
  tragic_hero: '/portraits/tragic-hero.png',
  trickster: '/portraits/trickster.png',
  old_power: '/portraits/old-power.png',
  brooding_warrior: '/portraits/brooding-warrior.png',
  monster: '/portraits/monster.png',
  seeker: '/portraits/seeker.png',
  coming_of_age: '/portraits/coming-of-age.png',
  fallen_noble: '/portraits/fallen-noble.png',
  true_believer: '/portraits/true-believer.png',
  schemer: '/portraits/schemer.png',
  wanderer: '/portraits/wanderer.png',
  folk_hero: '/portraits/folk-hero.png',
  reluctant_king: '/portraits/reluctant-king.png',
  oathkeeper: '/portraits/oathkeeper.png',
  poisoned_court: '/portraits/poisoned-court.png',
  doomed_innocent: '/portraits/doomed-innocent.png',
  kingmaker: '/portraits/kingmaker.png',
  maker: '/portraits/maker.png',
  noble_savage: '/portraits/noble-savage.png',
};

/**
 * Who each archetype's portrait shows. A person made with an archetype is drawn with its
 * portrait, so the prose takes its pronouns from the same picture: agent round 21 met a
 * bearded man called "they" in every line beside a First called "she". An archetype whose
 * picture does not say (a veiled face, a robed elder) is left out and reads they/them.
 */
export const PORTRAIT_GENDER_FOLLOWS_THE_PICTURE: boolean = true;
export const ARCHETYPE_PORTRAIT_GENDER: Readonly<Partial<Record<ArchetypeId, 'female' | 'male'>>> = {
  tragic_hero: 'male', trickster: 'male', brooding_warrior: 'male', coming_of_age: 'male',
  fallen_noble: 'male', schemer: 'male', wanderer: 'male', folk_hero: 'male',
  reluctant_king: 'male', oathkeeper: 'male', kingmaker: 'male', maker: 'male', noble_savage: 'male',
  seeker: 'female', doomed_innocent: 'female',
};

/** `{ gender }` to spread into a new person's properties, or nothing when the picture does not say. */
export function genderForArchetype(archetypeId: string | undefined | null): { gender?: 'female' | 'male' } {
  if (!PORTRAIT_GENDER_FOLLOWS_THE_PICTURE || !archetypeId) return {};
  const gender = ARCHETYPE_PORTRAIT_GENDER[archetypeId as ArchetypeId];
  return gender ? { gender } : {};
}

/**
 * THR-1554 — one pre-baked portrait per monster family, keyed by
 * `monsterState.family`, so every elite of a family shares its look.
 * A family with no entry (or null) falls back to the generic `monster`
 * archetype portrait — missing art never blanks a card.
 */
export const MONSTER_FAMILY_PORTRAITS: Readonly<Record<MonsterFamilyId, string | null>> = {
  beast: '/portraits/monster-beast.jpg',
  golem: '/portraits/monster-golem.jpg',
  stormkin: '/portraits/monster-stormkin.jpg',
  behemoth: '/portraits/monster-behemoth.jpg',
  mindthing: '/portraits/monster-mindthing.jpg',
  wraith: '/portraits/monster-wraith.jpg',
  echo: '/portraits/monster-echo.jpg',
  blight: '/portraits/monster-blight.jpg',
};

/**
 * The portrait for a monster of this family: the family's own art when one
 * exists, else the generic monster portrait. Fail-soft on a missing or
 * malformed family value.
 */
export function getMonsterPortraitUrl(family: unknown): string | null {
  if (typeof family === 'string' && Object.hasOwn(MONSTER_FAMILY_PORTRAITS, family)) {
    const url = MONSTER_FAMILY_PORTRAITS[family as MonsterFamilyId];
    if (url) return url;
  }
  return getPortraitUrl('monster');
}

/**
 * Get the portrait URL for an agent, or null if none available.
 * Knowledge-gating is NOT done here — components should check knowledge level
 * before calling this.
 */
export function getPortraitUrl(archetypeId: string | undefined): string | null {
  if (!archetypeId) return null;
  return ARCHETYPE_PORTRAITS[archetypeId as ArchetypeId] ?? null;
}

/**
 * Resolve a portrait URL from persisted agent properties.
 *
 * Meeting-generated agents can carry a bespoke portrait asset path that should
 * take precedence over the generic archetype portrait registry.
 */
export function getAgentPortraitUrlFromProperties(
  properties: Record<string, unknown> | undefined,
): string | null {
  if (!properties) return null;

  const portraitAssetPath = properties.portraitAssetPath;
  if (typeof portraitAssetPath === 'string' && portraitAssetPath.trim().length > 0) {
    return portraitAssetPath;
  }

  const narrativeArchetype = properties.narrativeArchetype;
  return typeof narrativeArchetype === 'string'
    ? getPortraitUrl(narrativeArchetype)
    : null;
}
