/**
 * Keep a value's identity while its content is unchanged.
 *
 * The map's inputs (towns, roads, the realm and area maps) are rebuilt whenever the
 * world's structure counter moves, which a running game does about once a day. Each
 * came back as a new object with the same content, and the map tore down and rebuilt
 * its whole scene for it: every town and road blinked out and back (agent players,
 * round 7). `useStableByContent` hands back the earlier object until the content differs.
 *
 * The signature is computed only when the identity changes, so a steady prop costs nothing.
 */
import { useRef } from 'react';

/** JSON of a value, with a Map as its entries and a Set as its members (plain JSON drops both). */
export function contentSignature(value: unknown): string {
  try {
    return JSON.stringify(value, (_key, v: unknown) => {
      if (v instanceof Map) return { __map: Array.from(v.entries()) };
      if (v instanceof Set) return { __set: Array.from(v.values()) };
      if (ArrayBuffer.isView(v)) return { __view: Array.from(v as unknown as ArrayLike<number>) };
      return v;
    }) ?? 'undefined';
  } catch {
    // A value that cannot be read (a cycle) is never treated as unchanged.
    return `unreadable:${Math.random()}`;
  }
}

/** The pure rule behind the hook: the earlier value when the content matches, else the new one. */
export function keepIfSameContent<T>(
  last: { value: T; signature: string } | null,
  next: T,
): { value: T; signature: string } {
  if (last && Object.is(last.value, next)) return last;
  const signature = contentSignature(next);
  if (last && last.signature === signature) return last;
  return { value: next, signature };
}

export function useStableByContent<T>(value: T): T {
  const ref = useRef<{ value: T; signature: string } | null>(null);
  // `lastSeen` skips the signature when the same new object arrives again unchanged.
  const lastSeen = useRef<T | undefined>(undefined);
  if (ref.current === null || !Object.is(lastSeen.current, value)) {
    ref.current = keepIfSameContent(ref.current, value);
    lastSeen.current = value;
  }
  return ref.current.value;
}
