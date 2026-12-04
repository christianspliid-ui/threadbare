/**
 * LandmarkMarks.ts: the painted marks of the named places a player browses on the map.
 *
 * A city, a keep, a ruin or a wonder is drawn the way an atlas draws it: a small picture
 * seen from the side, with lit windows where people live and cold stone where nobody does.
 * The marks are painted once per kind and variant onto a canvas and reused; nothing here
 * runs per frame or per tick.
 *
 * Tunable: every size, colour and count is in LANDMARK_CONSTANTS or LANDMARK_SPECS.
 * Deterministic: a place's variant comes from its name, and each variant from a seeded stream.
 * Fail-soft: no 2D context (tests) gives no canvas, and the caller keeps the carved icon.
 */

// ── Kinds ─────────────────────────────────────────────────────────────────────

export type LandmarkKind =
  | 'capital' | 'city' | 'town' | 'hamlet' | 'camp'
  | 'castle' | 'fort' | 'tower'
  | 'temple' | 'shrine'
  | 'ruined_city' | 'ruins' | 'ruined_tower' | 'ruined_village'
  | 'monument' | 'standing_stones' | 'wonder';

/** Which painted mark a location type takes. A type not listed keeps its carved icon. */
export const LANDMARK_KIND_BY_TYPE: Readonly<Record<string, LandmarkKind>> = {
  capital: 'capital',
  city: 'city',
  town: 'town',
  hamlet: 'hamlet',
  camp: 'camp',
  castle: 'castle',
  fort: 'fort',
  tower: 'tower',
  temple: 'temple',
  shrine: 'shrine',
  ruined_city: 'ruined_city',
  ruins: 'ruins',
  ruined_tower: 'ruined_tower',
  ruined_village: 'ruined_village',
  monument: 'monument',
  standing_stones: 'standing_stones',
  place_of_power: 'wonder',
  convergence: 'wonder',
  ley_nexus: 'wonder',
};

export interface LandmarkSpec {
  /** Width of the mark in hex widths (a hex is 2 × HEX_SIZE wide). */
  span: number;
  /** Drawn from far away too (the zoom where you see whole regions). */
  far: boolean;
}

/** Size and reach of each mark. */
export const LANDMARK_SPECS: Readonly<Record<LandmarkKind, LandmarkSpec>> = {
  capital:         { span: 1.15, far: true },
  city:            { span: 1.0,  far: true },
  town:            { span: 0.8,  far: true },
  castle:          { span: 0.75, far: true },
  fort:            { span: 0.7,  far: true },
  temple:          { span: 0.7,  far: true },
  ruined_city:     { span: 0.9,  far: true },
  wonder:          { span: 0.75, far: true },
  hamlet:          { span: 0.5,  far: false },
  camp:            { span: 0.45, far: false },
  tower:           { span: 0.45, far: false },
  shrine:          { span: 0.42, far: false },
  ruins:           { span: 0.48, far: false },
  ruined_tower:    { span: 0.45, far: false },
  ruined_village:  { span: 0.5,  far: false },
  monument:        { span: 0.42, far: false },
  standing_stones: { span: 0.5,  far: false },
};

export const LANDMARK_CONSTANTS = {
  /** Canvas side in pixels. Marks are drawn in a 100-unit box scaled to this. */
  CANVAS_SIZE: 384,
  /** How many different drawings each kind has; a place picks one by its name. */
  VARIANTS: 3,
  /** Where the ground line sits in the 100-unit box (0 = top). */
  GROUND_Y: 80,
  /** The sprite's anchor: the share of the canvas height below the ground line. */
  ANCHOR_Y: 0.2,
  /** Outline width in box units. */
  INK_WIDTH: 1.5,
  INK: '#15100b',
  STONE_LIGHT: '#c2b294',
  STONE_SHADE: '#877860',
  PLASTER_LIGHT: '#cdbf9f',
  PLASTER_SHADE: '#93856a',
  TIMBER_LIGHT: '#8a6a45',
  TIMBER_SHADE: '#5c452c',
  ROOF_TILE: '#a04b31',
  ROOF_TILE_SHADE: '#6f3222',
  ROOF_SLATE: '#56647a',
  ROOF_SLATE_SHADE: '#38445a',
  ROOF_THATCH: '#9a8448',
  ROOF_THATCH_SHADE: '#6b5a30',
  CANVAS_CLOTH: '#b9a57c',
  CANVAS_CLOTH_SHADE: '#7d6d4f',
  RUIN_LIGHT: '#9a9c94',
  RUIN_SHADE: '#62655f',
  MOSS: '#55663f',
  WINDOW: '#ffd884',
  /** Lamp light pooled on the ground under a lived-in place. */
  LAMP_GLOW: 'rgba(255, 176, 84, 0.42)',
  /** The light of a wonder. */
  ARCANE: '#c7b6ff',
  ARCANE_GLOW: 'rgba(170, 140, 255, 0.5)',
  /** Contact shadow under every mark. */
  SHADOW: 'rgba(8, 6, 4, 0.5)',
  /** A capital's pennant, as a share of the mark's size, and where its pole top sits. */
  PENNANT_SIZE: 0.2,
  PENNANT_POLE_TOP: { x: 0.5, y: 0.085 },

  /** Zoom (d3 scale) at and above which a far-drawn mark is its painted size. */
  FAR_BOOST_FULL_ZOOM: 5,
  /** How fast a far-drawn mark grows as the map zooms out (0 = never, 1 = keeps its screen size). */
  FAR_BOOST_EXPONENT: 0.5,
  /** The most a far-drawn mark grows. */
  FAR_BOOST_MAX: 1.7,
} as const;

