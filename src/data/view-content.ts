/**
 * The Inspector's words — one data home (THR-1876 § D7, § D8, § Player-facing text).
 *
 * Every string the Inspector, the land page, Connections and *In this land* print that is
 * not a row's own resolved prose lives here, so a reword is one edit and a test can read
 * the whole vocabulary. Tooltip bodies live in `ui-content.ts` (`ui.land.*`).
 */
import type { InspectorTabId } from '../types/detailPage';
import type { TargetCategory } from '../types/targetContext';
import type { IconName } from './icons/iconRegistry';

/** Tab labels, sentence case (THR-1833). Total over `InspectorTabId` by type. */
export const INSPECTOR_TAB_LABELS: Readonly<Record<InspectorTabId, string>> = {
  overview: 'Overview',
  prowess: 'Prowess',
  attachments: 'Attachments',
  bonds: 'Bonds',
  journey: 'Journey',
  chronicle: 'Chronicle',
  chapters: 'Chapters',
  here_now: 'Here now',
  story: 'Story',
  reaches: 'Reaches',
};

/**
 * Tab icons (THR-2097, dressing rule R2). Total over every tab but Overview, which draws the
 * page kind's own idea (`ICON_FOR_WORLD_REF_KIND`). `prowess` is provisional (THR-2104);
 * `here_now`, `story` and `reaches` draw no icon until THR-2104 picks them — never the
 * "Not yet drawn" mark, which reads as unfinished (Law 4).
 */
export const INSPECTOR_TAB_ICONS: Readonly<Record<Exclude<InspectorTabId, 'overview'>, IconName | null>> = {
  prowess: 'prowess',
  attachments: 'attachment',
  bonds: 'bond',
  journey: 'journey',
  chronicle: 'chronicle',
  chapters: 'chapter-ledger',
  here_now: null,
  story: null,
  reaches: null,
};

/** The Connections block's six groups, in their fixed order (THR-1827 call 8; THR-1822 § D8). */
export const CONNECTION_GROUP_ORDER = ['where', 'who', 'belongsTo', 'friendsAndFoes', 'holdsKnows', 'story'] as const;
export type ConnectionGroupId = (typeof CONNECTION_GROUP_ORDER)[number];

export const CONNECTION_GROUP_LABELS: Readonly<Record<ConnectionGroupId, string>> = {
  where: 'Where',
  who: 'Who',
  belongsTo: 'Belongs to',
  friendsAndFoes: 'Friends and foes',
  holdsKnows: 'Holds and knows',
  story: 'Story',
};

/** The block's title: "Connections", except on the land page (call 16). */
export const CONNECTIONS_BLOCK_TITLE: Readonly<Record<'default' | 'land', string>> = {
  default: 'Connections',
  land: 'Around it',
};

/** *In this land* (call 17): row labels and the two always-rows' empty lines. */
export const LAND_INDEX_ALWAYS_ROWS = ['people', 'holder'] as const;
export const LAND_INDEX_WHEN_PRESENT_ROWS = ['places', 'lair', 'ruins', 'halls', 'resources', 'covenants'] as const;
export type LandIndexRowId = (typeof LAND_INDEX_ALWAYS_ROWS)[number] | (typeof LAND_INDEX_WHEN_PRESENT_ROWS)[number];

export const LAND_INDEX_LABELS: Readonly<Record<LandIndexRowId, string>> = {
  places: 'Places',
  people: 'People',
  holder: 'Holder',
  lair: 'Lair',
  ruins: 'Ruins',
  halls: 'Halls',
  resources: 'Resources',
  covenants: 'Covenants',
};

export const LAND_INDEX_EMPTY_LINES: Readonly<Record<(typeof LAND_INDEX_ALWAYS_ROWS)[number], string>> = {
  people: 'No one lives here.',
  holder: 'No one holds this land.',
};

export const IN_THIS_LAND_TITLE = 'In this land';

/**
 * Positional danger as a word (UI Law 13). One ladder: moved here from `HexSidebar.tsx`
 * (THR-1876 § D7.3), which now imports it, so the land page and the hex sidebar cannot
 * word the same danger two ways.
 */
