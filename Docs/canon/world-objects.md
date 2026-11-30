# World objects — the catalogue of things the world keeps

> **Step 0 for any work that adds, names, targets or retires a kind of thing in the world** — an undertaking object, a chip anchor, a new subtype, a content target rule. Load this before `graph.ts`. The generated companion, [`world-objects.generated.md`](world-objects.generated.md), is the current census; this page is what the kinds *mean* and how to change them. Ratified by Christian 2026-09-03 (THR-1394); plan doc [`Docs/plans/2026-09-03-thr-1394-world-object-model.md`](../plans/2026-09-03-thr-1394-world-object-model.md).

**Status:** live · **Owner:** Engine · **Registry:** [`src/data/world-objects.ts`](../../src/data/world-objects.ts) · **UL:** [Graph.md](../ubiquitous-language/Graph.md)

## The rule

A **world object** is a node type (or an edge type, or a slice of `GameState`) plus a subtype the game names. A **variant** is a subtype or a class — never a new node type. The graph unions in `src/types/graph.ts` are the *shape*; this catalogue is the *vocabulary*; the two are pinned to each other by a contract test and a generator that fails by name.

Two words for one thing is the drift this page exists to stop. Where the code word and the game word differ, the game word is the one every player-facing surface and every plan doc uses, and the registry row records both.

## The catalogue