const C = LANDMARK_CONSTANTS;

/**
 * How much bigger than painted a far-drawn mark is at zoom `k`, so a capital is still a
 * picture and not a speck when the whole region is in view.
 */
export function farLandmarkBoost(k: number): number {
  if (!(k > 0) || k >= C.FAR_BOOST_FULL_ZOOM) return 1;
  return Math.min(C.FAR_BOOST_MAX, Math.pow(C.FAR_BOOST_FULL_ZOOM / k, C.FAR_BOOST_EXPONENT));
}

/** The painted mark for a location type, or null when it keeps its carved icon. */
export function landmarkKindFor(locationType: string): LandmarkKind | null {
  return Object.prototype.hasOwnProperty.call(LANDMARK_KIND_BY_TYPE, locationType)
    ? LANDMARK_KIND_BY_TYPE[locationType]
    : null;
}

/** FNV-1a over a string. */
function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Which of a kind's drawings a place takes: stable for a name. */
export function landmarkVariant(name: string): number {
  return hashString(name) % C.VARIANTS;
}

/** A small seeded stream (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Drawing pieces (all in the 100-unit box) ──────────────────────────────────

type Ctx = CanvasRenderingContext2D;
type Roof = 'tile' | 'slate' | 'thatch';
type Wall = 'stone' | 'plaster' | 'timber' | 'ruin';

const WALLS: Record<Wall, [string, string]> = {
  stone: [C.STONE_LIGHT, C.STONE_SHADE],
  plaster: [C.PLASTER_LIGHT, C.PLASTER_SHADE],
  timber: [C.TIMBER_LIGHT, C.TIMBER_SHADE],
  ruin: [C.RUIN_LIGHT, C.RUIN_SHADE],
};
const ROOFS: Record<Roof, [string, string]> = {
  tile: [C.ROOF_TILE, C.ROOF_TILE_SHADE],
  slate: [C.ROOF_SLATE, C.ROOF_SLATE_SHADE],
  thatch: [C.ROOF_THATCH, C.ROOF_THATCH_SHADE],
};

function ink(ctx: Ctx, width: number = C.INK_WIDTH): void {
  ctx.strokeStyle = C.INK;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function poly(ctx: Ctx, pts: Array<[number, number]>, fill: string, stroke = true): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ink(ctx); ctx.stroke(); }
}

/** A wall face, lit from the left: the right third is in shade. */
function face(ctx: Ctx, x: number, y: number, w: number, h: number, wall: Wall): void {
  const [light, shade] = WALLS[wall];
  ctx.fillStyle = light;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = shade;
  ctx.fillRect(x + w * 0.64, y, w * 0.36, h);
  ink(ctx);
  ctx.strokeRect(x, y, w, h);
}

