import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  THREAD_COLORS, THREAD_PLACE_COLOR, THREAD_STRAND, THREAD_MIN_OPACITY,
  buildStrandGeometry, createThreadLineMesh, threadBendSide, threadColor, threadHalfWidth,
  threadLinesSignature, type ThreadLineData,
} from '../ThreadLineMesh';

const first: ThreadLineData = { agentId: 'kael', courtPosition: 'the_first', fromX: 0, fromY: 0, toX: 100, toY: 0 };
const place: ThreadLineData = { agentId: 'loc_2', courtPosition: 'watched', kind: 'place', fromX: 0, fromY: 0, toX: 0, toY: 80 };

function opacityOf(layer: ReturnType<typeof createThreadLineMesh>, index: number): number {
  const strand = (layer.group.children[index] as THREE.Group).children[0] as THREE.Mesh;
  return (strand.material as THREE.ShaderMaterial).uniforms.uOpacity.value as number;
}

describe('thread strand helpers', () => {
  it('colours by court position, a place in its own colour, unknown as watched', () => {
    expect(threadColor(first)).toBe(THREAD_COLORS.the_first);
    expect(threadColor(place)).toBe(THREAD_PLACE_COLOR);
    expect(threadColor({ courtPosition: 'nonsense' })).toBe(THREAD_COLORS.watched);
  });

  it('keeps the strand a readable width when zoomed out and its world width when zoomed in', () => {
    expect(threadHalfWidth(1)).toBe(THREAD_STRAND.HALF_WIDTH_MIN_PX);
    expect(threadHalfWidth(20)).toBe(THREAD_STRAND.HALF_WIDTH_WORLD);
    expect(threadHalfWidth(0)).toBe(THREAD_STRAND.HALF_WIDTH_MIN_PX);
  });

  it('leans the same way for the same target every time', () => {
    expect(threadBendSide('kael')).toBe(threadBendSide('kael'));
    expect([1, -1]).toContain(threadBendSide('loc_2'));
  });

  it('builds an arc that starts at the god, ends at the target and bows between', () => {
    const built = buildStrandGeometry(first)!;
    const pos = built.geometry.getAttribute('position');
    const n = THREAD_STRAND.SEGMENTS;
    expect(pos.count).toBe((n + 1) * 2);
    expect([pos.getX(0), pos.getY(0)]).toEqual([0, 0]);
    expect(pos.getX(n * 2)).toBeCloseTo(100);
    expect(Math.abs(pos.getY(n))).toBeCloseTo(100 * THREAD_STRAND.BEND / 2, 1);
    expect(built.length).toBeGreaterThan(100);
    expect(buildStrandGeometry({ ...first, toX: 0 })).toBeNull();
  });

  it('gives one signature while no end has moved', () => {
    expect(threadLinesSignature([first, place])).toBe(threadLinesSignature([{ ...first }, { ...place }]));
    expect(threadLinesSignature([first])).not.toBe(threadLinesSignature([{ ...first, toX: 110 }]));
  });
});

describe('createThreadLineMesh', () => {
  it('draws one strand and one knot per thread and clears on an empty list', () => {
    const layer = createThreadLineMesh();
    layer.rebuild([first, place]);
    expect(layer.group.children).toHaveLength(2);
    expect((layer.group.children[0] as THREE.Group).children).toHaveLength(2);
    layer.rebuild([]);
    expect(layer.group.children).toHaveLength(0);
    layer.dispose();
  });

  it('does not rebuild when handed the same threads again', () => {
    const layer = createThreadLineMesh();
    layer.rebuild([first]);
    const before = layer.group.children[0];
    layer.rebuild([{ ...first }]);
    expect(layer.group.children[0]).toBe(before);
    layer.rebuild([{ ...first, toY: 30 }]);
    expect(layer.group.children[0]).not.toBe(before);
  });

  it('skips a thread with no length instead of throwing', () => {
    const layer = createThreadLineMesh();
    layer.rebuild([{ ...first, toX: 0 }, place]);
    expect(layer.group.children).toHaveLength(1);
  });

  it('scales opacity with attention and never below the floor', () => {
    const layer = createThreadLineMesh();
    layer.rebuild([place]);
    layer.tick(0, 1);
    const full = opacityOf(layer, 0);
    layer.tick(0, 0);
    expect(opacityOf(layer, 0)).toBe(THREAD_MIN_OPACITY);
    expect(full).toBeGreaterThan(THREAD_MIN_OPACITY);
  });

  it('widens the strand and its knot as the map zooms out', () => {
    const layer = createThreadLineMesh();
    layer.rebuild([first]);
    const [strand, knot] = (layer.group.children[0] as THREE.Group).children as THREE.Mesh[];
    layer.setZoom(20);
    const near = knot.scale.x;
    layer.setZoom(1);
    expect(knot.scale.x).toBeGreaterThan(near);
    expect((strand.material as THREE.ShaderMaterial).uniforms.uHalfWidth.value).toBe(threadHalfWidth(1));
  });
});
