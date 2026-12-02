import type { SphereName } from './index';
import type { EncounterNotification } from './encounterVisibility';

export type NotificationChannel = 'toast' | 'popup' | 'alert';

export type AlertIcon =
  | 'death' | 'birth' | 'doom' | 'mandate'
  | 'discovery' | 'rival' | 'dilemma' | 'harvest' | 'revelation'
  | 'social' | 'faction' | 'trust'
  /** A want that ended unkept (THR-2283) — a cost, never a choice waiting on the player. */
  | 'unkept';

// ─── Navigation Targets ────────────────────────────────────────

/** Where clicking a notification should navigate the player */
export type NavigationTarget =
  | { kind: 'agent';      agentId: string }
  | { kind: 'encounter';  encounterId: string; encounterNotification?: EncounterNotification }
  | { kind: 'hex';        col: number; row: number }
  | { kind: 'location';   locationNodeId: string }
  /** An Area (THR-1155). Focuses its centre hex — the hex chronicle is the Area's surface. */
  | { kind: 'area';       areaId: string }
  | { kind: 'faction';    factionId: string }
  | { kind: 'journey';    journeyId: string; agentId: string }
  | { kind: 'receipt';    receiptId: string }
  /**
   * Three arms added by THR-1490, for three sheets that already existed and had no
   * way to be named. `toNavigationTarget` returned `undefined` for all three — not
   * because nothing could open them (`ArtifactSheet`, `AttachmentDetailView` and
   * `ArmySheet` are all mounted), but because this union had no word for them. A
   * sheet with no arm is a destination with no address.
   */
  | { kind: 'artifact';   artifactId: string }
  /** The attachment *template* node id — see `engine/attachmentTemplateDetail.ts` for why a template and not the granted instance. */
  | { kind: 'attachment'; templateNodeId: string }
  | { kind: 'army';       armyId: string };

// ─── Notification Preferences ──────────────────────────────────

export type NotificationMode = 'permanent' | 'temporary';

export type NotificationCategoryKey =
  | 'encounters' | 'movement' | 'actions' | 'social'
  | 'lifecycle' | 'economy' | 'doom' | 'journeys'
  | 'ambitions' | 'divine' | 'discovery';

export interface NotificationCategoryPrefs {
  enabled: boolean;
  mode: NotificationMode;
}

export type NotificationPreferences = Record<NotificationCategoryKey, NotificationCategoryPrefs>;

/** Display names for notification categories */
export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategoryKey, string> = {
  encounters: 'Encounters',
  movement:   'Agent Movement',
  actions:    'Agent Actions',
  social:     'Social & Factions',
  lifecycle:  'Births & Deaths',
  economy:    'Economy',
  doom:       'Doom & Threats',
  journeys:   'Journeys',
  ambitions:  'Ambitions',
  divine:     'Divine Interventions',
  discovery:  'Discoveries',
};

/** All category keys in display order */
export const NOTIFICATION_CATEGORY_ORDER: NotificationCategoryKey[] = [
  'encounters', 'movement', 'actions', 'social', 'lifecycle',
  'economy', 'doom', 'journeys', 'ambitions', 'divine', 'discovery',
];

/** Shipped defaults for a fresh game */
export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  encounters: { enabled: true, mode: 'temporary' },
  movement:   { enabled: true, mode: 'temporary' },
  actions:    { enabled: true, mode: 'temporary' },
  social:     { enabled: true, mode: 'permanent' },
  lifecycle:  { enabled: true, mode: 'permanent' },
  economy:    { enabled: true, mode: 'temporary' },
  doom:       { enabled: true, mode: 'permanent' },
  journeys:   { enabled: true, mode: 'temporary' },
  ambitions:  { enabled: true, mode: 'temporary' },
  divine:     { enabled: true, mode: 'temporary' },
  discovery:  { enabled: true, mode: 'permanent' },
};

/** localStorage key for cross-session notification preference persistence */
export const NOTIFICATION_PREFS_STORAGE_KEY = 'tfws-notification-prefs';

// ─── Notification Items ────────────────────────────────────────

export interface PopupChoice {
  label: string;
  effect: string;
  tooltip?: string;
}

export interface NotificationDirective {
  channel: NotificationChannel;
  icon?: AlertIcon;
  popup?: {
    title: string;
    body: string;
    art?: string;
    choices?: PopupChoice[];
  };
  /**
   * THR-2194 (Law 49) — the producer declares that its toasts belong to a burst kind.
   * Toasts sharing `key` that arrive while an earlier one of the kind is still on screen
   * fold into that one toast: its line becomes `headline` (with `{count}` replaced by the
   * count in words, capitalised) and it opens to the list of every member's own line.
   * Absent = the toast stands alone (exact-repeat messages still collapse as before).
   */
  group?: ToastGroupDirective;
}

/** THR-2194 — a toast burst kind, declared by the event's producer. */
export interface ToastGroupDirective {
  /** Burst kind: event kind plus producer, e.g. `notable_agenda_crack`. */
  key: string;
  /** The grouped toast's line; `{count}` becomes the member count in words ("Three"). */
  headline: string;
}

