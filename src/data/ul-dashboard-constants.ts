/**
 * Tunable constants for the Ubiquitous Language dashboard (`?view=ul`).
 * Every magic number is named with its purpose.
 */

export const SEARCH_DEBOUNCE_MS = 150;
export const MAX_RESULTS_PER_SHARD = 200;
export const DEFINITION_PREVIEW_CHAR_LIMIT = 220;
/** Days after which a canonical term with no recent use is badged stale. */
export const STALE_CANONICAL_BADGE_DAYS = 30;
/** Uses of an uncanonical word before it is flagged. */
export const USED_UNCANONICAL_MIN_OCCURRENCES = 4;
export const DRIFT_STATUS_FRESHNESS_WARN_DAYS = 14;
export const DETAIL_PANE_WIDTH_PX = 480;
export const SIDEBAR_WIDTH_PX = 240;
export const TOPBAR_HEIGHT_PX = 48;

export const EMPTY_TABLE_HINT =
  'No terms match the current filter. Clear search or pick a different shard.';
export const EMPTY_DETAIL_HINT = 'Pick a term to read its definition.';
export const DRIFT_UNAVAILABLE_HINT =
  'Drift signal unavailable — open the GitHub Action page for the latest scan.';
