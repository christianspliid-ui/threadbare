// Dashboards at /dashboards/. Reads the reading that `npm run dashboard:collect`
// writes and the nightly workflow publishes to the `dashboard-data` branch.
// `?data=./data/` reads a local folder instead (see Docs/dev-quickstart.md).
(() => {
'use strict';

// ─── Knobs ────────────────────────────────────────────────────────
const DATA_BRANCH_URL = 'https://raw.githubusercontent.com/christianspliid-ui/threadbare/dashboard-data/';
const REPO_URL = 'https://github.com/christianspliid-ui/threadbare';
const TICKS_PER_SEASON = 90;
/** An age was built to end near tick 850 (scripts/play-run.mjs). Shorter than this share of it is flagged. */
/** A forecast bucket is called off when what happened differs from what was said by this much, with enough rolls. */
const CALIBRATION_OFF = 0.1;
const CALIBRATION_MIN_ROLLS = 60;
/** Chi-square limit for nine degrees of freedom at one in a hundred. */
const ROLL_CHI2_LIMIT = 21.67;
/** Tick cost at the end of a run over the start; above this the slowdown is flagged. */
const SLOWDOWN_FLAG = 1.5;
const NEVER_FIRED_FLAG = 0.4;
const CI_PASS_FLAG = 0.85;
// Targets for the game evals. Mine (the dashboard's), from what Christian has said the
// game should be; change a number here and the scorecard follows.
const PERSONAS = { story: 'Story lover', veteran: 'Strategy veteran', skimmer: 'Skimmer' };
/** Codex categories only the god plays; a world with nobody playing can never show them. */
const GOD_PLAYED = new Set(['divine', 'hex', 'location', 'artifact', 'company', 'threads', 'cards']);
/** What the dashboards do with each CMS category beyond counting it. */
const CMS_COVER = {
  Encounters: { level: 'good', how: 'Written against played, outcomes, loss endings and promises on Content.' },
  Actions: { level: 'good', how: 'Every action template: times started, won and lost on Content; god actions under the Codex here.' },
  Attachments: { level: 'good', how: 'Possessions and conditions: which ones a world handed out, under the Codex here.' },
  'Agents & Archetypes': { level: 'warning', how: 'Ambitions taken up are counted (Systems). Archetypes, dilemmas and strategy weights are not.' },
  'Cosmology & Divine': { level: 'warning', how: 'Mandate, doom and win paths are followed (Played ages, Progression). Agendas, interventions and titles are not.' },
  Configuration: { level: 'info', how: 'Counted. The balance limits on Systems show what the numbers do, not which number did it.' },
};
const CMS_COUNTED_ONLY = { level: 'serious', how: 'Counted here and nowhere else. No reading says which entries a game ever shows.' };
const KIND_NAMES = { opening: 'Opening', scene: 'Scene', choice: 'Choice', moment: 'Moment', aftermath: 'Aftermath', notice: 'Notice', ending: 'Ending', stuck: 'Stuck', error: 'Error', 'dead-button': 'Dead button' };
const WIN = ['critical_success', 'success', 'success_at_cost', 'partial_success'];
const OUTCOME_KEYS = [
  { key: 'critical_success', label: 'Great win', color: 'var(--seq-5)' },
  { key: 'success', label: 'Win', color: 'var(--seq-4)' },
  { key: 'success_at_cost', label: 'Win at a cost', color: 'var(--seq-3)' },
  { key: 'failure', label: 'Loss', color: 'var(--series-2)' },
  { key: 'critical_failure', label: 'Bad loss', color: 'var(--series-8)' },
];
const ARM_NAMES = { none: 'Hands off', greedy: 'Cards in scenes', full: 'Plays everything', wide: 'Tries every card it holds' };
const SERIES = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `var(--series-${n})`);

// ─── Small helpers ────────────────────────────────────────────────
const NS = 'http://www.w3.org/2000/svg';
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
};
const s = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) e.setAttribute(k, v);
  for (const kid of kids.flat()) if (kid) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
};
const sum = xs => xs.reduce((a, b) => a + (Number(b) || 0), 0);
const mean = xs => (xs.length ? sum(xs) / xs.length : 0);
const num = (n, d = 0) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? 'n/a' : Number(n).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d }));
const pct = (n, d = 0) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? 'n/a' : `${(n * 100).toFixed(d)}%`);
const clock = (sec) => (sec === null || sec === undefined ? 'n/a' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`);
const seasons = t => `${(t / TICKS_PER_SEASON).toFixed(1)} seasons`;
const niceMax = (v) => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
const tip = document.getElementById('tip');
const showTip = (ev, html) => {
  tip.innerHTML = html; tip.hidden = false;
  const r = tip.getBoundingClientRect();
  tip.style.left = `${Math.min(window.innerWidth - r.width - 8, ev.clientX + 14)}px`;
  tip.style.top = `${Math.min(window.innerHeight - r.height - 8, ev.clientY + 14)}px`;
};
const hideTip = () => { tip.hidden = true; };
const tipOn = (node, html) => { node.addEventListener('mousemove', ev => showTip(ev, typeof html === 'function' ? html() : html)); node.addEventListener('mouseleave', hideTip); return node; };
const esc = (t) => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const status = (level, text) => h('span', { class: `status ${level}` }, h('i'), text);
const legend = items => h('div', { class: 'legend' }, items.map(i => h('span', {}, h('i', { style: `background:${i.color}` }), i.label)));
const card = (title, note, body, cls = '') => h('section', { class: `card ${cls}` }, title ? h('h3', {}, title) : null, note ? h('p', { class: 'note' }, note) : null, body);
const tile = (label, value, hint, extra) => h('div', { class: 'tile' }, h('div', { class: 'label' }, label), h('div', { class: 'value' }, value), hint ? h('div', { class: 'hint' }, hint) : null, extra ?? null);
const table = (heads, rows, opts = {}) => h('div', { class: opts.scroll === false ? '' : 'scroll' }, h('table', {},
  h('thead', {}, h('tr', {}, heads.map(x => h('th', { class: x.num ? 'num' : '' }, x.label ?? x)))),
  h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h('td', { class: heads[i]?.num ? 'num' : '' }, c)))))));

// ─── Charts ───────────────────────────────────────────────────────
function lineChart({ series, height = 220, yMax, yFmt = v => num(v), xFmt = v => num(v), xLabel = '', yLabel = '', marks = [] }) {
  const W = 640, H = height, m = { l: 46, r: 14, t: 10, b: 30 };
  const pts = series.flatMap(x => x.points);
  if (!pts.length) return h('p', { class: 'empty' }, 'No data in this reading.');
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0]), x0 + 1);
  const top = yMax ?? niceMax(Math.max(...pts.map(p => p[1]), 0.0001));
  const X = v => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
  const Y = v => H - m.b - (Math.min(v, top) / top) * (H - m.t - m.b);
  const g = s('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img' });
  for (let i = 0; i <= 4; i++) {
    const v = (top / 4) * i;
    g.append(s('line', { class: i ? 'gridline' : 'axis', x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }), s('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, yFmt(v)));
  }
  for (let i = 0; i <= 4; i++) { const v = x0 + ((x1 - x0) / 4) * i; g.append(s('text', { x: X(v), y: H - m.b + 15, 'text-anchor': 'middle' }, xFmt(v))); }
  if (xLabel) g.append(s('text', { x: W - m.r, y: H - 2, 'text-anchor': 'end' }, xLabel));
  if (yLabel) g.append(s('text', { x: 4, y: 9 }, yLabel));
  for (const mk of marks) g.append(s('line', { class: 'gridline', x1: X(mk.x), x2: X(mk.x), y1: m.t, y2: H - m.b }), s('text', { x: X(mk.x) + 4, y: m.t + 10 }, mk.label));
  for (const sr of series) {
    if (!sr.points.length) continue;
    g.append(s('path', { d: sr.points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(''), fill: 'none', stroke: sr.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-dasharray': sr.dash ?? null }));
    if (sr.points.length === 1) g.append(s('circle', { cx: X(sr.points[0][0]), cy: Y(sr.points[0][1]), r: 4, fill: sr.color }));
  }
  const cross = s('line', { class: 'axis', y1: m.t, y2: H - m.b, visibility: 'hidden' });
  const hit = s('rect', { class: 'hit', x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b });
  hit.addEventListener('mousemove', (ev) => {
    const r = g.getBoundingClientRect();
    const xv = x0 + (((ev.clientX - r.left) / r.width) * W - m.l) / (W - m.l - m.r) * (x1 - x0);
    const near = sr => sr.points.reduce((b, p) => (Math.abs(p[0] - xv) < Math.abs(b[0] - xv) ? p : b), sr.points[0]);
    const anchor = near(series.find(x => x.points.length));
    cross.setAttribute('x1', X(anchor[0])); cross.setAttribute('x2', X(anchor[0])); cross.setAttribute('visibility', 'visible');
    showTip(ev, `<b>${esc(xFmt(anchor[0]))}${xLabel ? ` ${esc(xLabel)}` : ''}</b><br>` + series.filter(x => x.points.length).map(sr => `${esc(sr.name)}: ${esc(yFmt(near(sr)[1]))}`).join('<br>'));
  });
  hit.addEventListener('mouseleave', () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
  g.append(cross, hit);
  const box = h('div', {}, g);
  if (series.length > 1) box.prepend(legend(series.map(x => ({ label: x.name, color: x.color }))));
  return box;
}

function barList({ rows, color = 'var(--series-1)', fmt = v => num(v), max, labelWidth = 190 }) {
  if (!rows.length) return h('p', { class: 'empty' }, 'Nothing to show.');
  const W = 640, rowH = 22, top = max ?? Math.max(...rows.map(r => r.value), 0.0001);
  const g = s('svg', { viewBox: `0 0 ${W} ${rows.length * rowH + 4}`, width: '100%', role: 'img' });
  rows.forEach((r, i) => {
    const y = i * rowH + 3, w = Math.max(1, (r.value / top) * (W - labelWidth - 70));
    const label = s('text', { x: labelWidth - 8, y: y + 12, 'text-anchor': 'end' }, r.label.length > 30 ? `${r.label.slice(0, 29)}…` : r.label);
    const bar = s('rect', { x: labelWidth, y, width: w, height: rowH - 8, rx: 4, fill: r.color ?? color });
    g.append(label, bar, s('text', { class: 'value-label', x: labelWidth + w + 6, y: y + 12 }, fmt(r.value)));
    const hit = s('rect', { class: 'hit', x: 0, y: y - 3, width: W, height: rowH });
    tipOn(hit, `<b>${esc(r.label)}</b><br>${esc(fmt(r.value))}${r.note ? `<br>${esc(r.note)}` : ''}`);
    g.append(hit);
  });
  return g;
}

function stackedBars({ rows, keys, labelWidth = 150 }) {
  if (!rows.length) return h('p', { class: 'empty' }, 'Nothing to show.');
  const W = 640, rowH = 26;
  const g = s('svg', { viewBox: `0 0 ${W} ${rows.length * rowH + 4}`, width: '100%', role: 'img' });
  rows.forEach((r, i) => {
    const total = sum(keys.map(k => r.parts[k.key] ?? 0)) || 1;
    const y = i * rowH + 3;
    let x = labelWidth;
    g.append(s('text', { x: labelWidth - 8, y: y + 14, 'text-anchor': 'end' }, r.label));
    for (const k of keys) {
      const v = r.parts[k.key] ?? 0;
      if (!v) continue;
      const w = (v / total) * (W - labelWidth - 60);
      const seg = s('rect', { x: x + 1, y, width: Math.max(0.5, w - 2), height: rowH - 8, rx: 3, fill: k.color });
      tipOn(seg, `<b>${esc(r.label)}</b><br>${esc(k.label)}: ${num(v)} (${pct(v / total)})`);
      g.append(seg);
      x += w;
    }
    g.append(s('text', { class: 'value-label', x: W - 54, y: y + 14 }, `n ${num(total)}`));
  });
  return h('div', {}, legend(keys), g);
}

function columns({ values, labels, color = 'var(--series-1)', height = 170, fmt = v => num(v), colors, expected }) {
  const W = 640, H = height, m = { l: 40, r: 8, t: 10, b: 26 };
  const top = niceMax(Math.max(...values, expected ?? 0, 0.0001));
  const g = s('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img' });
  const bw = (W - m.l - m.r) / values.length;
  const Y = v => H - m.b - (v / top) * (H - m.t - m.b);
  for (let i = 0; i <= 2; i++) { const v = (top / 2) * i; g.append(s('line', { class: i ? 'gridline' : 'axis', x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }), s('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, fmt(v))); }
  values.forEach((v, i) => {
    const bar = s('rect', { x: m.l + i * bw + 2, y: Y(v), width: bw - 4, height: Math.max(0, H - m.b - Y(v)), rx: 3, fill: colors?.[i] ?? color });
    tipOn(bar, `<b>${esc(labels[i])}</b><br>${esc(fmt(v))}`);
    g.append(bar, s('text', { x: m.l + i * bw + bw / 2, y: H - m.b + 14, 'text-anchor': 'middle' }, labels[i]));
  });
  if (expected !== undefined) g.append(s('line', { x1: m.l, x2: W - m.r, y1: Y(expected), y2: Y(expected), stroke: 'var(--text-secondary)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
  return g;
}

function spark(values, color = 'var(--series-1)') {
  const v = values.filter(x => x !== null && x !== undefined && Number.isFinite(x));
  if (v.length < 2) return null;
  const W = 160, H = 28, lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const d = v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1)) * (W - 6) + 3},${H - 3 - ((y - lo) / span) * (H - 6)}`).join('');
  return s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img' }, s('path', { d, fill: 'none', stroke: color, 'stroke-width': 2 }), s('circle', { cx: W - 3, cy: H - 3 - ((v[v.length - 1] - lo) / span) * (H - 6), r: 3, fill: color }));
}