export const POSITIONAL_DANGER_WORDS: ReadonlyArray<readonly [threshold: number, word: string]> = [
  [0.25, 'Settled country'],
  [0.5, 'Uneasy country'],
  [0.7, 'Dangerous country'],
  [1.01, 'Deadly country'],
];

export function positionalDangerWord(level: number): string {
  for (const [threshold, word] of POSITIONAL_DANGER_WORDS) {
    if (level < threshold) return word;
  }
  return POSITIONAL_DANGER_WORDS[POSITIONAL_DANGER_WORDS.length - 1][1];
}

/** Everything else the Inspector says. */
export const INSPECTOR_WORDS = {
  /** "More when widened: Chronicle · Chapters" */
  moreWhenWidened: 'More when widened',
  /** The fold control: "Show all 15". */
  showAll: 'Show all {n}',
  /** "Act on Shutash" / "Act on this land". */
  actOn: 'Act on {name}',
  actOnLand: 'Act on this land',
  /** The Act row with nothing castable. */
  actOnEmpty: 'None of your cards works on {name}.',
  /** THR-1911 — the drawer's Meet The First card, now on a place's Act row. */
  meetTheFirst: 'Meet The First',
  /** THR-1911 — the armed card's second beat (Law 48): "Cast on Shutash". */
  castOn: 'Cast on {name}',
  /** THR-2054 — the armed card's odds, shown before the essence is taken: "Odds: Favorable". */
  castOdds: 'Odds: {word}',
  /** THR-1913 — a world-ref row's card count, spoken and in its tooltip: "2 cards". */
  rowCards: { one: '1 card', many: '{n} cards' },
  /** THR-2223 — a Story row that stands for several runs of one chapter: "twice", "five times". */
  storyRepeat: { twice: 'twice', many: '{n} times', moreThan: 'more than {n} times' },
  /**
   * THR-2191 — a Story row's role word, only when the deed was not the subject's own.
   * Keys are `participated_in.role`; a role missing here (the doer's roles, winner / loser,
   * any future role until it is added) renders no word.
   */
  storyRole: { target: 'done to them', opponent: 'set upon', defender: 'defending', fallen: 'fell in it' } as Readonly<Record<string, string>>,
  /** THR-1913 — the row tray's name: "Your cards for Temple Quarter". */
  rowTray: 'Your cards for {name}',
  /** The armed card, said to a screen reader. */
  armedCard: '{card} is ready. Press again, or Cast, to cast it on {name}.',
  /** THR-1911 — the toolbar (§ D5 item 1). */
  toolbar: {
    label: 'Inspector controls',
    back: 'Back',
    forward: 'Forward',
    pin: 'Pin this page',
    unpin: 'Unpin this page',
    pinnedNote: 'Pinned: map clicks leave this page open.',
    eye: 'Show on map',
    follow: 'Follow',
    unfollow: 'Stop following',
    widen: 'Widen',
    full: 'Full view',
    narrow: 'Back to the map',
    close: 'Close',
    trail: 'Where you have been',
    trailMore: 'Earlier pages',
  },
  /** The interrupt holder name for Full (Law 52): "held by the full view". */
  fullHolder: 'the full view',
  /** The holder name while a card is armed (THR-2141, Law 52): "held by your armed card". */
  armedHolder: 'your armed card',
  /** Kind words for headers that have no node subtitle. */
  landKind: 'Land',
  godKind: 'God',
  recordKind: 'Record',
  contentKind: 'Content',
  /** The missing page (§ D7.10) — `unknownStub`'s words. */
  missingName: 'Unknown',
  missingLine: 'this entity is no longer in the world',
  /** Where-line joiners: "At Temple Quarter, in The Bone Coast". */
  whereAt: 'At',
  whereIn: 'in',
  /** Land holder chip with no holder. */
  heldByNoOne: 'Held by no one',
  /** The god's mandate row. */
  mandateTrend: { rising: 'Rising', steady: 'Holding', ebbing: 'Slipping' } as const,
  mandateNow: 'Now',
  /** The Dominion row (dominionSheetVM). */
  dominionHold: 'Your hold',
  dominionMeaning: 'What it means',
  dominionTended: 'Tended',
  /** A record with no stored account. */
  recordUnnamed: 'This happening',
  recordNoAccount: '{name} left no account the god can read.',
  /** Read in the Codex (content cards, only when the Codex holds the entry). */
  readInCodex: 'Read in the Codex',
  /** Land page naming rule (call 18): "The plateau at Oreblack Deep". */
  landNameAt: 'The {terrain} at {place}',
  landNameOpen: 'Open {terrain}',
  /** Connections row facts. */
  factHeir: 'heir',
  factLeader: 'leader',
  factSeat: 'seat',
  factHall: 'hall',
  factHere: 'here',
  factCommander: 'commander',
  factHolder: 'holds it',
  factMaker: 'made it',
  factAvatar: 'your avatar',
  factFirst: 'your First',
  factThreaded: 'threaded to you',
  factRealm: 'realm',
  factCulture: 'culture',
  factMember: 'member',
  factAlly: 'ally',
  factFoe: 'foe',
  factFriend: 'friend',
  factRival: 'rival',
  factKin: 'kin',
  factMentor: 'mentor',
  factCompanion: 'companion',
  factBonded: 'bonded',
  factCarried: 'carried',
  factControls: 'governed',
  factPeople: '{n} people',
  factOnePerson: 'one person',
  factEmpty: 'empty',
  /** THR-1910: the fealty rows (THR-1932). */
  factLiege: 'liege',
  factVassal: 'owes fealty',
} as const;

