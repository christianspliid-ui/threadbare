/**
 * ThreadLineMesh.ts — the god's threads, drawn on the map.
 *
 * One luminous strand from the avatar's hex to each threaded mortal and each threaded
 * place. A strand is a gently arcing ribbon with a bright core, a soft glow and slow
 * pulses of light that travel from the god to the far end, where a small knot of light
 * marks what the thread holds. Colour is by court position; a place has its own colour.
 *
 * Cost: geometry is rebuilt only when a thread appears, leaves or an end moves to
 * another hex (`rebuild` compares a signature, so a tick that changes nothing costs
 * nothing). Per frame the layer writes one time uniform and one opacity per thread.
 * Width is held at a readable size on screen by `setZoom`, one uniform per zoom change.
 *
 * THR-665: tugged lines used to override to reach colour and vibrate. No player
 * ever perceived it, so the tug signal moved to the ThreadsPanel row badge
 * (`ThreadTugBadge`).
 *
 * NFP #1 (tunability): every colour, width, bend and pulse value is a named constant.
 * NFP #2 (inspectability): ThreadLineData exposes all data needed to trace why a strand appears.
 * NFP #3 (determinism): no PRNG — the bend's side comes from a hash of the target id, and
 *   animation from monotonic elapsed time.
 * NFP #4 (fail-soft): rebuild() with an empty array clears the group; an unknown court
 *   position falls back to `watched`; a zero-length thread draws nothing.
 * NFP #7 (performance): geometries and materials are disposed on rebuild/dispose.
 */

import * as THREE from 'three';
import { RENDER_ORDER, LAYER_Z } from './RenderLayers';

// ── Constants ─────────────────────────────────────────────────────────────────

/**
 * Hex color strings per court position.
 * NFP #1: Change a value here to retune thread appearance without touching logic.
 */
export const THREAD_COLORS: Record<string, string> = {
  the_first: '#d4a040',  // accent gold — protagonist
  retinue:   '#8b9dc3',  // soft blue-grey — inner circle
  watched:   '#5a6a7a',  // dim grey — distant
  dormant:   '#3a3a3a',  // near-invisible — slackened
};

/** A thread to a place: pale star-violet, apart from every court colour. */
export const THREAD_PLACE_COLOR = '#b9a8ee';

/** Fallback colour when courtPosition is unrecognised. */
const THREAD_COLOR_FALLBACK = THREAD_COLORS['watched'];

/** Base opacity for thread lines when attention is fully focused (attentionRatio = 1.0). */
export const THREAD_BASE_OPACITY = 0.8;

/** Minimum opacity floor — lines never go fully invisible. */
export const THREAD_MIN_OPACITY = 0.15;

/**
 * The strand as drawn. Widths are half-widths of the whole glow; the bright core is the
 * middle `CORE_FRACTION` of it.
 */
export const THREAD_STRAND = {
  /** Segments along a strand: enough for a smooth arc at the closest zoom. */
  SEGMENTS: 32,
  /** How far the arc's middle leans off the straight line, as a share of its length. */
  BEND: 0.1,
  /** Half-width in world units when zoomed in, and the floor in screen pixels when zoomed out. */
  HALF_WIDTH_WORLD: 1.6,
  HALF_WIDTH_MIN_PX: 7,
  /** The bright core's share of the half-width. */
  CORE_FRACTION: 0.22,
  /** World distance between two travelling pulses, and their speed in world units per second. */
  PULSE_SPACING: 42,
  PULSE_SPEED: 9,
  /** How sharp a pulse is (higher = shorter flash). */
  PULSE_SHARPNESS: 10,
  /** The share of a strand's length over which it fades in at the god and out at the far end. */
  TAPER_START: 0.08,
  TAPER_END: 0.03,
  /** The knot of light at the far end, as a multiple of the half-width. */
  KNOT_RADIUS: 2.6,
} as const;

/**
 * Period in seconds for the gentle sine pulse applied to the_first thread.
 * NFP #1: Lower = faster pulse, higher = slower.
 */
export const THREAD_PULSE_PERIOD_S = 3.0;

/** ±Amplitude added/subtracted from base opacity during the_first pulse. */
export const THREAD_PULSE_AMPLITUDE = 0.15;

