/**
 * World-object registry contract (THR-1394 slice 1).
 *
 * The registry claims to cover three vocabularies. This test pins each claim against
 * the vocabulary itself — never against a copy — so a member added to a union without
 * a kind, or a kind that names a writer that does not exist, fails by name:
 *
 *   1. Every `NodeType` is claimed by at least one kind (the type-level parse reads
 *      `src/types/graph.ts` through the anchor catalog's parser, the same one the
 *      generator uses).
 *   2. Every `LocationSubtype` sits in exactly one Location class, or is the Route
 *      identity subtype.
 *   3. Every non-reserved `WorldRefKind` is claimed by at least one kind, and every
 *      kind's `worldRef` is a real `WorldRefKind` (the reverse is the type system's).
 *   4. Every class member is a value its kind's discriminator claims.
 *   5. Every writer names a module that exists under `src/`.
 *   5b. Every kind's `owningSystem` is a real systems-inventory subsystem, and every
 *      writer's module domain is claimed by some subsystem — the join that lets the
 *      undertaking grid emit a subsystem × verb view (THR-1407).
 *   5c. Every kind's `ulTerm` resolves to a real heading in a real UL shard (THR-2271) —
 *      the world-object twin of the content-object registry's guard E.
 *   6. A small seeded world writes no discriminator value the registry does not claim —
 *      the write-time guard, run against a generated world rather than a fixture, so a
 *      writer that mints an unregistered subtype fails here before it fails in `--check`.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

import {
  WORLD_OBJECT_KINDS,
  LOCATION_CLASSES,
  LOCATION_SUBTYPES,
  ROUTE_IDENTITY_LOCATION_SUBTYPE,
  PLACE_CLASSES,
  PLACE_TYPE_IDS,
  getWorldObjectKind,
  kindsForNodeType,
  locationClassOf,
  placeClassOf,
} from '../world-objects';
import { SUBLOCATION_TYPE_CATEGORY } from '../sublocation-category-art';
import { WORLD_REF_KINDS, WORLD_REF_RESERVED_KINDS, isWorldRefKind } from '../../types/worldRef';
import { validateNodeAgainstRegistry, getNodeSchema } from '../../types/nodeSchema';
import { parseUnionMembers, stripLineComments } from '../../../scripts/anchor-catalog-sources';
import { unresolvedUlTerms } from './ulGlossary';
import { SUBSYSTEM_NAMES, SUBSYSTEM_DOMAINS, CROSS_CUTTING_DOMAINS } from '../../../scripts/subsystems-registry';
import { initializeGameState, MAP_SIZE_PRESETS } from '../../engine/gameInit';
import { runTick, resetEventCounter, resetDecisionCache } from '../../engine/orchestrator';
import { createBalancedCosmology } from '../../engine/cosmology';
import { generateArchetypes } from '../../engine/ascendant';
import { createSimulationRuntime } from '../../engine/simulationRuntime';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
/** Comments stripped first: the parser stops at the first `;`, and a trailing comment inside a union can carry one. */
const read = (rel: string) => stripLineComments(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf-8'));

/** Ticks the seeded-world probe runs — short, because it is the write-time guard, not the census. */
const WORLD_OBJECT_TEST_TICKS = 20;
const WORLD_OBJECT_TEST_SEED = 42;

describe('world-object registry — union coverage', () => {
  it('claims every NodeType in src/types/graph.ts', () => {
    const nodeTypes = parseUnionMembers(read('src/types/graph.ts'), 'NodeType', 'src/types/graph.ts');
    expect(nodeTypes.length).toBeGreaterThan(10);
    const unclaimed = nodeTypes.filter(t => kindsForNodeType(t as never).length === 0);
    expect(unclaimed, 'NodeType members no world-object kind claims').toEqual([]);
  });

  it('places every LocationSubtype in exactly one Location class (or the Route identity subtype)', () => {
    const subtypes = parseUnionMembers(read('src/types/index.ts'), 'LocationSubtype', 'src/types/index.ts');
    expect(subtypes.length).toBeGreaterThan(40);
    const unclassed = subtypes.filter(s => s !== ROUTE_IDENTITY_LOCATION_SUBTYPE && !locationClassOf(s));
    expect(unclassed, 'LocationSubtype members in no class').toEqual([]);
    const seen = new Map<string, string>();
    for (const [cls, members] of Object.entries(LOCATION_CLASSES)) {
      for (const m of members) {
        expect(seen.has(m), `${m} sits in both ${seen.get(m)} and ${cls}`).toBe(false);
        seen.set(m, cls);
      }
    }
    const notInUnion = LOCATION_SUBTYPES.filter(s => !subtypes.includes(s));
    expect(notInUnion, 'class members that are not LocationSubtype members').toEqual([]);
  });

  it('derives the Place classes from SUBLOCATION_TYPE_CATEGORY without losing a type id', () => {
    const fromClasses = Object.values(PLACE_CLASSES).flat().sort();
    expect(fromClasses).toEqual(Object.keys(SUBLOCATION_TYPE_CATEGORY).sort());
    expect(PLACE_TYPE_IDS.length).toBe(fromClasses.length);
    expect(placeClassOf('sublocation-type.granary')).toBe(placeClassOf('granary'));
  });

  it('covers every non-reserved WorldRefKind, and names only real ones', () => {
    const claimed = new Set(WORLD_OBJECT_KINDS.map(k => k.worldRef).filter((w): w is NonNullable<typeof w> => w !== null));
    const uncovered = WORLD_REF_KINDS.filter(w => !WORLD_REF_RESERVED_KINDS.includes(w) && !claimed.has(w));
    expect(uncovered, 'WorldRefKind members no kind projects onto').toEqual([]);
    for (const k of WORLD_OBJECT_KINDS) if (k.worldRef) expect(isWorldRefKind(k.worldRef), `${k.id}.worldRef`).toBe(true);
  });

  it('has unique kind ids, unique game words, and a note on every kind', () => {
    const ids = WORLD_OBJECT_KINDS.map(k => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    const words = WORLD_OBJECT_KINDS.map(k => k.gameWord);
    expect(new Set(words).size).toBe(words.length);
    for (const k of WORLD_OBJECT_KINDS) expect(k.note.length, `${k.id}.note`).toBeGreaterThan(20);
    expect(getWorldObjectKind('location')?.gameWord).toBe('Location');
  });
});

describe('world-object registry — internal consistency', () => {
  it('keeps every class member inside its kind\'s claimed values', () => {
    for (const k of WORLD_OBJECT_KINDS) {
      if (!k.classes) continue;
      const claimed = k.shape.kind === 'node' ? new Set(k.shape.discriminator?.values ?? []) : k.shape.kind === 'edge' ? new Set(k.shape.edgeTypes) : null;
      if (!claimed) continue;
      for (const [cls, members] of Object.entries(k.classes)) {
        for (const m of members) expect(claimed.has(m), `${k.id}.${cls} member ${m} is not a claimed value`).toBe(true);
      }
    }
  });

  it('names writers that exist under src/', () => {
    const missing: string[] = [];
    for (const k of WORLD_OBJECT_KINDS) {
      for (const w of k.writers) {
        const candidates = [`src/engine/${w}.ts`, `src/data/${w}.ts`, `src/engine/${w}/index.ts`];
        if (!candidates.some(c => fs.existsSync(path.join(REPO_ROOT, c)))) missing.push(`${k.id}: ${w}`);
      }
    }
    expect(missing, 'writers with no module').toEqual([]);
  });

  // ─── The systems-inventory join (THR-1407) ───────────────────────────────
  // Two halves of one predicate: every kind names a subsystem that exists, and every
  // writer that kind names lands in some subsystem's `domains`. Nothing checked either
  // before, which is why 32 of 34 rows had drifted — 8 by case alone, `Set.has` being
  // case-sensitive. Both assert NAMES, never counts (THR-688 rule A): a count is a
  // snapshot that rots the moment a kind row lands.
  //
  // Fix drift on the world-objects side, never by renaming a registry row:
  // `interface-contracts.ts` validates every contract's producer/consumer against
  // `SUBSYSTEM_NAMES`, and `drift-scan/interface-coverage.ts` + `lint-plan-doc.ts` read
  // `SUBSYSTEMS` too, so a rename here sweeps three further consumers.

  it('names an owningSystem that is a registry subsystem', () => {
    const unknown = WORLD_OBJECT_KINDS
      .filter(k => !SUBSYSTEM_NAMES.has(k.owningSystem))
      .map(k => `${k.id}: ${k.owningSystem}`);
    expect(unknown, 'owningSystem values absent from SUBSYSTEM_NAMES').toEqual([]);
  });

  it('names a ulTerm that resolves to a real heading in a real UL shard (THR-2271)', () => {
    // Shared with the content-object registry's guard E: a row pointing at a heading that
    // was never written — or was renamed — fails by id, not by a reader's dead link.
    expect(unresolvedUlTerms(WORLD_OBJECT_KINDS), 'ulTerm values that do not resolve to a UL heading').toEqual([]);
  });

  it('names writers whose module domain some subsystem claims', () => {
    // Mirrors `domainOf()` in generate-systems-inventory.ts: a nested writer takes its
    // directory (`settlementGenome/materialize` → `settlementgenome`), a top-level one
    // the leading lower-case token of its basename (`npcSeeding` → `npc`).
    const domainOf = (writer: string): string => {
      const parts = writer.split(/[\\/]/);
      if (parts.length > 1) return parts[0].toLowerCase();
      return (parts[0].match(/^[a-z0-9]+/)?.[0] ?? parts[0]).toLowerCase();
    };
    const unhomed: string[] = [];
    for (const k of WORLD_OBJECT_KINDS) {
      for (const w of k.writers) {
        const d = domainOf(w);
        if (SUBSYSTEM_DOMAINS.has(d) || CROSS_CUTTING_DOMAINS.has(d)) continue;
        unhomed.push(`${k.id}: ${w} (domain '${d}')`);
      }
    }
    expect(unhomed, 'writer domains no subsystem claims — add the token to the owning row\'s `domains`, or to CROSS_CUTTING_DOMAINS if it genuinely spans subsystems').toEqual([]);
  });

  it('claims each discriminator value for exactly one kind per node type (a refined value is shared by design)', () => {
    const seen = new Map<string, string>();
    for (const k of WORLD_OBJECT_KINDS) {
      if (k.shape.kind !== 'node' || !k.shape.discriminator) continue;
      const refines = k.shape.refines;
      if (refines) {
        const nodeType = k.shape.nodeType;
        const siblingKey = kindsForNodeType(nodeType).some(o => o.shape.kind === 'node' && o.shape.discriminator?.key === refines.key);
        const identityKey = WORLD_OBJECT_KINDS.some(o => o.shape.kind === 'edge' && o.shape.identityNode?.nodeType === nodeType && o.shape.identityNode.key === refines.key);
        expect(siblingKey || identityKey, `${k.id} refines a key no sibling kind or identity node uses`).toBe(true);
      }
      for (const v of k.shape.discriminator.values) {
        const key = `${k.shape.nodeType}|${k.shape.discriminator.key}=${v}`;
        expect(seen.has(key), `${key} claimed by both ${seen.get(key)} and ${k.id}`).toBe(false);
        seen.set(key, k.id);
      }
    }
  });

  it('derives a node schema with the two location tiers told apart by parentLocationId', () => {
    const schema = getNodeSchema();
    expect(schema).not.toBeNull();
    const loc = schema!.get('location')!;
    expect(loc.discriminators.map(d => d.requires).sort()).toEqual(['no-parentLocationId', 'parentLocationId']);
  });
});

describe('world-object registry — write-time guard', () => {
  it('accepts registered values and reports unregistered ones by key and value', () => {
    const ok = { id: 'l1', type: 'location' as const, name: 'x', properties: { locationSubtype: 'town' } };
    expect(validateNodeAgainstRegistry(ok)).toBeNull();
    const place = { id: 'p1', type: 'location' as const, name: 'x', properties: { parentLocationId: 'l1', sublocationTypeId: 'sublocation-type.granary' } };
    expect(validateNodeAgainstRegistry(place)).toBeNull();
    const bad = { id: 'l2', type: 'location' as const, name: 'x', properties: { locationSubtype: 'market' } };
    expect(validateNodeAgainstRegistry(bad)).toMatchObject({ key: 'locationSubtype', value: 'market', reason: 'unregistered_value' });
    const badPlace = { id: 'p2', type: 'location' as const, name: 'x', properties: { parentLocationId: 'l1', sublocationTypeId: 'sublocation-type.throne_room' } };
    expect(validateNodeAgainstRegistry(badPlace)).toMatchObject({ key: 'sublocationTypeId', reason: 'unregistered_value' });
    const noDisc = { id: 'a1', type: 'actor' as const, name: 'x', properties: {} };
    expect(validateNodeAgainstRegistry(noDisc)).toBeNull();
  });

  it('finds no unregistered discriminator value in a generated world', () => {
    resetDecisionCache();
    resetEventCounter();
    const runtime = createSimulationRuntime();
    const preset = MAP_SIZE_PRESETS.small;
    const archetype = generateArchetypes(4, WORLD_OBJECT_TEST_SEED)[0];
    let { state } = initializeGameState(archetype, 'WorldObjectsTest', createBalancedCosmology(), WORLD_OBJECT_TEST_SEED, preset.cols, preset.rows);
    for (let i = 0; i < WORLD_OBJECT_TEST_TICKS; i++) state = runTick(state, [], runtime);
    const nodes = state.graph.getAllNodes();
    expect(nodes.length).toBeGreaterThan(100);
    const violations = new Set<string>();
    for (const n of nodes) {
      const v = validateNodeAgainstRegistry(n);
      if (v) violations.add(`${v.nodeType} ${v.key}=${v.value}`);
    }
    expect([...violations].sort(), 'values the world writes that no kind claims').toEqual([]);
  }, 120_000);
});

// ─── The subsystem × verb view (THR-1427) ──────────────────────────────────
// THR-1407 made `owningSystem` joinable; this is the reader that join was for. The
// view is generated (`npm run generate-undertaking-grid`), so these pin the *artifact*
// rather than the builder — a section that silently stops being emitted, or one that
// grows a row for a subsystem the registry does not have, fails here.
//
// Names, never a count (THR-688 rule A). A count is exactly how the join drifted to
// 18-of-20 unnoticed: the number stayed plausible while the membership rotted.

describe('undertaking grid — subsystem × verb view', () => {
  const GRID_MD_REL = path.join('Docs', 'canon', 'undertaking-grid.generated.md');
  const VIEW_HEADING = '## Subsystems × verbs';

  /** The view's rows, by subsystem name — the leading bold cell of each table row in the section. */
  const viewRowNames = (): string[] => {
    const md = fs.readFileSync(path.join(REPO_ROOT, GRID_MD_REL), 'utf-8');
    const start = md.indexOf(VIEW_HEADING);
    expect(start, `${GRID_MD_REL} has no "${VIEW_HEADING}" section — regenerate with \`npm run generate-undertaking-grid\``).toBeGreaterThan(-1);
    const rest = md.slice(start + VIEW_HEADING.length);
    const end = rest.indexOf('\n## ');
    const section = end === -1 ? rest : rest.slice(0, end);
    return [...section.matchAll(/^\| \*\*(.+?)\*\* \|/gm)].map(m => m[1]);
  };

  it('gives every registry subsystem exactly one row, and no row a name the registry lacks', () => {
    const rows = viewRowNames();
    const missing = [...SUBSYSTEM_NAMES].filter(n => !rows.includes(n)).sort();
    expect(missing, 'SUBSYSTEM_NAMES members with no row in the view').toEqual([]);
    const foreign = rows.filter(n => !SUBSYSTEM_NAMES.has(n)).sort();
    expect(foreign, 'view rows naming something absent from SUBSYSTEM_NAMES').toEqual([]);
    const duplicated = rows.filter((n, i) => rows.indexOf(n) !== i).sort();
    expect(duplicated, 'subsystems rendered more than once').toEqual([]);
  });

  it('gives every row a status, and every live-touched row a reader or an explicit "nothing reads this"', () => {
    const md = fs.readFileSync(path.join(REPO_ROOT, GRID_MD_REL), 'utf-8');
    const start = md.indexOf(VIEW_HEADING);
    expect(start, `${GRID_MD_REL} has no "${VIEW_HEADING}" section`).toBeGreaterThan(-1);
    const rest = md.slice(start + VIEW_HEADING.length);
    const end = rest.indexOf('\n## ');
    const section = end === -1 ? rest : rest.slice(0, end);
    const statusless: string[] = [];
    const readerless: string[] = [];
    for (const line of section.split('\n')) {
      const m = /^\| \*\*(.+?)\*\* \|(.*)\|\s*$/.exec(line);
      if (!m) continue;
      const [, name, body] = m;
      // Five words since THR-1431: the join became three-way, so a subsystem that owns
      // no kind can still be reached through its operation's home module or as a reader.
      const status = /LIVE-TOUCHED|REACHED-BY-OP|OPEN-ONLY|UNTOUCHED|READS/.exec(body)?.[0];
      if (!status) { statusless.push(name); continue; }
      // The reader column is the last cell; a live-touched subsystem must fill it.
      const reads = body.split('|').at(-1)?.trim() ?? '';
      if (status === 'LIVE-TOUCHED' && reads.length === 0) readerless.push(name);
    }
    expect(statusless, 'view rows carrying no LIVE-TOUCHED / REACHED-BY-OP / READS / OPEN-ONLY / UNTOUCHED status').toEqual([]);
    expect(readerless, 'LIVE-TOUCHED rows with an empty reader column — say who reads it, or say nothing does').toEqual([]);
  });
});
