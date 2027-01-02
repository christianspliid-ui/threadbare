/**
 * UI Content Package — Tooltip strings for UI-system elements.
 *
 * CONTENT MANAGER: This is the file you edit to change tooltip text
 * for UI buttons, panels, and controls. Game-entity tooltips (spheres,
 * reaches, archetypes) are resolved from their respective content
 * packages — do NOT duplicate them here.
 */

import type { TooltipContent } from '../types/tooltip';
import type { CampbellianPhase } from '../types/influence';
import { buildReachTierTooltips } from './ascendant-reach-register';
import { REACH_COPY } from './ascendant-bar-content';
import { NUDGE_CARD_TYPES } from './nudge-card-library';
import { CARD_OFFER_TOOLTIP, DECK_COUNT_TOOLTIP, STEP_SLOTS_TOOLTIP } from './card-offer-content';
import { CARD_JOB_DISPLAY, TRADE_PLAYED_ALONE_SENTENCE } from './nudge-card-display';
import { TRADE_JOBS } from './nudge-constants';
import { TRADE_TAKES_THE_STEP } from './loop-shape';
import { WIN_LEGEND_TARGET } from '../engine/winPaths';
import { SPHERE_POUR_REFILL_SENTENCE } from './sphere-points-content';
import { DOMINION_BAND_WORDS, DOMINION_BAND_LINES } from './dominion-content';

/**
 * THR-1716 — the first-run Play prompt's caption, shown in the time control's status
 * line until the clock runs for the first time. Second person: it is the god's own
 * control (Law 42).
 */
export const FIRST_RUN_PROMPT_CAPTION = 'Time is still. Press Play or Space to let the world move.';

/**
 * THR-1837 — the one standing direction line from the bond until The First's
 * first chapter is seen through. `{firstName}` is The First's name;
 * `{theirPossessive}` comes from `getPronouns`, "their" when unknown.
 */
/**
 * The line opens on the goal (agent round 26, all three players: the first map said nothing
 * to do, and the goal was found at minute 12 in a hover on Doom or Mandate). `{target}` is
 * `WIN_LEGEND_TARGET`.
 */
export const OPENING_DIRECTION_GOAL = 'Win {target} stories before Doom.';
export const OPENING_DIRECTION_CHAPTER_WAITING = `${OPENING_DIRECTION_GOAL} {firstName}'s chapter is waiting →`;
export const OPENING_DIRECTION_LET_TIME_RUN = `${OPENING_DIRECTION_GOAL} Let time run, and {firstName}'s next will come.`;
/** THR-1875 (frame plan § F3, yield step 5) — the short forms the top bar takes when short of room. */
export const OPENING_DIRECTION_CHAPTER_WAITING_SHORT = "{firstName}'s chapter is waiting →";
export const OPENING_DIRECTION_LET_TIME_RUN_SHORT = 'Let time run for {firstName}';
/** Said in place of The First's name when none resolves. */
export const OPENING_DIRECTION_FIRST_FALLBACK = 'The First';

/** THR-1837 — the toast-tier line when panels arrive. `{labels}` joins with ", " and a final " and ". */
/** THR-2060: the second sentence is the first arrival's first-use caption (one home, Law 58). */
export const OPENING_REVEAL_TOAST = 'New: {labels}. {caption}';
/** Appended when the 200-tick ceiling, not a gift, revealed the rows (PC-4). */
export const OPENING_REVEAL_CEILING_SUFFIX = ' Nothing more is hidden.';
/** How long the reveal toast stays. */
export const OPENING_REVEAL_TOAST_MS = 7000;

/** THR-1837 — the Settings toggle that turns the staged reveal off. */
export const OPENING_REVEAL_SHOW_ALL_LABEL = 'Show every panel';
export const OPENING_REVEAL_SHOW_ALL_HELP = 'Skip the slow reveal and put every panel on screen now.';

/** THR-1880 — the Divine Court picker views' one way back to the seats (Escape does the same). */
export const SCRY_BACK_TO_COURT_LABEL = 'Back to the court';

/**
 * THR-2101 (S5.4, R6/R8) — the Divine Court speaks in sentences, never "Label: value"
 * (Law 16). Placeholders: `{archetype}` the seat's archetype, `{tier}` the tier word,
 * `{cost}` / `{have}` whole essence, `{sphere}` the sphere word, `{structure}` the court
 * structure's name, `{bonus}` its bonus sentence (first letter lowered).
 */
export const COURT_WORDS = {
  // Archetypes carry their own article ("The Sovereign"), so the line does not add one.
  seatTakes: "{archetype}'s seat takes a mortal who is {tier} or more.",
  cost: 'Moving them costs {cost} {sphere} essence.',
  shortfall: 'You hold {have} {sphere} essence; this needs {cost}.',
  structureBonus: 'In {structure}, {bonus}.',
  emptySacredSite: 'No sacred site is bound to your court yet.',
  emptyArtifact: 'No divine artifact rests in your court yet.',
} as const;