/** THR-2194 — one folded toast's own line, kept so the grouped toast opens to the list. */
export interface ToastGroupMember {
  id: string;
  message: string;
  navigationTarget?: NavigationTarget;
  actorId?: string;
}

export interface ToastItem {
  id: string;
  message: string;
  sphere?: SphereName;
  count: number;
  createdTick: number;
  expiresAt: number;
  /** Agent ID — if set, clicking the toast selects this agent on the map (legacy — prefer navigationTarget) */
  actorId?: string;
  /** Custom click handler — if set, overrides default agent-select behavior (legacy — prefer navigationTarget) */
  onClick?: () => void;
  /** Where clicking should navigate — preferred over actorId/onClick when present */
  navigationTarget?: NavigationTarget;
  /** Outcome band for band-keyed accent styling (e.g. 'fortunate', 'setback'). Absent → default gold accent. */
  band?: string;
  /** THR-2194 — the burst kind this toast collects (`NotificationDirective.group.key`). */
  groupKey?: string;
  /** THR-2194 — the burst kind's headline template (`{count}` token). */
  groupHeadline?: string;
  /**
   * THR-2194 — every toast folded into this one, oldest first (the first is this toast's
   * own line). Two or more = a grouped toast: it shows the headline and opens to this list.
   */
  groupMembers?: ToastGroupMember[];
  /**
   * THR-2194 — set while the player holds the toast open (its list is showing): the
   * expiry it had before the hold. Folding the list restores a live expiry from it.
   */
  heldFrom?: number;
}

export interface AlertItem {
  id: string;
  icon: AlertIcon;
  message: string;
  sphere?: SphereName;
  sourceEventId: string;
  tick: number;
  /** Agent ID — if set, clicking the alert selects this agent on the map (legacy — prefer navigationTarget) */
  actorId?: string;
  /** Where clicking should navigate — preferred over actorId when present */
  navigationTarget?: NavigationTarget;
}

export interface PopupItem {
  id: string;
  title: string;
  body: string;
  art?: string;
  sphere?: SphereName;
  choices?: PopupChoice[];
  sourceEventId: string;
  tick: number;
  /**
   * THR-2207 — the source tick event's `type` (e.g. `doom_escalation`), so a host can
   * decorate one kind of notice without matching on its prose. Absent on old saves.
   */
  eventType?: string;
}

/**
 * Which kind of thread row a notice anchors to (THR-667).
 *
 * A subset of `ThreadCategory` — the Threads panel has a section per category,
 * and only these two currently receive diverted notices. Widening this is how a
 * future ticket anchors army or artifact news without touching routing logic.
 */
export type EntityNoticeAnchorKind = 'agent' | 'faction';

/**
 * A threaded entity's own beat, waiting on that entity's row (THR-666, THR-667).
 *
 * Personality becomings, complications, ambition milestones, lifecycle beats and
 * rarity graduations used to toast globally. They are about one person, so they
 * now collect on that person's card in the Threads panel — the same place their
 * encounters and tugs surface — instead of scrolling past in a shared queue.
 *
 * THR-667 extends the same treatment to factions: a shift in a faction's ranks
 * is about that faction, so it waits on the faction's row instead of shouting.
 * Hence `anchorId` rather than `agentId` — the row, not necessarily a person.
 */
export interface EntityNotice {
  /** Source TickEvent id. */
  id: string;
  /** Thread row this notice belongs to — an agent or a faction node id. */
  anchorId: string;
  /** Which Threads-panel section that row sits in. */
  anchorKind: EntityNoticeAnchorKind;
  message: string;
  sphere?: SphereName;
  tick: number;
  /** Category the event routed under — drives the notice's glyph. */
  category: NotificationCategoryKey;
  /** Where clicking should navigate — normally the anchor entity itself. */
  navigationTarget?: NavigationTarget;
}

export interface NotificationState {
  toasts: ToastItem[];
  alerts: AlertItem[];
  popupQueue: PopupItem[];
  /**
   * Per-entity beats diverted to thread rows by the threading gate (THR-666 for
   * agents, THR-667 for factions). Optional so every pre-THR-666 construction
   * site stays valid; the router always returns it populated.
   */
  entityNotices?: EntityNotice[];
  /**
   * THR-1875 (frame plan § F5) — alerts the router dropped because the channel passed
   * `ALERT_SAFETY_CAP`, counted so nothing drops silently (Law 49). Additive and
   * optional: absent = 0.
   */
  alertsTrimmedAtCap?: number;
}

/**
 * Cap on retained per-entity notices (THR-666). A row badge is a "look here"
 * signal, not an archive — the chronicle keeps the full history.
 */
export const ENTITY_NOTICE_MAX_RETAINED = 60;

export const TOAST_MAX_VISIBLE = 4;
export const TOAST_DURATION_MS = 4000;
/**
 * THR-1875 (frame plan § F5) — the alert channel's count cap. Alerts lapse by age
 * (`NEEDS_YOU_NEWS_KEEP_DAYS` × `TICKS_PER_DAY`); this cap only guards a burst the age
 * window cannot. Hitting it is counted on `NotificationState.alertsTrimmedAtCap`.
 */
export const ALERT_SAFETY_CAP = 100;