function glowDisc(ctx: Ctx, x: number, y: number, rx: number, ry: number, colour: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function litWindow(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  glowDisc(ctx, x + w / 2, y + h / 2, w * 2.4, w * 2.4, 'rgba(255, 190, 100, 0.55)');
  ctx.fillStyle = C.WINDOW;
  ctx.fillRect(x, y, w, h);
}

function darkWindow(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = C.INK;
  ctx.fillRect(x, y, w, h);
}

/** A gabled house standing on `base`, `x` at its left edge. */
function house(ctx: Ctx, x: number, base: number, w: number, h: number, roof: Roof, wall: Wall, lit = true): void {
  const roofH = w * 0.55;
  face(ctx, x, base - h, w, h, wall);
  const [light, shade] = ROOFS[roof];
  const o = w * 0.12;
  poly(ctx, [[x - o, base - h], [x + w / 2, base - h - roofH], [x + w + o, base - h]], light);
  poly(ctx, [[x + w / 2, base - h - roofH], [x + w + o, base - h], [x + w * 0.62, base - h]], shade, false);
  ink(ctx);
  ctx.beginPath();
  ctx.moveTo(x - o, base - h); ctx.lineTo(x + w / 2, base - h - roofH); ctx.lineTo(x + w + o, base - h);
  ctx.stroke();
  const ww = Math.max(1.6, w * 0.2);
  if (lit) litWindow(ctx, x + w * 0.24, base - h * 0.68, ww, ww * 1.2);
  else darkWindow(ctx, x + w * 0.24, base - h * 0.68, ww, ww * 1.2);
}

/** A battlement: teeth along the top of a wall or tower. */
function crenels(ctx: Ctx, x: number, top: number, w: number, tooth: number, wall: Wall): void {
  const [light] = WALLS[wall];
  const count = Math.max(2, Math.round(w / (tooth * 2)));
  const step = w / (count * 2 - 1);
  for (let i = 0; i < count; i++) {
    const tx = x + i * step * 2;
    ctx.fillStyle = light;
    ctx.fillRect(tx, top - tooth, step, tooth);
    ink(ctx, C.INK_WIDTH * 0.8);
    ctx.strokeRect(tx, top - tooth, step, tooth);
  }
}

/** A tower. `cap` is its top: battlements, a cone roof, or broken stone. */
function tower(
  ctx: Ctx, x: number, base: number, w: number, h: number,
  cap: 'crenel' | 'cone' | 'broken', wall: Wall, roof: Roof = 'slate', lit = true,
): void {
  if (cap === 'broken') {
    const [light, shade] = WALLS[wall];
    const top = base - h;
    poly(ctx, [
      [x, base], [x, top + h * 0.12], [x + w * 0.22, top], [x + w * 0.42, top + h * 0.2],
      [x + w * 0.62, top + h * 0.08], [x + w, top + h * 0.34], [x + w, base],
    ], light);
    poly(ctx, [[x + w * 0.62, top + h * 0.08], [x + w, top + h * 0.34], [x + w, base], [x + w * 0.64, base]], shade, false);
    ink(ctx);
    ctx.beginPath();
    ctx.moveTo(x + w, top + h * 0.34); ctx.lineTo(x + w, base);
    ctx.stroke();
    darkWindow(ctx, x + w * 0.36, top + h * 0.42, w * 0.2, h * 0.14);
    return;
  }
  face(ctx, x, base - h, w, h, wall);
  if (cap === 'crenel') {
    face(ctx, x - w * 0.1, base - h - w * 0.2, w * 1.2, w * 0.22, wall);
    crenels(ctx, x - w * 0.1, base - h - w * 0.2, w * 1.2, w * 0.18, wall);
  } else {
    const [light, shade] = ROOFS[roof];
    const rh = w * 1.15;
    poly(ctx, [[x - w * 0.16, base - h], [x + w / 2, base - h - rh], [x + w * 1.16, base - h]], light);
    poly(ctx, [[x + w / 2, base - h - rh], [x + w * 1.16, base - h], [x + w * 0.62, base - h]], shade, false);
    ink(ctx);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.16, base - h); ctx.lineTo(x + w / 2, base - h - rh); ctx.lineTo(x + w * 1.16, base - h);
    ctx.stroke();
  }
  const ww = Math.max(1.4, w * 0.24);
  if (lit) litWindow(ctx, x + w * 0.3, base - h * 0.72, ww, ww * 1.6);
  else darkWindow(ctx, x + w * 0.3, base - h * 0.72, ww, ww * 1.6);
}