function heatTable(rowKeys, colKeys, get, rowLabel = k => k, colLabel = k => k) {
  const top = Math.max(...rowKeys.flatMap(r => colKeys.map(c => get(r, c))), 1);
  const shade = (v) => (v === 0 ? 'transparent' : `color-mix(in srgb, var(--series-1) ${Math.round(12 + (Math.log(v + 1) / Math.log(top + 1)) * 58)}%, transparent)`);
  return h('table', { class: 'heat' },
    h('thead', {}, h('tr', {}, h('th', {}, ''), colKeys.map(c => h('th', {}, colLabel(c))))),
    h('tbody', {}, rowKeys.map(r => h('tr', {}, h('th', {}, rowLabel(r)), colKeys.map((c) => {
      const v = get(r, c);
      return h('td', { style: `background:${shade(v)}` }, v === 0 ? h('span', { class: 'note' }, 'none') : h('b', {}, num(v)));
    })))));
}

// ─── Reading the data ─────────────────────────────────────────────
let D = null; let HIST = [];
const sceneName = (id) => D.content?.scenes?.rows?.find(r => r.id === id)?.name ?? id;
const worlds = () => D.worlds ?? [];
const played = () => D.played ?? [];

function sceneUsage() {
  const rows = D.content?.scenes?.rows ?? [];
  const by = new Map(rows.map(r => [r.id, { ...r, started: 0, worldsFired: 0, held: 0, won: 0, lost: 0 }]));
  for (const w of worlds()) {
    for (const [id, t] of Object.entries(w.scenes?.templates ?? {})) {
      const u = by.get(id);
      if (!u) continue;
      u.started += t.started; u.worldsFired += 1; u.held += t.held; u.won += t.won; u.lost += t.lost;
    }
  }
  return [...by.values()];
}