/** Opacity multiplier applied to dormant threads on top of attention scaling. */
const DORMANT_OPACITY_MULTIPLIER = 0.3;

// ── Types ─────────────────────────────────────────────────────────────────────

/**
 * All data needed to render a single thread line between the avatar and one agent.
 */
export interface ThreadLineData {
  /** The agent this thread is connected to. */
  agentId: string;
  /** Court position key — maps to THREAD_COLORS. */
  courtPosition: string;
  /** Avatar world-space X position (line start). */
  fromX: number;
  /** Avatar world-space Y position (line start). */
  fromY: number;
  /** Agent world-space X position (line end). */
  toX: number;
  /** Agent world-space Y position (line end). */
  toY: number;
  /** What the thread holds. Absent = a mortal. */
  kind?: 'mortal' | 'place';
}

/**
 * Public interface for the ThreadLineMesh layer returned by createThreadLineMesh().
 */
export interface ThreadLineLayer {
  /** THREE.Group containing all thread lines. Add this to the scene. */
  group: THREE.Group;
  /**
   * Rebuild all thread lines from fresh data.
   * Disposes existing lines, creates new ones. Safe to call every frame if needed,
   * though prefer calling only when thread data changes (NFP #7).
   */
  rebuild(threads: ThreadLineData[]): void;
  /**
   * Per-frame update — drives opacity and pulse animations.
   * @param elapsedS      Monotonic elapsed time in seconds (e.g. from THREE.Clock).
   * @param attentionRatio Attention level 0.0-1.0 (1.0 = focused, lower = depleted).
   */
  tick(elapsedS: number, attentionRatio: number): void;
  /** Keeps the strands a readable width on screen. Call when the zoom changes. */
  setZoom(zoomK: number): void;
  /** Dispose all GPU resources. Call when removing the layer from the scene. */
  dispose(): void;
}

// ── Pure helpers (exported for tests) ─────────────────────────────────────────

/** The strand's half-width in world units at zoom `k`: its world size, never under the pixel floor. */
export function threadHalfWidth(zoomK: number): number {
  const k = zoomK > 0 ? zoomK : 1;
  return Math.max(THREAD_STRAND.HALF_WIDTH_WORLD, THREAD_STRAND.HALF_WIDTH_MIN_PX / k);
}

/** +1 or −1 from a target id: which side a strand's arc leans to. Same id, same side. */
export function threadBendSide(id: string): 1 | -1 {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return (h & 1) === 0 ? 1 : -1;
}

/** Everything a rebuild draws, as one string: equal signatures mean nothing to rebuild. */
export function threadLinesSignature(threads: readonly ThreadLineData[]): string {
  return threads
    .map(t => `${t.agentId}:${t.courtPosition}:${t.kind ?? 'mortal'}:${t.fromX.toFixed(1)},${t.fromY.toFixed(1)}>${t.toX.toFixed(1)},${t.toY.toFixed(1)}`)
    .join('|');
}

/** The colour a thread draws in. */
export function threadColor(t: Pick<ThreadLineData, 'courtPosition' | 'kind'>): string {
  if (t.kind === 'place') return THREAD_PLACE_COLOR;
  return THREAD_COLORS[t.courtPosition] ?? THREAD_COLOR_FALLBACK;
}

/**
 * The strand's ribbon: centre-line points on a quadratic arc from the god to the target,
 * two vertices per point. `aSide` is the unit normal (signed per edge) the vertex shader
 * pushes out by the half-width; `uv.x` runs 0 → 1 along the strand, `uv.y` −1 → 1 across.
 * Null for a thread with no length.
 */