// ─── Card-first arming (THR-1914, Inspector plan § D9 way 3, § Player-facing text) ──

/**
 * What an armed card asks for, by the card's target category: "choose a person". Total
 * over `TargetCategory` by type (§ D15 — a new kind of target is a type error until it
 * has its words here and a builder in `TARGET_CONTEXT_BUILDERS`). `faction` is authored on eight
 * cards outside the type; a faction is an actor node, so those cards land on factions.
 */
export const ARMED_TARGET_WORDS: Readonly<Record<TargetCategory | 'faction', string>> = {
  actor: 'a person',
  location: 'a place',
  sublocation: 'a place within',
  hex: 'open land',
  artifact: 'an artifact',
  artifact_legendary: 'an artifact',
  faction: 'a faction',
};

/**
 * A card's `targetSubtypes`, in the words its refusal names (`notATargetTakes`). Every
 * settlement size reads "a town"; a subtype with no word here falls back to the
 * card's category words.
 */
export const ARMED_SUBTYPE_WORDS: Readonly<Record<string, string>> = {
  settlement: 'a town', hamlet: 'a town', town: 'a town', city: 'a town', capital: 'a town',
  tradehub: 'a market town',
  shrine: 'a shrine', temple: 'a temple',
  ruin: 'a ruin', cave: 'a cave', cavern: 'a cave',
  keep: 'a stronghold', fortress: 'a stronghold', stronghold: 'a stronghold', watchtower: 'a stronghold',
  garrison: 'a stronghold', fort: 'a stronghold', tower: 'a stronghold',
  grove: 'a grove', hot_spring: 'a spring', monument: 'a monument', ancient_road: 'an old road',
  individual: 'a person', group: 'a band',
};

/** The arming flow's lines. `{card}` is the card's name, `{name}` the target's. */
/** Names the armed hover lists on one hex before it says "and N more" (castable names first). */
export const ARMED_HOVER_MAX_NAMES = 5;