function findings() {
  const out = [];
  const add = (level, tab, title, text) => out.push({ level, tab, title, text });
  const order = { critical: 0, serious: 1, warning: 2, info: 3, good: 4 };
  for (const p of D.problems ?? []) add('serious', 'about', `The reading is missing a part: ${p.part}`, String(p.error).split('\n').slice(-1)[0].slice(0, 200));
  if (D.repeat && D.repeat.same === false) add('critical', 'dice', 'The same seed gave two different worlds', `Two runs of seed ${D.repeat.seed} for ${D.repeat.ticks} ticks ended differently. Every measurement here assumes a seed replays.`);
  for (const w of worlds()) for (const e of w.errors ?? []) add('critical', 'tech', `A tick crashed on seed ${w.seed}`, e.split('\n')[0].slice(0, 220));

  const full = played().filter(p => p.arm === 'full');
  if (full.length) {
    const len = mean(full.map(p => p.ranTo));
    const handsOn = played().filter(p => p.arm !== 'none');
    const cut = handsOn.filter(p => !(p.end?.returnEnding || p.end?.apotheosis));
    if (cut.length) add('serious', 'player', `The age ended before the First's journey did in ${cut.length} of ${handsOn.length} played ages`, `${cut.map(p => `seed ${p.seed}, ${ARM_NAMES[p.arm] ?? p.arm}: ended tick ${p.ranTo}${p.end?.mandateCompleted ? ' (Mandate won)' : ''}, ordeal ${p.end?.ordealOutcome ?? 'not reached'}`).join('; ')}. A game is the size of the First's whole arc (Christian, 2026-12-11), so the age should not close while her journey is open. Fully played ages average ${num(len)} ticks.`);
  }
  const none = played().filter(p => p.arm === 'none');
  if (none.length && full.length) {
    const wonHandsOff = none.filter(p => p.end?.mandateCompleted).length;
    if (wonHandsOff) add('serious', 'player', `The Mandate is won with no cards played on ${wonHandsOff} of ${none.length} seeds`, 'A god who never plays a card still wins. Winning should need the player.');
  }
  const wonAlone = worlds().filter(w => w.world?.mandate?.completed);
  if (wonAlone.length) add('serious', 'progress', `The Mandate was won with nobody playing on ${wonAlone.length} of ${worlds().length} seeds`, wonAlone.map(w => `seed ${w.seed} at tick ${w.ranTo}${w.world.mandate.wonByPath ? ` by the ${w.world.mandate.wonByPath} path` : ''}`).join('; ') + '. Three held mortals, every scene left to them.');
  const deadFirst = played().filter(p => p.end && p.end.firstAlive === false);
  if (deadFirst.length) add('warning', 'player', `The First died in ${deadFirst.length} of ${played().length} played ages`, deadFirst.map(p => `seed ${p.seed}, ${ARM_NAMES[p.arm]}, age ended tick ${p.ranTo}`).join('; '));

  const heldDead = worlds().flatMap(w => (w.held?.mortals ?? []).filter(m => m.ended).map(m => ({ ...m, seed: w.seed })));
  const heldAll = sum(worlds().map(w => (w.held?.mortals ?? []).length));
  if (heldAll && heldDead.length / heldAll >= 0.5) add('warning', 'player', `${heldDead.length} of ${heldAll} held mortals lost their story in unattended worlds`, heldDead.slice(0, 6).map(m => `${m.name} (seed ${m.seed}) at tick ${m.ended.tick}: ${m.ended.how}`).join('; '));

  if (D.catalogue && played().some(p => p.arm === 'wide')) {
    const godEntries = D.catalogue.codex.entries.filter(e => GOD_PLAYED.has(e.category) && e.category !== 'cards');
    const held = new Set(played().flatMap(p => p.heldCardIds ?? []));
    const cast = new Set(played().flatMap(p => Object.keys(p.castsById ?? {})));
    const heldN = godEntries.filter(e => held.has(e.id)).length;
    const castN = godEntries.filter(e => cast.has(e.id)).length;
    add(heldN / Math.max(1, godEntries.length) < 0.25 ? 'warning' : 'info', 'catalogue', `The god comes to hold ${heldN} of ${godEntries.length} god actions in a played age`, `Across ${played().length} played ages, ${castN} were cast at least once. The rest of the Codex's god actions never reach the hand.`);
  }
  const heavyLast = D.ci?.heavy?.last ?? [];
  if (heavyLast.length && !heavyLast[0].ok) { const run = heavyLast.findIndex(r => r.ok); add('serious', 'tech', `The nightly long tests have failed ${run === -1 ? `all of the last ${heavyLast.length}` : `the last ${run}`} runs`, 'They run after each merge and nightly and block nothing, so a red is only seen here. A check that is always red catches nothing: fix the failing tests or take them out.'); }
  const lastRound = (D.agents ?? []).at(-1);
  if (lastRound) { const days = Math.floor((new Date(D.generatedAt) - new Date(lastRound.date)) / 86400000); if (days >= AGENT_ROUND_STALE_DAYS) add('warning', 'agents', `Agent players last played ${days} days ago (build ${lastRound.build})`, 'Their verdict on the scorecard is about an older game. Run a round on the current build.'); }
  const waiting = (D.builds ?? []).filter(b => !VERDICTS[b.verdict]);
  if (waiting.length) add('info', 'builds', `${waiting.length} build${waiting.length === 1 ? '' : 's'} sent to Christian with no verdict written down`, waiting.map(b => `build ${b.build} (${b.date})`).join(', '));
  for (const g of D.goals ?? []) if (!g.evals?.length && !g.byEye) add('warning', 'goals', `Goal ${g.n} names nothing that says it is met`, g.title);
  const ft = D.first;
  if (ft) {
    for (const p of (ft.checks?.problems ?? []).slice(0, 4)) add('serious', 'first', 'A new player would trip in the first ten minutes', String(p).slice(0, 260));
    if (ft.firstSceneS === null) add('serious', 'first', 'No scene in the first ten minutes', 'The browser run from the front door met no scene before the ten-minute mark.');
    if (ft.readingShare > EVAL_READING_SHARE) add('warning', 'first', `The first ten minutes are ${pct(ft.readingShare)} reading`, `${num(ft.wordsRead)} words across ${num(ft.stops)} stops, and the world clock moves ${num(ft.ticksInTenMinutes)} ticks. The world first moves ${clock(ft.worldMovesS)} in.`);
    if (ft.firstSceneS !== null && ft.longestWaitS > EVAL_LONGEST_WAIT_S) add('warning', 'first', `A ${num(ft.longestWaitS)} second wait in the first ten minutes`, `Nothing asked for the player after "${String(ft.longestWaitAfter).slice(0, 80)}".`);
  }
  const usage = sceneUsage().filter(r => r.drawable);
  if (usage.length && worlds().length) {
    const never = usage.filter(r => r.worldsFired === 0);
    add(never.length / usage.length > NEVER_FIRED_FLAG ? 'warning' : 'info', 'content', `${num(never.length)} of ${num(usage.length)} drawable scenes never played in ${worlds().length} worlds`, `That is ${pct(never.length / usage.length)} of what is written. The Content tab lists them.`);
    const heldSeen = usage.filter(r => r.held > 0).length;
    add('info', 'content', `A held mortal met ${num(heldSeen)} different scenes`, `Out of ${num(usage.length)} drawable scenes, across ${worlds().length} unattended worlds with three held mortals each.`);
  }
  const loss = D.content?.scenes?.loss;
  if (loss?.paths) add((loss.empty + loss.borrowed) / loss.paths > 0.3 ? 'warning' : 'info', 'content', `${pct((loss.empty + loss.borrowed) / loss.paths)} of scene paths have no loss ending of their own`, `${loss.empty} leave nothing and ${loss.borrowed} borrow the win's ending, of ${loss.paths} paths.`);
  const pr = D.content?.scenes?.promises;
  if (pr?.made) add(pr.kept / pr.made < 0.8 ? 'warning' : 'info', 'content', `${pr.made - pr.kept} endings promise a sequel and plant nothing`, `${pr.kept} of ${pr.made} endings that show a held-open row plant a sequel.`);

  const reds = new Map();
  for (const w of worlds()) for (const t of w.kpi?.thresholds ?? []) if (t.status === 'red' && !t.advisory) reds.set(t.label ?? t.metric, (reds.get(t.label ?? t.metric) ?? 0) + 1);
  for (const [label, n] of reds) if (n >= Math.min(2, worlds().length)) add('warning', 'systems', `Balance limit broken on ${n} of ${worlds().length} seeds: ${label}`, 'The limits are the ones the gameplay report already keeps (src/engine/kpi).');

  const cal = mergedCalibration().filter(b => b.n >= CALIBRATION_MIN_ROLLS && Math.abs(b.happened - b.said) >= CALIBRATION_OFF);
  if (cal.length) add('warning', 'dice', 'The odds shown and the odds that happen differ', cal.map(b => `said ${pct(b.said)}, happened ${pct(b.happened)} over ${num(b.n)} rolls`).join('; '));
  const chi = worlds().filter(w => (w.rolls?.rollChi2 ?? 0) > ROLL_CHI2_LIMIT);
  if (chi.length) add('warning', 'dice', `The dice look uneven on ${chi.length} of ${worlds().length} seeds`, 'The spread of rolls over ten equal bands is further from flat than chance allows one time in a hundred.');

  const slow = worlds().map(w => ({ seed: w.seed, k: (w.perf?.windows?.at(-1)?.avgMs ?? 0) / Math.max(1, w.perf?.windows?.[0]?.avgMs ?? 1), a: w.perf?.windows?.[0]?.avgMs, b: w.perf?.windows?.at(-1)?.avgMs, t: w.ranTo })).filter(x => x.k >= SLOWDOWN_FLAG);
  if (slow.length) add('warning', 'speed', `A tick gets ${slow.map(x => `${x.k.toFixed(1)}×`).join(', ')} slower over a run`, slow.map(x => `seed ${x.seed}: ${num(x.a)} ms to ${num(x.b)} ms by tick ${x.t}`).join('; '));

  const warn = mean(worlds().map(w => (w.traces?.engineWarnings ?? 0) / Math.max(1, w.ranTo) * 100));
  if (warn > 0) add(warn > 20 ? 'warning' : 'info', 'tech', `The engine logs ${num(warn, 1)} warnings per 100 ticks`, 'Fail-soft keeps the tick alive; each warning is a fallback that fired.');
  const ci = D.ci?.checks;
  if (ci?.runs && ci.passed / ci.runs < CI_PASS_FLAG) add('warning', 'tech', `Checks passed on ${pct(ci.passed / ci.runs)} of the last ${ci.runs} runs`, 'Failed runs block a merge until someone reruns or fixes them.');
  if (D.repeat?.same) add('good', 'dice', 'The same seed replays the same world', `Two runs of seed ${D.repeat.seed} for ${D.repeat.ticks} ticks ended in the same world.`);
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

function mergedCalibration() {
  const out = [];
  for (const w of worlds()) (w.rolls?.calibration ?? []).forEach((b, i) => {
    const o = (out[i] ??= { from: b.from, n: 0, saidSum: 0, wonSum: 0 });
    if (b.n) { o.n += b.n; o.saidSum += b.said * b.n; o.wonSum += b.happened * b.n; }
  });
  return out.map(o => ({ from: o.from, n: o.n, said: o.n ? o.saidSum / o.n : 0, happened: o.n ? o.wonSum / o.n : 0 }));
}
const mergeCounts = (objs) => objs.reduce((m, o) => { for (const [k, v] of Object.entries(o ?? {})) m[k] = (m[k] ?? 0) + v; return m; }, {});
const addHist = (hs) => hs.reduce((a, x) => (x ?? []).map((v, i) => v + (a[i] ?? 0)), []);
const histTrend = key => HIST.filter(r => !r.quick).map(r => r[key]);

// ─── Tabs ─────────────────────────────────────────────────────────
const TABS = [
  { id: 'overview', label: 'Overview', render: renderOverview },
  { id: 'goals', label: 'Goals', render: renderGoals },
  { id: 'builds', label: 'Builds', render: renderBuilds },
  { id: 'first', label: 'First ten minutes', render: renderFirst },
  { id: 'agents', label: 'Agent players', render: renderAgents },
  { id: 'player', label: 'Played ages', render: renderPlayer },
  { id: 'content', label: 'Content', render: renderContent },
  { id: 'catalogue', label: 'Codex and CMS', render: renderCatalogue },
  { id: 'systems', label: 'Systems and balance', render: renderSystems },
  { id: 'progress', label: 'Progression', render: renderProgress },
  { id: 'dice', label: 'Dice and chance', render: renderDice },
  { id: 'speed', label: 'Speed', render: renderSpeed },
  { id: 'tech', label: 'Code health', render: renderTech },
  { id: 'players', label: 'Real players', render: renderPlayers },
  { id: 'about', label: 'What is missing', render: renderAbout },
];

 
/** Every catalogue id the readings saw: made in a world, or offered, played or cast in a played age. */
function catalogueSeen() {
  const world = new Set();
  for (const w of worlds()) {
    for (const x of w.world?.catalogueSeen ?? []) world.add(x);
    for (const k of Object.keys(w.scenes?.templates ?? {})) world.add(k);
    for (const k of Object.keys(w.world?.undertakingKinds ?? {})) world.add(`cell.${k}`);
    for (const k of Object.keys(w.world?.ambitions ?? {})) world.add(k);
  }
  const offered = mergeCounts([...played().map(p => p.cardsOfferedById), ...played().map(p => p.wideOfferedById), ...played().map(p => Object.fromEntries((p.heldCardIds ?? []).map(id => [id, 1])))]);
  const playedCards = mergeCounts([...played().map(p => p.cardsPlayedById), ...played().map(p => p.castsById)]);
  const worldList = [...world];
  const inWorld = id => world.has(id) || worldList.some(x => x.endsWith(`_${id}`));
  const count = (m, id) => sum(Object.entries(m).filter(([k]) => k === id || k.endsWith(`_${id}`) || k.endsWith(`.${id}`)).map(([, v]) => v));
  return { inWorld, offered: id => count(offered, id), played: id => count(playedCards, id), hasPlayedData: played().some(p => p.cardsOfferedById) };
}

function renderCatalogue() {
  const C = D.catalogue;
  if (!C) return [h('h2', {}, 'Codex and CMS'), h('p', { class: 'empty' }, 'This reading has no catalogue part.')];
  const seen = catalogueSeen();
  const entries = C.codex.entries.map(e => ({ ...e, god: GOD_PLAYED.has(e.category), offered: seen.offered(e.id), played: seen.played(e.id), world: seen.inWorld(e.id) }));
  for (const e of entries) e.seen = e.god ? e.offered + e.played > 0 : e.world;
  const cats = C.codex.categories.map((c) => {
    const mine = entries.filter(e => e.category === c.id);
    return { ...c, mine, n: mine.length, seen: mine.filter(e => e.seen).length, art: mine.filter(e => e.hasArt).length, flavor: mine.filter(e => e.hasFlavor).length, god: GOD_PLAYED.has(c.id) };
  });
  const catRow = (c) => {
    const blind = c.seen === 0;
    return [c.label, num(c.n), c.god ? 'the god plays these' : 'the world makes these',
      blind ? status('info', 'no reading sees these yet') : status(c.seen / c.n >= 0.5 ? 'good' : 'warning', `${num(c.seen)} (${pct(c.seen / c.n)})`),
      `${num(c.art)} of ${num(c.n)}`, `${num(c.flavor)} of ${num(c.n)}`];
  };
  const list = h('div');
  const pick = h('select', { 'aria-label': 'Codex category' }, cats.map(c => h('option', { value: c.id }, `${c.label} (${c.n})`)));
  const draw = () => {
    const c = cats.find(x => x.id === pick.value) ?? cats[0];
    list.replaceChildren(table(['Entry', 'Group', c.god ? { label: 'Held or offered', num: true } : 'Made in a world', c.god ? { label: 'Played or cast', num: true } : '', 'Picture', 'Flavour line'],
      [...c.mine].sort((a, b) => Number(a.seen) - Number(b.seen) || a.name.localeCompare(b.name)).map(e => [e.name, e.subcategory, c.god ? num(e.offered) : (e.world ? status('good', 'yes') : status('warning', 'never')), c.god ? num(e.played) : '', e.hasArt ? 'yes' : 'no', e.hasFlavor ? 'yes' : 'no'])));
  };
  pick.addEventListener('change', draw);
  draw();
  const cmsCats = [...new Set(C.cms.map(x => x.category))].map((name) => {
    const mine = C.cms.filter(x => x.category === name);
    return { name, mine, entries: sum(mine.map(x => x.entries)), words: sum(mine.map(x => x.words)), cover: CMS_COVER[name] ?? CMS_COUNTED_ONLY };
  }).sort((a, b) => b.entries - a.entries);
  const measured = cmsCats.filter(c => c.cover.level === 'good');
  const seenEntries = entries.filter(e => e.seen).length;
  const label = { good: 'Use measured', warning: 'Partly', info: 'Counted', serious: 'Counted only' };
  return [
    h('h2', {}, 'Codex and CMS'),
    h('p', { class: 'note' }, 'The Codex is the player\'s reference book (the Codex button on the title screen). The CMS is the content browser for whoever builds the game (/?view=cms). Both are read here from the same registries those screens draw from, and set beside what the readings saw in play: three worlds with nobody playing, and nine played ages.'),
    h('div', { class: 'tiles' },
      tile('Codex entries', num(entries.length), `in ${cats.length} categories`),
      tile('Codex entries seen in play', pct(seenEntries / Math.max(1, entries.length)), `${num(seenEntries)} of ${num(entries.length)} made, offered or played`),
      tile('CMS datasets', num(C.cms.length), `${num(sum(C.cms.map(x => x.entries)))} entries in ${cmsCats.length} categories`),
      tile('CMS categories with use measured', `${measured.length} of ${cmsCats.length}`, `${num(sum(measured.map(c => c.entries)))} of ${num(sum(cmsCats.map(c => c.entries)))} entries`),
    ),
    h('div', { class: 'grid' },
      card('The Codex, written against seen in play', seen.hasPlayedData ? 'An entry counts as seen when a world made it, or when the god held it, was offered it or cast it in a played age. One of the played ages tries every card the god holds, so a god action that stays unseen is one the god never came to hold.' : 'This reading predates card counting in the played ages, so the god\'s categories show as unseen.', table(['Category', { label: 'Entries', num: true }, 'Who uses them', 'Seen in play', 'With a picture', 'With a flavour line'], cats.map(catRow), { scroll: false }), 'w12'),
      card('Every Codex entry', 'Unseen entries first.', h('div', {}, h('div', { class: 'controls' }, pick), list), 'w12'),
      card('The CMS, and what the dashboards do with each part', 'Counting says how much is written. Measuring use says whether a game ever shows it. Most of the CMS is only counted.', table(['Category', { label: 'Datasets', num: true }, { label: 'Entries', num: true }, { label: 'Words', num: true }, 'On the dashboards', 'How'], cmsCats.map(c => [c.name, num(c.mine.length), num(c.entries), num(c.words), status(c.cover.level, label[c.cover.level]), c.cover.how]), { scroll: false }), 'w12'),
      card('Every CMS dataset', null, table(['Dataset', 'Category', 'Shape', { label: 'Entries', num: true }, { label: 'Words', num: true }, 'File'], [...C.cms].sort((a, b) => a.category.localeCompare(b.category) || b.entries - a.entries).map(x => [x.label, x.category, x.viewer, num(x.entries), num(x.words), x.sourceFile])), 'w12'),
    ),
  ];
}

function renderFirst() {
  const f = D.first;
  if (!f) return [h('h2', {}, 'The first ten minutes'), h('p', { class: 'empty' }, 'This reading has no browser run of the opening. It is taken in the full reading (after each merge and nightly), not in a quick one.')];
  const a = f.assumptions ?? {};
  const problems = f.checks?.problems ?? [];
  const kinds = Object.entries(f.byKind ?? {}).sort((x, y) => y[1] - x[1]);
  const stops = (f.timeline ?? []).filter(r => r.words > 0);
  const minutes = Array.from({ length: 10 }, (_, m) => stops.filter(r => Math.floor(r.atS / 60) === m));
  const rowLevel = { stuck: 'critical', error: 'critical', 'dead-button': 'serious' };
  return [
    h('h2', {}, 'The first ten minutes'),
    h('p', { class: 'note' }, `A real browser opens the front door, walks the opening and presses the real buttons (npm run play:run). What it read is laid on the clock a person would feel: the world runs ${a.secondsPerTick} tick a second at normal speed, prose is read at ${a.readingWordsPerMinute} words a minute, and each press costs ${a.secondsPerPress} seconds. One run, one path through the opening, so read it as one new player and not as an average.`),
    h('div', { class: 'tiles' },
      tile('Before the world first moves', f.worldMovesS == null ? clock(f.opening?.seconds) : clock(f.worldMovesS), `${num(f.opening?.steps)} screens, ${num(f.opening?.words)} words of opening and meeting`),
      tile('World time that passes', h('span', {}, num(f.ticksInTenMinutes), h('small', {}, 'ticks')), 'of the game clock, inside the ten minutes'),
      tile('First scene', f.firstSceneS === null ? 'never' : clock(f.firstSceneS), 'minutes after the front door', spark(histTrend('firstSceneS'))),
      tile('First card played', f.firstCardPlayedS === null ? 'never' : clock(f.firstCardPlayedS), 'the first time the god acts in a scene'),
      tile('Times the game stopped', num(f.stops), `${num(f.decisions)} with something to pick`, spark(histTrend('firstTenStops'))),
      tile('Scenes met', num(f.scenes), `${num(f.differentScenes)} different, ${num(f.scenesPlayedACard)} with a card played`),
      tile('Words to read', num(f.wordsRead), `${pct(f.readingShare)} of the ten minutes is reading`, spark(histTrend('firstTenWords'))),
      tile('Longest wait', h('span', {}, num(f.longestWaitS), h('small', {}, 's')), f.longestWaitAfter ? `after "${String(f.longestWaitAfter).slice(0, 40)}"` : 'between two stops', spark(histTrend('firstTenLongestWaitS'), 'var(--series-2)')),
      tile('Would trip a player', num(problems.length), `${num(f.stuck)} stuck, ${num(f.errors)} errors, ${num(f.deadButtons)} dead buttons`, spark(histTrend('firstTenProblems'), 'var(--series-2)')),
    ),
    h('div', { class: 'grid' },
      card('What fills each minute', 'Words the player is asked to read in each of the ten minutes. An empty minute is a wait; a crowded one is a wall of text.', columns({ values: minutes.map(m => sum(m.map(r => r.words))), labels: minutes.map((_, i) => `${i + 1}`), height: 180 }), 'w8'),
      card('Kinds of stop', null, barList({ rows: kinds.map(([k, v]) => ({ label: KIND_NAMES[k] ?? k, value: v })), labelWidth: 110 }), 'w4'),
      card('What the transcript checks found', 'The same checks the play run fails a build on: a scene told twice, a code key or unfilled slot in prose, a stop it could not get past, a page error.', problems.length ? h('ul', { class: 'plain' }, problems.map(p => h('li', {}, p))) : h('p', {}, status('good', 'Nothing a player would trip on in this run.')), 'w12'),
      card('Everything the player met, in order', 'The minute it would arrive, what kind of stop it was, and what was picked.', table(['At', 'Kind', 'Title', { label: 'Words', num: true }, 'Picked', 'What it said'], (f.timeline ?? []).map(r => [clock(r.atS), rowLevel[r.kind] ? status(rowLevel[r.kind], KIND_NAMES[r.kind]) : (KIND_NAMES[r.kind] ?? r.kind), r.title || r.date, r.words ? num(r.words) : '', r.played ? String(r.played).slice(0, 60) : (r.kind === 'scene' ? 'stayed silent' : ''), h('span', { class: 'said' }, r.text)]), { scroll: false }), 'w12'),
    ),
  ];
}

/** NEXT.md's goals, in order, each beside the scorecard rows it is measured by. */
function renderGoals() {
  const goals = D.goals ?? [];
  if (!goals.length) return [h('h2', {}, 'Goals'), h('p', { class: 'empty' }, 'This reading carries no goals. They are read from the Goals section of NEXT.md.')];
  const ev = computeEvals(D);
  const rowsFor = g => ev.filter(e => g.evals.includes(e.id));
  const stateOf = g => { const r = rowsFor(g).filter(e => e.ok !== BY_EYE); return !r.length ? 'eye' : r.every(e => e.ok) ? 'met' : 'open'; };
  const met = goals.filter(g => stateOf(g) === 'met').length;
  return [
    h('h2', {}, 'Goals'),
    h('p', { class: 'note' }, 'What is being worked on, in order, read from ', h('a', { href: `${REPO_URL}/blob/main/NEXT.md` }, 'NEXT.md'), '. Each goal names the scorecard rows that say whether it is met, or says that it is judged by eye. A goal whose rows are all met is ready to be struck from the list once a played build agrees.'),
    h('div', { class: 'tiles' },
      tile('Goals', num(goals.length), 'the list allows ten'),
      tile('Every row met', num(met), 'ready to check in a played build'),
      tile('Judged by eye', num(goals.filter(g => stateOf(g) === 'eye').length), 'no number yet, a picture or a play decides'),
    ),
    h('div', { class: 'grid' }, goals.map(g => card(`${g.n}. ${g.title}`, g.metWhen ? `Met when: ${g.metWhen}` : null, h('div', {},
      rowsFor(g).length
        ? table(['Scorecard row', 'Now', 'Target', ''], rowsFor(g).map(e => [e.name, e.now, e.target, e.ok === BY_EYE ? status('info', 'By eye') : status(e.ok ? 'good' : 'serious', e.ok ? 'Met' : 'Not met')]), { scroll: false })
        : h('p', {}, status('info', 'By eye'), ' ', g.byEye || 'No scorecard row is named for this goal.'),
      g.now ? h('p', {}, h('b', {}, 'Now: '), g.now) : null,
      g.next ? h('p', {}, h('b', {}, 'Next: '), g.next) : null,
    ), 'w12'))),
  ];
}

/** Each build sent to Christian: what it aimed to move, whether it moved, and what he said. */
function renderBuilds() {
  const builds = [...(D.builds ?? [])].reverse();
  const head = [
    h('h2', {}, 'Builds'),
    h('p', { class: 'note' }, 'One row per build sent to Christian (scripts/steering/builds.json). A build names the scorecard rows it meant to move; the table sets the reading before it went out against the reading now. His verdict is the director\'s reading of what he said in chat, with his words beside it.'),
  ];
  if (!builds.length) return [...head, h('p', { class: 'empty' }, 'No build is written down yet. The next build sent to Christian adds the first row.')];
  const ev = computeEvals(D);
  const before = (b, id) => { const rows = HIST.filter(r => !r.quick && r.evals && String(r.at).slice(0, 10) < String(b.date)); return rows.at(-1)?.evals?.[id]?.[1] ?? null; };
  const verdict = b => { const v = VERDICTS[b.verdict]; return v ? status(v.level, v.label) : status('info', 'Not played yet'); };
  return [
    ...head,
    h('div', { class: 'grid' }, builds.map(b => card(`Build ${b.build} (${b.date})`, null, h('div', {},
      h('p', {}, verdict(b), b.said ? ` "${b.said}"` : ''),
      (b.changed ?? []).length ? h('ul', { class: 'plain tight' }, b.changed.map(c => h('li', {}, c))) : null,
      (b.aimed ?? []).length
        ? table(['Aimed to move', 'Before', 'Now', ''], b.aimed.map(id => { const e = ev.find(x => x.id === id); return [e?.name ?? id, before(b, id) ?? 'no earlier reading', e?.now ?? 'n/a', e ? (e.ok === BY_EYE ? status('info', 'By eye') : status(e.ok ? 'good' : 'serious', e.ok ? 'Met' : 'Not met')) : '']; }), { scroll: false })
        : h('p', { class: 'muted' }, 'This build named no scorecard row it meant to move.'),
    ), 'w12'))),
  ];
}

function renderAgents() {
  const rounds = D.agents ?? [];
  if (!rounds.length) return [h('h2', {}, 'Agent players'), h('p', { class: 'empty' }, 'No rounds written down yet (scripts/agent-player/rounds.json).')];
  const personas = [...new Set(rounds.flatMap(r => r.players.map(p => p.persona)))];
  const verdict = (p) => { const v = VERDICTS[p?.verdict]; return v ? status(v.level, v.label) : 'n/a'; };
  const scoreOf = r => mean(r.players.map(p => VERDICTS[p.verdict]?.score).filter(Number.isFinite));
  const last = rounds.at(-1);
  const series = personas.map((id, i) => ({ name: PERSONAS[id] ?? id, color: SERIES[i], points: rounds.map(r => [r.round, VERDICTS[r.players.find(p => p.persona === id)?.verdict]?.score]).filter(pt => Number.isFinite(pt[1])) }));
  return [
    h('h2', {}, 'Agent players'),
    h('p', { class: 'note' }, 'Three players who know only the store blurb play the build in a browser and say whether they would keep playing. They stand in when Christian has no time to play; they do not replace his own play. A round is run by hand and written into scripts/agent-player/rounds.json.'),
    h('div', { class: 'tiles' },
      tile('Latest round', `Round ${last.round}`, `build ${last.build}, ${last.date}`),
      tile('Average verdict', h('span', {}, num(scoreOf(last), 1), h('small', {}, 'of 4')), '0 is no, 2 is maybe, 4 is yes', spark(rounds.map(scoreOf))),
      tile('Would keep playing', `${last.players.filter(p => (VERDICTS[p.verdict]?.score ?? 0) >= 3).length} of ${last.players.length}`, 'leaning yes or better'),
      tile('Named a quitting moment', `${last.players.filter(p => p.wouldQuit).length} of ${last.players.length}`, 'in the latest round'),
    ),
    h('div', { class: 'grid' },
      card('Verdict per player, per round', null, table(['Round', 'Build', 'Date', ...personas.map(id => PERSONAS[id] ?? id)], rounds.map(r => [`Round ${r.round}`, r.build, r.date, ...personas.map(id => verdict(r.players.find(p => p.persona === id)))]), { scroll: false }), 'w8'),
      card('Verdicts over rounds', '0 is no, 2 is maybe, 4 is yes.', rounds.length > 1 ? lineChart({ series, yMax: 4, height: 180, xLabel: 'round', xFmt: v => (Number.isInteger(v) ? `${v}` : '') }) : h('p', { class: 'empty' }, 'A line appears from the second round on.'), 'w4'),
      ...[...rounds].reverse().map(r => card(`Round ${r.round}, build ${r.build} (${r.date})`, null, table(['Player', 'Verdict', 'Got to', 'Best moment', 'Worst moment', 'Would quit at', 'Also said'], r.players.map(p => [PERSONAS[p.persona] ?? p.persona, verdict(p), p.reached ?? '', p.best ?? '', p.worst ?? '', p.wouldQuit ?? 'did not name one', h('ul', { class: 'plain tight' }, (p.findings ?? []).map(x => h('li', {}, x)))]), { scroll: false }), 'w12')),
    ),
  ];
}

function renderPlayers() {
  const P = D.players ?? {};
  const sessions = P.sessions ?? [];
  const shape = P.sessionShape ?? {};
  const waiting = (title, text) => card(title, text, h('p', { class: 'empty' }, 'Waiting for play data.'), 'w4');
  if (sessions.length) {
    const ended = sessions.reduce((m, x) => { m[x.ended ?? 'left'] = (m[x.ended ?? 'left'] ?? 0) + 1; return m; }, {});
    const leftAt = Object.entries(sessions.filter(x => x.ended === 'left' && x.leftAt).reduce((m, x) => { m[x.leftAt] = (m[x.leftAt] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 15);
    return [
      h('h2', {}, 'Real players'),
      h('div', { class: 'tiles' },
        tile('Sessions', num(sessions.length), 'in this reading'),
        tile('Usual session', h('span', {}, num(mean(sessions.map(x => x.minutesPlayed)), 0), h('small', {}, 'min')), 'average minutes played'),
        tile('Finished an age', pct(((ended.won ?? 0) + (ended.doom ?? 0)) / sessions.length), `${num(ended.won ?? 0)} won, ${num(ended.doom ?? 0)} doom`),
        tile('Scenes per session', num(mean(sessions.map(x => x.scenesMet)), 1), 'average'),
      ),
      h('div', { class: 'grid' }, card('Where people leave', 'The screen or scene a player was on when they left without finishing.', barList({ rows: leftAt.map(([k, v]) => ({ label: k, value: v })), labelWidth: 240 }), 'w12')),
    ];
  }
  return [
    h('h2', {}, 'Real players'),
    h('p', { class: 'note' }, 'Reserved. Nothing records a person playing at threadbearer.co yet, by decision: bot and agent-player evals come first. When play data is collected, it lands in this reading and these panels fill in without a rebuild of the page.'),
    h('div', { class: 'grid' },
      waiting('How long people play', 'Minutes per session, and how many come back.'),
      waiting('Where people leave', 'The screen or scene someone was on when they closed the game.'),
      waiting('How ages end for people', 'Won, doom or walked away, against the bot numbers on Played ages.'),
      waiting('Which cards people play', 'Picked, passed over and never offered, per card.'),
      waiting('Which scenes people meet', 'Against the "never played" list on Content.'),
      waiting('How long a stop waits', 'Seconds between the game stopping and the player answering.'),
      card('The shape one session will have', 'Kept in the collector (scripts/dashboard/collect.mjs) so the instrumentation can be written against it later.', h('pre', { class: 'shape' }, JSON.stringify(shape, null, 2)), 'w12'),
    ),
  ];
}

function renderOverview() {
  const f = findings();
  const usage = sceneUsage().filter(r => r.drawable);
  const fired = usage.filter(r => r.worldsFired > 0).length;
  const outcomes = mergeCounts(worlds().map(w => w.scenes?.outcomes));
  const total = sum(Object.values(outcomes));
  const full = played().filter(p => p.arm === 'full');
  const tiles = h('div', { class: 'tiles' },
    tile('A played age lasts', full.length ? num(mean(full.map(p => p.ranTo))) : 'n/a', full.length ? `ticks, ${seasons(mean(full.map(p => p.ranTo)))}, a bot that plays everything` : '', spark(histTrend('ageLengthFull'))),
    tile('Stories per held mortal', worlds().length ? num(mean(worlds().map(w => (w.held?.stories?.length ?? 0) / Math.max(1, w.held?.mortals?.length ?? 1))), 1) : 'n/a', 'per unattended world', spark(histTrend('heldStories'))),
    tile('Scenes written', num(D.content?.scenes?.total), `${num(D.content?.scenes?.words)} words of scene prose`, spark(histTrend('scenes'))),
    tile('Scenes that played', usage.length ? pct(fired / usage.length) : 'n/a', `${num(fired)} of ${num(usage.length)} in ${worlds().length} worlds`, spark(histTrend('scenesFiredShare'))),
    tile('Scenes lost', total ? pct(((outcomes.failure ?? 0) + (outcomes.critical_failure ?? 0)) / total) : 'n/a', `of ${num(total)} scenes by every mortal`, spark(histTrend('lossShare'))),
    tile('One tick costs', D.repeat ? h('span', {}, num(mean(D.repeat.avgMs)), h('small', {}, 'ms')) : 'n/a', D.repeat ? `95 in 100 ticks under ${num(mean(D.repeat.p95Ms))} ms` : '', spark(histTrend('tickMs'), 'var(--series-2)')),
    tile('Game code', D.repo ? h('span', {}, num(sum(D.repo.areas.map(a => a.lines)) / 1000), h('small', {}, 'k lines')) : 'n/a', D.repo ? `${num(sum(D.repo.areas.map(a => a.testFiles)))} test files` : '', spark(histTrend('codeLines'))),
    tile('Type errors tolerated', num(D.repo?.debt?.typeErrorsTolerated), 'the ratchet only lets this fall', spark(histTrend('typeErrors'), 'var(--series-2)')),
  );
  const ev = computeEvals(D);
  const numbered = ev.filter(e => e.ok !== BY_EYE);
  const passed = numbered.filter(e => e.ok).length;
  const goals = D.goals ?? [];
  const goalChip = n => { const g = goals.find(x => x.n === n); return tipOn(h('a', { class: 'chip', href: '#goals', onclick: () => go('goals') }, `Goal ${n}`), () => esc(g?.title ?? '')); };
  const evalStatus = e => (e.ok === BY_EYE ? status('info', 'By eye') : status(e.ok ? 'good' : 'serious', e.ok ? 'Met' : 'Not met'));
  const evalRows = FEELS.flatMap(feel => {
    const mine = ev.filter(e => e.feel === feel.id);
    return mine.map((e, i) => [
      i === 0 ? tipOn(h('b', {}, feel.label), () => esc(`"${feel.words}"`)) : '',
      e.name, e.now,
      h('span', {}, e.target, e.agreed || e.ok === BY_EYE ? null : h('small', { class: 'muted' }, ' (a guess)')),
      evalStatus(e),
      e.goals.length ? h('span', {}, e.goals.map(goalChip)) : h('small', { class: 'muted' }, 'no goal'),
      e.trendKey ? spark(histTrend(e.trendKey)) : '',
      h('button', { onclick: () => go(e.tab) }, 'Open'),
    ]);
  });
  const guesses = numbered.filter(e => !e.agreed).length;
  return [
    h('h2', {}, 'Game evals'),
    h('p', { class: 'note' }, `The numbers the game is steered by, grouped by what the game should feel like in Christian's words (hover a group to read them). ${passed} of ${numbered.length} are met in this reading. ${guesses ? `${guesses} targets are the dashboard's own guesses and not yet agreed with Christian.` : 'Every target is agreed with Christian.'} The Goal column names the goal in NEXT.md a row stands for; a row with no goal is watched, not worked on. Bots and agent players only.`),
    h('div', { class: 'grid' }, card(null, null, table(['Feeling', 'Eval', 'Now', 'Target', '', 'Goal', 'Over readings', ''], evalRows, { scroll: false }), 'w12')),
    h('h2', {}, 'What to look at'),
    h('p', { class: 'note' }, 'Read from this reading by fixed rules, most serious first. Each one opens the dashboard that shows it.'),
    h('ul', { class: 'findings' }, f.map(x => h('li', {}, status(x.level, { critical: 'Broken', serious: 'Serious', warning: 'Look', info: 'Note', good: 'Good' }[x.level]), h('div', {}, h('b', {}, x.title), h('p', {}, x.text)), h('button', { onclick: () => go(x.tab) }, 'Open')))),
    h('h2', {}, 'Headline numbers'),
    h('p', { class: 'note' }, HIST.filter(r => !r.quick).length > 1 ? `The small line under a number is its history over the last ${HIST.filter(r => !r.quick).length} readings.` : 'Trend lines appear under each number from the second reading on.'),
    tiles,
  ];
}

function renderPlayer() {
  const arms = played();
  const armColor = { none: SERIES[0], greedy: SERIES[1], full: SERIES[2], wide: SERIES[3] };
  const seedsHere = [...new Set(arms.map(a => a.seed))];
  const rows = arms.map(a => [
    `Seed ${a.seed}`, ARM_NAMES[a.arm] ?? a.arm, num(a.ranTo), seasons(a.ranTo),
    a.end?.mandateCompleted ? status('good', 'Mandate won') : a.end?.phase === 'playing' ? status('info', 'Still playing') : status('critical', 'Doom'),
    pct(a.end?.mandateProgress ?? 0), a.end?.firstAlive ? 'alive' : 'dead', num(a.end?.firstChapters), num(a.heldSteps), num(a.cardsPlayed),
    a.cardSwingCounts ? `${a.cardSwingCounts.turned} of ${a.heldWithCards}` : 'n/a',
  ]);
  const mandateSeries = arms.filter(a => a.seed === seedsHere[0]).map(a => ({ name: ARM_NAMES[a.arm], color: armColor[a.arm], points: [...a.snaps.map(x => [x.tick, x.mandate]), [a.end.tick, a.end.mandateProgress]].sort((p, q) => p[0] - q[0]) }));
  const ws = worlds();
  const stories = ws.flatMap(w => (w.held?.stories ?? []).map(x => ({ ...x, seed: w.seed })));
  const perSeason = ws.map((w, i) => {
    const n = Math.max(1, Math.ceil(w.ranTo / TICKS_PER_SEASON));
    const counts = new Array(n).fill(0);
    for (const st of w.held?.stories ?? []) counts[Math.min(n - 1, Math.floor(st.tick / TICKS_PER_SEASON))]++;
    return { name: `Seed ${w.seed}`, color: SERIES[i], points: counts.map((c, k) => [k + 1, c]) };
  });
  const quintSeries = ws.map((w, i) => ({ name: `Seed ${w.seed}`, color: SERIES[i], points: (w.series ?? []).filter(x => Number.isFinite(x.heldQuintessence)).map(x => [x.tick, x.heldQuintessence]) }));
  const mortalRows = ws.flatMap(w => (w.held?.mortals ?? []).map(m => [`Seed ${w.seed}`, m.name + (m.first ? ' (the First)' : ''), m.ended ? status('critical', `${m.ended.how}, tick ${m.ended.tick}`) : status('good', 'still held'), m.threadTier ?? 'n/a', num(m.quintessence, 2), num(m.lossWear, 2)]));
  const top = Object.entries(stories.reduce((m, x) => { (m[x.templateId] ??= { n: 0, won: 0, name: x.name }).n++; if (WIN.includes(x.outcome)) m[x.templateId].won++; return m; }, {})).sort((a, b) => b[1].n - a[1].n).slice(0, 15);
  return [
    h('h2', {}, 'Played ages'),
    h('p', { class: 'note' }, 'A headless god plays the seeded game three ways: hands off (every scene is left to the mortal), cards in scenes (every card the pool can pay for), and everything (cards, gifts, place cards). Same seed, same world, so every difference between rows is the player.'),
    h('div', { class: 'grid' },
      card('How each played age ended', 'One row per seed and way of playing. "Cards turned it" counts scene steps where the roll would have gone the other way without the cards.', table(['Seed', 'Played', { label: 'Ended at tick', num: true }, 'Length', 'Ending', { label: 'Mandate', num: true }, 'The First', { label: 'First\'s stories', num: true }, { label: 'Steps that waited', num: true }, { label: 'Cards played', num: true }, 'Cards turned it'], rows, { scroll: false }), 'w12'),
      card(`Mandate progress over the age, seed ${seedsHere[0] ?? ''}`, 'Share of the Mandate reached, by tick. A line that stops is where the age ended.', lineChart({ series: mandateSeries, yMax: 1, yFmt: v => pct(v), xLabel: 'tick' })),
      card('Age length by way of playing', `Ticks until the age ended, averaged over seeds ${seedsHere.join(', ')}. The player script expects about ${AGE_INTENDED_TICKS}.`, barList({ rows: Object.keys(ARM_NAMES).map(k => ({ label: ARM_NAMES[k], value: mean(arms.filter(a => a.arm === k).map(a => a.ranTo)), color: armColor[k] })).filter(r => r.value), max: Math.max(AGE_INTENDED_TICKS, ...arms.map(a => a.ranTo)), fmt: v => `${num(v)} ticks` })),
    ),
    h('h2', {}, 'Held mortals in an unattended world'),
    h('p', { class: 'note' }, `The First and two more mortals on "Asks you", nobody playing, ${ws.length} seeds. This is the floor: what the stories do when the player does nothing.`),
    h('div', { class: 'tiles' },
      tile('Stories told', num(stories.length), `${num(mean(ws.map(w => w.held?.stories?.length ?? 0)), 1)} per world`),
      tile('Stories won', stories.length ? pct(stories.filter(x => WIN.includes(x.outcome)).length / stories.length) : 'n/a', 'of held mortals\' stories'),
      tile('Longest quiet stretch', num(Math.max(0, ...ws.map(w => w.held?.longestQuietTicks ?? 0))), 'ticks with no story ending, worst seed'),
      tile('Usual wait between stories', num(mean(ws.map(w => w.held?.medianGapTicks ?? 0)), 1), 'ticks, the middle gap'),
      tile('Told twice to one mortal', num(sum(ws.map(w => w.held?.toldTwice ?? 0))), 'same scene, same mortal'),
      tile('Daily-life scenes', num(sum(ws.map(w => w.held?.routine ?? 0))), 'chores that never ask the player'),
    ),
    h('div', { class: 'grid' },
      card('Stories per season', 'Stories of held mortals that ended in each season of the run.', lineChart({ series: perSeason, xLabel: 'season', xFmt: v => num(v) })),
      card('Lowest quintessence among held mortals', 'Losses wear a mortal down; below about a third a loss can end their story.', lineChart({ series: quintSeries, yMax: 1, yFmt: v => pct(v), xLabel: 'tick' })),
      card('What became of each held mortal', null, table(['Seed', 'Mortal', 'Now', 'Thread tier', { label: 'Quintessence', num: true }, { label: 'Loss wear', num: true }], mortalRows, { scroll: false })),
      card('Scenes held mortals met most', 'Times told across all worlds, and how often it was won.', barList({ rows: top.map(([id, v]) => ({ label: v.name ?? id, value: v.n, note: `${id}, won ${v.won} of ${v.n}` })) })),
    ),
  ];
}

function renderContent() {
  const c = D.content?.scenes;
  if (!c) return [h('p', { class: 'empty' }, 'The content reading is missing.')];
  const usage = sceneUsage();
  const drawable = usage.filter(r => r.drawable);
  const nW = worlds().length;
  const reaches = Object.keys(c.byReach).sort((a, b) => c.byReach[b] - c.byReach[a]);
  const scales = ['personal', 'local', 'regional', 'cosmic'].filter(x => c.byScale[x] !== undefined);
  const families = Object.entries(drawable.reduce((m, r) => { const f = (m[r.family] ??= { n: 0, fired: 0 }); f.n++; if (r.worldsFired) f.fired++; return m; }, {})).sort((a, b) => b[1].n - a[1].n);
  const firedBuckets = [0, 1, 2, 3].filter(k => k <= nW).map(k => drawable.filter(r => r.worldsFired === k).length);
  const sorted = [...drawable].sort((a, b) => b.started - a.started);
  const totalStarts = sum(sorted.map(r => r.started)) || 1;
  let acc = 0;
  const curve = sorted.map((r, i) => { acc += r.started; return [((i + 1) / sorted.length) * 100, acc / totalStarts]; });
  const half = sorted.findIndex((r, i) => curve[i][1] >= 0.5) + 1;

  const state = { q: '', show: 'never', reach: 'all' };
  const list = h('div', {});
  const draw = () => {
    let rows = usage.filter(r => (state.show === 'never' ? r.drawable && r.worldsFired === 0 : state.show === 'unheld' ? r.drawable && r.held === 0 && r.worldsFired > 0 : state.show === 'seeded' ? !r.drawable : true));
    if (state.reach !== 'all') rows = rows.filter(r => r.reach === state.reach);
    if (state.q) rows = rows.filter(r => `${r.name} ${r.id}`.toLowerCase().includes(state.q));
    rows.sort((a, b) => b.words - a.words);
    list.replaceChildren(h('p', { class: 'note' }, `${num(rows.length)} scenes, longest first.`), table(['Scene', 'Id', 'Reach', 'Scale', { label: 'Steps', num: true }, { label: 'Words', num: true }, { label: 'Times played', num: true }, { label: 'By a held mortal', num: true }, 'Loss ending'],
      rows.slice(0, 400).map(r => [r.name, h('code', {}, r.id), r.reach, r.scale, num(r.steps), num(r.words), num(r.started), num(r.held), !r.hasEnding ? 'no ending written' : r.lossOwn === r.lossPaths ? 'its own' : r.lossOwn > 0 ? 'on some paths' : 'none of its own'])));
  };
  const controls = h('div', { class: 'controls' },
    h('select', { 'aria-label': 'Which scenes', onchange: (e) => { state.show = e.target.value; draw(); } }, [['never', 'Never played'], ['unheld', 'Played, but never by a held mortal'], ['seeded', 'Only arrive as a sequel'], ['all', 'Every scene']].map(([v, l]) => h('option', { value: v }, l))),
    h('select', { 'aria-label': 'Reach', onchange: (e) => { state.reach = e.target.value; draw(); } }, h('option', { value: 'all' }, 'Every reach'), reaches.map(r => h('option', { value: r }, r))),
    h('input', { type: 'search', placeholder: 'Find a scene', 'aria-label': 'Find a scene', oninput: (e) => { state.q = e.target.value.trim().toLowerCase(); draw(); } }));
  draw();
  const census = D.content.census?.summary ?? [];
  return [
    h('h2', {}, 'What is written'),
    h('div', { class: 'tiles' },
      tile('Scenes', num(c.total), `${num(c.story)} stories, ${num(c.routine)} daily life`),
      tile('Words of scene prose', num(c.words), `${num(c.words / Math.max(1, c.total))} per scene`),
      tile('Scenes with a fork', num(c.withFork), 'a step that branches on an earlier one'),
      tile('Scenes with a written ending', num(c.withEnding), `${pct(c.withEnding / c.total)} of all scenes`),
      tile('Only arrive as a sequel', num(c.notDrawable), 'never drawn from the board'),
      tile('God cards', num(D.content.verbs?.godCards), `${num(D.content.verbs?.total)} verbs in all`),
    ),
    h('div', { class: 'grid' },
      card('Scenes by reach and scale', 'How many scenes are written for each kind of deed at each size of stage. Empty cells are stories the game cannot tell yet.', heatTable(reaches, scales, (r, sc) => c.reachScale[r]?.[sc] ?? 0)),
      card('Steps per scene', 'A one-step scene is a single roll; the stories players remembered had two or three.', columns({ values: c.stepsHist, labels: ['1', '2', '3', '4', '5', '6 or more'] })),
      card('Loss endings', 'Each path through a scene, sorted by what a loss leaves behind. Christian: a loss with no consequence is a defect.', stackedBars({ rows: [{ label: 'Scene paths', parts: { own: c.loss.own, neutral: c.loss.paths - c.loss.own - c.loss.empty - c.loss.borrowed, borrowed: c.loss.borrowed, empty: c.loss.empty } }], keys: [{ key: 'own', label: 'Its own loss ending', color: 'var(--seq-4)' }, { key: 'neutral', label: 'One ending written for both', color: 'var(--seq-2)' }, { key: 'borrowed', label: 'Borrows the win', color: 'var(--series-2)' }, { key: 'empty', label: 'Leaves nothing', color: 'var(--series-8)' }], labelWidth: 100 })),
      card('Promises kept', 'An ending that shows a held-open row, or offers a follow-up choice, and whether anything plants the sequel.', stackedBars({ rows: [{ label: 'Held-open endings', parts: { kept: c.promises.kept, unkept: c.promises.made - c.promises.kept } }, { label: 'Follow-up choices', parts: { kept: c.promises.followUpsPlanting, unkept: c.promises.followUps - c.promises.followUpsPlanting } }], keys: [{ key: 'kept', label: 'Plants a sequel', color: 'var(--seq-4)' }, { key: 'unkept', label: 'Plants nothing', color: 'var(--series-2)' }] })),
    ),
    h('h2', {}, 'What gets played'),
    h('p', { class: 'note' }, `Every scene any mortal started in ${nW} unattended worlds of up to ${D.settings?.worldTicks} ticks. A scene that never plays here can still play for a player, but one that plays in no world is probably gated shut.`),
    h('div', { class: 'grid' },
      card('In how many worlds each scene played', `Drawable scenes only (${num(drawable.length)}).`, columns({ values: firedBuckets, labels: firedBuckets.map((_, k) => (k === 0 ? 'Never' : `${k} of ${nW}`)), colors: firedBuckets.map((_, k) => (k === 0 ? 'var(--series-2)' : 'var(--series-1)')) })),
      card('How concentrated play is', `Share of all scene starts taken by the most-played scenes. Half of all play comes from ${num(half)} scenes.`, lineChart({ series: [{ name: 'Share of play', color: SERIES[0], points: curve }], yMax: 1, yFmt: v => pct(v), xFmt: v => `${num(v)}%`, xLabel: 'of scenes, most played first' })),
      card('Scene families: written and played', 'Families by id prefix. The bar is scenes written; the note on hover says how many played.', barList({ rows: families.slice(0, 18).map(([f, v]) => ({ label: f, value: v.n, note: `${v.fired} of ${v.n} played in at least one world`, color: v.fired / v.n < 0.5 ? 'var(--series-2)' : 'var(--series-1)' })) }), 'w6'),
      card('Most played scenes', 'Starts across all worlds, by every mortal.', barList({ rows: sorted.slice(0, 18).map(r => ({ label: r.name, value: r.started, note: `${r.id}, won ${r.won}, lost ${r.lost}, by a held mortal ${r.held}` })) })),
      card('Find scenes', 'Pick a list, narrow by reach, or search by name.', h('div', {}, controls, list), 'w12'),
      card('Other content, by reach and scale', 'From the content census the repo keeps (src/engine/contentCensus). A desert is a cell with too few entries; an empty cell has none.', table(['Kind', { label: 'Entries', num: true }, { label: 'Cells filled', num: true }, { label: 'Thin cells', num: true }, { label: 'Empty cells', num: true }, { label: 'Untagged', num: true }], census.map(x => [x.contentType, num(x.totalEntries), `${x.filledCells} of ${x.applicableCells}`, num(x.desertCells), num(x.emptyCells), num(x.untaggedCount)]), { scroll: false }), 'w12'),
    ),
  ];
}

function renderSystems() {
  const ws = worlds();
  const byReach = {};
  for (const w of ws) for (const [reach, o] of Object.entries(w.scenes?.outcomeByReach ?? {})) byReach[reach] = mergeCounts([byReach[reach], o]);
  const reachRows = Object.entries(byReach).filter(([k]) => k !== 'unknown').sort((a, b) => sum(Object.values(b[1])) - sum(Object.values(a[1]))).map(([k, v]) => ({ label: k, parts: v }));
  const all = mergeCounts(ws.map(w => w.scenes?.outcomes));
  const seedRows = ws.map(w => ({ label: `Seed ${w.seed}`, parts: w.scenes?.outcomes ?? {} }));
  const thresholds = new Map();
  for (const w of ws) for (const t of w.kpi?.thresholds ?? []) (thresholds.get(t.metric) ?? thresholds.set(t.metric, { t, by: [] }).get(t.metric)).by.push({ seed: w.seed, value: t.value, status: t.status });
  const series = key => ws.map((w, i) => ({ name: `Seed ${w.seed}`, color: SERIES[i], points: (w.series ?? []).map(x => [x.tick, x[key]]) }));
  const kinds = {};
  for (const w of ws) for (const [k, v] of Object.entries(w.world?.undertakingKinds ?? {})) kinds[k] = mergeCounts([kinds[k], v]);
  const kindRows = Object.entries(kinds).sort((a, b) => sum(Object.values(b[1])) - sum(Object.values(a[1]))).slice(0, 14).map(([k, v]) => ({ label: k.replace(/_/g, ' '), parts: v }));
  const statusKeys = [{ key: 'completed', label: 'Finished', color: 'var(--seq-4)' }, { key: 'active', label: 'Under way', color: 'var(--seq-2)' }, { key: 'abandoned', label: 'Abandoned', color: 'var(--series-2)' }, { key: 'failed', label: 'Failed', color: 'var(--series-8)' }];
  const extra = [...new Set(Object.values(kinds).flatMap(v => Object.keys(v)))].filter(k => !statusKeys.some(x => x.key === k)).map(k => ({ key: k, label: k, color: 'var(--neutral)' }));
  const sources = mergeCounts(ws.map(w => w.scenes?.sources));
  const ambitions = Object.entries(mergeCounts(ws.map(w => w.world?.ambitions))).filter(([k]) => k !== 'unknown').sort((a, b) => b[1] - a[1]).slice(0, 14);
  const gated = ws.flatMap(w => (w.kpi?.mostGated ?? []).map(g => ({ ...g, seed: w.seed })));
  const gatedBy = Object.entries(gated.reduce((m, g) => { (m[g.templateId] ??= { n: 0, gate: g.topGate, considered: 0 }).n++; m[g.templateId].considered += g.considered; return m; }, {})).sort((a, b) => b[1].considered - a[1].considered).slice(0, 12);
  return [
    h('h2', {}, 'How scenes turn out'),
    h('p', { class: 'note' }, `Every scene every mortal finished in ${ws.length} unattended worlds: ${num(sum(Object.values(all)))} scenes.`),
    h('div', { class: 'grid' },
      card('Outcomes by reach', 'A reach that loses far more than the others is either harder by design or starved of skilled mortals.', stackedBars({ rows: [{ label: 'All reaches', parts: all }, ...reachRows], keys: OUTCOME_KEYS, labelWidth: 100 })),
      card('Outcomes by seed', 'If seeds differ a lot here, balance depends on the world it is measured in.', stackedBars({ rows: seedRows, keys: OUTCOME_KEYS, labelWidth: 100 })),
      card('Balance limits the repo already keeps', 'From the gameplay report (src/engine/kpi), read at the end of each world.', table(['Limit', 'Should be', ...ws.map(w => ({ label: `Seed ${w.seed}` }))], [...thresholds.values()].map(({ t, by }) => [t.label ?? t.metric, `${t.direction === 'below_is_bad' ? 'at least' : 'at most'} ${num(t.threshold, 2)}`, ...ws.map((w) => { const b = by.find(x => x.seed === w.seed); return b ? status(b.status === 'green' ? 'good' : b.status === 'red' ? 'critical' : 'warning', num(b.value, 2)) : 'n/a'; })]), { scroll: false }), 'w12'),
    ),
    h('h2', {}, 'The living world'),
    h('div', { class: 'grid' },
      card('People alive', 'The world doubling its people is the main cost of a long run.', lineChart({ series: ws.map((w, i) => ({ name: `Seed ${w.seed}`, color: SERIES[i], points: (w.series ?? []).map(x => [x.tick, x.people - x.dead]) })), xLabel: 'tick' }), 'w4'),
      card('Factions', null, lineChart({ series: series('factions'), xLabel: 'tick' }), 'w4'),
      card('Scenes under way', 'Scenes open at once, across every mortal.', lineChart({ series: series('liveScenes'), xLabel: 'tick' }), 'w4'),
      card('Big works by kind', 'Undertakings mortals began, and where they stand at the end of the run.', stackedBars({ rows: kindRows, keys: [...statusKeys, ...extra], labelWidth: 170 })),
      card('What mortals want', 'Ambitions held at the end of the run, all worlds.', barList({ rows: ambitions.map(([k, v]) => ({ label: k.replace(/^ambition_/, '').replace(/_/g, ' '), value: v })) })),
      card('Essence in the pools', 'With nobody spending, this shows income alone.', lineChart({ series: series('essence'), xLabel: 'tick' }), 'w4'),
      card('Where scenes come from', 'The route that started each scene.', barList({ rows: Object.entries(sources).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v })), labelWidth: 120 }), 'w4'),
      card('Branching scenes that are considered and never chosen', 'From the eligibility funnel: the gate that most often stops each one.', table(['Scene', 'Stopped by', { label: 'Times considered', num: true }], gatedBy.map(([id, v]) => [sceneName(id), v.gate ?? 'n/a', num(v.considered)])), 'w4'),
    ),
  ];
}

function renderProgress() {
  const v = D.content?.verbs ?? {};
  const ws = worlds();
  const arms = played();
  const rungs = ['1', '2', '3', '4'];
  const tierSeries = arms.filter(a => a.arm !== 'greedy').map((a, i) => ({ name: `Seed ${a.seed}, ${ARM_NAMES[a.arm]}`, color: SERIES[i % 8], dash: a.arm === 'none' ? '5 4' : null, points: [...a.snaps.map(x => [x.tick, x.threadTier ?? 0]), [a.end.tick, a.end.threadTier ?? 0]].sort((p, q) => p[0] - q[0]) }));
  const paths = ws.flatMap(w => (w.world?.mandate?.winPaths ?? []).map(p => ({ ...p, seed: w.seed })));
  const pathIds = [...new Set(paths.map(p => p.id))];
  const reachMean = Object.entries(ws.reduce((m, w) => { for (const [k, val] of Object.entries(w.world?.reachMean ?? {})) (m[k] ??= []).push(val); return m; }, {})).map(([k, xs]) => ({ label: k, value: mean(xs) })).sort((a, b) => b.value - a.value);
  const leaders = Object.entries(mergeCounts(ws.map(w => w.world?.reachLeader))).sort((a, b) => b[1] - a[1]);
  const best = addHist(ws.map(w => w.world?.reachBestHist));
  return [
    h('h2', {}, 'Progression'),
    h('p', { class: 'note' }, 'The game has no classic tech tree. What a player climbs is four ladders: the rung of god cards, the tier of each thread, a mortal\'s skill in the eight reaches, and the ways to win the Mandate. This page shows each ladder and how far a run gets up it.'),
    h('div', { class: 'grid' },
      card('God cards on each rung', 'Cards a god can come to hold, by the rung that opens them.', columns({ values: rungs.map(r => v.cardStages?.[r] ?? 0), labels: rungs.map(r => `Rung ${r}`) }), 'w4'),
      card('How a card is come by', 'Bought when the world offers it, or given by a story beat.', barList({ rows: Object.entries(v.cardHow ?? {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: k, value: n })), labelWidth: 130 }), 'w4'),
      card('God cards by sphere', 'A sphere with few cards gives its god few ways to act.', barList({ rows: Object.entries(v.cardSpheres ?? {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: k === 'none' ? 'no sphere' : k, value: n, color: k === 'none' ? 'var(--neutral)' : undefined })), labelWidth: 100 }), 'w4'),
      card('The First\'s thread tier over a played age', 'Tier 4 opens the Apotheosis. Dashed lines are hands off.', lineChart({ series: tierSeries, yMax: 4, yFmt: v2 => num(v2, 0), xLabel: 'tick' })),
      card('Ways to win, at the end of an unattended world', 'Progress toward each way to win the Mandate with nobody playing.', pathIds.length ? table(['Way to win', ...ws.map(w => ({ label: `Seed ${w.seed}`, num: true }))], pathIds.map(id => [id, ...ws.map((w) => { const p = paths.find(x => x.seed === w.seed && x.id === id); return p ? `${num(p.current, 1)} of ${num(p.target)} (${pct(p.progress)})` : 'n/a'; })]), { scroll: false }) : h('p', { class: 'empty' }, 'No win paths in this reading.')),
      card('Best skill of each living mortal', 'Each mortal\'s highest reach, on the stored 0 to 100 scale, at the end of the run.', columns({ values: best, labels: best.map((_, i) => `${i * 10}`) }), 'w4'),
      card('Average skill by reach', 'A reach few mortals are good at will lose its scenes.', barList({ rows: reachMean, fmt: x => num(x, 1), labelWidth: 90 }), 'w4'),
      card('Mortals whose best reach is', 'How many mortals lead with each reach.', barList({ rows: leaders.map(([k, n]) => ({ label: k, value: n })), labelWidth: 90 }), 'w4'),
    ),
  ];
}