/** A curtain wall with battlements and, when asked, a gate. */
function curtain(ctx: Ctx, x: number, base: number, w: number, h: number, wall: Wall, gate: boolean): void {
  face(ctx, x, base - h, w, h, wall);
  crenels(ctx, x, base - h, w, h * 0.22, wall);
  if (!gate) return;
  const gw = Math.min(w * 0.16, h * 0.62);
  const gx = x + w / 2 - gw / 2;
  ctx.beginPath();
  ctx.moveTo(gx, base);
  ctx.lineTo(gx, base - h * 0.42);
  ctx.arc(gx + gw / 2, base - h * 0.42, gw / 2, Math.PI, 0);
  ctx.lineTo(gx + gw, base);
  ctx.closePath();
  ctx.fillStyle = C.INK;
  ctx.fill();
  glowDisc(ctx, gx + gw / 2, base - h * 0.2, gw * 0.9, gw * 0.9, 'rgba(255, 190, 100, 0.6)');
}

function contactShadow(ctx: Ctx, cx: number, halfWidth: number): void {
  glowDisc(ctx, cx, C.GROUND_Y + 1.5, halfWidth, halfWidth * 0.2, C.SHADOW);
}

function lampPool(ctx: Ctx, cx: number, halfWidth: number): void {
  glowDisc(ctx, cx, C.GROUND_Y - 4, halfWidth, halfWidth * 0.5, C.LAMP_GLOW);
}

/** A standing stone, leaning a little. */
function menhir(ctx: Ctx, x: number, base: number, w: number, h: number, lean: number): void {
  poly(ctx, [
    [x, base], [x + lean + w * 0.12, base - h * 0.86], [x + lean + w * 0.5, base - h],
    [x + lean + w * 0.9, base - h * 0.8], [x + w, base],
  ], C.RUIN_LIGHT);
  poly(ctx, [[x + lean + w * 0.5, base - h], [x + lean + w * 0.9, base - h * 0.8], [x + w, base], [x + w * 0.6, base]], C.RUIN_SHADE, false);
  ink(ctx);
  ctx.beginPath();
  ctx.moveTo(x + lean + w * 0.5, base - h); ctx.lineTo(x + lean + w * 0.9, base - h * 0.8); ctx.lineTo(x + w, base);
  ctx.stroke();
}