export const ARMED_WORDS = {
  /** The banner while a card waits for its target. `{target}` is an `ARMED_TARGET_WORDS` value. */
  banner: '{card}: choose {target}. You can keep following links.',
  /** "or" between two target words, when a card lands on more than one kind. */
  targetOr: ' or ',
  /** The commit line, once a target is chosen: the card, the target, the card's own effect line. */
  commit: '{card} on {name}.',
  /** An item a card can land on, named with who carries it. */
  carriedBy: '{item}, carried by {mortal}',
  /** The row button that casts on that row's thing. */
  castHere: 'Cast here',
  /** A click on a thing the card cannot land on, when the card names nothing it lands on. */
  notATarget: '{card} cannot touch that.',
  /**
   * A click on a thing the card cannot land on: what it does land on (agent players,
   * round 4: First Devotion "just said 'cannot touch that', with no reason"). `{target}`
   * is the card's `ARMED_SUBTYPE_WORDS`, else its `ARMED_TARGET_WORDS`.
   */
  notATargetTakes: '{card} lands only on {target}.',
  /** The arm ended because a scene opened over it (agent players, round 4). */
  sceneOpened: '{card} was put down when the scene opened. Nothing was spent.',
  /** The arm ended because the card left the hand. */
  cleared: '{card} left your hand. Nothing was spent.',
  /** Nothing in sight the card can land on. */
  empty: 'Nothing you can see is something {card} can touch.',
  /**
   * The next step after `empty` (THR-2137, PC-7): sight is your own reach and your threaded
   * mortals' (`src/types/visibility.ts`). No target word: `'a place within'` cannot sit
   * before a preposition.
   */
  emptyNext: 'Move closer: only what stands in your sight or a threaded mortal’s can be touched.',
  /** A card whose target category has no builder (fail-soft table). */
  nowhere: 'This card has nowhere to land yet.',
  /** The Esc cap's label on the banner. */
  escHint: 'Put the card down',
  /** The map's hover line on a lit-but-locked hex: "The plateau at Oreblack Deep — too far from here." */
  hoverLocked: '{name} — {reason}',
  /** The tail of a hover past `ARMED_HOVER_MAX_NAMES`: a crowded hex once listed forty names. */
  hoverMore: 'and {n} more',
  /** The banner's region label for screen readers. */
  regionLabel: 'Armed card',
} as const;

// ─── Map lenses (THR-1878 plan § D4, § Player-facing text) ──────────────

/** The lens views' shared words: the overflow-free fallback when a lens cannot be built. */
export const LENS_VIEW_WORDS = {
  /** Legend line when a lens's view cannot be built (fail-soft table). */
  unavailable: 'This lens has nothing to show right now.',
  /** The pressed lens button's tooltip addition while a moment or an armed card holds the map (D2). */
  suppressedByStage: 'Hidden while a moment plays',
  suppressedByArming: 'Hidden while a card is armed',
} as const;

/** The Threads lens (2): legend, hover templates, court phrases, name-tag fallbacks. */
export const THREADS_LENS_WORDS = {
  label: 'Threads',
  legendHead: 'Threads',
  legend: [
    'Your people keep their light; the rest is dimmed.',
    'A dashed arrow shows where each is going.',
  ] as readonly string[],
  /** Court position → the phrase after the name. */
  court: {
    the_first: 'your First',
    retinue: 'of your retinue',
    watched: 'whom you watch',
  },
  /** Court position → the name tag when a mortal has no display name. */
  courtTag: {
    the_first: 'Your First',
    retinue: 'Of your retinue',
    watched: 'Whom you watch',
  },
  /** "{name}, {court}, is here." */
  here: '{name}, {court}, is here.',
  /** "{name}, {court}, is here, on {their} way to {place}." */
  hereHeading: '{name}, {court}, is here, on {their} way to {place}.',
  /** "{name}, {court}, is on {their} way here from {place}." */
  arriving: '{name}, {court}, is on {their} way here from {place}.',
  /** The same, when where they set out from has no name the player knows. */
  arrivingNoPlace: '{name}, {court}, is on {their} way here.',
  /** Used for `{their} way` when gender is unknown — "on the way". */
  unknownTheir: 'the',
  overflow: 'and others of your people',
  empty: 'You have no threaded mortals yet.',
} as const;

/**
 * The Trouble lens (3, THR-1898). "Unrest" is the engine's Location value in the hex
 * survey's own mood buckets and the Lawless chip's word; "Strife" is the conflict
 * pulse (plan § D4, PC-6). The strife phrases agree with the plain tooltip's pulse
 * murmurs for the same level; the lens names the level in one fixed phrase.
 */