| Kind | What it is | Shape | Classes |
|---|---|---|---|
| **Area** | A multi-hex cluster by dominant terrain, containing its Locations. **Every land hex belongs to exactly one** (THR-1155); the map's dotted borders and labels are a projection of these nodes. Geographic only — political territory is a Faction's `controls` edges. | `region` node | `area` |
| **Hex** | A tile: terrain, features, fog. The one thing that is not a node. | `GameState.tiles[]` | — |
| **Location** | The outer place tier: where mortals live, hold, ruin and wonder. A **Waypoint** — open ground an actor passed through, minted by movement pathing (`loc.transient.*`) — is the `wilderness_waypoint` subtype in the wild class (THR-1616): permanent, since an agent can stand on one mid-journey, and never a durable endpoint. | `location` node without `parentLocationId`; `locationSubtype` | settlement · stronghold · holy_place · ruin · wild · wonder · deposit |
| **Place** | The inner tier — an inn, a granary, a gatehouse, a grove, a spring — inside a Location. Not always built. (Code word: *sublocation*.) | `location` node with `parentLocationId`; `sublocationTypeId` | military · scholarly · arcane · commerce · religious · cultural · underworld · nature · authority · borderlands |
| **Route** | An edge between two Locations that grows an identity node when it becomes nameable, ownable, blockadable or consecrated. A **pilgrim way** is the exception to "between two Locations": it runs from a faith to its holy destination (`sacred_route`, actor → location), and since THR-1632 each Temple congregation holds one to its seat at game start; since THR-1660 a faith-spreading mortal may consecrate more mid-game (`pilgrim_way`, a class of Route in the undertaking registry). | `road` · `trades_with` · `sacred_route` edges; identity node `location:trade_route` | road · trail · trade_lane · pilgrim_way · portal |
| **Mortal** | An individual actor. (Engine word: *agent*.) A **Monster** — a lair's beast — is a class of Mortal, not a kind (THR-1268): an `individual` actor carrying `isMonsterElite` or a `monsterState` card, read only through `isMonster` (THR-1544). Undertaking cells act on a Mortal through `destroy`, and on each class separately: on a person, the plot — a premeditated killing (THR-1430), which never targets a Monster; on a Monster, the hunt (`destroy × monster`, the hunts plan, THR-1559). *(Amended 2026-09-25, THR-1559: this row read "one undertaking cell acts on a Mortal and only one", which the hunt ends.)* A dead Mortal is retained, carrying `deceased`, `deathCause` and `slainBy`, so the chronicle can still name them. | `actor` · `actorType: individual` | monster (via `isMonsterElite` / `monsterState`, not the node discriminator); roles, callings, spotlight tiers are variants |
| **Ascendant** | The player and rival ascendants; an ordinary actor architecturally. | `actor` · `actorType: ascendant` | — |
| **God / Spirit** | Gods and place-spirits; dormant. | `actor` · `actorType: god \| place_spirit` | — |
| **Faction** | A structured social entity holding territory through `controls`. A **Realm** — the game word for a nation — is the `factionClass: 'realm'` variant: the landed polity of a culture, seated at a capital, with a court ladder, minted per domain at worldgen with a per-world definition id `realm.<cultureId>` (THR-1155). A class, not a kind; a Realm is a Faction in every mechanical respect. | `actor` · `actorType: faction` | realm (via `factionClass`, not the node discriminator) |
| **Culture** | A people; mortals and locations `belongs_to` one. | `actor` · `actorType: culture` | — |
| **Company** | A travelling group; never "party". | `actor` · `groupKind: company` | — |
| **Army** | A company kind with stance, supply, momentum. | `actor` · `groupKind: army` | — |
| **Network** | A group that does not travel — a web of people in several places, laid over the map rather than standing on it. Live since THR-1430: founded, widened and run as undertakings; the group phase keeps it (upkeep, cohesion, dissolution) and never moves it. | `actor` · `groupKind: network` | — |
| **Battle** | An engine detail kept as an actor node so participants can `participates_in` it. | `actor` · `groupKind: battle` | — |
| **Companion** | A face that walks with one mortal; never an agent. | `companion` node | — |
| **Item** | A possession. | `artifact` · `attachmentCategory: possession` | arms · mounts_and_beasts · vestments · tomes_and_scrolls · relics_and_talismans · tools_and_instruments · provisions |
| **Legendary artifact** | An item with its own trait graph, bonded rather than possessed. | `artifact_legendary` node | — |
| **Holding** | Not a thing — the *ownership* of a Location, Place or Route. The `owns` edge is the truth; the artifact face is a sheet convenience. (Player word: *freehold*.) | `owns` edge; mirror `artifact:holding` | — |
| **Power** | Spell · bestowal · innate. A **trait node whose subcategory names its class** (THR-1429): `bestowed` for a god's gift, `spell` for one a mortal learned. One shared definition node per spell, minted at seeding from `SPELL_TEMPLATES`, per-bearer state on the edge (THR-1395) — `has_trait` says *wielded* (capped by `SLOT_CAPS.spell`), `knows_spell` says *known* (unlimited). `innate_power` for one a monster is born with (THR-1671): one shared `power.innate.<family>` node per monster family, stamped on a lair's elite at `createNamedElite` with `source: 'innate'`. | `trait` · `subcategory: bestowed \| spell \| innate_power` | spell · bestowal · innate |
| **Condition** | Wounds, diseases, strains, blessings, curses, scars. The *undertaking* object is one mortal's bearing of one — the `has_trait` edge, never the shared definition (THR-1436). | `trait` · `subcategory: condition \| scar` | condition · scar |
| **Trait** | The graph's vocabulary of what a thing *is*: shared definitions, per-bearer state on `has_trait`. Tags refine traits; they are not an object taxonomy. Bearers: a Mortal, a Location or Place, and — since [THR-1521](https://linear.app/threadbare/issue/THR-1521) — an Item or Legendary artifact (`trait.artifact.*`: *Storied*, *Cursed*; a Holding's face never). Reached through each bearer's card (`via` lists all three). | `trait` · `subcategory` ∈ nine | — |
| **Agreement** | A favour owed, or a mark (a secret held as leverage). | `owes_favor` · `knows_secret_of` edges | favor · mark |
| **Standing** | How two parties stand: reputation, relationship arc, quarrel. | `reputation_with` · `relates_to` · `hostile_to` edges | reputation · relationship · quarrel |
| **Ambition** | What a mortal wants. | `ambition` node | — |
| **Undertaking** | A work in progress — bookkeeping, not an entity (THR-1280). | `GameState.strategicState.projects[]` | — |
| **Event** | What happened; the chronicle's substrate. One key: `eventType`. A battle leaves a `battle_fought` Event on the ground it was fought over (THR-1528), and a fight with at least one exchange leaves a `fight_fought` Event where it was fought (THR-1574). | `event` node | — |
| **Sphere · Reach** | Axes of the cosmos, not objects. | `GameState.cosmology` · `ReachDomain` | — |