function moss(ctx: Ctx, x: number, y: number, w: number): void {
  ctx.fillStyle = C.MOSS;
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A row of houses of mixed size, back to front, between x0 and x1. */
function houseRow(
  ctx: Ctx, rnd: () => number, x0: number, x1: number, base: number,
  count: number, size: number, roofs: Roof[], wall: Wall, lit = true,
): void {
  const step = (x1 - x0) / count;
  for (let i = 0; i < count; i++) {
    const w = size * (0.82 + rnd() * 0.4);
    const h = size * (0.7 + rnd() * 0.45);
    const x = x0 + i * step + (step - w) * rnd();
    house(ctx, x, base, w, h, roofs[Math.floor(rnd() * roofs.length)], wall, lit ? rnd() > 0.15 : false);
  }
}

// ── The marks ─────────────────────────────────────────────────────────────────

const PAINTERS: Record<LandmarkKind, (ctx: Ctx, rnd: () => number) => void> = {
  capital(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 50);
    contactShadow(ctx, 50, 46);
    // The high town behind the walls, then the keep above it.
    houseRow(ctx, rnd, 20, 80, g - 20, 5, 11, ['tile', 'slate'], 'plaster');
    tower(ctx, 26, g - 14, 8, 30 + rnd() * 6, 'cone', 'stone', 'slate');
    tower(ctx, 67, g - 14, 7, 24 + rnd() * 8, 'cone', 'stone', 'tile');
    face(ctx, 41, g - 50, 18, 36, 'stone');
    crenels(ctx, 41, g - 50, 18, 3, 'stone');
    litWindow(ctx, 45, g - 42, 2.6, 4.4);
    litWindow(ctx, 52.5, g - 42, 2.6, 4.4);
    tower(ctx, 46, g - 50, 8, 9, 'cone', 'stone', 'tile', false);
    // The pennant pole; the pennant itself is a separate sprite in the realm's ink.
    ink(ctx, 1.1);
    ctx.beginPath(); ctx.moveTo(50, g - 68); ctx.lineTo(50, g - 72); ctx.stroke();
    houseRow(ctx, rnd, 14, 86, g - 9, 6, 10, ['tile', 'tile', 'slate'], 'plaster');
    // The curtain wall with its gate and corner towers.
    curtain(ctx, 12, g, 76, 12, 'stone', true);
    tower(ctx, 6, g, 10, 20, 'crenel', 'stone');
    tower(ctx, 84, g, 10, 20, 'crenel', 'stone');
    tower(ctx, 36, g, 7, 15, 'crenel', 'stone', 'slate', false);
    tower(ctx, 57, g, 7, 15, 'crenel', 'stone', 'slate', false);
  },

  city(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 46);
    contactShadow(ctx, 50, 42);
    houseRow(ctx, rnd, 22, 78, g - 17, 4, 11, ['tile', 'slate'], 'plaster');
    tower(ctx, 44 + rnd() * 8, g - 12, 8, 30 + rnd() * 8, 'cone', 'stone', rnd() > 0.5 ? 'slate' : 'tile');
    houseRow(ctx, rnd, 17, 83, g - 8, 5, 10.5, ['tile', 'tile', 'slate'], 'plaster');
    curtain(ctx, 15, g, 70, 10.5, 'stone', true);
    tower(ctx, 10, g, 9, 17, 'crenel', 'stone');
    tower(ctx, 81, g, 9, 17, 'crenel', 'stone');
  },

  town(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 40);
    contactShadow(ctx, 50, 36);
    houseRow(ctx, rnd, 24, 76, g - 9, 3, 12, ['tile', 'thatch'], 'plaster');
    // The chapel and its spire.
    const cx = 42 + rnd() * 14;
    tower(ctx, cx, g - 4, 7.5, 26 + rnd() * 6, 'cone', 'stone', 'slate');
    houseRow(ctx, rnd, 16, 84, g, 4, 14, ['tile', 'thatch', 'tile'], 'plaster');
  },

  hamlet(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 36);
    contactShadow(ctx, 50, 34);
    house(ctx, 40 + rnd() * 8, g - 7, 20, 14, 'thatch', 'plaster');
    house(ctx, 18 + rnd() * 4, g, 24, 17, 'thatch', 'plaster');
    house(ctx, 54 + rnd() * 6, g, 22, 15, rnd() > 0.5 ? 'thatch' : 'tile', 'timber');
  },

  camp(ctx, rnd) {
    const g = C.GROUND_Y;
    contactShadow(ctx, 50, 36);
    const tent = (x: number, w: number, h: number): void => {
      poly(ctx, [[x, g], [x + w / 2, g - h], [x + w, g]], C.CANVAS_CLOTH);
      poly(ctx, [[x + w / 2, g - h], [x + w, g], [x + w * 0.6, g]], C.CANVAS_CLOTH_SHADE, false);
      poly(ctx, [[x + w * 0.42, g], [x + w / 2, g - h * 0.55], [x + w * 0.58, g]], C.INK, false);
      ink(ctx);
      ctx.beginPath(); ctx.moveTo(x, g); ctx.lineTo(x + w / 2, g - h); ctx.lineTo(x + w, g); ctx.stroke();
    };
    tent(14 + rnd() * 4, 30, 26);
    tent(58 + rnd() * 4, 26, 22);
    // The fire between them.
    glowDisc(ctx, 50, g - 3, 16, 12, 'rgba(255, 150, 60, 0.75)');
    poly(ctx, [[47, g], [50, g - 9], [53, g]], '#ffcf6a', false);
    poly(ctx, [[48.6, g], [50, g - 5], [51.4, g]], '#fff3c4', false);
  },

  castle(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 38);
    contactShadow(ctx, 50, 40);
    // The rock it stands on.
    poly(ctx, [[10, g], [22, g - 12], [40, g - 15], [62, g - 15], [80, g - 11], [90, g]], '#6f6552');
    poly(ctx, [[62, g - 15], [80, g - 11], [90, g], [60, g]], '#4c4538', false);
    const b = g - 14;
    face(ctx, 38, b - 34, 22, 34, 'stone');
    crenels(ctx, 38, b - 34, 22, 3.2, 'stone');
    litWindow(ctx, 43, b - 26, 2.8, 4.8);
    litWindow(ctx, 52, b - 26, 2.8, 4.8);
    curtain(ctx, 22, b, 56, 13, 'stone', true);
    tower(ctx, 17, b, 10, 24 + rnd() * 5, rnd() > 0.5 ? 'cone' : 'crenel', 'stone', 'slate');
    tower(ctx, 73, b, 10, 22 + rnd() * 5, rnd() > 0.5 ? 'cone' : 'crenel', 'stone', 'slate');
  },

  fort(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 34);
    contactShadow(ctx, 50, 40);
    house(ctx, 40, g - 8, 22, 14, 'thatch', 'timber');
    // The watchtower on its legs.
    const tx = 60 + rnd() * 6;
    ink(ctx, 1.4);
    ctx.beginPath();
    ctx.moveTo(tx, g - 8); ctx.lineTo(tx + 2, g - 34); ctx.moveTo(tx + 12, g - 8); ctx.lineTo(tx + 10, g - 34);
    ctx.stroke();
    house(ctx, tx, g - 32, 12, 8, 'thatch', 'timber');
    // The palisade: sharpened stakes.
    const stakes = 15;
    for (let i = 0; i < stakes; i++) {
      const x = 14 + (i * 72) / stakes;
      const h = 15 + rnd() * 3;
      poly(ctx, [[x, g], [x, g - h + 3], [x + 2.4, g - h], [x + 4.8, g - h + 3], [x + 4.8, g]],
        i % 2 === 0 ? C.TIMBER_LIGHT : C.TIMBER_SHADE);
    }
    darkWindow(ctx, 45, g - 11, 9, 11);
    glowDisc(ctx, 49.5, g - 5, 7, 7, 'rgba(255, 190, 100, 0.55)');
  },

  tower(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 26);
    contactShadow(ctx, 50, 26);
    poly(ctx, [[28, g], [38, g - 8], [62, g - 8], [72, g]], '#6f6552');
    tower(ctx, 40, g - 7, 20, 46 + rnd() * 8, rnd() > 0.4 ? 'cone' : 'crenel', 'stone', rnd() > 0.5 ? 'slate' : 'tile');
  },

  temple(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 40);
    contactShadow(ctx, 50, 42);
    // Steps.
    face(ctx, 12, g - 5, 76, 5, 'stone');
    face(ctx, 17, g - 10, 66, 5, 'stone');
    // The dark hall behind the columns, lit from within.
    ctx.fillStyle = '#2a2016';
    ctx.fillRect(21, g - 40, 58, 30);
    glowDisc(ctx, 50, g - 20, 22, 20, 'rgba(255, 196, 110, 0.7)');
    const columns = 5 + Math.floor(rnd() * 2);
    for (let i = 0; i < columns; i++) {
      const x = 21 + (i * (58 - 6)) / (columns - 1);
      face(ctx, x, g - 40, 6, 30, 'stone');
    }
    face(ctx, 18, g - 44, 64, 4.5, 'stone');
    poly(ctx, [[16, g - 44], [50, g - 62], [84, g - 44]], C.STONE_LIGHT);
    poly(ctx, [[50, g - 62], [84, g - 44], [58, g - 44]], C.STONE_SHADE, false);
    ink(ctx);
    ctx.beginPath(); ctx.moveTo(16, g - 44); ctx.lineTo(50, g - 62); ctx.lineTo(84, g - 44); ctx.closePath(); ctx.stroke();
  },

  shrine(ctx, rnd) {
    const g = C.GROUND_Y;
    lampPool(ctx, 50, 30);
    contactShadow(ctx, 50, 26);
    face(ctx, 30, g - 6, 40, 6, 'stone');
    face(ctx, 34, g - 36, 6, 30, 'stone');
    face(ctx, 60, g - 36, 6, 30, 'stone');
    ctx.fillStyle = '#2a2016';
    ctx.fillRect(40, g - 34, 20, 28);
    glowDisc(ctx, 50, g - 16, 13, 15, 'rgba(255, 200, 120, 0.85)');
    poly(ctx, [[48.4, g - 6], [50, g - 15], [51.6, g - 6]], '#fff0c0', false);
    const roof: Roof = rnd() > 0.5 ? 'tile' : 'slate';
    poly(ctx, [[26, g - 36], [50, g - 54], [74, g - 36]], ROOFS[roof][0]);
    poly(ctx, [[50, g - 54], [74, g - 36], [56, g - 36]], ROOFS[roof][1], false);
    ink(ctx);
    ctx.beginPath(); ctx.moveTo(26, g - 36); ctx.lineTo(50, g - 54); ctx.lineTo(74, g - 36); ctx.closePath(); ctx.stroke();
  },

  ruined_city(ctx, rnd) {
    const g = C.GROUND_Y;
    contactShadow(ctx, 50, 44);
    tower(ctx, 38 + rnd() * 6, g - 10, 12, 40 + rnd() * 6, 'broken', 'ruin');
    // Roofless shells behind the wall.
    for (let i = 0; i < 3; i++) {
      const x = 20 + i * 20 + rnd() * 5;
      const h = 12 + rnd() * 6;
      poly(ctx, [[x, g - 8], [x, g - 8 - h], [x + 5, g - 8 - h * 0.6], [x + 10, g - 8 - h * 0.9], [x + 12, g - 8]], C.RUIN_LIGHT);
      darkWindow(ctx, x + 3, g - 8 - h * 0.5, 2.6, 3.4);
    }
    // The wall, breached in the middle.
    const [light, shade] = WALLS.ruin;
    poly(ctx, [[10, g], [10, g - 13], [30, g - 13], [34, g - 8], [40, g - 10], [44, g - 3], [46, g]], light);
    poly(ctx, [[58, g], [60, g - 5], [66, g - 12], [90, g - 12], [90, g]], light);
    poly(ctx, [[80, g - 12], [90, g - 12], [90, g], [80, g]], shade, false);
    tower(ctx, 6, g, 10, 19, 'broken', 'ruin');
    tower(ctx, 84, g, 10, 16, 'broken', 'ruin');
    // Fallen stone in the breach, and moss taking the wall.
    poly(ctx, [[47, g], [49, g - 3], [53, g - 3.5], [56, g]], shade);
    moss(ctx, 22, g - 13, 6);
    moss(ctx, 74, g - 12, 7);
    moss(ctx, 36, g - 1, 5);
  },

  ruins(ctx, rnd) {
    const g = C.GROUND_Y;
    contactShadow(ctx, 50, 36);
    face(ctx, 14, g - 5, 72, 5, 'ruin');
    // Columns, one fallen short, and what is left of the arch.
    face(ctx, 22, g - 40, 8, 35, 'ruin');
    face(ctx, 44, g - 24 - rnd() * 8, 8, 19 + rnd() * 8, 'ruin');
    face(ctx, 68, g - 36, 8, 31, 'ruin');
    ink(ctx, 2.6);
    ctx.strokeStyle = C.RUIN_LIGHT;
    ctx.beginPath(); ctx.arc(49, g - 38, 23, Math.PI, Math.PI * 1.42); ctx.stroke();
    ink(ctx);
    ctx.beginPath(); ctx.arc(49, g - 38, 24.4, Math.PI, Math.PI * 1.42); ctx.stroke();
    poly(ctx, [[52, g - 5], [55, g - 10], [62, g - 9], [64, g - 5]], C.RUIN_SHADE);
    moss(ctx, 26, g - 40, 5);
    moss(ctx, 60, g - 5, 6);
  },

  ruined_tower(ctx, rnd) {
    const g = C.GROUND_Y;
    contactShadow(ctx, 50, 28);
    poly(ctx, [[26, g], [36, g - 7], [64, g - 7], [74, g]], '#5d5a50');
    tower(ctx, 38, g - 6, 22, 46 + rnd() * 8, 'broken', 'ruin');
    poly(ctx, [[62, g - 6], [65, g - 11], [71, g - 10], [73, g - 6]], C.RUIN_SHADE);
    moss(ctx, 44, g - 7, 6);
  },

  ruined_village(ctx, rnd) {
    const g = C.GROUND_Y;
    contactShadow(ctx, 50, 36);
    const shell = (x: number, w: number, h: number): void => {
      poly(ctx, [
        [x, g], [x, g - h], [x + w * 0.2, g - h * 1.25], [x + w * 0.34, g - h * 0.8],
        [x + w * 0.7, g - h * 0.5], [x + w, g - h * 0.72], [x + w, g],
      ], C.RUIN_LIGHT);
      poly(ctx, [[x + w * 0.7, g - h * 0.5], [x + w, g - h * 0.72], [x + w, g], [x + w * 0.7, g]], C.RUIN_SHADE, false);
      darkWindow(ctx, x + w * 0.22, g - h * 0.62, w * 0.16, h * 0.26);
      // A charred roof beam.
      ink(ctx, 1.4);
      ctx.beginPath(); ctx.moveTo(x + w * 0.2, g - h * 1.25); ctx.lineTo(x + w * 0.8, g - h * 0.3); ctx.stroke();
    };
    shell(42 + rnd() * 6, 20, 13);
    shell(16 + rnd() * 4, 24, 16);
    shell(58 + rnd() * 6, 22, 14);
    moss(ctx, 50, g - 1, 8);
  },

  monument(ctx, rnd) {
    const g = C.GROUND_Y;
    contactShadow(ctx, 50, 26);
    face(ctx, 32, g - 6, 36, 6, 'ruin');
    face(ctx, 38, g - 13, 24, 7, 'ruin');
    const h = 44 + rnd() * 6;
    poly(ctx, [[43, g - 13], [46, g - 13 - h], [50, g - 13 - h - 6], [54, g - 13 - h], [57, g - 13]], C.STONE_LIGHT);
    poly(ctx, [[50, g - 13 - h - 6], [54, g - 13 - h], [57, g - 13], [52, g - 13]], C.STONE_SHADE, false);
    ink(ctx);
    ctx.beginPath(); ctx.moveTo(50, g - 13 - h - 6); ctx.lineTo(54, g - 13 - h); ctx.lineTo(57, g - 13); ctx.stroke();
  },

  standing_stones(ctx, rnd) {
    const g = C.GROUND_Y;
    glowDisc(ctx, 50, g - 6, 34, 14, 'rgba(170, 140, 255, 0.28)');
    contactShadow(ctx, 50, 38);
    menhir(ctx, 36, g - 8, 9, 22 + rnd() * 5, 1);
    menhir(ctx, 54, g - 8, 9, 24 + rnd() * 5, -1);
    menhir(ctx, 14, g - 2, 11, 28 + rnd() * 6, 2);
    menhir(ctx, 74, g - 2, 11, 26 + rnd() * 6, -2);
    menhir(ctx, 44, g, 12, 20 + rnd() * 4, 0.5);
  },

  wonder(ctx, rnd) {
    const g = C.GROUND_Y;
    glowDisc(ctx, 50, g - 30, 44, 44, C.ARCANE_GLOW);
    contactShadow(ctx, 50, 38);
    menhir(ctx, 16, g - 2, 11, 24 + rnd() * 5, 2);
    menhir(ctx, 73, g - 2, 11, 22 + rnd() * 5, -2);
    // The spire: a shard of pale light the stones lean toward.
    const h = 54 + rnd() * 8;
    poly(ctx, [[43, g], [46, g - h * 0.7], [50, g - h], [54, g - h * 0.62], [57, g]], '#e9e2ff');
    poly(ctx, [[50, g - h], [54, g - h * 0.62], [57, g], [50, g]], C.ARCANE, false);
    ink(ctx);
    ctx.beginPath();
    ctx.moveTo(43, g); ctx.lineTo(46, g - h * 0.7); ctx.lineTo(50, g - h); ctx.lineTo(54, g - h * 0.62); ctx.lineTo(57, g);
    ctx.stroke();
    glowDisc(ctx, 50, g - h, 10, 10, 'rgba(240, 232, 255, 0.9)');
    menhir(ctx, 30, g + 1, 9, 13, 1);
    menhir(ctx, 62, g + 1, 9, 12, -1);
  },
};