export const TROUBLE_LENS_WORDS = {
  label: 'Trouble',
  legendHead: 'Trouble',
  /** The legend head's doom part: "Doom: {stage}" — the stage the doom bar shows. */
  doomHead: 'Doom: {stage}',
  legend: ['Lit ground is where something is going wrong.'] as readonly string[],
  unrestLawless: 'Unrest: {place} is lawless.',
  /** THR-1957 — the On the edge band words (the visibility decision's). */
  unrestOnTheEdgeHeld: 'Unrest: {place} is on the edge. It may turn from {holder} to a lord who can feed it.',
  unrestOnTheEdgeUnheld: 'Unrest: {place} is on the edge. Its people may leave it.',
  /** THR-1957 — the Hunger mark's line. */
  hunger: "Hunger: {place}'s fields cannot feed its people.",
  unrestMood: {
    agitated: 'Unrest: the people here are agitated.',
    boiling: 'Unrest: the people here are boiling over.',
  },
  strife: {
    tense: 'Strife: tempers are drawn here.',
    volatile: 'Strife: it has come to blows here.',
  },
  scheme: 'A scheme of {rival}: it is turning {place} away from you.',
  drainContested: 'A drain of {rival}: it is contesting your source at {place}.',
  drainDesecrated: 'A drain of {rival}: it has defiled your source at {place}.',
  /** A rival with no name the player knows. */
  rivalFallback: 'a rival power',
  lair: {
    minor: '{place}: a lair.',
    major: '{place}: a great lair.',
    legendary: '{place}: a legendary lair.',
  },
  omenSphere: 'An omen of {sphere} hangs over this land.',
  omenPlain: 'An omen hangs over this land.',
  overflow: 'and more trouble here',
  empty: 'Nothing is going wrong that you can see.',
} as const;

/**
 * The Trade lens (4, THR-1898). The road words are the ones the plain hex tooltip
 * showed (THR-670), moved here as sentences; prosperity is a word, never a number.
 */
export const TRADE_LENS_WORDS = {
  label: 'Trade',
  legendHead: 'Trade',
  legend: [
    'Lit ground lies on a trade road you know of.',
    'A gold road carries goods; a red road is threatened; a dashed red road is embargoed.',
  ] as readonly string[],
  /** "A road to {place}, carrying {goods}." */
  road: 'A road to {place}, carrying {goods}.',
  /** A road with no manifest. */
  roadLight: 'A road to {place}, carrying light trade.',
  /** Lane traffic (THR-1636): `suspended` and `idle`. */
  blockaded: 'It is blockaded.',
  fading: 'It is fading.',
  threatened: 'Threatened.',
  /** "{place} is {tier}" — joined with "; " for the two ends. */
  endTier: '{place} is {tier}',
  /** Appended to an end with scarce goods: " and short of {goods}". */
  endShort: ' and short of {goods}',
  /** A far end with no name. */
  farMarket: 'a far market',
  overflow: 'and more roads through here',
  empty: 'No trade road you know of yet.',
} as const;

/**
 * The Stage's words (THR-1892, plan THR-1877 § D4, § D5, C3). The place tag names the lit
 * hex over the window; the context line heads a compact moment; the hold line answers a
 * drag, wheel or click on the held map (PC-8). Empty slots drop their words (Law 43).
 */
export const STAGE_WORDS = {
  /** "Millbrook · where it is happening" — the place is a link. */
  placeTagSuffix: ' · where it is happening',
  /** A premonition: "Millbrook · where Maren Ashfold is" (S4). */
  placeTagSubjectSuffix: ' · where {subject} is',
  /** A premonition option hovered or focused: "Corran Fields · where the dream pulls" (S4). */
  placeTagDreamSuffix: ' · where the dream pulls',
  /** "Maren Ashfold at Millbrook" — both names are links. */
  contextJoin: ' at ',
  /** No subject: "At Millbrook". */
  contextAtOnly: 'At ',
  holdLine: 'The map holds still while this moment is open.',
  /** Added during an encounter, which can be set down (S3). */
  holdLineShowOnMap: 'Show on map lets you look around.',
  /** The lit-hex button's accessible name: "Open Millbrook". */
  litHexLabel: 'Open {place}',
  /** The Stage's accessible name when its moment names none. */
  stageLabel: 'A moment',
} as const;

// ─── Find (THR-1915, Inspector plan § D11, THR-1832) ────────────────────