/** Fill a `COURT_WORDS` line's `{placeholders}`; an unknown placeholder stays as written. */
export function fillCourtWords(line: string, values: Readonly<Record<string, string | number>>): string {
  return line.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** "a", "a and b", "a, b and c" — the reveal toast's label list. */
export function joinRevealLabels(labels: readonly string[]): string {
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

/** The rendered reveal line, or null when no row brought a label. With no caption the line ends after the labels. */
export function formatOpeningRevealToast(labels: readonly string[], byCeiling: boolean, caption?: string | null): string | null {
  if (labels.length === 0) return null;
  const line = OPENING_REVEAL_TOAST
    .replace('{labels}', () => joinRevealLabels(labels))
    .replace('{caption}', () => caption?.trim() ?? '')
    .trimEnd();
  return byCeiling ? line + OPENING_REVEAL_CEILING_SUFFIX : line;
}

/** The rendered direction line; never shows a raw `{…}` token. */
export function formatOpeningDirection(
  mode: 'chapter_waiting' | 'let_time_run',
  firstName: string | undefined,
  theirPossessive: string,
  short = false,
): string {
  const template = short
    ? (mode === 'chapter_waiting' ? OPENING_DIRECTION_CHAPTER_WAITING_SHORT : OPENING_DIRECTION_LET_TIME_RUN_SHORT)
    : (mode === 'chapter_waiting' ? OPENING_DIRECTION_CHAPTER_WAITING : OPENING_DIRECTION_LET_TIME_RUN);
  const name = firstName?.trim() || OPENING_DIRECTION_FIRST_FALLBACK;
  return template.replace('{target}', String(WIN_LEGEND_TARGET)).replace('{firstName}', () => name).replace('{theirPossessive}', () => theirPossessive);
}

/**
 * THR-1788 — the stage of a threaded mortal's story, as the journey vignette footer names it.
 * A word with its article, never the engine's beat index (Law 13): "Beat 1" read as a tutorial
 * step. Not "chapter" — in the glossary a Chapter is an encounter's readable record.
 */
export const JOURNEY_STAGE_LABELS: Record<CampbellianPhase, string> = {
  call: 'The Call',
  road_of_trials: 'The Road of Trials',
  crisis: 'The Crisis',
  ordeal: 'The Ordeal',
  return: 'The Return',
};

/**
 * THR-2198 — the hex hover names the anomaly ring (round-7 cold playtest: "The pink ring on
 * the map: no idea. Hovering showed nothing"). Found: the place by name. Not yet found: the
 * glow, unnamed, because the name is what exploring it earns.
 */
export const ANOMALY_HOVER_FOUND = 'The ring marks {name}, a place where the world runs strange.';
export const ANOMALY_HOVER_FOUND_UNNAMED = 'The ring marks a place where the world runs strange.';
export const ANOMALY_HOVER_UNFOUND = 'Something strange glows here. No one has found its source.';

export function anomalyHoverLine(discovered: boolean, name?: string): string {
  if (!discovered) return ANOMALY_HOVER_UNFOUND;
  const n = name?.trim();
  return n ? ANOMALY_HOVER_FOUND.replace('{name}', () => n) : ANOMALY_HOVER_FOUND_UNNAMED;
}

/** THR-1854 — the button that closes a journey moment once its answer has been read. */
export const JOURNEY_CONTINUE_LABEL = 'Continue';

/**
 * THR-2226 — the Ordeal's commit button (Law 48: armed, then fired). Picking a lean
 * arms it; this button pays the price and rolls the Ordeal.
 */
export const ORDEAL_COMMIT_LABEL = 'Let the Ordeal answer';

/** THR-2226 — shown in place of the commit button until a lean is picked. */
export const ORDEAL_PICK_PROMPT = 'Choose how you lean on the trial.';

/**
 * THR-2226 — the toast when Escape sets an unrolled Ordeal aside; it returns in `days`
 * days. On the last set-aside allowed, the line says it will not wait again.
 */
export function ordealSetAsideLine(agentName: string, days: number, last = false): string {
  const base = `${agentName}'s Ordeal waits. It returns in ${days} ${days === 1 ? 'day' : 'days'}.`;
  return last ? `${base} It will not wait again.` : base;
}

/** THR-1854 — beside a journey choice's cost when the paying pool cannot cover it. */
export const JOURNEY_CHOICE_UNAFFORDABLE = 'not enough essence';

/** THR-1716 — the remembrance's undo while a chosen picture holds before the flow moves on. */
export const REMEMBRANCE_CHOOSE_AGAIN = 'Choose again';

/** THR-2142 — beside the hold bar on a screen that moves on by itself once a picture is chosen. */
export const REMEMBRANCE_MOVING_ON = 'Moving on';

/**
 * THR-1820 — the Chapter Ledger's fail-soft line, shown in the chapter column when a
 * clicked row's record does not build (a click always answers, never the previous chapter).
 */
export const CHAPTER_LEDGER_NO_RECORD = 'This chapter has no record to show yet.';

/**
 * THR-2178 — the Aftermath's opening line on a chapter no step of which offered the
 * god a move (`chapterWaitWord` → `theirs_alone`). Never on a chapter where a step
 * offered one and the player let fate decide: that case has its own words (THR-2139).
 */
export const CHAPTER_ALONE_AFTERMATH_LINE = "This chapter was {name}'s alone. Nothing in it waited on your hand.";

/**
 * THR-2211 — the Aftermath's opening line on a chapter that offered the god a move
 * (`waits`) and ended without the god's hand on it (`godTouchedEncounter` false).
 * The alone line above would be false here: cards could have entered.
 */
export const CHAPTER_UNPLAYED_AFTERMATH_LINE = '{name} played this chapter out without your hand.';

/**
 * THR-2211 — the Aftermath's opening line when a step posted on the Fated fuse
 * played out alone and landed below success (THR-2171: "a Fated step broke and
 * nothing said why").
 */
export const FATED_FUSE_FAILED_AFTERMATH_LINE =
  'This step was Fated, and Fated is likely, never certain. It went against {name} while it played out alone.';

/**
 * Said at the top of the next step when the step before it played out alone on the Fated
 * fuse. Agent round 22: a story "opened at 2 of 2 with step 1 already played", and with
 * "Asks you" on that read as the game playing without her; nothing said why.
 */
export const FATED_FUSE_PLAYED_ALONE_LINE = 'It was Fated, so it played out without stopping you.';

/** THR-2211 — a fused step's badge meta (tooltip body and aria line). */
export const BADGE_FATED_FUSE_META = 'Fated — plays out soon unless you step in';

/** THR-2211 — the badge meta of an ending the god took no part in. */
export const BADGE_UNTOUCHED_ENDING_META = {
  /** The chapter word was "Theirs alone". */
  alone: 'theirs alone · open to read',
  /** The chapter word was "Waits for you"; nobody played it. */
  unplayed: 'played out without your hand · open to read',
  /** Either word, and the final band is near-miss or worse. */
  bad: 'went badly without your hand · open to read',
} as const;

/** THR-2211 — the chapter name a badge line falls back to when the slot is empty (PC-3). */
export const BADGE_CHAPTER_FALLBACK = 'A chapter';

/**
 * THR-1809 — the offer pill's wording while a ready opening gift waits for a quiet
 * moment (`ui.gift.waits.eyebrow` / `.cta` / `.tooltip`). The pill's middle line is
 * the gift's own eyebrow from `SPINE_BEAT_PRESENTATION`.
 */
export const GIFT_WAITS_COPY = {
  eyebrow: 'A gift waits',
  cta: 'Open',
  tooltip: 'A gift of the opening is ready. It opens when nothing else is open, or open it now.',
} as const;

/**
 * THR-1814 — appended to the Doom and Omen hovers while an encounter veil holds the
 * top bar: the control is not broken, it waits on the chapter (Law 25).
 */
/**
 * THR-1815 (PC-6): the mark on an info-card domain row appended because the mortal
 * just crossed a tier there — the aftermath's own words ("a new tier of mastery").
 */
export const AGENT_CARD_NEW_TIER_MARK = 'new tier';

export const TOPBAR_LOCKED_SUFFIX = 'Opens when this chapter closes.';

/** THR-1965 — the Notables panel footer while it lists a finished agenda (they leave after a retention window).
 *  Promises no span: a failed agenda's window runs from when it began, not when it failed (phaseComposition GC). */
export const NOTABLES_FINISHED_FADE_LINE = 'Finished agendas fade from this list in time.';

/**
 * THR-1814 — the `ui.clock_held` hover when the clock was already paused before the
 * hold: the registry copy says it runs again, which is only true on the other branch.
 */
export const CLOCK_HELD_STAYS_PAUSED_DESC =
  'Time stops while you read. It stays paused when this closes, as you left it.';

export const UI_TOOLTIPS: Record<string, TooltipContent> = {
  // ─── Core HUD ──────────────────────────────────────────────────
  // THR-1814 — says what Doom does to your game, and that it cannot end the world early.
  // The label stays "Doom Clock": the top bar overrides it with the live stage, and
  // it is the link text other entries chain to ("racing the {{ui.doom_bar}}").
  'ui.doom_bar': {
    label: 'Doom Clock',
    // THR-1965 — the pacing sentence says why The First's road sits in the Doom box (≤200 chars: tooltipValidation).
    desc: 'The age ends when this bar fills, so win before it does. It fills by the day. Failures can feed it; ground you tend slows it. Each of its five stages opens the next part of The First\'s road.',
  },
  // THR-1814 — the three top-bar readings that bypassed the registry (Law 17).
  'ui.omen': {
    label: 'Omen',
    desc: 'A passing sign of what presses on the world, most often an echo of the doom. It lasts a few days and colours what the world brings up while it does.',
  },
  'ui.world_soul': {
    label: 'World-Soul',
    desc: 'The world\'s mood right now: the sphere its people and places lean toward most. It shifts as the world changes. You read it; you do not spend it.',
  },
  'ui.attention': {
    label: 'Attention',
    desc: 'How much of your notice is free. Looking in on a mortal who lives on draws on it, and it refills on its own as time passes. Nothing to click: it is a gauge.',
  },
  // THR-1750 — Dominion on screen: the term, its five bands, the lens, the chip, the drop badge.
  'ui.dominion': {
    label: 'Dominion',
    desc: 'How far a place, person or power leans toward the spheres you hold. Your works cost less and land more often on your own ground.',
  },
  'ui.dominion.sovereign': { label: DOMINION_BAND_WORDS.sovereign, desc: DOMINION_BAND_LINES.sovereign },
  'ui.dominion.held': { label: DOMINION_BAND_WORDS.held, desc: DOMINION_BAND_LINES.held },
  'ui.dominion.touched': { label: DOMINION_BAND_WORDS.touched, desc: DOMINION_BAND_LINES.touched },
  'ui.dominion.foreign': { label: DOMINION_BAND_WORDS.foreign, desc: DOMINION_BAND_LINES.foreign },
  'ui.dominion.hostile': { label: DOMINION_BAND_WORDS.hostile, desc: DOMINION_BAND_LINES.hostile },
  'ui.dominion.lens': {
    label: 'Dominion lens',
    desc: 'Show your ground: what is yours, where it ends, and what stands against you. Key 1.',
  },
  // THR-1926 — The Crossroads: a threaded mortal's next roads, and the god's lean on one.
  'ui.crossroads': {
    label: 'The Crossroads',
    desc: 'What a mortal you thread will weigh at their next free choice, read from how they choose. You cannot walk a mortal anywhere; you can put your weight on one road.',
  },
  'ui.crossroads.settledness': {
    label: 'Settledness',
    desc: 'How far ahead their first choice is. A torn mortal can be turned by a light hand; a settled one cannot.',
  },
  'ui.crossroads.torn_badge': {
    label: 'Torn',
    desc: 'Torn between roads. Open their page to lean.',
  },
  'ui.crossroads.lifted': {
    label: 'Lift your hand',
    desc: 'Lifting your hand frees them from your lean. The essence comes back only within a day of leaning.',
  },
  // THR-1913 — the Inspector's card count on a row (plan § D9 way 2).
  'ui.inspector.cards': {
    label: 'Your cards',
    desc: 'How many of your cards you can cast on this now. Press it to open them here, then cast without leaving the page.',
  },
  // THR-1878 — the map lenses beyond Dominion, and their legend marks.
  'ui.lens.threads': {
    label: 'Threads lens',
    desc: 'Show where your people are and where each is going. Key 2.',
  },
  'ui.lens.mark.first': {
    label: 'The First',
    desc: 'The first mortal your thread bound, and the one it holds closest.',
  },
  'ui.lens.mark.retinue': {
    label: 'Retinue',
    desc: 'Mortals of your court. Your thread holds them, and their stories reach you.',
  },
  'ui.lens.mark.watched': {
    label: 'Watched',
    desc: 'Mortals you keep an eye on. Your thread touches them lightly.',
  },
  'ui.lens.mark.destination': {
    label: 'Heading',
    desc: 'Where this mortal is going. The dashed arrow ends at the place.',
  },
  // THR-1898 — Lenses II: Trouble (key 3) and Trade (key 4), and their marks.
  'ui.lens.trouble': {
    label: 'Trouble lens',
    desc: 'Show where something is going wrong: unrest, strife, battles, sieges, rival schemes and drains, lairs and omens. Key 3.',
  },
  'ui.lens.trade': {
    label: 'Trade lens',
    desc: 'Show the trade roads you know of, what they carry, and which are threatened. Key 4.',
  },
  'ui.lens.mark.unrest': {
    label: 'Unrest',
    desc: 'A town here has gone lawless, or the people of this land are agitated or boiling over. Left alone, unrest this deep may turn a town on its rulers.',
  },
  'ui.lens.mark.strife': {
    label: 'Strife',
    desc: 'Mortals here are arming or fighting: duels and clashes, raising a force, fortifying. Tempers drawn is the start; come to blows is worse.',
  },
  'ui.lens.mark.scheme': {
    label: 'Scheme',
    desc: 'A rival power is working on this place to turn it away from you.',
  },
  'ui.lens.mark.drain': {
    label: 'Drain',
    desc: 'A rival power is bleeding one of your sources of essence here.',
  },
  'ui.lens.mark.omen': {
    label: 'Omen',
    desc: 'An omen hangs over the land inside the dotted ring. Mortals there act on it.',
  },
  // THR-1957 — the Trouble lens Hunger mark.
  'ui.lens.mark.hunger': {
    label: 'Hunger',
    desc: 'A town here cannot feed its people. Hungry towns grow restless, then lawless, and may turn to another lord.',
  },
  'ui.lens.mark.lair': {
    label: 'Lair',
    desc: 'Something dangerous dens here, and it may grow.',
  },
  'ui.lens.mark.road': {
    label: 'Trade road',
    desc: 'Goods travel this road between two places. The badge marks its middle.',
  },
  // THR-1955 — war aims S2 (THR-1870's words, narrowed to the one good an embargo cuts).
  'ui.lens.mark.embargoed': {
    label: 'Embargoed road',
    desc: 'A road a faction has shut to its enemies. Their towns go short of the embargoed good until the embargo ends.',
  },
  'ui.econ.monopoly': {
    label: 'Holds the region',
    desc: 'This faction holds most of this good within a few days\' ride. It earns more for it, and can shut the roads to its enemies.',
  },
  'ui.lens.mark.roadThreatened': {
    label: 'Threatened road',
    desc: 'Something endangers this road: raiders, a blockade or a war nearby. Its goods may stop.',
  },
  'ui.dominion.chip': {
    label: 'Ground and price',
    desc: 'The ground you aim at changes the price. The faint pip is what neutral ground would cost.',
  },
  'ui.dominion.drop': {
    label: 'Ground slipped',
    desc: 'Your hold here slipped. Tend it to win it back.',
  },
  // THR-1900 — the map's control cluster (plan THR-1878 D6, D9; `MAP_COMMANDS`).
  'ui.map.zoom_in': { label: 'Zoom in', desc: 'Look closer. Key Page Up.' },
  'ui.map.zoom_out': { label: 'Zoom out', desc: 'See more of the land. Key Page Down.' },
  'ui.map.centre_first': { label: 'Centre on my First', desc: 'Bring your First to the middle of the map. Key Home.' },
  'ui.map.show_known_land': { label: 'Show known land', desc: 'Fit all the land you know into view. Key F.' },
  // THR-1901 — the minimap and its fold button (plan THR-1878 D10).
  'ui.map.minimap': {
    label: 'Minimap',
    desc: 'The whole world in small: the land you know, the uncharted rest, your First, and the part you are looking at. Click to look there. Key V.',
  },
  // THR-1847 — the words behind the map's siege ring and crossed swords (Laws 1, 17).
  'ui.siege': {
    label: 'Under siege',
    desc: 'An army has ringed this town to take it. The siege ends when the town falls, the besiegers break, or both sides are spent.',
  },
  'ui.battle': {
    label: 'Battle',
    desc: 'Two armies are fighting on this ground. A battle in the open is short: it ends when one side breaks.',
  },
  // THR-1814 — side-bar sections that arrive with their first entry (Laws 25, 53).
  'ui.signatures': {
    label: 'Signatures',
    desc: 'The powers your Reaches have settled into. A path settles as you act in its Reach; open one to see what it lets you do.',
  },
  'ui.hooks': {
    label: 'Hooks',
    desc: 'Marks, clues and vows that tie you to something unfinished. Each one points at something you can still finish.',
  },
  // THR-2183 — the god rail's Mandate row had no hover (Law 1).
  'ui.mandate': {
    label: 'Mandate',
    desc: "What you are working toward, racing the doom. Keep a checkpoint well and you blunt the doom's next blow.",
  },
  // THR-2252 — the rail word and the forecast sentence: which clock finishes first at this pace.
  'ui.race': {
    label: 'How the age ends',
    desc: "Which clock finishes first if the last fifteen days' pace holds, not which is fuller: your {{ui.mandate}} or {{ui.doom_bar}}.",
  },
  // THR-1814 — the TIME readout while something holds the clock.
  'ui.clock_held': {
    label: 'Held',
    desc: 'Time stops while you read. It runs again when this closes, at the speed you left it.',
  },
  // THR-1814 — the per-step test chip in the encounter layout (THR-1724).
  'ui.step_test': {
    label: 'This step\'s test',
    desc: 'Which skill this step tests, and how good this mortal is at it. It is not a change: a skill only moves in the aftermath.',
  },
  'ui.companions': {
    label: 'Companions',
    desc: 'Those who travel with them — companions grant their bonuses while they stay.',
  },
  'ui.essence_panel': {
    label: 'Divine Essence',
    // THR-2004 — names the income computeEssenceIncome actually pays (threads, seat, held
    // places of power, aspects); mandates grant no essence.
    desc: 'Your power reserve. Spent on {{ui.your_cards}}. It flows in every day from your threads, your {{ui.home_seat}}, the places of power you hold and your aspects.',
  },
  // The Legend way to win, named on a story's aftermath row (`legendRowForChapter`).
  'ui.win_legend': {
    label: 'Legend',
    desc: 'A way to win your {{ui.mandate_tracker}}. One for each story a held mortal wins with your card played or under your compulsion. Daily work and stories won without you do not count.',
  },
  'ui.win_remembrance': {
    label: 'Remembrance',
    desc: 'A way to win your {{ui.mandate_tracker}}. Rises most when you tend or defend a place you hold. Your cards in a held mortal\'s story add a little. Claiming adds nothing.',
  },
  'ui.mandate_tracker': {
    label: 'Active Mandates',
    // THR-2004 — a mandate neither slows the Doom nor grants essence: a checkpoint kept
    // well banks counter-omens that soften the next stage (phaseDoom computeEscalationSeverity).
    // THR-2208 — a bound mortal's deeds count. THR-2236 — the trend word reads the last
    // three days (MANDATE_TREND_WINDOW_TICKS), and the line names the act that counts.
    desc: 'Your goal for the age, racing the {{ui.doom_bar}}. Four ways to win it, each with its own count; the first one filled wins. Hover a count for what adds to it.',
  },

  // ─── Ascendant identity (THR-1118) ─────────────────────────────
  // The bar hovers the *instance* — your divine name, your generated archetype title —
  // and these explain the concept behind it. Both used to be inline copy in
  // `IdentityStrip.tsx`, which put them outside Law 18's length gate and Law 19's
  // chaining. Neither belongs in a game-entity package: a divine name is not an entity,
  // and an archetype title is procedurally picked flavour with no per-title meaning.
  'ui.ascendant_name': {
    label: 'Divine Name',
    desc: 'The name your ascension took. It carries the shape of what you were before you rose. Open your page for the whole of it.',
  },
  'ui.ascendant_archetype': {
    label: 'Archetype',
    desc: 'The title your ascension took, drawn from your primary sphere. It names the shape of how you meet the world.',
  },

  // ─── Avatar Actions ────────────────────────────────────────────
  'ui.avatar_move': {
    label: 'Move Avatar',
    desc: 'Relocate your divine presence to a visible hex on the map.',
  },
  'ui.avatar_scry': {
    label: 'Investiture',
    desc: 'Open the Divine Court — assign agents to positions of power and bestow sacred titles.',
  },

  // ─── Simulation Controls ──────────────────────────────────────
  'ui.sim_play_pause': {
    label: 'Play / Pause',
    desc: 'Advance or pause the world simulation.',
  },
  // THR-1716: the Play control's tooltip while the first-run prompt shows.
  // THR-2238: promise only what Play keeps — it stops when a moment waits for
  // the god's hand (`ui.chapter.waits`), and "Theirs alone" chapters
  // (`ui.chapter.theirs_alone`) play out without the god.
  'ui.sim_first_run': {
    label: 'Let the world move',
    desc: 'The world waits while time is still. Play lets mortals live their days; it stops whenever a moment waits for your hand. Chapters marked "Theirs alone" play out without you; you can read them after.',
  },
  'ui.sim_speed': {
    label: 'Speed',
    desc: 'How fast the world turns. Faster speeds skip routine events. Press + or − to change it.',
  },

  // ─── Panels ────────────────────────────────────────────────────
  'ui.rival_panel': {
    label: 'Rival Gods',
    desc: 'Other divine powers competing for influence over the world.',
  },
  // ─── A rival's entry (THR-2185) ─────────────────────────────────
  // The opened entry in the Rival gods panel: why its temper is what it is, where its
  // hand last landed, and how the god answers it. `{place}` is a place name; `{when}`
  // is "today", "yesterday" or "two days ago".
  'ui.rival.temper': {
    label: 'Temper',
    desc: 'How this god feels about you. It rises when its schemes run or you break them, and cools when nothing happens.',
  },
  'ui.rival.cause_scheme': {
    label: 'Its scheme',
    desc: 'Its scheme against {place} is under way.',
  },
  'ui.rival.cause_scheme_noplace': {
    label: 'Its scheme',
    desc: 'Its scheme is under way.',
  },
  'ui.rival.cause_countered': {
    label: 'You broke its scheme',
    desc: 'You broke its scheme against {place}.',
  },
  'ui.rival.cause_countered_noplace': {
    label: 'You broke its scheme',
    desc: 'You broke one of its schemes.',
  },
  // THR-2209: the god answered the rival's landing with Rebuke.
  'ui.rival.cause_rebuked': {
    label: 'You rebuked it',
    desc: 'You rebuked it at {place}.',
  },
  'ui.rival.cause_rebuked_noplace': {
    label: 'You rebuked it',
    desc: 'You rebuked it.',
  },
  'ui.rival.cause_cooling': {
    label: 'Cooling',
    desc: 'and cooling',
  },
  'ui.rival.cause_none': {
    label: 'As rival gods are',
    desc: 'as rival gods are',
  },
  'ui.rival.last_pressed': {
    label: 'Last pressed',
    desc: 'Last pressed {place}, {when}.',
  },
  'ui.rival.answer': {
    label: 'How to answer it',
    desc: 'Places you tend shrug off its hand. Your seat, your threaded, a claim, or an anointed faction tends one.',
  },
  // THR-2237: the answer is where the threat is. While the god holds Rebuke and the
  // rival's last landing can still be rebuked, the answer line names that place.
  'ui.rival.answer_rebuke': {
    label: 'How to answer it',
    desc: 'Rebuke it at {place}, or tend your places.',
  },
  // THR-2237: the pressed place's own page leads with who pressed it. `{rival}` is the
  // rival god's name; `{when}` is "today", "yesterday" or "two days ago".
  'ui.rival.pressed_now': {
    label: 'Pressed by a rival',
    desc: '{rival} pressed it {when}.',
  },
  // The row label's hover (a static explainer, never a fill string).
  'ui.rival.pressed_row': {
    label: 'A rival’s hand',
    desc: 'Another god pressed this place, and it gave ground. For a few days you can answer it here.',
  },
  // THR-2256: the place page row where the Doom fed (a static explainer, never a fill string).
  'ui.doom.fed_row': {
    label: 'The doom’s feeding',
    desc: 'A mortal failed here and the doom fed on it. For a few days you can answer it here; ground you tend starves it.',
  },
  'ui.rival.pressed_answer_rebuke': {
    label: 'How to answer it',
    desc: 'Rebuke it here, or tend it, and its next blow is turned.',
  },
  'ui.rival.pressed_answer_tend': {
    label: 'How to answer it',
    desc: 'A place you tend turns its next blow.',
  },
  'ui.retinue_panel': {
    label: 'Retinue',
    desc: 'Mortal agents under your divine influence, ranked by tier.',
  },
  'ui.debug_panel': {
    label: 'Debug Traces',
    desc: 'Engine decision traces — action selection, narrative generation, context harvest.',
  },

  // ─── Simulation Controls (extended) ─────────────────────────────
  'ui.sim_step': {
    label: 'Step',
    desc: 'Advance the world by one tick. Use when paused to move at your own pace.',
  },
  'ui.season_display': {
    label: 'Season',
    desc: 'The current season and year. Each season spans roughly ninety ticks.',
  },

  // ─── The Ledger rail (THR-1893, frame plan § F7–F8) ───────────────
  // World Pulse retired with this slice; its four ids had no reader.
  'ui.threads': {
    label: 'Threads',
    desc: 'The mortals you are threaded to, one row each. A row marked "A chapter waits" has a moment of its story ready for you. You see the land around each, and your cards can land where they stand.',
  },
  'ui.ledger_fold': {
    label: 'Fold',
    desc: 'Fold Threads and the Chronicle to a strip of icons and give the map more room. Press L.',
  },
  // The description is rebuilt at render from CHRONICLE_NOW_SEASONS (frame-content.ts),
  // so a retune never makes it false; this copy is the default it renders to.
  'ui.chronicle': {
    label: 'Chronicle',
    desc: "The story of the world so far, newest first. Now holds the last four seasons; Years keeps every year; Ledger lists your mortals' chapters.",
  },
  // THR-1875 (frame plan § Player-facing text) — Needs you and the labelled top bar.
  'ui.needs_you': {
    label: 'Needs you',
    desc: 'Things waiting on you that do not stop time: offers, what your acts bought, news, and moments held behind the one on screen. It shows only when something waits. Press N to open it.',
  },
  'ui.needs_you_waiting': {
    label: 'Waiting for you',
    desc: 'Things you can open now. They wait until you do.',
  },
  'ui.needs_you_held': {
    label: 'Held behind this chapter',
    desc: 'Moments that will open, in this order, when the one on screen closes.',
  },
  // The description is rebuilt at render from NEEDS_YOU_NEWS_KEEP_DAYS (frame-content.ts),
  // so a retune never makes it false; this copy is the default it renders to.
  'ui.needs_you_news': {
    label: 'News',
    desc: 'What changed in the world that touches you. A row leaves when you open it, or after three days. Older news is in the Chronicle.',
  },
  'ui.read_threads': {
    label: 'Read the Threads',
    desc: 'A digest of what your threaded mortals did while you looked elsewhere.',
  },
  'ui.notables': {
    label: 'Notables',
    desc: 'The rulers and powers with a live or recently finished agenda, and what each is after. The number is how many the list shows. It falls when a finished agenda fades from the list.',
  },
  'ui.chronicle_years': {
    label: 'Years',
    desc: 'Every year of the Chronicle, newest first.',
  },
  'ui.chapter_ledger': {
    label: 'Chapter Ledger',
    desc: 'Every chapter your threaded mortals have lived, readable at any time. Time stops while you read it.',
  },

  // ─── Doom Stages ─────────────────────────────────────────────────
  'ui.doom_stage_whisper': {
    label: 'Whisper',
    desc: 'The first stage — unease spreads beneath the surface. The world has not yet noticed what stirs.',
  },
  'ui.doom_stage_stir': {
    label: 'Stir',
    desc: 'Patterns emerge. Strange events cluster. Those who watch closely begin to see the shape of it.',
  },
  'ui.doom_stage_surge': {
    label: 'Surge',
    desc: 'The doom accelerates. Crisis manifests in multiple regions. Containment is no longer trivial.',
  },
  'ui.doom_stage_breaking': {
    label: 'Breaking',
    desc: 'The world fractures under pressure. Each tick escalates entropy effects across all spheres.',
  },
  'ui.doom_stage_unmaking': {
    label: 'Unmaking',
    desc: 'The final stage. All sphere bonds collapse. Complete your {{ui.mandate_tracker}} or the world returns to void.',
  },

  // ─── Narrative Log ───────────────────────────────────────────────
  'ui.narrative_log': {
    label: 'Narrative Log',
    desc: 'A chronicle of world events — agent actions, interventions, doom escalations, and turning points.',
  },
  'ui.event_type_routine': {
    label: 'Routine Event',
    desc: 'Everyday agent activity — movement, encounters, small decisions. The texture of a living world.',
  },
  'ui.event_type_notable': {
    label: 'Notable Event',
    desc: 'A significant moment — a dilemma resolved, a doom stage crossed, a mandate progressed.',
  },
  'ui.event_type_intervention': {
    label: 'Intervention',
    desc: 'Your direct act upon the world. Each intervention costs {{ui.essence_panel}} and carries {{ui.detection_risk}}.',
  },

  // ─── Action System ───────────────────────────────────────────────
  'ui.essence_cost': {
    label: 'Essence Cost',
    desc: 'Divine essence required to perform this intervention. Drawn from your {{ui.essence_panel}}.',
  },
  'ui.detection_risk': {
    label: 'Detection Risk',
    desc: 'Chance that this intervention reveals your divine presence. Higher on overt or world-altering acts.',
  },
  'ui.action_range': {
    label: 'Action Range',
    desc: 'Delivery scope — local, regional, astral, or remote. Wider range costs more essence.',
  },
  'ui.action_glyph': {
    label: 'Action Glyph',
    desc: 'The sphere symbol identifying this intervention\'s domain. Matches {{sphere}} affinities.',
  },

  // ─── Intervention ────────────────────────────────────────────────
  'ui.intervention_delivery': {
    label: 'Delivery Mode',
    desc: 'How the intervention reaches its target — local touch, regional wave, astral projection, or remote reach.',
  },
  'ui.intervention_confirm': {
    label: 'Confirm',
    desc: 'Commit this act upon the world. Essence is spent and cannot be recovered.',
  },
  'ui.intervention_cancel': {
    label: 'Cancel',
    desc: 'Dismiss without acting. No essence is spent.',
  },

  // ─── Agenda ──────────────────────────────────────────────────────
  'ui.agenda_template': {
    label: 'Agenda',
    desc: 'A behavioral pattern for an agent — shapes how they prioritize actions and what drives them.',
  },
  'ui.agenda_select': {
    label: 'Set Agenda',
    desc: 'Assign this agenda to this mortal. Their future decisions will lean toward its behavioral tag.',
  },

  // ─── Scry ────────────────────────────────────────────────────────
  'ui.scry_rank_herald': {
    label: 'Herald',
    desc: 'An outer court rank — this agent carries your influence into the world at a distance.',
  },
  'ui.scry_rank_steward': {
    label: 'Steward',
    desc: 'An inner court rank — this agent manages your interests with direct authority.',
  },
  'ui.scry_rank_champion': {
    label: 'Champion',
    desc: 'The apex court rank — this agent acts as your primary instrument of divine will.',
  },
  'ui.scry_position': {
    label: 'Court Position',
    desc: 'A slot in your divine court. Each position grants the assigned agent influence and a title.',
  },
  'ui.scry_assign': {
    label: 'Assign to Court',
    desc: 'Place this agent in the selected court position. Replaces any current occupant.',
  },

  // ─── Harvest ─────────────────────────────────────────────────────
  'ui.harvest_type': {
    label: 'Harvest Outcome',
    desc: 'How this age ended — triumphant, somber, or bittersweet. Shapes the echoes carried forward.',
  },
  'ui.harvest_echo': {
    label: 'Cosmic Echo',
    desc: 'A persistent blessing or scar carried into the next age, earned by how this world ended.',
  },
  // THR-1813 — the world remembers
  'ui.harvest_leaves': {
    label: 'What your age leaves behind',
    desc: 'The world chose what remembers you: the places you held most surely, the mortals you raised highest, the relics your chosen carried. They will be waiting in the next world.',
  },
  'ui.harvest_wake': {
    label: 'Wake in a new world',
    desc: 'This world ends. A new one wakes, shaped by what this one leaves behind.',
  },
  'ui.harvest_wake_unremembered': {
    label: 'Wake in a new world',
    desc: 'This world ends. A new one wakes, and it will not remember this one.',
  },
  // THR-1844 — The world remembers (the first Remembrance step from run 2 on)
  'ui.world_tilt': {
    label: 'The world leans',
    desc: 'Each world leans a little toward the spheres earlier gods drew on, and drifts back toward balance over time.',
  },
  'ui.echo.monument': {
    label: 'Monument',
    desc: 'A place an earlier god made its own. A god of kindred spheres finds it already theirs; a god of opposed spheres finds it standing against them.',
  },
  'ui.echo.legacy': {
    label: 'Legacy',
    desc: 'A mortal line an earlier god raised. Their descendants live in this world and are easier to reach for a kindred god.',
  },
  'ui.echo.relic': {
    label: 'Relic',
    desc: "Something an earlier god's chosen carried. It lies unclaimed in this world until someone takes it up.",
  },
  'ui.memory': {
    label: 'Memory',
    desc: 'How strongly the world still remembers. Each new world remembers less; when a memory is gone, the echo is gone.',
  },
  'ui.hunger.awake': {
    label: 'Awake',
    desc: 'You may wake as this god.',
  },
  'ui.hunger.stirs': {
    label: 'Stirs',
    desc: 'This hunger is waking. Choose one of the two that stir.',
  },
  'ui.hunger.asleep': {
    label: 'Asleep',
    desc: 'Not yet. Each age wakes one more.',
  },
  'ui.powers_unsealed': {
    label: 'Powers that may now rise',
    desc: 'Each age, the world opens a few more powers it may offer, leaning to the spheres the last god drew on.',
  },
  // THR-1381 — the end of the age (the ceremony before the harvest)
  'ui.twilight_memory': {
    label: 'What the world will remember',
    desc: 'The World-Soul is the memory under every world. It keeps a few lines from each age, and older ones fade.',
  },
  'ui.twilight_continue': {
    label: 'See what the age leaves',
    desc: 'Open the harvest: what this age leaves for the next world.',
  },
  'ui.harvest_cycle': {
    label: 'Age',
    desc: 'One complete arc of world-simulation — from first tick to harvest. Each age builds on echoes from the last.',
  },

  // ─── Mandate Stages ──────────────────────────────────────────────
  'ui.mandate_stage_seed': {
    label: 'Seed',
    desc: 'The opening stage — foundation conditions must be established before the mandate can grow.',
  },
  'ui.mandate_stage_growth': {
    label: 'Growth',
    desc: 'The middle stage — conditions develop and pressure builds toward the final test.',
  },
  'ui.mandate_stage_test': {
    label: 'Test',
    desc: 'The critical stage — the mandate is tried against mounting obstacles.',
  },
  'ui.mandate_stage_culmination': {
    label: 'Culmination',
    // THR-2004 — completion fulfils the mandate; it grants no essence and leaves the Doom's pace alone.
    desc: 'The final stage. Complete it and the mandate is fulfilled before the {{ui.doom_bar}} closes.',
  },

  // ─── Hex / Map ───────────────────────────────────────────────────
  'ui.fog_unexplored': {
    label: 'Unexplored',
    desc: 'This hex has never been observed. Its contents are entirely unknown.',
  },
  'ui.fog_remembered': {
    label: 'Remembered',
    desc: 'This hex was once visible but is no longer in sight. Details may be out of date.',
  },
  'ui.fog_visible': {
    label: 'Visible',
    desc: 'This hex is within your divine sight or an agent\'s line of sight.',
  },
  'ui.sight_level_blind': {
    label: 'Blind',
    desc: 'No sight reaches this hex. All activity here is hidden.',
  },
  'ui.sight_level_dim': {
    label: 'Dim Sight',
    desc: 'Partial visibility — outlines are perceived but fine detail is obscured.',
  },
  'ui.sight_level_clear': {
    label: 'Clear Sight',
    desc: 'Full visibility — agents, encounters, and events in this hex are fully observed.',
  },
  // THR-1876 — the land page's facts chips (plan § Player-facing text, quoted there).
  'ui.land.danger': {
    label: 'Danger',
    desc: 'How dangerous this land is to cross and to live on, from settled country to deadly country.',
  },
  'ui.land.holder': {
    label: 'Holder',
    desc: "Who holds this land. Held land answers to its holder's court; unheld land answers to no one.",
  },

  // ─── Encounter ───────────────────────────────────────────────────
  'ui.encounter_step': {
    label: 'Encounter Step',
    desc: 'One stage in an ongoing encounter. Each step tests a reach and advances or ends the sequence.',
  },
  'ui.encounter_threat_low': {
    label: 'Low Threat',
    desc: 'The encounter poses little danger. Most agents will resolve it without difficulty.',
  },
  'ui.encounter_threat_medium': {
    label: 'Medium Threat',
    desc: 'The encounter requires capable agents. Failure carries meaningful consequences.',
  },
  'ui.encounter_threat_high': {
    label: 'High Threat',
    desc: 'A dangerous encounter. Only your strongest agents can reliably see it through.',
  },
  // THR-1730 — a minimised pause-tier step waits on its badge.
  'ui.encounter_waiting': {
    label: 'Waiting for you',
    desc: 'This moment waits for you. Open it to play your hand, or let fate decide.',
  },
  // THR-2211 — a Fated step whose whole hand is dealt, on its short fuse. No
  // probability (Law 7); FATED_STEP_FUSE_TICKS (8 = 16 hours) keeps "within the day" true.
  'ui.badge.fated_fuse': {
    label: 'Fated',
    desc: 'Fated: their odds are high before any card of yours. It plays out on its own within the day unless you open it. Your cards can still guard against the worst.',
  },
  'ui.encounter_progress': {
    label: 'Encounter Progress',
    desc: 'Steps completed and outcomes so far — how deep into this encounter they have come.',
  },

  // ─── Misc ─────────────────────────────────────────────────────────
  'ui.avatar_center': {
    label: 'Center on Avatar',
    desc: 'Scroll the map to your current divine position.',
  },
  'ui.avatar_actions': {
    label: 'Divine Actions',
    desc: 'Open the wheel of interventions available from your current position.',
  },

  // ─── Nudge stage — test panel (THR-926) ───────────────────────────
  // What-and-why explanations for the encounter test panel. Plain register,
  // words only — these explain the surface's vocabulary, they never leak the
  // numbers behind it (ruling 6).
  'ui.nudge_motive': {
    label: 'Why They Are Here',
    desc: 'How this moment found the mortal. BY CHOICE — they sought it. A MISSION — duty sent them. CHANCE — the road delivered it. THE GOD\'S HAND — your influence led here. The sentence tells the story.',
  },
  'ui.nudge_objective': {
    label: 'The Objective',
    desc: 'What the mortal is trying to do in this step. When you hand the moment to fate, fate rolls against exactly this — every outcome, from disaster to triumph, is an ending of this one attempt.',
  },
  'ui.nudge_difficulty': {
    label: 'Difficulty',
    desc: 'How demanding the objective is: gentle, fair, steep, or severe. Difficulty belongs to the situation — your nudges improve the mortal\'s chances against it, they never shrink the mountain.',
  },
  'ui.nudge_factors': {
    label: 'The Balance',
    desc: 'The circumstances weighing on this attempt, each tagged: helps (green) or hinders (red) the attempt. Untagged is context without a pull. Factors come from who they are, their state, and the place.',
  },
  'ui.nudge_forecast': {
    label: 'Fate\'s Forecast',
    desc: 'How the attempt looks before the roll: doomed, perilous, uncertain, favorable, or fated. Nudge cards move the forecast — but it is never a promise. You nudge; fate rolls; the ending is fate\'s alone.',
  },
  'ui.nudge_essence': {
    label: 'Essence to Spend',
    desc: 'Your reserve of divine power, shared across the whole world — not a per-encounter allowance. Cards cost essence to play; the reserve refills with time. Deep spending here is thin spending elsewhere.',
  },
  'ui.nudge_hand': {
    label: 'The Nudge Hand',
    desc: 'The ways you can lean on this moment. Each card is one push — steadying a hand, bracing a beam — bought with essence. Play any or none: the cards tilt the forecast, then fate rolls the ending.',
  },
  'ui.nudge_glyphs': {
    label: 'Reading a Card',
    desc: 'The framed gold token is the price in essence. The wedge at the foot is the step\'s chance; its bright slice is what the card adds, a red slice what it takes away.',
  },

  // ─── Aftermath chips (THR-1004) ───────────────────────────────────
  // Every game concept an aftermath chip names has to be explainable where it
  // is named. These are the concepts the *derived* chips reach for; entities
  // (people, factions, items) carry their own tooltips instead.
  // ─── Faction membership (THR-1508) ─────────────────────────────
  // The network diagram's other five words (core, leader, hall, control, army) retired
  // with FactionSheet (THR-1912); the faction page's Connections block names those ties.
  'ui.faction_member': {
    label: 'Member',
    desc: 'A sworn member of the faction. Their {{ui.standing}} within it sets their rank, and rank sets what the faction asks of them and what it will offer.',
  },

  'ui.standing': {
    label: 'Standing',
    desc: 'How the world reads a mortal — the sum of what they have been seen to do. Standing opens doors and closes them: it gates who will bargain, who will follow, and who remembers a grudge.',
  },
  // THR-1789 — the aftermath's personal reputation chip. Same copy as
  // `ui.standing`, under the heading word the character sheet uses for the
  // same `reputationScore`, so the chip's hover and the sheet agree.
  'ui.reputation': {
    label: 'Reputation',
    desc: 'How the world reads a mortal — the sum of what they have been seen to do. Reputation opens doors and closes them: it gates who will bargain, who will follow, and who remembers a grudge.',
  },
  // THR-1550 — the lair block names the beast that holds the den.
  'ui.lair_monster': {
    label: 'The Lair\'s Monster',
    desc: 'The beast that holds this den. Its look and its name are known to everyone nearby, like the lair itself. While it lives the lair stands; a mortal who fells it can clear the den.',
  },
  'ui.agreement': {
    label: 'An Agreement',
    desc: 'A claim standing between two parties — a debt, a favour, an oath, a bargain. Unlike a wound it sits on nobody alone: someone is always on the other end, and it holds until honoured, lapsed, or broken.',
  },
  // THR-1172 — the director, on the re-passed Grateful Kin ending: *"the game
  // concept (favor owed) is underlined so players can see what it is. but there
  // is no tooltipping and/or linking to … an explanation of the concept."* The
  // chip already anchored the debtor, so the click was right; what it could not
  // say was what the thing being owed *is*. `ui.agreement` names the family
  // (debt, favour, oath, bargain); this names the member, because that is the
  // word on the chip.
  'ui.favour_owed': {
    label: 'A Favour Owed',
    desc: 'A debt of goodwill running one way between two named people. It sits on the debtor until it is called in — once — and is then spent. Unpaid, it can still lapse or be broken.',
  },
  // THR-2023 — the coin sibling of the favour: the word on the debt chips and the
  // tooltip on the sheet's *Owes* / *Is owed by* rows.
  'ui.debt_owed': {
    label: 'A Debt',
    desc: 'A debt. It ends when it is paid, written off, or its term runs out.',
  },
  // THR-1175 — the sibling concept, and the reason the sentence above says
  // *people* twice. The director asked how a town could ever repay a favour;
  // it cannot, because every way a favour gets collected runs through one
  // person's regard for another. What a place can hold is a welcome. Same
  // gratitude, different mechanism, and the two now say so on hover.
  'ui.standing_welcome': {
    label: 'A Standing Welcome',
    desc: 'A place that opens for someone who earned it. It sits on the ground rather than on a person, holds for a season, and shows on the location itself.',
  },
  // THR-1206 — the noun that replaced `ui.standing_welcome` on the chip surface.
  // The director's ruling, verbatim: *"custom concepts are difficult for players to
  // learn and understand. if we do have reputation as our concept for 'the social
  // score that modifies interactions between a and b', then lets use that
  // everywhere."* One tooltip now covers standing with a town, a person, and a guild
  // you have not joined, because it is one score behind all three.
  'ui.reputation_with': {
    label: 'Reputation',
    desc: 'The social score between you and someone — a person, a faction, or a place. It shifts what they offer, what they let you near, and what they hear you out about. It fades if nothing keeps it alive.',
  },
  // THR-1155 — the concept behind the *held by* line on a place's surfaces and behind
  // the red border on the map. One tooltip for both, because they are one fact: the
  // `controls` edge the projection draws from is the same edge this line reads.
  // THR-1472 — the concept behind every `kind: 'hidden_mark'` write. Three slice
  // scars described the mark instead of naming it ("the face they showed the
  // column", "the face they showed him"), which reads only to a player still
  // holding the encounter. The tag now carries the UL term itself — `[[Hidden
  // Mark]]`, `Docs/ubiquitous-language/Encounters.md` — rather than minting a
  // player-facing synonym for a concept the glossary already names.
  'ui.hidden_mark': {
    label: 'A Hidden Mark',
    desc: 'Something a mortal did that someone else noticed and has not acted on. It sits unseen on them and can surface later — a grudge, a price, a knock at the door — in the hands of whoever holds it.',
  },
  // THR-1472 — the concept behind every `kind: 'intelligence'` write, and the
  // generic word four vertical-slice PATH chips reached past. Each had spelled its
  // own record out on the tag — "what they know of the caravan roads", "what they
  // know of his circuit" — which is the record's *label*, not a word the player can
  // read off a sheet. Same ruling as `ui.reputation_with` (THR-1206): one concept
  // everywhere, the particulars one hover away.
  'ui.knowledge': {
    label: 'Knowledge',
    desc: 'Something a mortal knows and did not before — a road and who runs it, a season, a rival\'s circuit. It opens options the ignorant never see, and it can be wrong: each record says how far to trust it.',
  },
  // THR-1480 — five concepts the retrofit corpus was describing instead of naming.
  // Each backs a chip whose band writes a real state the game had no player-facing
  // word for, so the fix is the word (the THR-1472 / THR-1171 route), not a better
  // phrase: a chip may not name a state nothing wrote, and it may not reach for the
  // scene when the state is real but unnamed.
  //
  // The thread is the game's own title concept, and three shrine chips were tagging
  // it `thread` anchored at `$actor` — the mortal is one end of it, not the thing.
  'ui.thread': {
    label: 'A Thread',
    desc: 'The live line between an ascendant and a mortal they have touched. It is how a god reaches anyone at all — and it shortens with use and frays with neglect.',
  },
  // `short.something_gave` tagged `quintessence` anchored at the mortal carrying it.
  'ui.quintessence': {
    label: 'Quintessence',
    desc: 'The measure of what a mortal has left to spend of themselves — the reserve that hard work, hard nights and hard choices draw down. Spent low, everything they attempt costs more than it should.',
  },
  // `gp.the_figure_follows` — the `plant_compulsion` write, previously spelled out
  // as the scene phrase 'a compulsion to earn'.
  'ui.compulsion': {
    label: 'A Compulsion',
    desc: 'A pull a mortal did not choose and cannot simply put down. For as long as it holds, it reorders what they take on first — the errand, the road and the rest all wait behind it.',
  },
  // `seal.crit_fail.the_wanting` — a `growth` write naming the ambition the mortal
  // now pursues. The ambition is the state; the mortal is who carries it.
  'ui.ambition': {
    label: 'An Ambition',
    desc: 'Something a mortal has decided to want. It picks their next moves for them long after the scene that set it, and it is the reason they turn up where nobody sent them.',
  },
  // `granary.neg.success.goods` — recovered possessions, previously 'their own
  // goods, back', which describes the moment rather than naming what they hold.
  'ui.goods': {
    label: 'Goods',
    desc: 'Portable worth in a mortal\'s hands — grain, cloth, tools. Goods are spent, traded, stolen and eaten; unlike a possession with a name, they are counted rather than kept.',
  },
  // THR-1448 — the hold line on the mortal sheet's Faction strand: *keeps Ashford for
  // the Realm of the Vael · grip firm*. The grip word bands the stance's degradation
  // (Law 13); the number stays on the trace and the debug tab.
  'ui.hold': {
    label: 'A Hold',
    desc: 'A town a mortal keeps by commitment rather than owns: worked, or it slips. Kept on a Realm\'s ground, it makes the keeper a subject of that court, and the town\'s business comes to their door.',
  },
  'ui.held_by': {
    label: 'Held By',
    desc: 'Whose writ runs here. A Realm holds the towns of its domain; a guild or an order can hold the town its hall stands in. Ground nobody holds is unclaimed, and the border on the map stops there.',
  },
  // THR-1660 — the pilgrim way, on the Location and Faction sheets alike.
  'ui.pilgrim_way': {
    label: 'A Pilgrim Way',
    desc: 'A road a congregation has made holy. Its pilgrims come to the town at its end, and the pilgrimage can happen there. A mortal who spreads the faith can consecrate one; none is ever unmade.',
  },
  'ui.aftermath_toll': {
    label: 'A Toll',
    desc: 'Something the ending took. A toll is a price already paid, not a threat — the scene resolved, and this is what it cost the mortal to get there.',
  },
  'ui.aftermath_seed': {
    label: 'A Seed',
    desc: 'Something this ending set in motion. A seed is a debt the world now owes the story: it will surface later as an encounter, not as a number on a sheet.',
  },

  // ─── Consequence categories (THR-1082) ────────────────────────────
  // The four words every ending is now read through. A player who learns these
  // once can read any aftermath in the game, which is why they are introduced
  // by the first-contact legend (Law 12) and explained here rather than in
  // copy written inline on the chip.
  'ui.consequence.scar': {
    label: 'Scar',
    desc: 'What the trial cost them, written on body or spirit — a wound, a debt, a confidence spent. Scars heal or they linger; either way the world remembers.',
  },
  'ui.consequence.bond': {
    label: 'Bond',
    desc: 'Who now stands with them, or against them. A name learned, a debt owed, a house that has taken their measure and decided.',
  },
  'ui.consequence.boon': {
    label: 'Boon',
    desc: 'What they earned, and why they earned it — a thing carried away, a hand grown surer, a door held open by someone who owes them.',
  },
  'ui.consequence.path': {
    label: 'Path',
    // Law 56 (THR-1141): the old copy licensed exactly the chips the law
    // forbids — "nothing is held yet" told the player a PATH chip need not
    // point at anything. A path is an opening the world now tracks: a road
    // learned, a door that will open again, a meeting already scheduled.
    desc: 'A way the world now holds open for them — a route they know, an offer that will come round again, a meeting already on its way.',
  },

  // ─── Threads panel (THR-1008) ─────────────────────────────────
  // Concepts the thread rows reach for. Registered here rather than written
  // inline on the row, so the copy has one home and can chain (Law 17).
  // THR-1715: the attention toggle and the Chapter Ledger's Daily-life filter.
  // `{name}` is filled with the mortal's name at the call site; the copy names
  // the mortal rather than guessing a pronoun. Second person is legal here: it
  // is the god's own control (Law 42).
  'ui.attention.asks': {
    label: 'Asks you',
    desc: "{name}'s important moments stop the world and wait for you.",
  },
  'ui.attention.lives_on': {
    label: 'Lives on',
    desc: "{name}'s moments resolve on their own; you can read them afterwards.",
  },
  // THR-1783: the toggle's tooltip appends this so the control says it is one.
  // Kept apart from the mode copy because the warm-start overlay reuses
  // `ui.attention.lives_on`, and the overlay is not clickable.
  'ui.attention.switch_hint': {
    label: 'Click to switch',
    desc: 'Click to switch to {other}.',
  },
  // THR-2178 — the chapter's wait word, after its title on the Ledger row and the
  // Stage header (R7: badge after its word). One predicate decides it
  // (`chapterWaitWord`, engine/playerStepHold.ts), the same one the hold reads.
  // Shown only on an "Asks you" thread. `{name}` is the mortal's name.
  'ui.chapter.waits': {
    label: 'Waits for you',
    desc: 'A moment in this chapter stops the world and waits for your hand.',
  },
  'ui.chapter.theirs_alone': {
    label: 'Theirs alone',
    desc: "This chapter is {name}'s own. It plays out without asking you; you can read it afterwards.",
  },
  // ─── Warm start (THR-1744) ────────────────────────────────────
  // The `?warm=<ticks>` overlay. `{now}` / `{target}` are season words from the
  // one calendar conversion (Law 13 — never a tick count). The overlay's First
  // line reuses `ui.attention.lives_on` rather than a copy (Law 17).
  'ui.warm_start.title': {
    label: 'The world moves on',
    desc: 'The world is catching up on the seasons you were away.',
  },
  'ui.warm_start.wait': {
    label: 'Catching up',
    desc: 'Catching up on the seasons you were away. This can take several minutes.',
  },
  'ui.warm_start.progress': {
    label: 'Catching up',
    desc: '{now} — catching up to {target}',
  },
  // THR-2133: the wait is stated from the pace measured so far, never a fixed promise —
  // tick cost grows with the world, and "a minute or two" became five and a half.
  'ui.warm_start.estimating': {
    label: 'Measuring',
    desc: 'Working out how long this will take…',
  },
  'ui.warm_start.remaining': {
    label: 'Time left',
    desc: 'About {time} left.',
  },
  'ui.warm_start.almost_done': {
    label: 'Almost there',
    desc: 'Almost there.',
  },
  // THR-1787: held decisions wait for the player; the Lives-on line alone read as
  // "everything resolves itself" just before the game asked for a choice.
  'ui.warm_start.held': {
    label: 'Choices wait',
    desc: 'Anything that needs your choice has waited for you.',
  },
  // THR-2184: below three minutes the wait steps in half minutes; `{time}` is
  // "2½ minutes", "1½ minutes" or "half a minute" (formatWarmRemaining).
  'ui.warm_start.remaining_half': {
    label: 'Time left',
    desc: 'About {time} left.',
  },
  // ─── While you were away (THR-2184, slice 1 of THR-2173) ──────
  // The warm-up card's recap at arrival (`engine/views/warmRecap.ts`). The finished-
  // chapter lines are the Aftermath's own `outcomeSentence`, so no outcome words here.
  'ui.warm_recap.title': {
    label: 'While you were away',
    desc: 'What happened in your story while the world moved on.',
  },
  'ui.warm_recap.first_now': {
    label: 'In the middle of',
    desc: '{first} is in the middle of {chapter}.',
  },
  'ui.warm_recap.first_more': {
    label: 'More chapters',
    desc: '{first} finished {count} more chapters.',
  },
  'ui.warm_recap.first_more_one': {
    label: 'One more chapter',
    desc: '{first} finished one more chapter.',
  },
  'ui.warm_recap.slipped_one': {
    label: 'A place slipped',
    desc: '{place} slipped from {from} to {to}.',
  },
  'ui.warm_recap.slipped_many': {
    label: 'Places slipped',
    desc: '{count} of your places slipped: {list}.',
  },
  // THR-2237: the rival behind a slipped place. `_one` follows a one-place line ("it"),
  // `_many` follows a list and names the place.
  'ui.warm_recap.rival_pressed_one': {
    label: 'A rival pressed it',
    desc: '{rival} pressed it.',
  },
  'ui.warm_recap.rival_pressed_many': {
    label: 'A rival pressed it',
    desc: '{rival} pressed {place}.',
  },
  'ui.warm_recap.grew_one': {
    label: 'A place grew',
    desc: '{place} is {to} now.',
  },
  'ui.warm_recap.grew_many': {
    label: 'Places grew',
    desc: '{list} are more yours now.',
  },
  // THR-2240 — Doom took a step during the warm-up.
  'ui.warm_recap.doom_step': {
    label: 'Doom took a step',
    desc: 'Doom took a step while you were away: {stage}.',
  },
  'ui.warm_recap.doom_stay_held': {
    label: 'Stay the Unmaking',
    desc: 'Stay the Unmaking slows it.',
  },
  'ui.warm_recap.empty': {
    label: 'Nothing changed',
    desc: 'Nothing in your story changed while you were away.',
  },
  'ui.warm_recap.next_held': {
    label: 'It waits',
    desc: 'Find it under Needs you on the top bar.',
  },
  'ui.warm_recap.next_paused': {
    label: 'Paused',
    desc: 'The world is paused. Press play when you are ready.',
  },
  'ui.warm_recap.begin': {
    label: 'Begin',
    desc: 'Close this and take up the world where it stands.',
  },
  'ui.warm_recap.open_ledger': {
    label: 'Read it in the Ledger',
    desc: "Open the Chapter Ledger at The First's newest chapter.",
  },
  'ui.attention.thread_too_thin': {
    label: 'Thread too new',
    desc: 'This thread is too new for {name} to stop the world. It deepens by itself {days} days after binding, while you pay its upkeep.',
  },
  'ui.ledger.daily_life': {
    label: 'Daily life',
    desc: 'Ordinary chores — mending, foraging, resting. They still happen and still matter, but they never ask for you and stay out of the chapter list.',
  },
  'ui.thread_priority_pip': {
    label: 'A chapter waits',
    desc: 'This thread has a beat waiting on you. The pip clears once you have looked at what it marks.',
  },
  'ui.aspect_badge': {
    label: 'Aspect',
    desc: 'A living aspect of the god — beyond the five tiers of {{ui.standing}}, permanent, and outlasting the body that holds it.',
  },
  'ui.sustain_runway': {
    label: 'Sustain',
    desc: 'What this hold costs you each turn against what it returns, and how long your reserves can carry it before the bond lapses.',
  },
  'ui.strategic_behavior': {
    label: 'Strategic Behavior',
    desc: 'The long game this thread is playing — the standing intent behind its move-to-move choices.',
  },

  // ─── Moments (THR-1299) ─────────────────────────────────────────
  'ui.moment_card': {
    label: 'Moment',
    desc: 'A turn in a followed mortal\'s long work — a costly step, trouble, a doubling-down, an abandonment or a finish. Following is what makes their moments interrupt you.',
  },
  'ui.moment_band': {
    label: 'How the checkpoint went',
    desc: 'The work rolls against a checkpoint on the same ladder an encounter uses. A clean success advances it, a costly one advances it and leaves a mark, and anything worse halts it.',
  },
  'ui.moment_checkpoints': {
    label: 'Where the work stands',
    desc: 'Each dot is a checkpoint the work must pass. Filled dots are steps already earned; the work finishes when they all are.',
  },
  'ui.moment_divine_hand': {
    label: 'Your hand in it',
    desc: 'Your Inspire or Sabotage landed on this checkpoint and moved its roll. One nudge, one roll — consumed on use.',
  },
  'ui.moment_set_in_motion': {
    label: 'Set in motion',
    desc: 'This outcome gave someone a new want. Follow the link to see the drive it became.',
  },
  'ui.moment_pause': {
    label: 'Time holds',
    desc: 'The simulation is paused while this moment is open, and resumes when you acknowledge it — unless you had paused it yourself.',
  },
  'ui.follow_toggle': {
    label: 'Follow',
    desc: 'A followed mortal\'s moments interrupt you. Your thread to a mortal follows them by itself; muting keeps the thread and stops the interruptions.',
  },
  'ui.moment_badge': {
    label: 'Their work turned',
    desc: 'Moments of this mortal\'s long work you have not yet read. Opening one clears nothing until you acknowledge it.',
  },
  // THR-1963 — the thread panel's two lines and the work moments' link. THR-2186: the two
  // rows sit on the sheet itself and open nothing, so they say where the telling lives.
  'ui.thread_work': {
    label: 'Their work',
    desc: 'The long work this mortal is running now, and how far it has come. The Journey tab tells it in full.',
  },
  'ui.thread_want_most': {
    label: 'What they want most',
    desc: 'The ambition that drives this mortal first, as far as you know them. The Journey tab tells it in full.',
  },
  'ui.moment_see_work': {
    label: 'See the work',
    desc: 'Opens this mortal\'s sheet on the Journey tab, where their work and what drives them are told in full.',
  },
  'ui.arc_strip': {
    label: 'The arc so far',
    desc: 'What this mortal has finished, failed and been through, oldest first — read from what the world remembers, not from the day\'s digest.',
  },
  // The world's past (THR-1656). Filed under `ui.*` because `location.*` and `agent.*`
  // resolve world-model kinds and live nodes; these are static concepts.
  'ui.before_you_woke': {
    label: 'Before you woke',
    desc: 'What the world was before you woke: the empires that fell, the wars people still remember, and who founded the towns.',
  },
  'ui.past.founding': {
    label: 'Founding',
    desc: 'How long a place has stood and who founded it. Every town has a founding; the oldest towns were the seats of Realms.',
  },
  'ui.past.burned_town': {
    label: 'A burned town',
    desc: 'A town that burned in a war people still remember, and was never rebuilt. Which town it was is learned by finding it.',
  },
  'ui.past.elder_ruin_empire': {
    label: 'A dead empire',
    desc: 'A people who ruled here long before the living, and left ruins behind. Whose ruin a place is becomes clear once it is found.',
  },
  'ui.past.dead': {
    label: 'Died before you woke',
    desc: 'Someone who died before you woke. The living still remember them.',
  },
  // THR-1982: the trade — fixed at the meeting, distinct from the calling, which moves.
  'ui.trade': {
    label: 'The trade',
    desc: 'What this mortal did for a living before your thread found them. The world still knows the trade, whatever the calling becomes.',
  },
  'ui.calling': {
    label: 'The calling',
    desc: 'What the world calls this mortal for what they do — read from their strongest reaches, the ambition they pursue and their temperament. It changes only when their life does.',
  },
  // The intention line (THR-1433): one id per door the reading came through. The
  // surface passes the sentence naming the spy or the ring as `desc`; these are the
  // labels and the fallback sentences.
  'ui.intention.familiarity': {
    label: 'What they are set on',
    desc: 'You have watched this mortal long enough to know what they want.',
  },
  'ui.intention.mark': {
    label: 'What they are set on',
    desc: 'A mortal you follow holds a secret of theirs — and what a follower knows, you know.',
  },
  'ui.intention.network': {
    label: 'What they are set on',
    desc: 'A network you follow has people near them — their eyes are yours.',
  },
  // The undertaking verbs, as the ledger and the codex name them (THR-1434). One id
  // per verb variant; the sheet's deed word carries it.
  'ui.verb.create': { label: 'Create', desc: 'To make a thing the world did not have — a settlement founded, a company raised, a working learned.' },
  'ui.verb.change:raise': { label: 'Raise', desc: 'To better a thing one holds — richer, stronger, more.' },
  'ui.verb.change:lower': { label: 'Lower', desc: 'To diminish a thing another holds — still theirs, and the poorer for it. Needs a reason.' },
  'ui.verb.use': { label: 'Use', desc: 'To work a thing one holds for what it yields — a harvest, a favour called in, a spell cast at its price.' },
  'ui.verb.control:claim': { label: 'Claim', desc: 'To take up a thing nobody holds and make it one\'s own.' },
  'ui.verb.control:seize': { label: 'Seize', desc: 'To take a thing from the hands that hold it. Needs a reason.' },
  'ui.verb.destroy': { label: 'Destroy', desc: 'To end a thing — raze it, cure it, seal it, or, at the darkest, kill. Needs a reason.' },
  'ui.verb.observe': { label: 'Observe', desc: 'To watch a thing and come away knowing it — the way to it, who holds it, what it hides.' },
  'ui.doing_line': {
    label: 'What they are doing',
    desc: 'The work this mortal is in the middle of, and how it goes — the word after the dash is how far along it is, or the trouble it is in.',
  },
  'ui.undertaking_kind': {
    label: 'The kind of thing',
    desc: 'What in the world this undertaking acts on — a place, a company, a standing, a working. Every kind the world keeps has its verbs.',
  },

  // ─── Action card (THR-1002) ───────────────────────────────────────
  // Every word the action card prints on a chip or in its odds zone is a concept
  // the player is meeting for the first time on that card, so each carries its
  // explanation from here (Law 17 — by id, never inline copy on the face).
  //
  // Register: plain, second person, addressed to the god. These are read *while
  // deciding*, so they say what the word means for the choice in front of them
  // and nothing more (THR-609 — interactive text is always plain).

  // The verb chip: what kind of working this card is.
  'ui.card.verb.create': {
    label: 'Create',
    desc: 'This working brings something into the world that was not there — a bond, a mark, an arrangement. What it makes persists after the moment of making.',
  },
  'ui.card.verb.read': {
    label: 'Find',
    desc: 'This working turns your sight on something and learns it. Nothing in the world moves; what changes is what you know, and what you can act on next.',
  },
  'ui.card.verb.update': {
    label: 'Change',
    desc: 'This working takes something that already exists and bends it — a mortal\'s intent, a place\'s fortune, a faction\'s standing. The thing remains; what it is doing does not.',
  },
  'ui.card.verb.delete': {
    label: 'Destroy',
    desc: 'This working unmakes something. What it undoes does not come back on its own, and the world reorganises around the absence.',
  },
  'ui.card.verb.sustained': {
    label: 'Control',
    desc: 'This working is not an act but an arrangement: it holds something open and charges you for as long as it holds. Let the upkeep lapse and what it was holding closes.',
  },

  // The scale chip: how much of the world the working reaches.
  'ui.card.scale.personal': {
    label: 'Personal',
    desc: 'A working the size of one soul. Small reach, and correspondingly hard to get wrong — the world barely has to move to let it happen.',
  },
  'ui.card.scale.local': {
    label: 'Local',
    desc: 'A working the size of one place. It touches what stands on a single hex and the lives gathered there.',
  },
  'ui.card.scale.regional': {
    label: 'Regional',
    desc: 'A working the size of a region. It reaches past what you can see, and the world resists more the further you ask it to reach.',
  },
  'ui.card.scale.cosmic': {
    label: 'Cosmic',
    desc: 'A working the size of the world. The greatest reach a god has, and the least certain — nothing this large is ever simply granted.',
  },

  // The upkeep channel: what holding it open costs, per turn, in words.
  'ui.card.upkeep.light': {
    label: 'Light upkeep',
    desc: 'Holding this open costs little each turn. You can carry several such arrangements without feeling them.',
  },
  'ui.card.upkeep.steady': {
    label: 'Steady upkeep',
    desc: 'Holding this open costs a real share of your essence each turn. Worth it while it is doing something; a slow bleed once it is not.',
  },
  'ui.card.upkeep.heavy': {
    label: 'Heavy upkeep',
    desc: 'Holding this open costs dearly every turn. Few gods can carry two at once — deep spending here is thin spending everywhere else.',
  },

  // The forecast ladder, one word at a time — the dilemma header's pill
  // (THR-1713 D5). Round 2: no tester could say what "doomed" meant, because the
  // pill's tooltip listed all five words and explained none. Each entry now says
  // what *its* word means for the attempt, pre-roll and never a promise (UL
  // *Forecast tier*), then chains the ladder. Cast cards route to
  // `ui.forecast.cast.*` below, because a cast never fails outright.
  'ui.forecast.doomed': {
    label: 'Doomed: wins under 20 times in 100',
    desc: 'As things stand, this attempt will almost surely fail. Your cards can lift it; fate still rolls. See {{ui.nudge_forecast}}.',
  },
  'ui.forecast.perilous': {
    label: 'Perilous: wins 20 to 39 times in 100',
    desc: 'As things stand, this attempt is more likely to fail than succeed. A card or two can turn it. See {{ui.nudge_forecast}}.',
  },
  'ui.forecast.uncertain': {
    label: 'Uncertain: wins 40 to 59 times in 100',
    desc: 'As things stand, this attempt could go either way. Your cards tip it; the roll settles it. See {{ui.nudge_forecast}}.',
  },
  'ui.forecast.favorable': {
    label: 'Favorable: wins 60 to 79 times in 100',
    desc: 'As things stand, this attempt will likely succeed. Likely is not certain — fate still rolls. See {{ui.nudge_forecast}}.',
  },
  'ui.forecast.fated': {
    label: 'Fated: wins 80 or more times in 100',
    desc: 'The best word on the ladder: a sure thing needs no god. Nearly sure, never certain: fate still rolls, and now and then even a Fated step misses. See {{ui.nudge_forecast}}.',
  },

  // ─── A readable spend (THR-1607, plan B4) ─────────────────────────────────
  //
  // Round-1 cold testers could not say what their essence was or what "doomed"
  // meant on a card. These are the words the first ten minutes put in front of
  // a new player, each explained where it sits.

  // The cast forecast. A player cast never fails outright (the THR-728 floor turns
  // a failing roll into success at a cost), so on a cast card the tier word says
  // *how cleanly* it lands — never *whether*. The `ui.forecast.*` entries above
  // still describe the shared ladder; the cast card routes here instead. One
  // tester avoided a card marked "doomed" for fear it would doom her mortal.
  'ui.forecast.cast.doomed': {
    label: 'Doomed',
    desc: 'It will land, but crooked. A cast never fails outright — your essence always buys something — yet the world is set against this one, and it will likely cost you.',
  },
  'ui.forecast.cast.perilous': {
    label: 'Perilous',
    desc: 'It will land, but likely with a cost attached. A cast never fails outright; this one is more likely to go crooked than clean.',
  },
  'ui.forecast.cast.uncertain': {
    label: 'Uncertain',
    desc: 'It will land — clean or crooked, the roll decides. A cast never fails outright; what is uncertain is the price.',
  },
  'ui.forecast.cast.favorable': {
    label: 'Favorable',
    desc: 'It will land, and likely cleanly. A cast never fails outright; this one leans toward costing you nothing more than its essence.',
  },
  'ui.forecast.cast.fated': {
    label: 'Fated',
    desc: 'It will land cleanly. Some divine workings ask nothing of the world — they simply happen.',
  },

  // THR-1811: the world's offering — the pill, and the three price phrases under each card.
  'ui.offering': {
    label: 'Three powers stir',
    desc: 'Each day the world offers you three works. Take one up with essence you have earned, or let them pass. They pass when the day turns.',
  },
  'ui.offering.paid_from': {
    label: 'Paid from your sphere',
    desc: 'You have earned enough through this sphere to take it up. Earned essence is what flowed into a sphere when you spent; your casting pool is untouched.',
  },
  'ui.offering.at_double': {
    label: 'At double',
    desc: "You have not earned enough through this card's sphere. You can pay from what you earned through your first sphere, at double the price.",
  },
  'ui.offering.beyond': {
    label: 'Beyond you yet',
    desc: 'You have not earned enough yet. Spend through your spheres and you will.',
  },

  // The price on a card: the framed row of ✦ in the chip row.
  'ui.card.cost': {
    label: 'Essence cost',
    desc: 'Each ✦ is one measure of essence, drawn from the pool of the sphere named after it. Your pools are listed under Essence on your bar.',
  },

  // 2026-12-18 — the deck: three cards offered by a won story, and the deck's count.
  'ui.card.offer': CARD_OFFER_TOOLTIP,
  'ui.card.deck': DECK_COUNT_TOOLTIP,
  'ui.card.slots': STEP_SLOTS_TOOLTIP,

  // THR-2147 — the result line on a card that does not move the odds.
  'ui.card.result': {
    label: 'What it does',
    desc: 'What this card does to the world when it is played. It does not move the odds.',
  },

  // The odds row on a nudge card, one entry per pip tier (THR-1713 D4). The ★
  // a round-2 tester asked about ("Power? Cost?") is the *Fated* odds pip — it
  // was never a cost, and nothing said so. Words match `nudge-pip-vocabulary.ts`.
  'ui.card.odds.faint': {
    label: 'A small push',
    desc: 'This card lifts the odds a little: the bright slice on the wedge, added to the step\'s chance. The number beside it is how many more wins in 100. The price is the number in the corner.',
  },
  'ui.card.odds.strong': {
    label: 'A real push',
    desc: 'This card lifts the odds a fair way: the bright slice on the wedge, added to the step\'s chance. The number beside it is how many more wins in 100. The price is the number in the corner.',
  },
  'ui.card.odds.potent': {
    label: 'A heavy push',
    desc: 'This card lifts the odds a long way: the bright slice on the wedge, added to the step\'s chance. The number beside it is how many more wins in 100. The price is the number in the corner.',
  },
  'ui.card.odds.fated': {
    label: 'The strongest push',
    desc: 'This card lifts the odds as far as any card can: the bright slice on the wedge. It does not make the step certain. The price is the number in the corner.',
  },
  'ui.card.odds.penalty': {
    label: 'Setback',
    desc: 'A setback that lowers the odds: the red slice carved from the wedge. The cost of a card that gives with one hand and takes with the other.',
  },

  // The kind tag on a coloured factor line (THR-1713 D6, Law 31). The tag says
  // which way the line pushes *this attempt*, never whether the fact is good.
  'ui.nudge_factor.for': {
    label: 'Helps',
    desc: 'This works for the attempt succeeding. It says which way it pushes this one try — not whether it is good for you or for the world.',
  },
  'ui.nudge_factor.against': {
    label: 'Hinders',
    desc: 'This works against the attempt succeeding — not against you, and not a judgement of whether it is good. A hindrance can be welcome news.',
  },

  // The Reaches heading on the bar and the sheet (THR-1713 D7). Reaches ⟂ Spheres:
  // one tester read them as the same axis, so the heading says they are not.
  'ui.reaches': {
    label: 'Reaches',
    desc: 'What you do — eight Reaches, from Iron to Star, each named by how far your deeds have gone. Your Spheres are what fuels it; the two are separate.',
  },

  // The essence block on the ascendant bar.
  'ui.essence.row': {
    label: 'Essence',
    desc: `The power you have to spend in this sphere. Casting a card of this sphere draws it down, and the pool refills slowly with time. ${SPHERE_POUR_REFILL_SENTENCE}.`,
  },
  'ui.essence.foundation_fold': {
    label: 'Elder powers',
    // THR-1858 — the old line said "you have not yet learned to draw on these"
    // while a Chaos card was on offer and charging this very pool.
    desc: 'Elder powers — older than the spheres you chose, found rather than taken. Some cards draw on them; when one does, this fold opens on the pool it spends.',
  },

  // The god's quintessence, named beside its word on the identity strip. Distinct
  // from `ui.quintessence` above, which is a *mortal's* reserve of self.
  'ui.ascendant_quintessence': {
    label: 'Quintessence',
    desc: 'How whole you still are, from Absolute down to Fraying. Worn thin, your workings cost more than they should; restoration mends it.',
  },

  // Mandate and doom-clock terms. The opening keeps these surfaces hidden until
  // the bond (THR-1648), so a new player meets them later — explained when they do.
  'ui.counter_omens': {
    label: 'Counter-Omens',
    desc: 'Signs you have earned against the doom by meeting your mandate\'s omens. When the doom next escalates, they are spent to soften the blow.',
  },
  'ui.doom_debt': {
    label: 'Doom Debt',
    desc: 'What your missed omens have cost. The next time the doom escalates, it lands harder by this much — unless counter-omens pay it down.',
  },
  'ui.investiture': {
    label: 'Investiture',
    desc: 'Your divine court: the mortals you have raised to act in your name. Open it to see who serves you, and in what seat.',
  },
  // THR-1894 — the god rail's hand ("Your cards", not "Your hand": the UL's hand is a
  // step's dealt nudge cards). THR-1914 (Inspector plan § D14): a press arms the card; the
  // retired 'ui.avatar_wheel' (the wheel of interventions) folded into this entry.
  'ui.your_cards': {
    label: 'Your cards',
    desc: 'The cards you play on the map. Arm one, then choose what it touches. Press it again, or Esc, to put it down. Scenes deal from your scene deck instead.',
  },
  // THR-1894 — a hand row's par price. The description is built at render
  // (`handPriceTooltipDesc`, frame-content.ts) from the Foreign band's own line and
  // `DOMINION_CAST_CLAUSE`; this static text is the same sentence for a plain card.
  // A hand row's reach mark: how far from the god's presence the card lands. The row's
  // own description comes from `CAST_RANGE_TOOLTIP` (card-reach-content.ts).
  'ui.hand_reach': {
    label: 'Range',
    desc: 'How far from your presence this card lands. A card with no mark lands only on the hex you stand on. A thread reaches its mortal from anywhere.',
  },
  'ui.hand_price': {
    label: 'Price',
    desc: 'The price on Foreign ground: neither yours nor set against you. Sovereign ground: cheapest, likeliest. Hostile ground: dearer, and less likely. A target\'s own price shows when you choose it.',
  },
  // THR-1936 — an `economy` aftermath change: a mortal's Means moved. Words only.
  'ui.econ.means.change': {
    label: 'Means',
    desc: 'How this moved their Means: what they have gathered and kept, in one of five words, from Destitute to Magnate.',
  },
  // THR-1931 — the faction purse (THR-1870 § 4). Words only; never an amount.
  'ui.econ.means.faction': {
    label: 'Means',
    desc: 'How long this faction could pay its soldiers from what it holds now. A faction with no soldiers is judged by its coin alone.',
  },
  // THR-1934 — the place page's Fortunes row. getProsperityTier's five words, in its order.
  'ui.econ.prosperity': {
    label: 'Prosperity',
    desc: 'How well a place lives: destitute, struggling, modest, prosperous or flourishing. Good harvests, trade and peace raise it; hunger, war and sickness wear it down.',
  },
  // THR-1968 — the economy receipt's rows (god's stake S2). Words only; never an amount.
  'ui.econ.unrest': {
    label: 'Unrest',
    desc: 'How angry a place\'s people are: calm, restless, lawless, or on the edge of turning to another lord. Hunger, crowding and harsh rule raise it; bread and order cool it.',
  },
  'ui.econ.stores': {
    label: 'Stores',
    desc: 'Whether a place has enough of a staple to feed itself: short, enough, or some to spare. A place short of bread grows hungry and restless.',
  },
  'ui.econ.roads': {
    label: 'Roads',
    desc: 'The trade roads that run from a place. A threatened road carries less, and trade that picks up feeds both ends.',
  },
  // THR-1923 — the place page's size line (words and trend, never a number).
  'ui.econ.size': {
    label: 'Size',
    desc: "How many people live here. A settlement grows when its fields feed more than its people eat. Only a faction's seat can grow into a city.",
  },
  // THR-1923 — the cast receipt's land line (Blight, Bless the Harvest, Sour Mine, Reveal Vein).
  'ui.econ.fields': {
    label: 'Fields',
    desc: "The land a settlement works for its food, timber and stone. A god's hand on it lasts a season, then fades.",
  },
  // THR-1937 — the place page's "Founded by" line on a town a mortal founded.
  'ui.place.founded': {
    label: 'Founded',
    desc: 'The mortal who founded this town. They keep a freehold here, and it pays them while the town lasts.',
  },
  // THR-1957 — the On the edge chip (hunger and unrest S2), the plan's words.
  'ui.econ.on_the_edge': {
    label: 'On the edge',
    desc: 'Its people have had enough. If another lord nearby can protect and feed them better, the town will turn to it; left like this, it may rise.',
  },
  // THR-1935 — prayers and the faithful. Both outcomes named before the choice (Law 16).
  'ui.prayer': {
    label: 'Prayer',
    desc: 'A hungry town on your ground is asking for help. Answer it and, if it recovers, it keeps faith with you: a small, steady gift of essence. Ignore it and a rival may answer instead.',
  },
  'ui.faithful': {
    label: 'Faithful',
    desc: 'The people of a town you helped. Their faith feeds you while they eat, and fails if they starve.',
  },
  'ui.econ.pays_tax': {
    label: 'Pays tax',
    desc: 'This town pays its tax to this faction each day. Where two powers hold a town, only one collects.',
  },
  'ui.econ.yields': {
    label: 'Yields',
    desc: 'What this place produces pays this faction each day. Taking the place takes the income with it.',
  },
  // THR-1932 — the crown. Words only; never a loyalty figure or a tax amount.
  'ui.crown.title': {
    label: 'Crown',
    // THR-1933 — the Law 45 guard lifts: defence first is on main, so the promise is backed.
    desc: 'A realm that two or more factions owe fealty to. It takes a share of what they earn, and must keep them safe and paid or lose them: its armies ride to their defence.',
  },
  'ui.crown.standing': {
    label: 'Standing with its liege',
    desc: 'How loyal this faction is to its liege, on the same words as any standing: Revered, Respected, Accepted, Unknown. One step below Unknown, at Distrusted, the oath breaks.',
  },
  // THR-1974 — a liege pays its vassal's soldiers. Words only; never a wage amount.
  'ui.army.paidBy': {
    label: 'Who pays its soldiers',
    desc: 'This army fights for whoever pays its soldiers. When the pay stops, it fights under its own banner again.',
  },
  'ui.home_seat': {
    label: 'Seat',
    desc: 'The settlement you have taken as your home in the world. It feeds your essence every day you hold it. Click the name to find it on the map.',
  },
  'ui.covenant': {
    label: 'Covenants',
    desc: 'The lasting grips you hold on the world — a place, a faction, a working kept open. Each costs upkeep while you hold it; release one to stop paying.',
  },

  // Reach tier words — generated from the register so no word can dangle.
  ...buildReachTierTooltips((reach) => REACH_COPY[reach]?.label ?? reach),

  // Card keyword chips — derived from the library's type table so a new type
  // cannot ship without its hover (THR-1713 D4, Law 12).
  ...buildCardKeywordTooltips(),
  ...buildCardJobTooltips(),

  // THR-1988 — The First's Path row: one id per Reach the path can strengthen.
  ...buildFirstPathTooltips(),
};

/**
 * THR-1988 — `ui.first.path` (no Reach known) and `ui.first.path.<reach>` for the
 * row on The First's sheet: what the path she was shown at the bond gave her.
 */
function buildFirstPathTooltips(): Record<string, TooltipContent> {
  const out: Record<string, TooltipContent> = {
    'ui.first.path': {
      label: 'Path',
      desc: 'The path you chose for The First at the bond. It strengthened one of their Reaches and set the mark they carry from you.',
    },
  };
  for (const [reach, copy] of Object.entries(REACH_COPY)) {
    out[`ui.first.path.${reach}`] = {
      label: 'Path',
      desc: `The path you chose for The First at the bond. It strengthened their ${copy.label} and set the mark they carry from you.`,
    };
  }
  return out;
}

/**
 * `ui.card.keyword.<typeId>` for every nudge-card type, from the library's own
 * `effectShape` + `decision` — never invented copy.
 */
/** `ui.card.job.<job>`: the hover of a card's job mark, from `CARD_JOB_DISPLAY`. */
function buildCardJobTooltips(): Record<string, TooltipContent> {
  const out: Record<string, TooltipContent> = {};
  for (const [job, row] of Object.entries(CARD_JOB_DISPLAY)) {
    // 2027-01-01: a trade fills the step (`TRADE_TAKES_THE_STEP`); its hover says so before it is pressed.
    const alone = TRADE_TAKES_THE_STEP && TRADE_JOBS.includes(job) ? ` ${TRADE_PLAYED_ALONE_SENTENCE}` : '';
    out[`ui.card.job.${job}`] = { label: row.label, desc: `${row.desc}${alone}` };
  }
  return out;
}

function buildCardKeywordTooltips(): Record<string, TooltipContent> {
  const out: Record<string, TooltipContent> = {};
  for (const type of NUDGE_CARD_TYPES) {
    const shape = type.effectShape.replace(/\s\+\s/g, ' and ');
    const decision = /[.?!]$/.test(type.decision) ? type.decision : `${type.decision}.`;
    out[`ui.card.keyword.${type.id}`] = {
      label: type.keyword,
      desc: `${shape}. ${decision}`,
    };
  }
  return out;
}

/**
 * THR-2147 (U3) — an action card wears one kind chip, so its scale moves into the
 * verb chip's hover: `ui.card.verb.<crud>.<scale>`, composed from the two existing
 * rows (scale sentence first), each first sentence only so the pair stays within
 * Law 18's length.
 */
const CARD_VERB_TOOLTIP_KEYS = ['create', 'read', 'update', 'delete', 'sustained'] as const;
const CARD_SCALE_TOOLTIP_KEYS = ['personal', 'local', 'regional', 'cosmic'] as const;

function firstSentence(text: string): string {
  const match = /^.*?[.!?](?=\s|$)/.exec(text);
  return match ? match[0] : text;
}

for (const verb of CARD_VERB_TOOLTIP_KEYS) {
  const verbRow = UI_TOOLTIPS[`ui.card.verb.${verb}`];
  if (!verbRow) continue;
  for (const scale of CARD_SCALE_TOOLTIP_KEYS) {
    const scaleRow = UI_TOOLTIPS[`ui.card.scale.${scale}`];
    if (!scaleRow) continue;
    UI_TOOLTIPS[`ui.card.verb.${verb}.${scale}`] = {
      ...verbRow,
      desc: `${firstSentence(scaleRow.desc)} ${firstSentence(verbRow.desc)}`,
    };
  }
}

/** Lookup a UI tooltip by ID. Returns null if not found. */
export function getUITooltip(id: string): TooltipContent | null {
  return UI_TOOLTIPS[id] ?? null;
}