Templates (`action_template`, `encounter_template`) are authored content that happens to live in the graph — registered as `content`, never a thing a player points at. `resource` and `relationship` were retired from the union in slice 2 with their readers repointed (resources are stocks on a Location; a relationship is the `relates_to` edge). `cosmology` stays DORMANT: its two `contextBuilder` reads are dead in a live world and repointing them is its own ticket. `sublocation` is reader-accepted legacy (THR-1177).

## What the model settles

- **Resources are stocks, not nodes.** A Location carries `properties.resources`; **Deposit** is a Location class over the six extraction subtypes. The economy reads stocks; nothing mints a `resource` node.
- **Traits are shared definitions with edge state.** The `has_trait` edge carries per-bearer state (`TraitAssignmentProperties`: level, acquired tick, source, remaining ticks, visibility). Settled by [THR-1395](https://linear.app/threadbare/issue/THR-1395) (2026-09-03): the three writers that minted one node per bearer — encounter growth, chain mastery, and a spell's `condition_inflict` — now point every bearer at one definition (`trait.experience.<domain>`, `trait.experience.chain.<chainId>`, `trait.condition.<template>`; ids owned by `src/engine/traitShape.ts`). Measured on seed 42 / medium: experience fell from 44 nodes for 44 bearers at tick 30 to **8 nodes carrying 109 bearings at tick 60** — one per reach, capped by construction. The seeded condition catalogue was already one node per kind and did not move. Worlds saved before the change keep their per-bearer nodes and keep accruing onto the edge they already have; nothing mints that shape any more.
- **Attachment is a code umbrella, not a world object.** It spans three graph shapes; the catalogue names each shape by its game word — Item, Condition, Power, Agreement — and never "attachment".
- **A Route is an edge first.** Traversal walks edges. The identity node is grown, never minted first, and only the trade route grows one today. A `road` edge carries `routeKind` (`road` or `trail`); the other classes are their own edge types.
- **The helpers speak the game words.** `isLocationNode` / `isPlaceNode` / `getLocationNodes` / `getPlaceNodes` in `src/engine/sublocationShape.ts`; the code-word names are deprecated aliases for one release.
- **Holding is ownership, not a thing.** The undertaking model targets the Location, Place or Route; the Holding is what a `hold` verb creates.
- **The map keeps two partitions, and they are different objects.** The **Area** is geography — a `region` node, every land hex in exactly one, drawn as the dotted border. The **Realm** is politics — a Faction of class `realm`, drawn as the red border, which is *not stored*: it is a projection of the towns the Realm holds through `controls` (`src/engine/realmProjection.ts`, `REALM_FILL_RADIUS`), so seizing a town moves the border and nothing keeps a second per-hex political truth. They may cross freely; neither derives from the other. A Realm's territory is `controls`, never `owns` — `owns` is the Freehold's edge (THR-1155, THR-1453).

## The four guards

| Guard | What it catches | Where |
|---|---|---|
| **Write-time** | A writer minting a discriminator value no kind claims — named the tick it first happens, once per `(type, value)` per session, never a crash. | `WorldGraph.addNode` → [`src/types/nodeSchema.ts`](../../src/types/nodeSchema.ts) (dev mode) |
| **Contract test** | A union member no kind claims; a `WorldRefKind` no kind projects onto; a class member outside its kind's values; a writer that does not exist; an unregistered value in a generated world. | [`src/data/__tests__/worldObjects.test.ts`](../../src/data/__tests__/worldObjects.test.ts) |
| **Generator** | Drift badges on a two-seed census — UNREGISTERED values and PHANTOM union members / content target names; `--check` exits non-zero above `UNREGISTERED_SUBTYPE_MAX` / `PHANTOM_TARGET_MAX` (both 0). | `npm run generate-world-objects[:check]` → [`world-objects.generated.md`](world-objects.generated.md) + the served [World Objects](../../public/world-objects-reference.html) page |
| **Process** | A kind, class or subtype that reaches code without a name. | This page + the rule below |

## Adding a kind, class or subtype

One PR, three edits, no exceptions:

1. **A row in the registry** — `src/data/world-objects.ts`. A subtype joins an existing kind's `discriminator.values` and a class; a class is a new key in the kind's `classes`; a kind is a new `K({...})` with its `gameWord`, `ulTerm`, `worldRef`, `shape`, `owningSystem`, `writers`, `status`, `note`.
   - `owningSystem` must be a **verbatim** subsystem name from `scripts/subsystems-registry.ts`, and each writer's module domain must be claimed by some row's `domains` — both pinned by `worldObjects.test.ts` since THR-1407. Fix a mismatch on *this* side: renaming a registry row sweeps `interface-contracts.ts`, `drift-scan/interface-coverage.ts` and `lint-plan-doc.ts` with it.
2. **A UL term** — the shard the `ulTerm` names. The game word is the term; the code word is an alias.
3. **A row on this page** — the catalogue table above.

A new kind also takes its place on the **undertaking grid** — [`undertaking-grid.generated.md`](undertaking-grid.generated.md): either a `NOT_AN_OBJECT` reason or a disposition per verb in [`scripts/undertaking-grid-dispositions.ts`](../../scripts/undertaking-grid-dispositions.ts), or `generate-undertaking-grid` fails by name. That is how a new kind cannot arrive without the question "what can a mortal do to one?" being answered.

A **new node or edge type** additionally keeps the load-bearing rule (full design before code — CLAUDE.md § Load-Bearing Architectural Decisions) and names its kind in the same PR; the contract test fails by name on a union member no kind claims, so it cannot be forgotten.

**Cautious expansion, in one sentence:** before a new kind, ask whether it is a class or a subtype of one that exists — the answer is almost always yes, and the registry note on the nearest kind says what was decided last time.

## Game words for things that are not kinds — the word-pair registry

A kind carries its game word beside its code word here (`gameWord`: Place / sublocation). Every **other** term where the player word and the engine word differ — a quantity, a literal, an alias, a band ladder — lives in [`src/data/word-pairs.ts`](../../src/data/word-pairs.ts) (THR-2272): Means / `wealth`, age / `cycle`, freehold / `'holding'`, Congregation / *chapter*, Dissolution threshold / `'broken'`, and the band ladders (Dominion, Heat, Group Cohesion, Memory Word, Means tiers), which it imports or derives from their typed source rather than restating. A code word marked `playerFacing: 'never'` is hunted in the covered player-facing sources (the action catalog, `ui-content.ts`) by [`word-pairs.test.ts`](../../src/data/__tests__/word-pairs.test.ts) against a shrink-only baseline; `npm run check:word-pairs` prints the count. **A new player/code split adds a row there in the same PR as its UL entry**; a pair carried by a kind's `gameWord` stays here, and the test fails on a code word in both.

## Reading it from the game

- **Headless:** `npm run cli` → `objects` prints every kind with its live count in the running world and the write-time warnings raised so far.
- **Browser:** the served [World Objects](../../public/world-objects-reference.html) reference page (Design Reference Wiki → Deep Reference).
- **Chips, and every other link: every kind routes (THR-1490).** A chip, a name in prose, a thread row, a notification — all of them open through one dispatcher, `useRefRouter`, which reads [`src/data/surface-registry.ts`](../../src/data/surface-registry.ts). That registry maps every `WorldRefKind` to the card it opens and the sheet it reaches, and is **total by type**: a kind added to the vocabulary without a row is a build failure. Every kind has a card; only three withhold a *sheet*, and each row quotes the ruling that withheld it.
- **A `worldRef: null` row is not unreachable** — it is reached through its bearer. Such a row carries `via`, naming the kind whose card shows it: a Standing is chips on the two parties' cards, a Holding is the owned place's card, a Battle is read off the armies engaged in it. `surfaceRegistry.test.ts` walks those chains and fails on one that ends nowhere or cycles.
- **Three rows are reachable by nothing, and say so.** Sphere and Reach are axes rather than objects — a Sphere is the accent every card is already coloured by — and the cosmology node is never minted. They carry `noSurface` with the reason, and the pin holds an explicit allowlist of exactly those three, so a fourth is a test edit someone has to argue for.
- The `WorldRefKind` vocabulary itself: [`src/types/worldRef.ts`](../../src/types/worldRef.ts) (THR-1212).

## Stale sources to avoid

- Any page or plan that calls a Place a "room" or a "structure" — both were considered and rejected (a place is not always built).
- Any surface that treats *attachment* as an object type — it is three shapes.
- The `undertaking-objects.ts` registry as it stood before THR-1392 slice 4 — it is redrawn on this catalogue when that ticket resumes.