/** Find's words. A miss never says whether the thing exists (THR-1832 § 2). */
export const FIND_WORDS = {
  /** The field's label in the top bar, and its placeholder (THR-1828). */
  field: 'Find a place, a person, a power, a card…',
  /** The box's hint on an empty query. */
  emptyHint: 'A place, a person, a power, a card…',
  /** The one miss line — identical for an unseen name and a name that does not exist. */
  miss: 'Nothing you know of by that name.',
  /** A group's overflow link; `{n}` is the group's whole count. */
  showAll: 'Show all {n}',
  /** The eye's label on a map-located row; `{name}` is the row's name. */
  showOnMap: 'Show {name} on the map',
  /** A remembered place's stale fact; `{when}` is an `elapsedLabel`. */
  lastSeen: 'Last seen {when} ago',
  /** The box's region label for screen readers. */
  regionLabel: 'Find',
  /** The Esc layer's label in `__DEBUG.getEscapeLayers()`. */
  escapeLabel: 'Find box',
  /** The key hint drawn in the field. */
  keyHint: 'Ctrl K',
} as const;

/** Group headings, in `FIND_GROUPS` order, then the empty box's two lists. */
export const FIND_GROUP_LABELS = {
  places: 'Places',
  people: 'People',
  powers: 'Powers',
  things: 'Things',
  cards: 'Your cards',
  codex: 'Codex',
  recent: 'Recent',
  yourPeople: 'Your people',
} as const;

/** The one plain fact on a row, by what the row is. `{name}` / `{place}` fill in. */
export const FIND_FACT_WORDS = {
  at: 'At {place}',
  heldBy: 'Held by {name}',
  yourFirst: 'Your First',
  threaded: 'Threaded to you',
  members: 'A power',
  army: 'An army',
  card: 'A card in your hand',
  codex: 'In the Codex',
} as const;

/**
 * THR-2101 (S5.2, R2) — the carved shape each dialog heading draws, before the heading, at
 * `chip` size, decorative, in the heading's colour (Law 27). Components read the row, never
 * a literal (Law 58). `null` = no idea in the registry fits: the heading draws nothing and
 * waits on Christian's pick (THR-2104), never an invented shape.
 *
 * Kill criterion ("the dialogs are busy"): set every row to `null`; the faces and the
 * court's sentences stay.
 */
export const DIALOG_HEADING_ICONS = {
  chapterLedger: 'chapter-ledger',
  receipt: 'receipt',
  choice: 'dilemma',
  settings: 'settings',
  courtSacredSites: 'place',
  courtArtifacts: 'relic',
  court: null,
  courtTheFirst: null,
  courtApex: null,
  courtInner: null,
  courtOuter: null,
  beatEyebrow: null,
} as const satisfies Readonly<Record<string, IconName | null>>;

export type DialogHeadingKey = keyof typeof DIALOG_HEADING_ICONS;

/** The dialog headings with no fitting idea (posted on THR-2104 after merge). */
export const DIALOG_NO_IDEA_HEADINGS: readonly DialogHeadingKey[] = [
  'court',
  'courtTheFirst',
  'courtApex',
  'courtInner',
  'courtOuter',
  'beatEyebrow',
];

/** The shape a dialog heading draws, or null. */
export function dialogHeadingIcon(key: DialogHeadingKey): IconName | null {
  return (DIALOG_HEADING_ICONS as Readonly<Record<DialogHeadingKey, IconName | null>>)[key];
}

/**
 * THR-2102 (art-led pass, slice 6, R2) — the carved shape each ceremony heading draws, before
 * the heading, decorative, in the heading's colour. Components read the row, never a literal
 * (Law 58). `null` = no idea in the registry fits (decision 7): the heading draws nothing and
 * waits on Christian's pick (THR-2104). The doom-kind shapes wait on THR-1908, so a doom
 * ending draws the doom clock's own shape.
 *
 * Kill criterion ("the harvest is busy"): set every row to `null`; the pictures stay.
 */
export const CEREMONY_HEADING_ICONS = {
  harvestTitle: 'harvest',
  endingMandate: 'mandate',
  endingDoom: 'doom',
  echoHeading: null,
  memoryHeading: null,
  riteHeader: null,
} as const satisfies Readonly<Record<string, IconName | null>>;

export type CeremonyHeadingId = keyof typeof CEREMONY_HEADING_ICONS;

/** The ceremony headings with no fitting idea (posted on THR-2104 after merge). */
export const CEREMONY_NO_IDEA_HEADINGS: readonly CeremonyHeadingId[] = ['echoHeading', 'memoryHeading', 'riteHeader'];

