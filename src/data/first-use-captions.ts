/**
 * First-use captions (THR-1986, plan `2026-10-18-thr-1980-words-teach-themselves.md` U6).
 *
 * A word that matters from the bond carries one visible line under its panel
 * until the player hovers its tooltip, uses the panel once, or presses "got it".
 * Dismissal is remembered (Law 51). At most `FIRST_USE_CAPTIONS_MAX_VISIBLE`
 * show at once; the rest wait in table order. A caption for a panel that is not
 * on screen (not yet revealed) never shows — the panel mounts its caption.
 *
 * ═══════════════════════════════════════════════════════════════════
 * CONTENT MANAGER: one entry per surface (Law 58), ≤ 15 words, game prose.
 * `{name}` resolves to the mortal the panel is about at render — never write a
 * guessed pronoun. Table order is queue order.
 * THR-2060: each text is also the second sentence of its panel's arrival toast
 * ("New beside the map: Doom. {caption}"), so a panel with no mounted caption
 * (mandate, investiture, rivals, notables, the lenses) still has one here.
 * ═══════════════════════════════════════════════════════════════════
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | FIRST_USE_CAPTIONS_MAX_VISIBLE  | 2 | Captions on screen at once |
 * | FIRST_USE_CAPTION_STORE_PREFIX  | 'threadbare.ui.firstUseCaption.' | Law 51 key prefix |
 */

export type FirstUseCaptionId =
  | 'essence_low'
  | 'essence'
  | 'threads'
  | 'threads_next'
  | 'asks_you'
  | 'chapter_ledger'
  | 'attention'
  | 'dominion'
  | 'doom'
  | 'reaches'
  | 'world_soul'
  | 'omen'
  | 'elder_powers'
  | 'stop_interruptions'
  | 'mandate'
  | 'investiture'
  | 'rivals'
  | 'notables'
  | 'lens_threads'
  | 'lens_trade'
  | 'chronicle'
  | 'crossroads';

export interface FirstUseCaptionEntry {
  readonly id: FirstUseCaptionId;
  readonly text: string;
}

/** Table order is queue order. */
export const FIRST_USE_CAPTIONS: readonly FirstUseCaptionEntry[] = [
  // First in the table so it takes the essence spot the moment a pool runs low
  // (2026-12-16: Mind ran dry on an agent player with no warning). `{name}` is the sphere.
  { id: 'essence_low', text: '{name} is running low. It refills by itself; your other pools still pay.' },
  { id: 'essence', text: 'Your essence. Cards spend it; each pool refills at the speed beside it.' },
  { id: 'threads', text: 'The mortals you hold a thread to. Their chapters arrive here.' },
  // THR-2155 — how to bind a second mortal. Shown only while the god holds exactly
  // one mortal thread (ThreadsPanel); the words match the targeting rule in
  // `view-content.ts` (only what stands in your sight or a threaded mortal's).
  // The ticket's 19-word line was cut to fit the 15-word caption rule.
  { id: 'threads_next', text: 'To bind another, play Mortal Thread on a mortal you or {name} can see.' },
  { id: 'asks_you', text: "{name}'s chapters keep happening either way. This only decides if they pause the world." },
  { id: 'chapter_ledger', text: 'Every chapter The First has closed, kept to read again.' },
  { id: 'attention', text: 'Your free notice. Looking in on a mortal who lives on spends it; it refills.' },
  { id: 'dominion', text: 'Dominion: how much a place or person is already yours. Your own ground costs less.' },
  { id: 'doom', text: "A slow clock toward the world's end. It cannot end the world early." },
  { id: 'reaches', text: 'What you can do, and how well. Each Reach grows as you use it.' },
  { id: 'world_soul', text: "The world's mood right now. You read it; you do not spend it." },
  { id: 'omen', text: 'A passing sign of what presses on the world. It fades in days.' },
  { id: 'elder_powers', text: 'Old spheres you were not made of. Some cards still draw on them.' },
  { id: 'stop_interruptions', text: "{name}'s chapters still happen. This only stops them pausing the world." },
  // THR-2060 — arrival-toast captions for panels that mount none of their own.
  { id: 'mandate', text: 'What you are working toward. Win it before the doom runs out.' },
  { id: 'investiture', text: 'Your divine court: the mortals you raise to act in your name.' },
  { id: 'rivals', text: 'Other gods at work in this world. They watch for your hand.' },
  { id: 'notables', text: 'The people this world talks about. Some may be worth a thread.' },
  { id: 'lens_threads', text: 'Lights where your threads run.' },
  { id: 'lens_trade', text: 'Lights the trade roads and what moves along them.' },
  // The quiet first map (2026-12-16) — arrival-toast captions for the two panels that now arrive.
  { id: 'chronicle', text: 'What the world remembers, and each chapter your mortals close.' },
  { id: 'crossroads', text: 'The roads {name} weighs next. Pay to lean them toward one.' },
];

/**
 * Christian, 2026-12-17: "Explanatory text should be tooltips ... I mouse over the
 * particular element if I want to." `false` draws no first-use line anywhere: each
 * panel's words live in its own hover, and these texts still close its arrival notice.
 * `true` brings the "got it" lines back.
 */
export const FIRST_USE_CAPTIONS_ON_SCREEN = false;

/** Captions on screen at once; further captions wait in table order. */
export const FIRST_USE_CAPTIONS_MAX_VISIBLE = 2;

/**
 * Captions that sit in the same spot. Two of them shown together stacked one over the
 * other (the elder powers line over the essence line, agent players 2026-12-14), so a
 * spot shows one at a time; a caption with no spot here is its own.
 */
export const FIRST_USE_CAPTION_SPOT: Partial<Record<FirstUseCaptionId, string>> = {
  essence_low: 'essence_block',
  essence: 'essence_block',
  elder_powers: 'essence_block',
  // One line under Threads at a time: how to bind another waits until the first is read.
  threads: 'threads_block',
  threads_next: 'threads_block',
  asks_you: 'threads_block',
  reaches: 'reaches_block',
  dominion: 'reaches_block',
};

/** Law 51 key prefix — one key per caption. */
export const FIRST_USE_CAPTION_STORE_PREFIX = 'threadbare.ui.firstUseCaption.';

/** The button that dismisses a caption by hand. */
export const FIRST_USE_CAPTION_DISMISS_LABEL = 'got it';

/** Stand-in for `{name}` when the panel cannot name its mortal. */
export const FIRST_USE_CAPTION_NAME_FALLBACK = 'Their';

/** THR-2155 — stand-in for a bare `{name}` (not a possessive) when the panel cannot name its mortal. */
export const FIRST_USE_CAPTION_BARE_NAME_FALLBACK = 'The First';

export function getFirstUseCaptionText(id: string, name?: string): string | null {
  const entry = FIRST_USE_CAPTIONS.find(c => c.id === id);
  if (!entry) return null;
  if (!entry.text.includes('{name}')) return entry.text;
  // A missing name reads "Their chapters …", never "'s chapters" or a raw token.
  return name
    ? entry.text.replace('{name}', name)
    : entry.text
      .replace("{name}'s", FIRST_USE_CAPTION_NAME_FALLBACK)
      .replace('{name}', FIRST_USE_CAPTION_BARE_NAME_FALLBACK);
}