function renderDice() {
  const ws = worlds();
  const cal = mergedCalibration();
  const rolls = addHist(ws.map(w => w.rolls?.rollHist));
  const total = sum(rolls);
  const calChart = (() => {
    const W = 640, H = 310, m = { l: 46, r: 14, t: 24, b: 32 };
    const X = v => m.l + v * (W - m.l - m.r), Y = v => H - m.b - v * (H - m.t - m.b);
    const g = s('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img' });
    for (let i = 0; i <= 4; i++) { const v = i / 4; g.append(s('line', { class: i ? 'gridline' : 'axis', x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }), s('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, pct(v)), s('text', { x: X(v), y: H - m.b + 15, 'text-anchor': 'middle' }, pct(v))); }
    g.append(s('line', { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), stroke: 'var(--text-secondary)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
    g.append(s('text', { x: W - m.r, y: H - 2, 'text-anchor': 'end' }, 'chance the engine gave'), s('text', { x: 4, y: 9 }, 'share actually won'));
    const maxN = Math.max(...cal.map(b => b.n), 1);
    for (const b of cal) {
      if (!b.n) continue;
      const off = Math.abs(b.happened - b.said) >= CALIBRATION_OFF && b.n >= CALIBRATION_MIN_ROLLS;
      const dot = s('circle', { cx: X(b.said), cy: Y(b.happened), r: 4 + 8 * Math.sqrt(b.n / maxN), fill: off ? 'var(--series-2)' : 'var(--series-1)', stroke: 'var(--surface-1)', 'stroke-width': 2 });
      tipOn(dot, `<b>Chance ${pct(b.from)} to ${pct(b.from + 0.1)}</b><br>Said ${pct(b.said, 1)}<br>Happened ${pct(b.happened, 1)}<br>${num(b.n)} rolls`);
      g.append(dot);
    }
    return h('div', {}, legend([{ label: 'On the line: the odds are honest', color: 'var(--series-1)' }, { label: `Off by ${pct(CALIBRATION_OFF)} or more`, color: 'var(--series-2)' }]), g);
  })();
  const spread = (label, get, fmt) => [label, ...ws.map(w => fmt(get(w))), (() => { const xs = ws.map(get).filter(Number.isFinite); return xs.length > 1 ? fmt(Math.max(...xs) - Math.min(...xs)) : 'n/a'; })()];
  const lossShare = w => { const o = w.scenes?.outcomes ?? {}; const t = sum(Object.values(o)); return t ? ((o.failure ?? 0) + (o.critical_failure ?? 0)) / t : NaN; };
  return [
    h('h2', {}, 'Dice and chance'),
    h('p', { class: 'note' }, `Every roll the engine resolved in ${ws.length} worlds: ${num(sum(ws.map(w => w.rolls?.resolutions ?? 0)))} rolls. Three questions: are the odds the game states the odds that happen, are the dice flat, and does a seed replay.`),
    h('div', { class: 'tiles' },
      tile('Same seed, same world', D.repeat ? (D.repeat.same ? status('good', 'Yes') : status('critical', 'No')) : 'n/a', D.repeat ? `seed ${D.repeat.seed}, ${D.repeat.ticks} ticks, run twice` : ''),
      tile('Average roll', total ? num(mean(ws.map(w => w.rolls?.rollMean ?? 0)), 1) : 'n/a', 'a flat d100 averages 50.5'),
      tile('Dice evenness', num(Math.max(0, ...ws.map(w => w.rolls?.rollChi2 ?? 0)), 1), `worst seed; above ${ROLL_CHI2_LIMIT} is uneven`),
      tile('Rolls lifted by the floor', total ? pct(sum(ws.map(w => w.rolls?.probabilityFloorHits ?? 0)) / Math.max(1, sum(ws.map(w => w.rolls?.resolutions ?? 0))), 1) : 'n/a', 'hopeless odds raised to the minimum'),
    ),
    h('div', { class: 'grid' },
      card('Odds given and odds that happened', 'Each dot is a band of forecast chance; its size is how many rolls fell in it. A dot above the line wins more often than the game says.', calChart),
      card('Where the rolls landed', 'Rolls of the d100 in ten equal bands. The dashed line is a perfectly flat die.', columns({ values: rolls, labels: rolls.map((_, i) => `${i * 10 + 1}-${i * 10 + 10}`), expected: total / Math.max(1, rolls.length) })),
      card('How hard the world is for its people', 'The chance of success on every roll taken. A pile at the right edge means most rolls are near-certain.', columns({ values: addHist(ws.map(w => w.rolls?.probabilityHist)), labels: [...Array(10)].map((_, i) => `${i * 10}%`) })),
      card('Skill against difficulty', 'The mortal\'s skill and the step\'s difficulty on each roll, both from 0 to 1.', h('div', {}, legend([{ label: 'Skill brought', color: SERIES[0] }, { label: 'Difficulty faced', color: SERIES[1] }]), columns({ values: addHist(ws.map(w => w.rolls?.capabilityHist)), labels: [...Array(10)].map((_, i) => `${(i / 10).toFixed(1)}`), height: 130 }), columns({ values: addHist(ws.map(w => w.rolls?.difficultyHist)), labels: [...Array(10)].map((_, i) => `${(i / 10).toFixed(1)}`), color: SERIES[1], height: 130 }))),
      card('How much the seed changes the game', 'The same numbers per seed, and the gap between the highest and lowest. A large gap means one seed cannot stand for the game.', table(['Measure', ...ws.map(w => ({ label: `Seed ${w.seed}`, num: true })), { label: 'Gap', num: true }], [
        spread('Scenes finished', w => w.scenes?.resolved ?? NaN, x => num(x)),
        spread('Share of scenes lost', lossShare, x => pct(x, 1)),
        spread('Different scenes played', w => Object.keys(w.scenes?.templates ?? {}).length, x => num(x)),
        spread('Stories of held mortals', w => w.held?.stories?.length ?? NaN, x => num(x)),
        spread('People at the end', w => w.world?.living ?? NaN, x => num(x)),
        spread('Ticks until the age ended', w => w.ranTo, x => num(x)),
        spread('Mandate reached', w => w.world?.mandate?.progress ?? NaN, x => pct(x, 1)),
      ], { scroll: false }), 'w12'),
    ),
  ];
}

function renderSpeed() {
  const ws = worlds();
  const r = D.repeat;
  const win = key => ws.map((w, i) => ({ name: `Seed ${w.seed}`, color: SERIES[i], points: (w.perf?.windows ?? []).map(x => [x.tick, x[key]]) }));
  const phases = (r?.phases ?? ws[0]?.perf?.phases ?? []).slice(0, 14);
  const longest = ws.reduce((a, w) => ((w.perf?.windows?.length ?? 0) > (a?.perf?.windows?.length ?? 0) ? w : a), null);
  const topNames = (longest?.perf?.phases ?? []).slice(0, 6).map(p => p.phase);
  const phaseSeries = topNames.map((name, i) => ({ name: name.replace(/_/g, ' '), color: SERIES[i], points: (longest?.perf?.windows ?? []).map(x => [x.tick, x.phases?.[name] ?? 0]) }));
  const perPerson = ws.map((w, i) => ({ name: `Seed ${w.seed}`, color: SERIES[i], points: (w.perf?.windows ?? []).map(x => [x.tick, x.agents ? (x.avgMs / x.agents) * 1000 : 0]) }));
  const b = D.build;
  const kb = v => `${num(v / 1024)} KB`;
  return [
    h('h2', {}, 'Speed'),
    h('p', { class: 'note' }, `Measured headless in the engine on ${D.machine?.cores} cores (${D.machine?.ci ? 'the nightly runner' : 'a development machine'}), so compare a number with its own history and not with a player's computer. The game runs a tick on the main thread: one tick over about 16 ms is a dropped frame, and over 100 ms is a visible hitch.`),
    h('div', { class: 'tiles' },
      tile('One tick, start of a run', r ? h('span', {}, num(mean(r.avgMs)), h('small', {}, 'ms')) : 'n/a', r ? `seed ${r.seed}, first ${r.ticks} ticks, tracing off` : '', spark(histTrend('tickMs'), 'var(--series-2)')),
      tile('Slow ticks', r ? h('span', {}, num(mean(r.p95Ms)), h('small', {}, 'ms')) : 'n/a', '95 in 100 ticks are faster than this', spark(histTrend('tickP95Ms'), 'var(--series-2)')),
      tile('Worst tick', r ? h('span', {}, num(Math.max(...r.maxMs)), h('small', {}, 'ms')) : 'n/a', 'the longest single tick'),
      tile('Building the world', r ? h('span', {}, num(mean(r.worldgenMs) / 1000, 1), h('small', {}, 's')) : 'n/a', 'before the first tick'),
      tile('Memory at the end', ws.length ? h('span', {}, num(Math.max(...ws.map(w => w.series?.at(-1)?.heapMb ?? 0))), h('small', {}, 'MB')) : 'n/a', 'engine heap, worst seed'),
      tile('Script the browser loads', b ? h('span', {}, num(b.kinds.script.gzip / 1024), h('small', {}, 'KB zipped')) : 'n/a', b ? `${num(b.kinds.script.bytes / 1048576, 1)} MB unzipped` : 'build not measured', spark(histTrend('scriptGzipKb'), 'var(--series-2)')),
    ),
    h('div', { class: 'grid' },
      card('Tick cost over a run', 'Average milliseconds per tick in windows of 50 ticks, tracing on. A rising line is a long game getting slower.', lineChart({ series: win('avgMs'), yFmt: v => `${num(v)} ms`, xLabel: 'tick' })),
      card('Slow ticks over a run', 'The tick that 95 in 100 are faster than, per window. This is the hitch a player feels.', lineChart({ series: win('p95Ms'), yFmt: v => `${num(v)} ms`, xLabel: 'tick' })),
      card('Cost per person', 'Microseconds of tick per living person. Flat means cost follows population; rising means something grows faster than the world.', lineChart({ series: perPerson, yFmt: v => `${num(v)} µs`, xLabel: 'tick' })),
      card(`Where a tick goes over the run, seed ${longest?.seed ?? ''}`, 'The six most costly phases, average milliseconds per tick in each window.', lineChart({ series: phaseSeries, yFmt: v => `${num(v)} ms`, xLabel: 'tick' })),
      card('Where a tick goes', `Average milliseconds per tick by phase${r ? `, seed ${r.seed}, tracing off` : ''}.`, barList({ rows: phases.map(p => ({ label: p.phase.replace(/_/g, ' '), value: p.avgMs, note: `worst single tick ${num(p.maxMs)} ms` })), fmt: v => `${num(v, 1)} ms` })),
      card('What the browser downloads', b ? `The built game is ${num(b.totalBytes / 1048576)} MB in all; the build took ${b.seconds} s.` : 'The build was not measured in this reading.', b ? h('div', {}, barList({ rows: [{ label: 'Pictures', value: b.kinds.picture.bytes }, { label: 'Sound', value: b.kinds.sound.bytes }, { label: 'Script', value: b.kinds.script.bytes }, { label: 'Styles', value: b.kinds.style.bytes }, { label: 'Other', value: b.kinds.other.bytes }], fmt: v => `${num(v / 1048576, 1)} MB`, labelWidth: 90 }), h('p', { class: 'note' }, 'Largest scripts, zipped:'), barList({ rows: b.scripts.slice(0, 8).map(x => ({ label: x.file, value: x.gzip })), fmt: kb, color: 'var(--series-2)' })) : null),
    ),
  ];
}

function renderTech() {
  const r = D.repo;
  if (!r) return [h('p', { class: 'empty' }, 'The repository reading is missing.')];
  const ci = D.ci;
  const days = Object.entries(r.commits?.perDay ?? {}).sort((a, b) => a[0].localeCompare(b[0]));
  const ws = worlds();
  const warnings = Object.entries(ws.flatMap(w => w.traces?.warningSamples ?? []).reduce((m, x) => { m[x.text] = (m[x.text] ?? 0) + x.n; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const ciRow = (name, c) => (c ? [name, `${c.passed} of ${c.runs}`, c.medianMinutes ? `${num(c.medianMinutes, 1)} min` : 'n/a', h('span', {}, c.last.map(x => h('a', { href: x.url, title: `${x.branch} ${x.at}`, style: 'margin-right:4px;text-decoration:none' }, status(x.ok ? 'good' : 'critical', ''))))] : [name, 'n/a', 'n/a', '']);
  return [
    h('h2', {}, 'Code health'),
    h('div', { class: 'tiles' },
      tile('Game code', h('span', {}, num(sum(r.areas.map(a => a.lines)) / 1000), h('small', {}, 'k lines')), `${num(sum(r.areas.map(a => a.files)))} files`, spark(histTrend('codeLines'))),
      tile('Test files', num(sum(r.areas.map(a => a.testFiles))), `${num(sum(r.areas.map(a => a.testLines)) / 1000)}k lines of tests`, spark(histTrend('testFiles'))),
      tile('Type errors tolerated', num(r.debt.typeErrorsTolerated), `in ${num(r.debt.typeErrorFiles)} files`, spark(histTrend('typeErrors'), 'var(--series-2)')),
      tile('Code words leaking to players', num(r.debt.wordLeaks), 'the word-pair baseline'),
      tile('Checks passing', ci?.checks?.runs ? pct(ci.checks.passed / ci.checks.runs) : 'n/a', ci?.checks ? `last ${ci.checks.runs} runs, ${num(ci.checks.medianMinutes, 1)} min each` : '', spark(histTrend('ciPassShare'))),
      tile('Merges this week', num(r.commits.last7), `${num(r.commits.last30)} commits in 30 days`),
      tile('Engine warnings', ws.length ? num(mean(ws.map(w => (w.traces?.engineWarnings ?? 0) / Math.max(1, w.ranTo) * 100)), 1) : 'n/a', 'per 100 ticks', spark(histTrend('engineWarnings'), 'var(--series-2)')),
      tile('Commands in package.json', num(r.npmScripts), 'NEXT.md asks to trim these'),
    ),
    h('div', { class: 'grid' },
      card('Where the code is', 'Lines of code and lines of tests by area.', stackedBars({ rows: r.areas.filter(a => a.lines + a.testLines > 0).map(a => ({ label: a.name, parts: { code: a.lines, tests: a.testLines } })), keys: [{ key: 'code', label: 'Code', color: SERIES[0] }, { key: 'tests', label: 'Tests', color: SERIES[2] }] })),
      card('Commits per day, last 30 days', null, columns({ values: days.map(d => d[1]), labels: days.map((d, i) => (i % 5 === 0 ? d[0].slice(5) : '')) })),
      card('Largest files', 'A file this long is hard for anyone, person or agent, to change safely.', barList({ rows: r.largest.map(f => ({ label: f.file.split('/').pop(), value: f.lines, note: f.file })), fmt: v => `${num(v)} lines` })),
      card('Automatic checks', 'The last runs on GitHub; each dot opens its run.', table(['Check', 'Passed', 'Usual time', 'Latest first'], [ciRow('Tests, types and build (every pull request)', ci?.checks), ciRow('Heavy simulation tests (nightly)', ci?.heavy)], { scroll: false })),
      card('Interface debt the ratchets hold', 'Each row only lets its count fall.', table(['Kind', { label: 'Count', num: true }], [...Object.entries(r.debt.uiDebt ?? {}).map(([k, v]) => [k, num(v)]), ['Scene chips with no anchor', num(r.debt.chipAnchors)], ['TODO and FIXME notes', num(r.todo)]], { scroll: false })),
      card('Most frequent engine warnings', 'Numbers in a message are replaced by # so the same warning counts once.', warnings.length ? table(['Warning', { label: 'Times', num: true }], warnings.map(([t, n]) => [t, num(n)])) : h('p', { class: 'empty' }, 'No engine warnings in this reading.')),
    ),
  ];
}

function renderAbout() {
  const t = D.timings ?? {};
  const item = (title, text) => h('li', {}, h('b', {}, title), ' ', text);
  return [
    h('h2', {}, 'What these dashboards cannot see yet'),
    h('p', { class: 'note' }, 'Every number here comes from the engine run headless or from the files in the repository. That leaves these out, in the order they would help most.'),
    h('div', { class: 'grid' },
      card('Missing, most useful first', null, h('ul', { class: 'plain' },
        item('What real players do.', 'Nothing records a person playing at threadbearer.co: where they stop, which card they pick, whether they finish an age. Everything here is a bot. The Real players tab is reserved for it; collecting waits by decision.'),
        item('What is on the screen.', 'Screens per season, words the player is asked to read, panels open at once, time a "Needs you" row waits. The agent players complain about these and no number tracks them.'),
        item('Frame rate on a real graphics card.', 'Tick cost is measured; drawing the map is not. A headless browser draws in software, so this needs a real machine.'),
        item('Prose quality.', 'Repeated sentences, machine-made lines and names off tone are found by reading. npm run eval:prose and the play transcript checks exist and are not shown here.'),
        item('Card play.', 'Which god cards are offered, bought and played, and which never are. The played ages count cards but not which ones.'),
      ), 'w8'),
      card('Where the numbers come from', null, h('div', {},
        h('p', { class: 'note' }, `Reading made ${new Date(D.generatedAt).toLocaleString('en-GB')} from commit `, h('a', { href: `${REPO_URL}/commit/${D.commit}` }, D.commit?.slice(0, 9)), ` ("${D.commitTitle}").`),
        h('ul', { class: 'plain' },
          item('Worlds:', `seeds ${D.settings?.seeds?.join(', ')}, up to ${D.settings?.worldTicks} ticks each, three held mortals, nobody playing.`),
          item('Played ages:', `the same seeds, three ways of playing, up to ${D.settings?.playedTicks} ticks (npm run census:agency).`),
          item('Speed:', `seed ${D.repeat?.seed}, ${D.settings?.repeatTicks} ticks, run twice with tracing off.`),
          item('Content:', 'a read of the scene tables, no world run.'),
          item('First ten minutes:', 'one browser run from the front door (npm run play:run), laid on a felt clock.'),
          item('Agent players:', 'written by hand after each round into scripts/agent-player/rounds.json.'),
          item('Refreshed:', 'every night and after each merge to main, by the Dashboards workflow. By hand: npm run dashboard:collect.'),
        ),
        h('p', { class: 'note' }, `Time each part took: ${Object.entries(t).map(([k, v]) => `${k} ${v} s`).join(', ')}.`),
        (D.problems ?? []).length ? h('p', { class: 'note' }, `Parts that failed: ${(D.problems ?? []).map(p => p.part).join(', ')}.`) : null,
      ), 'w4'),
    ),
  ];
}

// ─── Shell ────────────────────────────────────────────────────────
const page = document.getElementById('page');
const tabs = document.getElementById('tabs');
function go(id) {
  const tab = TABS.find(t => t.id === id) ?? TABS[0];
  history.replaceState(null, '', `${location.pathname}${location.search}#${tab.id}`);
  for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.id === tab.id));
  hideTip();
  let body;
  try { body = tab.render(); } catch (e) { body = [h('p', { class: 'empty' }, `This dashboard could not be drawn from the reading: ${e.message}`)]; console.error(e); }
  page.replaceChildren(...body);
  window.scrollTo(0, 0);
}

async function load() {
  const base = new URLSearchParams(location.search).get('data') ?? DATA_BRANCH_URL;
  const get = async (name) => { const r = await fetch(`${base}${name}?t=${Math.floor(Date.now() / 300000)}`, { cache: 'no-store' }); if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json(); };
  try {
    D = await get('latest.json');
  } catch (e) {
    document.getElementById('stamp').textContent = 'No reading could be loaded.';
    page.replaceChildren(h('p', { class: 'empty' }, `The dashboards read their numbers from the dashboard-data branch, and it did not answer (${e.message}). The Dashboards workflow writes it after each merge to main; run it by hand from `, h('a', { href: `${REPO_URL}/actions/workflows/dashboards.yml` }, 'its page on GitHub'), '.'));
    return;
  }
  try { HIST = await get('history.json'); } catch { HIST = []; }
  const age = (Date.now() - new Date(D.generatedAt).getTime()) / 3600000;
  document.getElementById('stamp').replaceChildren(
    `Read ${age < 1 ? 'under an hour' : age < 48 ? `${Math.round(age)} hours` : `${Math.round(age / 24)} days`} ago from `,
    h('a', { href: `${REPO_URL}/commit/${D.commit}` }, D.commit?.slice(0, 9)), ` · ${D.commitTitle ?? ''}`,
    D.quick ? ' · a quick trial reading, not the full one' : '');
  const n = findings().filter(f => f.level === 'critical' || f.level === 'serious' || f.level === 'warning').length;
  tabs.replaceChildren(...TABS.map(t => h('button', { role: 'tab', 'data-id': t.id, 'aria-selected': 'false', onclick: () => go(t.id) }, t.label, t.id === 'overview' && n ? h('span', { class: 'count' }, n) : null)));
  go(location.hash.slice(1) || 'overview');
}
load();
})();