/** The shape a ceremony heading draws, or null. */
export function ceremonyHeadingIcon(id: CeremonyHeadingId): IconName | null {
  return (CEREMONY_HEADING_ICONS as Readonly<Record<CeremonyHeadingId, IconName | null>>)[id];
}

/**
 * THR-2103 (art-led pass, slice 7, S7.3, R2) — the carved shape each list heading draws, before
 * the heading, at `chip` size, decorative, in the heading's colour. Components read the row,
 * never a literal (Law 58). `null` = no idea in the registry names the heading (decision 7):
 * it draws nothing and waits on Christian's pick (THR-2104), never an invented shape. A
 * sub-heading under a title that already carries an idea does not repeat it.
 *
 * Kill criterion ("the lists are busy"): set every row to `null`; the row pictures stay.
 */
export const LIST_HEADING_ICONS = {
  chronicle: 'chronicle',
  beforeYouWoke: null,
  notablesTitle: 'notables',
  notablesRulers: null,
  notablesLocal: null,
  rivalGods: 'rivals',
  worldOmens: 'omen',
  recentOmens: null,
  readTheThreads: 'read-the-threads',
  digestWatchedLocations: 'place',
  digestOther: null,
  mandateSubheadings: null,
  doomSubheadings: null,
  threadsTitle: 'threads',
  threadsAgents: 'person',
  threadsLocations: 'place',
  threadsFactions: 'faction',
  threadsArmies: 'army',
  threadsArtifacts: 'artifact',
  threadsHexes: 'hex',
  threadsSources: null,
  findPlaces: 'place',
  findPeople: 'person',
  findYours: 'person',
  findThings: 'artifact',
  findCards: 'cards',
  findCodex: 'codex',
  findPowers: null,
  findRecent: null,
} as const satisfies Readonly<Record<string, IconName | null>>;

export type ListHeadingId = keyof typeof LIST_HEADING_ICONS;

/** The list headings with no fitting idea (decision 7; posted on THR-2104 after merge). */
export const LIST_NO_IDEA_HEADINGS: readonly ListHeadingId[] = [
  'beforeYouWoke',
  'notablesRulers',
  'notablesLocal',
  'recentOmens',
  'digestOther',
  'mandateSubheadings',
  'doomSubheadings',
  'threadsSources',
  'findPowers',
  'findRecent',
];

/** The shape a list heading draws, or null. */
export function listHeadingIcon(id: ListHeadingId): IconName | null {
  return (LIST_HEADING_ICONS as Readonly<Record<ListHeadingId, IconName | null>>)[id];
}

/** THR-2102 — one echo card at the harvest; four sit in a row at `--ceremony-panel-max-w`. */
export const HARVEST_ECHO_TILE_W = '11rem';

/**
 * THR-2155 — Read the Threads' last section: seen mortals the god holds no thread to.
 * Was "Dormant court", but `dormant` is a Court Position in the UL (a thread at that
 * rank), and these people have no thread at all.
 */
export const READ_THREADS_UNTOUCHED_LIVES_LABEL = 'Untouched lives';

/**
 * THR-2235 — what each Read the Threads window buys, shown under its cost. A chapter
 * fades by its own age (full up to a day, then names and outcomes, then a line per
 * group), so a longer look back is always more, never less. Keyed by the window's
 * label in `ReadTheThreadsPanel`'s LOOKBACK_OPTIONS. Words only, no numerals (Law 13).
 */
export const READ_THREADS_WINDOW_LINES: Readonly<Record<string, string>> = {
  'Half day': 'Every chapter, told in full.',
  'Full day': 'The whole day, every chapter told in full.',
  '2 days': 'The last day in full; the day before as who, what, and how it went.',
  '3 days': 'The last day in full, then names and outcomes; the oldest day fades to a story line each.',
};

/**
 * THR-2235 (review gate) — shown under the windows while the attention pool is strained
 * (below ATTENTION_POOL_STRAINED_THRESHOLD). The strain drops every chapter one level, but
 * the first drop (full → high) renders the same, so only chapters older than half a day
 * visibly fade, and the oldest already sit at a story line. Words only (Law 13).
 */
export const READ_THREADS_STRAINED_LINE =
  'Your attention is strained: chapters older than half a day will read one step fainter than told above, down to a story line.';