export function buildStrandGeometry(t: ThreadLineData): { geometry: THREE.BufferGeometry; length: number } | null {
  const dx = t.toX - t.fromX;
  const dy = t.toY - t.fromY;
  const straight = Math.hypot(dx, dy);
  if (!(straight > 1e-6)) return null;
  const side = threadBendSide(t.agentId);
  const cx = (t.fromX + t.toX) / 2 + (-dy / straight) * straight * THREAD_STRAND.BEND * side;
  const cy = (t.fromY + t.toY) / 2 + (dx / straight) * straight * THREAD_STRAND.BEND * side;

  const n = THREAD_STRAND.SEGMENTS;
  const positions = new Float32Array((n + 1) * 2 * 3);
  const sides = new Float32Array((n + 1) * 2 * 2);
  const uvs = new Float32Array((n + 1) * 2 * 2);
  const indices: number[] = [];
  let length = 0;
  let px = t.fromX;
  let py = t.fromY;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = (1 - u) * (1 - u);
    const b = 2 * (1 - u) * u;
    const c = u * u;
    const x = a * t.fromX + b * cx + c * t.toX;
    const y = a * t.fromY + b * cy + c * t.toY;
    // Tangent of the quadratic.
    const tx = 2 * (1 - u) * (cx - t.fromX) + 2 * u * (t.toX - cx);
    const ty = 2 * (1 - u) * (cy - t.fromY) + 2 * u * (t.toY - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl;
    const ny = tx / tl;
    length += Math.hypot(x - px, y - py);
    px = x;
    py = y;
    for (let e = 0; e < 2; e++) {
      const v = e === 0 ? -1 : 1;
      const k = i * 2 + e;
      positions.set([x, y, LAYER_Z.THREADS], k * 3);
      sides.set([nx * v, ny * v], k * 2);
      uvs.set([u, v], k * 2);
    }
    if (i < n) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 2));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return { geometry, length };
}

// ── Shaders ───────────────────────────────────────────────────────────────────

const STRAND_VERTEX = /* glsl */ `
  attribute vec2 aSide;
  uniform float uHalfWidth;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.xy += aSide * uHalfWidth;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const STRAND_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uLength;
  varying vec2 vUv;
  void main() {
    float across = 1.0 - abs(vUv.y);
    float glow = across * across;
    float core = smoothstep(1.0 - ${THREAD_STRAND.CORE_FRACTION.toFixed(3)} * 2.0, 1.0, across);
    float taper = smoothstep(0.0, ${THREAD_STRAND.TAPER_START.toFixed(3)}, vUv.x)
                * smoothstep(0.0, ${THREAD_STRAND.TAPER_END.toFixed(3)}, 1.0 - vUv.x);
    float phase = (vUv.x * uLength - uTime * ${THREAD_STRAND.PULSE_SPEED.toFixed(2)}) / ${THREAD_STRAND.PULSE_SPACING.toFixed(2)};
    float pulse = pow(0.5 + 0.5 * sin(phase * 6.2831853), ${THREAD_STRAND.PULSE_SHARPNESS.toFixed(1)});
    float a = taper * (glow * 0.32 + core * 0.55 + pulse * (glow * 0.5 + core * 0.5));
    vec3 col = mix(uColor, vec3(1.0), clamp(core * 0.45 + pulse * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(col, a * uOpacity);
  }
`;

const KNOT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float glow = pow(max(0.0, 1.0 - d), 2.0);
    float core = smoothstep(0.35, 0.0, d);
    gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.6), (glow * 0.6 + core * 0.4) * uOpacity);
  }