/** Paints one mark into a square canvas context of `size` pixels. */
export function paintLandmark(ctx: Ctx, kind: LandmarkKind, variant: number, size: number): void {
  ctx.save();
  ctx.scale(size / 100, size / 100);
  PAINTERS[kind](ctx, seeded(hashString(`${kind}:${variant}`)));
  ctx.restore();
}

// ── Canvas cache ──────────────────────────────────────────────────────────────

/** Painted canvases kept across scene rebuilds, so a mark is painted once per page. */
export interface LandmarkCanvasCache {
  canvases: Map<string, HTMLCanvasElement>;
}

export function createLandmarkCanvasCache(): LandmarkCanvasCache {
  return { canvases: new Map() };
}

/** The painted canvas of a kind and variant, or null where no canvas can be drawn (tests). */
export function landmarkCanvas(
  kind: LandmarkKind,
  variant: number,
  cache: LandmarkCanvasCache,
): HTMLCanvasElement | null {
  const key = `${kind}:${variant}`;
  const kept = cache.canvases.get(key);
  if (kept) return kept;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = C.CANVAS_SIZE;
  canvas.height = C.CANVAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  try {
    paintLandmark(ctx, kind, variant, C.CANVAS_SIZE);
  } catch (err) {
    console.warn(`[Landmarks] could not paint ${key}; keeping the carved icon`, err);
    return null;
  }
  cache.canvases.set(key, canvas);
  return canvas;
}

/** A white pennant on a transparent ground; the sprite tints it with the realm's ink. */
export function pennantCanvas(cache: LandmarkCanvasCache): HTMLCanvasElement | null {
  const kept = cache.canvases.get('pennant');
  if (kept) return kept;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.beginPath();
  ctx.moveTo(6, 8); ctx.lineTo(60, 22); ctx.lineTo(6, 38);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  cache.canvases.set('pennant', canvas);
  return canvas;
}