`;

const KNOT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// ── Internal record ───────────────────────────────────────────────────────────

interface ThreadLineRecord {
  agentId: string;
  courtPosition: string;
  /** The strand and its knot, as one child of the layer's group. */
  object: THREE.Group;
  strand: THREE.Mesh;
  knot: THREE.Mesh;
  /** Shared by the strand's and the knot's materials. */
  opacity: { value: number };
  baseOpacity: number;
}

// ── Factory ───────────────────────────────────────────────────────────────────

/**
 * Creates a ThreadLineMesh layer.
 *
 * The returned group uses RENDER_ORDER.THREADS (9.5) and LAYER_Z.THREADS (5.500),
 * positioning thread lines below agent sprites but above location markers.
 *
 * @returns ThreadLineLayer ready to be added to the scene.
 */
export function createThreadLineMesh(): ThreadLineLayer {
  const group = new THREE.Group();
  group.renderOrder = RENDER_ORDER.THREADS;

  let records: ThreadLineRecord[] = [];
  let signature = '';
  // One object each, shared by every strand: a frame writes the time once, a zoom the width once.
  const uTime = { value: 0 };
  const uHalfWidth = { value: threadHalfWidth(1) };
  const knotGeometry = new THREE.PlaneGeometry(1, 1);

  function knotScale(): number {
    return uHalfWidth.value * THREAD_STRAND.KNOT_RADIUS * 2;
  }

  // ── dispose helpers ────────────────────────────────────────────────────────

  function disposeAll(): void {
    for (const r of records) {
      group.remove(r.object);
      r.strand.geometry.dispose();
      (r.strand.material as THREE.Material).dispose();
      (r.knot.material as THREE.Material).dispose();
    }
    records = [];
  }

  // ── rebuild ────────────────────────────────────────────────────────────────

  function rebuild(threads: ThreadLineData[]): void {
    const next = threadLinesSignature(threads);
    if (next === signature && (records.length > 0 || threads.length === 0)) return;
    signature = next;
    disposeAll();

    for (const t of threads) {
      const built = buildStrandGeometry(t);
      if (!built) continue;
      const color = new THREE.Color(threadColor(t));
      const opacity = { value: THREAD_BASE_OPACITY };
      const common = {
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      };

      const strand = new THREE.Mesh(built.geometry, new THREE.ShaderMaterial({
        ...common,
        side: THREE.DoubleSide,
        vertexShader: STRAND_VERTEX,
        fragmentShader: STRAND_FRAGMENT,
        uniforms: { uColor: { value: color }, uOpacity: opacity, uTime, uHalfWidth, uLength: { value: built.length } },
      }));
      strand.renderOrder = RENDER_ORDER.THREADS;
      // The vertex shader widens the ribbon past its centre-line bounds.
      strand.frustumCulled = false;

      const knot = new THREE.Mesh(knotGeometry, new THREE.ShaderMaterial({
        ...common,
        vertexShader: KNOT_VERTEX,
        fragmentShader: KNOT_FRAGMENT,
        uniforms: { uColor: { value: color }, uOpacity: opacity },
      }));
      knot.position.set(t.toX, t.toY, LAYER_Z.THREADS);
      knot.scale.setScalar(knotScale());
      knot.renderOrder = RENDER_ORDER.THREADS;

      const object = new THREE.Group();
      object.name = `thread:${t.agentId}`;
      object.add(strand, knot);
      group.add(object);

      records.push({ agentId: t.agentId, courtPosition: t.courtPosition, object, strand, knot, opacity, baseOpacity: THREAD_BASE_OPACITY });
    }
  }

  // ── tick ───────────────────────────────────────────────────────────────────

  function tick(elapsedS: number, attentionRatio: number): void {
    uTime.value = elapsedS;
    // Clamp attentionRatio to [0, 1].
    const ratio = Math.max(0, Math.min(1, attentionRatio));

    for (const r of records) {
      let opacity = r.baseOpacity;

      // the_first: gentle sine pulse.
      if (r.courtPosition === 'the_first') {
        const pulse =
          Math.sin((elapsedS / THREAD_PULSE_PERIOD_S) * Math.PI * 2) *
          THREAD_PULSE_AMPLITUDE;
        opacity += pulse;
      }

      // dormant: multiply down further.
      if (r.courtPosition === 'dormant') {
        opacity *= DORMANT_OPACITY_MULTIPLIER;
      }

      // Scale by attentionRatio, then clamp to [THREAD_MIN_OPACITY, 1].
      opacity = opacity * ratio;
      opacity = Math.max(THREAD_MIN_OPACITY, Math.min(1, opacity));

      r.opacity.value = opacity;
    }
  }

  // ── zoom ───────────────────────────────────────────────────────────────────

  function setZoom(zoomK: number): void {
    const next = threadHalfWidth(zoomK);
    if (next === uHalfWidth.value) return;
    uHalfWidth.value = next;
    const scale = knotScale();
    for (const r of records) r.knot.scale.setScalar(scale);
  }

  // ── dispose ────────────────────────────────────────────────────────────────

  function dispose(): void {
    disposeAll();
    knotGeometry.dispose();
    signature = '';
  }

  return { group, rebuild, tick, setZoom, dispose };
}
