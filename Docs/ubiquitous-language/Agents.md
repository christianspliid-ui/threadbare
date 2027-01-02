# Ubiquitous Language — Agents

Content-adjacent shard. Terms covering entities in the simulation: agents, actors, Ascendant, factions, and their relationships.

---

### Agent

**Aliases:** Individual, Mortal Agent
**Also see:** `[[Actor]]`, `[[ActorType]]`, `[[NPC]]`
**Status:** canonical

An individual entity (actor node with `actorType: 'individual'`) in the world simulation. Agents have spatial position, traits, domain capability, relationships, and ambitions. They move, encounter each other, form factions, and develop through tick-driven behavior. "Agent" means a living individual — not all actors are agents.

---

### Actor

**Aliases:** Actor Node
**Also see:** `[[Agent]]`, `[[ActorType]]`, `[[Node]]`
**Status:** canonical

The graph node type (`type: 'actor'`) representing any simulated entity: individual, faction, culture, group, god, or ascendant. The `actorType` property on the node distinguishes the subtype. "Actor" is the graph-level term; "agent" is the semantic term for individuals.

---

### ActorType

**Aliases:** Actor Subtype
**Also see:** `[[Actor]]`, `[[Agent]]`, `[[Faction]]`
**Status:** canonical

The taxonomy of actor subtypes stored in `actor.properties.actorType`: `god`, `ascendant`, `faction`, `culture`, `group`, `individual`. Drives behavior routing, action availability, and encounter scoring. Do not add new actor types without verifying they don't already exist under a different name.

---

### Spotlight tier

**Aliases:** the `spotlightTier` node property (engine); ambient · notable · spotlight; the attention budget; the deciding tier
**Also see:** `[[Agent]]`, `[[Ambition]]`, `[[Undertaking]]`, `[[Thread]]`, `[[Retinue]]`, `[[Chronicle Entry]]`
**Status:** canonical (seated by THR-1348 under delegated seating, 2026-09-22; veto retained)

How much of a mortal the world simulates in full. Three tiers, in order: **ambient** (a face in the crowd — no individual AI), **notable** (named and tracked, promoted by importance), **spotlight** (a fully living individual with their own values, ambitions and choices). **Only spotlight mortals run the decision loop** (`isAutonomousDecisionActor`, shared by the loop and its census), so an ambition held below the spotlight is never carried to the board — it is *silenced*, and `npm run census:reachability` reports it as such. A node with no tier reads as spotlight; that default is pinned and is not to be flipped — mint sites stamp the tier instead.

**Attention follows ambition** (THR-1348, Christian's ruling 2026-09-10). The tier's headcount is the intended attention budget and is not widened. Instead, **an ambition whose template carries a strategic profile pulls its holder into the spotlight** at assignment — the world's builders become the people the player can watch — and, to hold the deciding population flat, **the least-recently-witnessed spotlight mortal with no strategic ambition steps back to notable**. A mortal is *witnessed* when their encounter resolves (`lastWitnessedTick`); one never witnessed steps back first. **A threaded mortal — followed or retinue, any court position but dormant — is never demoted**, nor is the avatar, a mortal commanding an army or seated as a faction's leader or commander, a mortal mid-encounter or mid-undertaking, or one who was themselves pulled. A mortal is pulled **once** (`spotlightPulledTick`); when nobody can step back the pull may run net-additive up to an allowance scaled to the attention budget (`SPOTLIGHT_AMBITION_PULL_OVERFLOW_SHARE` of the deciding population, capped by `SPOTLIGHT_AMBITION_PULL_MAX` — one on a small world, two on a medium one), past which it is refused and the holder stays silenced. Demotion strips nothing the promotion minted. The pull writes one `[[Chronicle Entry]]` (*sets their mind to …*); a demotion writes none.

**Unwatched builders step back** (THR-1523). When no mortal without a strategic ambition can make room, a spotlight **builder** (a strategic-ambition holder, pulled or not) may step back once they are **unwatched**: not *witnessed* **and** no progress on any of their undertakings for `SPOTLIGHT_UNWATCHED_BUILDER_TICKS` (six days), counted from the latest of their witness, their own pull, their work's progress and tick 0. *Unwatched* is not a synonym of *not witnessed*: a builder whose work advances off-screen is not unwatched. A builder who is travelling, **followed** (the Follow button) or threaded never steps back; at most `SPOTLIGHT_UNWATCHED_SWAPS_PER_WINDOW` step back per day. A mortal you kindled is treated like any pulled mortal — six days from the pull, extended by any progress, kept by following them. The stepped-back builder keeps their ambition. The retained dead hold no slot. Behind `SPOTLIGHT_UNWATCHED_BUILDERS_ENABLED`; the ledger's `unwatchedDemotions` and the trace's `demotedReason` name each one.

Code anchors: `src/types/npc.ts` (`SpotlightTier`), `src/engine/npcGraduation.ts` (`hydrateToTier`, `demoteToTier`, `phaseNpcGraduation`), `src/engine/spotlightPull.ts` (`pullHolderIntoSpotlight`, `demotionCandidates`, `readSpotlightLedger`), `src/engine/strategicKindReachability.ts`, `src/data/agent-behavior-constants.ts` (`SPOTLIGHT_AMBITION_PULL_*`, `SPOTLIGHT_WITNESS_WINDOW_TICKS`), trace `spotlight_pull`, `window.__DEBUG.getSpotlightLedger`, CLI `spotlight`.

---

### Ascendant

**Aliases:** The Ascendant, God-Self
**Also see:** `[[The First]]`, `[[Thread]]`, `[[Actor]]`
**Status:** canonical

The player's seat in the world: a powerful former mortal who has transcended to divine status. The player is a god, never a protagonist — the Ascendant is not a directly-controlled player character ("Player Character" was retired as an alias 2026-08-28, THR-1338; the rejected framing). Stored as an actor node with `actorType: 'ascendant'`. Uses the same Domain Capability prerequisite system as mortal agents — no special-cased entity logic. Power level is tunable via constants, not architecturally different.

---

### The First

**Aliases:** Bonded First, First Agent
**Also see:** `[[Ascendant]]`, `[[Thread]]`
**Status:** canonical

The bonded mortal agent who anchors the Ascendant's divine presence in the world. The First is a regular individual agent who has been formally bonded via a `thread` edge. They are the Ascendant's narrative anchor and the primary interface to mortal affairs. Seeded automatically in `?view=game&seeded` — use that URL for all standard testing.

**The First is the first mortal the god threads, by any route** (THR-1644 D3; seated by delegation 2026-10-10, THR-1756). Whoever the god threads first, by Meet The First or by the Agent Thread card, becomes The First. Once a First exists, the meeting no longer fires. After a Return clears the First, the next thread names the next one. "Holds a First" means one rule on both routes: a `thread` edge whose `courtPosition` is `the_first`. The Dormant Thread card frees the slot too, and the Return cooldown gates both routes the same way.

Code anchors: `src/engine/threadingRite.ts` (`resolveThreadWrite`), `src/engine/meetingEncounter.ts` (`isFirstBonded`).

---

### Rite of the Thread

**Aliases:** the threading rite, the rite
**Also see:** `[[The First]]`, `[[Thread]]`, `[[The God's Mark]]`, `[[Formative Test]]`
**Status:** canonical (display term; seated by delegation 2026-10-10, THR-1756; veto retained)

The short ceremony that plays every time the god threads a mortal. The meeting (Meet The First) is its first and fullest form. Later threads get one test and the bond, then the bond alone. **Rites shrink** with how many mortals the god has ever threaded. The meeting plays the full rite, and so does any thread that makes a new First. Threads 2 to `RITE_SHORT_MAX_ORDINAL` (3) play the short rite. Every thread after that is the bond alone. One writer lands every rite's outcomes, whichever route threaded the mortal.

Code anchors: `src/engine/threadingRite.ts` (`applyThreadingRite`, `riteShapeFor`), `src/data/threading-rite-constants.ts` (`RITE_SHORT_MAX_ORDINAL`, `RITE_SURFACE_ENABLED`), trace `rite.applied`. Plan: `Docs/plans/2026-10-06-thr-1644-threading-ceremony.md`.

---

### The God's Mark

**Aliases:** the First's mark, god-given trait
**Also see:** `[[The First]]`, `[[Rite of the Thread]]`, `[[Trait]]`
**Status:** canonical (seated by delegation 2026-10-10, THR-1756; veto retained)

The one trait The First receives at the bond, in their spark's Reach (Iron Will, Golden Tongue, …). It is visible on the sheet and counts like one companion's skill in that Reach, so the First succeeds more often in their own Reach. Only The First gets a mark; later threads get none. On the card route the mark follows the mortal's primary Reach, because that route has no spark.

The mark is a **`destiny`** trait, not `bestowed`. The proposal said `bestowed`, but every `bestowed` trait is a Power that the reward pool deals as loot and the sheet lists as a Bestowed Power. The mark is neither of those things. Only this grant writes `destiny` (THR-1755).

Code anchors: `src/data/meeting-content.ts` (`GOD_GIVEN_TRAITS`, ids `trait.god.*`), `src/engine/firstMark.ts` (`grantFirstMark`, `seedFirstMarkTraits`, `FIRST_MARK_TAG`), `src/data/threading-rite-constants.ts` (`FIRST_MARK_*`).

---

### Thread

**Aliases:** Divine Thread
**Also see:** `[[Ascendant]]`, `[[The First]]`, `[[EdgeType]]`
**Status:** canonical

A `thread` edge type connecting an Ascendant to a mortal agent. Threads are the mechanism by which divine influence flows into the world. Thread stress produces Thread Tugs in the attention system. The Ascendant can maintain multiple threads but the First thread is the anchor.

---

### Retinue

**Aliases:** the ascendant's retinue, the `'retinue'` `[[Court Position]]`
**Also see:** `[[Thread]]`, `[[Court Position]]`, `[[Ascendant]]`, `[[Portfolio Pin]]`, `[[Companion]]`
**Status:** canonical

The mortals an Ascendant holds close — the agents on the far end of a `[[Thread]]` whose `[[Court Position]]` is `'retinue'` — and, by extension, the panel listing everyone the god currently influences. It is a **divine-court** word: it names a god's hold on people it does not own, and it never names anyone travelling alongside a mortal.

**Arbitrated 2026-08-13 (THR-1099): the word means this and only this.** A second candidate sense arrived with `[[Companion]]` — the companion direction used "retinue" colloquially for the people who walk beside one mortal ("just a part of the retinue that gives a bonus"). That sense is **rejected for the word, not for the mechanic**; the mechanic ships as `[[Companion]]`. The court sense keeps the word on three counts: it is already what the player reads (the `Retinue` section heading in `RetinuePanel`), it is already a schema value (`CourtPosition`), and it is already documented in the rulebook — while the companion sense had a better word available and no surface committed to this one. Either assignment was display-vocabulary only, so the tie broke on incumbency, not on schema risk.

Prose therefore never says "retinue" for a mortal's companions, and never says "companions" for the god's threaded mortals.

Code anchors: `src/engine/retinue.ts` (`getRetinueAgents`, `RetinueAgent`), `src/types/influence.ts` (`CourtPosition`), `src/components/Game/RetinuePanel.tsx`.

---

### Faction

**Aliases:** Organization, Group (formal)
**Also see:** `[[Actor]]`, `[[ActorType]]`, `[[Member Of]]`
**Status:** canonical

A structured social entity modeled as an actor node with `actorType: 'faction'`. Agents join factions via `member_of` edges. Factions have agency, goals, and can be created or dissolved dynamically during simulation. Faction behavior is simulation-driven, not hand-scripted.

A Faction may carry a **class** (`factionClass`) naming what kind of Faction it is. `realm` is the first — see `[[Realm]]`.

---

### Realm

**Aliases:** nation
**Also see:** `[[Faction]]`, `[[Area]]`, `[[Culture]]`, `[[hold]]`, `[[World Object]]`
**Status:** canonical

A **Faction whose class is *realm*** (`factionClass: 'realm'`): the landed polity of a culture, holding a territory of Locations through `controls` edges, seated at a capital Location, with a court rank ladder and a leader the succession seam derives or seats. What the map draws as a red political border is the towns the Realm holds, projected onto hexes. A Realm is a Faction in every mechanical respect — ambitions, quests, encounters, reputation, war — and the class only says what kind of Faction it is.

Approved by Christian in attended chat, 2026-09-11 (THR-1453), shipped with THR-1155.

**Never *holdings*** — that noun belongs to the Freehold and the `owns` edge. A Realm's territory is `controls`; a mortal's `[[Holding]]` is `owns`. On Realm surfaces the plain verb is *holds* (*held by the Realm of Wild Storm*), pending the `[[hold]]` arbitration in THR-1449; never `hold` as a code identifier.

**Retired from player-facing surfaces:** *kingdom*, *barony*, *domain*, *province*. The first two survive only as flavour inside a Realm's **name** (*the Kingdom of Wild Storm*), never as a second object; the last two were code words for the same thing and name nothing the player reads.

**Why Realm over Nation as the headword:** register. A nation is a modern political noun; a realm is what a fantasy map draws and what a court sits over — and it leaves *nation* free as the everyday alias.

**A Realm is not an `[[Area]]`.** The two partitions of the map are different objects and may cross: an Area is geography and does not change hands; a Realm is politics and does. Neither derives from the other.

**Its definition is per-world, not static.** A Realm is minted per culture domain at worldgen with `factionDefId: realm.<cultureId>` over a *generated* culture, so no authored string can name one: every by-id definition read goes through `getFactionDefinition`, content scopes itself by class rather than by id, and an aftermath effect reaches one through the `$realm` sentinel. Court ladder: *stranger · subject · yeoman · sworn · thane · counsel*.

---

### Pulling seat

**Aliases:** seat, court (player words)
**Also see:** `[[Faction]]`, `[[Realm]]`, `[[Surplus route]]`, `[[Population]]`
**Status:** canonical

A faction's seat that draws resources in. The seat is where the faction sits — its `homeLocationId`, or for a `[[Realm]]` the town its `controls` edge marks `role: 'seat'`. It **pulls** when its faction holds at least one other settlement, or when at least `SEAT_MIN_INCOMING` (2) `[[Surplus route]]`s run into it (`src/engine/settlementEconomy/seat.ts`, THR-1923). Only a pulling seat can grow past town: a city needs one, a capital needs a Realm's. A seat that pulls nothing stays a town. Read only — no edge marks it. The player word is *seat* or *court*.

Seated by delegation 2026-10-25 (THR-1924).

---

### Congregation

**Aliases:** chapter (code word only — engine comments, `factionMembership.ts`)
**Also see:** `[[Faction]]`, `[[Realm]]`, `[[Fringe]]`, `[[Sphere]]`
**Status:** canonical

One instance of the **Temple of the Spheres** belonging to one living culture: seated at that culture's capital, with its halls only on that culture's heartland, venerating the sphere its people venerated first at worldgen (`veneratedSphere`), and named *The {culture} Congregation of the Spheres*. It belongs to its culture by a `belongs_to` edge. A congregation is a Faction, not a new kind — every congregation shares the `temple_of_spheres` definition, so every Temple content line reads every congregation, and a Temple reputation effect lands on the actor's own congregation. Seeded by the world scenario block (`templeCongregationsPerCulture`, `src/data/world-scenario.ts`); at 0 the world has one world-wide Temple instead.

**Never *chapter* on a player surface** — the glossary uses *chapter* for the encounter reading unit. The code word survives in engine comments for multi-instance factions in general.

Seated by delegation 2026-09-28 ([THR-1661](https://linear.app/threadbare/issue/THR-1661)); shipped with THR-1632.

---

### Fringe

**Also see:** `[[Realm]]`, `[[Congregation]]`, `[[Location]]`
**Status:** canonical

A settlement **outside every culture's heartland** (the culture's provinces) that carries the nearest culture within reach — a weaker, current-only culture link (`belongs_to` with `fringe: true`, half strength, no historical layer). Its mortals are born to that culture and its encounter openings can read that culture's custom, but **it is not territory**: Realm holding, settlement promotion and the map's borders never follow a fringe link. Ruins, lairs and wonders never take one. On a player surface the culture reads *{culture} fringe*, never as full membership and never as a number.

Seated by delegation 2026-09-28 ([THR-1661](https://linear.app/threadbare/issue/THR-1661)); shipped with THR-1632.

---

### Monster

**Aliases:** lair beast, named elite, `isMonsterElite`
**Also see:** `[[Agent]]`, `[[Temper]]`, `[[Opponent Card]]`, `[[Grudge]]`, `[[World Object]]`
**Status:** canonical

A **lair's beast: a class of `[[Agent]]` (Mortal), not a kind of its own.** An individual actor (`actorType: 'individual'`) carrying `isMonsterElite` — the flag `createNamedElite` writes when a lair escalates — or a `monsterState` fighting card. Either marker is enough; every reader asks through the one predicate, `isMonster` (`src/engine/monsters/isMonster.ts`), never the raw flag. Each Monster is minted with a fighting card and a `[[Temper]]`, and its fight clock persists on its node, so several mortals' blows add up on one beast.

**A class, not a kind** (THR-1268). A Monster is a Mortal in the graph's shape — it has a position, it can be fought, scarred, slain and retained dead — so it takes no world-object registry row, no node type and no actorType. The class exists because systems meant for people must leave it out: the plot never targets one, it never graduates to an NPC, lair clearing's challenger scan and social visibility skip it, and no favour is ever owed to a beast. What *does* act on it is the hunt — `destroy × monster`, a mortal's long work of going after a beast from afar for a reason (a scar, a grievance, a den near home).

**Not a Company, Army or Faction.** A monster family's faction definitions name the lair's allegiance; the Monster itself is one creature.

Seated by delegation 2026-09-25 (THR-1559; `Docs/canon/process.md` § User review interface, rule 4).

---

### Reputation

**Aliases:** Standing, Reputation With
**Also see:** `[[Reputation Tally]]`, `[[Reputation Score]]`, `[[Faction]]`, `[[BOND]]`, `[[standing_welcome]]`, `[[reputation_set]]`
**Status:** canonical

**The social score that modifies interactions between a and b.** (Director's wording, verbatim, 2026-08-23.)

Reputation is **directional**: a's reputation with b is not b's reputation with a. Every leg reads outgoing edges from a only. It is always displayed as a **band word**, never a number — `Distrusted / Unknown / Accepted / Respected / Revered` (`REPUTATION_WORDS`). Note the neutral default `REPUTATION_WITH_DEFAULT` (0.5) already bands as **`Accepted`**, so a gate that means "this person has earned something" must test `Respected` or above; gating at `Accepted` admits everyone who has never met you.

Four legs answer it, read through the single API `getReputationWith(graph, aId, bId)` in strict priority order — the first leg that matches wins, and the reading carries which one did as `source`:

| Leg | Store | Covers |
|---|---|---|
| `membership` | `member_of.reputation` | a faction a belongs to — the only leg carrying rank, access, and expulsion |
| `edge` | `reputation_with` edge (THR-1206) | a place, a person, or a faction a does **not** belong to |
| `bond` | `relates_to.trust`, remapped `[-1,1]` → `[0,1]` | a personal relationship |
| `default` | — | nothing has happened between a and b |

Only the **edge** leg is written through this module (`adjustReputationWith`); membership and bond keep their own writers, so a write against a faction a belongs to does not silently mint a second, competing standing.

Until 2026-08-23 the UL defined **none** of the six mechanisms that wore this word, which is how they were able to disagree for as long as they did. Three of the six are separate concepts that keep the word and must not be conflated with this one — `[[Reputation Tally]]`, `[[Reputation Score]]`, and the deprecated `[[reputation_set]]`.

Code anchors: `src/engine/reputation.ts` (`getReputationWith`, `adjustReputationWith`, `REPUTATION_WITH_DEFAULT`), `src/data/domain-words.ts` (`REPUTATION_WORDS`).

---

### Reputation Tally

**Aliases:** reputation_tally, reputationTallies
**Also see:** `[[Reputation]]`, `[[Trait Category]]`, `[[Reputation Score]]`
**Status:** canonical

**What a mortal is becoming known for** — not reputation with anyone. Stored as `reputationTallies` on the actor node, a partial map keyed `<reach>.<polarity>` (`ReputationTallyKey` = `` `${ReachDomain}.${'positive' | 'negative'}` ``, e.g. `heart.positive`, `iron.negative`). Encounter completions increment the key their outcome earned; `phaseReputationTraits` decays every tally by `REPUTATION_TALLY_DECAY_PER_TICK` and mints or removes `reputation`-category traits at the `REPUTATION_LEVEL_*` thresholds, which in turn feed the agent's `{title}`.

The distinction is load-bearing, not pedantic: a tally is one-sided and *about a subject*, where `[[Reputation]]` is directional and *about a pair*. Conflating the two is what produced 171 dead tally writes on keys nothing reads (THR-1207) — a write to an off-axis key is discarded silently, so the fiction reads as if it landed.

Code anchors: `src/types/agent.ts` (`ReputationTallyKey`, `ReputationTallies`), `src/engine/phaseReputationTraits.ts`, `src/data/reputation-trait-content.ts`.

---

### Reputation Score

**Aliases:** reputationScore, world renown
**Also see:** `[[Reputation]]`, `[[Reputation Tally]]`
**Status:** canonical

**How the world at large regards X** — one-sided renown, with no second party in it. A `0–1` number on the actor node's `reputationScore` property, defaulting to `DEFAULT_REPUTATION`, moved by aftermath and complication effects. Retained as a distinct concept, and it **shares the band vocabulary** (`REPUTATION_WORDS`), which is exactly why it reads as the same thing on screen and is not.

Choosing between the three: ask *who is regarding whom*. A pair → `[[Reputation]]`. Everyone, about one subject → Reputation Score. What that subject is becoming known **for** → `[[Reputation Tally]]`.

Code anchors: `src/engine/agentLifecycle.ts`, `src/engine/complicationEffects.ts`, `src/engine/encounterAftermath.ts`.

---

### reputation_set

**Aliases:** reputation_set effect kind
**Also see:** `[[Reputation]]`, `[[Reputation Score]]`
**Status:** deprecated

An aftermath effect kind that **set** a reputation surface to an absolute value. Retired from the authoring vocabulary by THR-1206 — new content expresses a standing move as a *delta* against the pairwise leg instead, so two encounters can no longer overwrite each other's outcome. The handler in `src/engine/encounterAftermath.ts` is deliberately **retained** so saved worlds and already-authored templates keep resolving; do not author new uses, and do not delete the handler.

---

### standing_welcome

**Aliases:** trait.condition.location.standing_welcome
**Also see:** `[[Reputation]]`, `[[Trait Category]]`
**Status:** deprecated

A location-scoped condition marking a person as welcome at a place — the bespoke predecessor of reputation-with-a-place. **Superseded by `[[Reputation]]`'s `edge` leg**, which expresses the same fiction as a directional standing rather than a timed condition. THR-1206 left it with **zero writers**; the definition and its duration constant survive only so saved worlds resolve. A returning-welcome beat is authored as a `reputation_with` move on the place, never by applying this condition.

---

### Rival

**Aliases:** Rival God, Rival Ascendant
**Also see:** `[[Ascendant]]`, `[[Actor]]`
**Status:** canonical

A competing divine entity generated from the World-Soul at world creation. Rivals are not hand-authored — they emerge from the seeded cosmological configuration. The fixed rival pantheon design was rejected; rivals are always procedurally generated. Stored as actor nodes with `actorType: 'god'`.

---

### Portfolio Pin

**Aliases:** Pinned Agent, Portfolio Agent
**Also see:** `[[Agent]]`, `[[Ascendant]]`
**Status:** canonical

A player-marked agent (`isPortfolioPinned: true` on the actor node properties) designated for elevated attention in the UI. Pinned agents receive higher narrative prominence in the digest and thread panel. The Ascendant chooses which agents to pin; unpinned agents still receive full simulation treatment.

---

### Avatar

**Aliases:** Divine Avatar
**Also see:** `[[Ascendant]]`, `[[EdgeType]]`
**Status:** canonical

An agent created as a physical manifestation of the Ascendant's divine presence. Connected to the Ascendant via an `avatar_of` edge. Avatars are rare and structurally distinct from the Ascendant's normal thread-based influence.

---

### Cast range

**Aliases:** Range, card range
**Also see:** `[[Avatar]]`, `[[Thread]]`
**Status:** canonical (Christian, 2026-12-12: "default should be the hex the god stands on, but some cards and some abilities should allow for extension of range ... like dnd spells the answer depends on the 'spell'"; 2026-12-11: "LEANING WORKS ON AGENTS, direct control on god", the presence gives "the ability to play cards on hexes you are in")

How far from the god's presence (the Avatar's hex, moved with the Move button) a card can land. One of five: **touch** (the god's own hex, the default), **circle** (anywhere inside the Circle of influence, so 1 to 4 hexes by rung: the four cards that take and keep a place, First Devotion among them), **near** (2 hexes), **far** (5 hexes), **anywhere**. Authored per card in `src/data/card-reach-content.ts`; enforced by the range gate in `getTargetActionSlots`. A target the god holds a Thread to is reached through the thread from anywhere, and a target with no hex (a Faction) is not bound.

**Display rule:** on screen the word is "Range", in a tooltip; the hand row shows a hex mark and the number of hexes (∞ for anywhere, the circle's ringed dot ◎ for circle, ◎+ once the god's rung has widened the card), and no mark for touch. Never "Reach", which names the eight Reaches.

---

### Circle of influence

**Aliases:** the god's circle, sphere of influence
**Also see:** `[[Avatar]]`, `[[Cast range]]`, `[[Thread]]`
**Status:** canonical (Christian, 2026-12-17: "the gods movement around the board allows them to perceive and influence within their sphere of influence")

The hexes around the god's presence where its hand is strongest. Each rung of the god sets the widest the circle may be (`GODS_CIRCLE_RADIUS_BY_RUNG` in `src/engine/godsCircle.ts`: 1 hex at first, 4 at the last rung), and the places held for the god fill it up to that ceiling (`GODS_CIRCLE_PLACES_FOR_RADIUS`: 2 places for 2 hexes, 5 for 3, 9 for 4; see Held ground), so a god who holds nothing stays at 1 hex (Christian, 2026-12-18, chose "Both" over places alone or seasons alone). A priced card played for a held mortal who stands inside the circle moves the odds `CIRCLE_HAND_SCALE` (1.5) times as far; the roll and the hand on screen read the same number. A Thread still reaches its mortal from anywhere: the circle decides how hard the hand lands, not whether it can. The presence comes to stand where the First is at the bond (`PRESENCE_STARTS_BESIDE_FIRST`) and stands with her from then on: it goes where she goes until the player walks it elsewhere or chooses another held mortal on the rail's "You stand with" row (`GOD_STANDS_WITH_A_MORTAL`, the `stands_with` edge). Each road a held mortal weighs shows the circle's mark in the roads panel: gold when the road ends inside the circle, dim when outside, with the distance in the hover. Not the same as Cast range, which is how far a map card can land.

**Display rule:** on the map, one pale gold line around the circle's hexes. On a scene, a ringed dot (◎) above the hand, gold when the mortal is inside and dim when outside, with the name, what it does, how far it reaches and how many more places would widen it in the tooltip. Never "sphere of influence" on screen, because Sphere names the eight essences.

---

### Held ground

**Aliases:** held place, home ground
**Also see:** `[[Circle of influence]]`, `[[Thread]]`, `[[Avatar]]`
**Status:** canonical (Christian, 2026-12-17: "taking control of and 'building up' economy, power and resources on the board to support your agents")

A place held for the god, and the hexes within `HELD_GROUND_REACH` (1) of it. A place is held when the god controls it (its seat, or a place it claimed with First Devotion or Taken for a God) or a mortal on the god's Thread owns or controls it: the same edges the Dominion way to win counts, locations only (`src/engine/heldGround.ts`). A held mortal's story step on held ground is easier by `HELD_GROUND_EASE` (0.1 of the 0.25 a held story is harder by); the roll and the odds on screen read the same number. Chores, fights and The Apotheosis are not eased. A road a held mortal weighs shows the keep in the roads panel when it ends on held ground. Not the same as the Circle of influence, which moves with the presence and makes cards land harder.

**Display rule:** on the map, one thin clay-coloured line around held ground, thinner and dimmer than the circle's. On a scene, a small keep (♜) beside the odds once anything is held, gold when the mortal is on held ground and dim when not, with the place, its keeper and the distance in the tooltip.

---

### Lesson

**Aliases:** the lessons, onboarding, tutorial
**Also see:** `[[Circle of influence]]`, `[[Claimed place]]`, `[[Held ground]]`
**Status:** canonical (Christian, 2026-12-22: "building the tutorial into how the game slowly uncovers new functionality")

One step in the order the god's own controls arrive: one mortal, move, claim, tend, defend, seek, and bind beside them (`LESSON_TABLE` in `src/data/lessons-content.ts`, `src/engine/lessons.ts`). A lesson opens when the player has done the one before it, or after an idle wait so nobody is stuck, and brings only what it needs: Move and the circle's line; First Devotion; Tended Ground; Held Against Them the moment a rival contests a place; The Seeking Sight and Taken for a God (find hidden ground, then take it) at the second place; Mortal Thread, the free pick of a second mortal, once the First has closed two stories. Until Move opens the presence stays where the First is. Not the same as a rung, which is the god's progression by season.

**Display rule:** a lesson is told by one gift (the same window as the Seat) and never by a hint line on the map. What has not opened is not on screen.

---

### Anchor

**Aliases:** line of sight, invested node
**Also see:** `[[Claimed place]]`, `[[Cast range]]`, `[[Circle of influence]]`, `[[Thread]]`
**Status:** canonical (Christian, 2026-12-22: "the god can invest in certain nodes in the graph (consecreated places, threaded agents and artifacts) that could potentially give line of sight and allow for the casting of god powers in that area")

Something the god has invested in that gives sight and a place to cast from: a claimed place, the seat, a place on a thread, a bound mortal, an item the god has imbued, on whoever carries it (`godAnchors` in `src/engine/anchors.ts`, numbers in `src/data/anchors-content.ts`). An anchor lifts the fog around itself, and a card with the default cast range lands at it without the god walking there. The four place cards (range circle) also land where a deep thread ends, and with the god's rung on any held place under attack and near quiet held places (`earnedReachOf`). A contested place sees but gives no casting; a desecrated one gives neither.

**Display rule:** no word on screen. The range hover and the Places chip hover say what a held place lets you do; an armed card lights the hexes it can land on.

---

### Claimed place

**Aliases:** essence source, wellspring, source
**Also see:** `[[Held ground]]`, `[[Circle of influence]]`, `[[Rival]]`
**Status:** canonical (Christian, 2026-12-21: "the whole essence economy, building map control and building and control locations etc. is not existing yet")

A place the god has made its own with First Devotion or Taken for a God, which then pays the god essence every day (`src/engine/essenceSources.ts`, numbers in `src/data/essence-sources.ts`). It starts new; Tended Ground raises it until it is in flower and pays double. A rival god can contest it (it pays less than half) and then desecrate it (it pays nothing); Held Against Them undoes both. Each claimed place costs upkeep, and each further place costs more than the one before (`SOURCE_UPKEEP_RISE_PER_PLACE`), so about five tended places pay best and more than that is a choice for reach, not income. Several in one sphere pay less each. The first time the god claims a place, the place gives one card that fits it: a town a card that works on towns, a shrine a card for holy sites (`src/engine/placeCards.ts`; Christian, 2026-12-21: gods "manipulate" a town's own economy "or specific magic/holy sites"). A claimed place is also Held ground. The god's seat is not a claimed place: it pays its own fixed term.

**Display rule:** on the god's rail under the seat, a "Places" line with one chip per claimed place: the place's own shape and what it pays a day, red and struck through when desecrated, amber with "!" when contested, gold when in flower. The name, the state and the card to play are in the hover; a press centres the map on it (`src/data/held-places-content.ts`, `views/heldPlacesLine.ts`). A rival's contest or desecration raises a notice that names Held Against Them.

---

### Open move

**Aliases:** move, map move, the map's ask
**Also see:** `[[Claimed place]]`, `[[Circle of influence]]`, `[[Cast range]]`, `[[Lesson]]`
**Status:** proposed (Christian, 2026-12-17, chose "One real decision per chapter"; 2026-12-27 "Y" to fixing "I never did anything on the map except wait")

Something the god can do on the map right now, worked out from the god's own cards, pools and presence (`src/engine/views/godMoves.ts`, words and numbers in `src/data/god-moves-content.ts`). Four kinds, in this order of weight: defend a claimed place a rival contests, walk to a held mortal whose story lies outside the Circle of influence, claim a place the claim card reaches (or walk to a known town just out of reach), tend a claimed place. A card move is listed only when the cast path would take it and a pool can pay it, so a mark never leads to a refusal. At most `GOD_MOVES_SHOWN` (3) are open at once. When a held mortal's chapter closes, the clock is held on the best open move only when it is the first of its kind, a rival is at a place, or the next story lies outside the circle; never in a chapter where a Lesson arrived and at most `GOD_MOVE_ASKS_PER_SEASON` (2) times a season. Not the same as the Move control, which is the god walking by hand.

**Display rule:** on the map, a small card standing above the place: the card's essence price as a number, or the Move mark for a walk. Gold and pulsing while the clock is held on it. The name of the card, what it would pay a day and why it is offered are in the hover. A press aims the card at that place (one more press casts it) or sends the presence there.

---

### Day line

**Aliases:** the still map, "Go on", quiet skip
**Also see:** `[[Open move]]`, `[[The First]]`
**Status:** proposed (Christian, 2026-12-28: "it's also very invisible, frankly, for the player, whether time is running or not")

The line along the top edge of the map that shows whether time runs. Twelve parts, one per tick, so it fills once a day (`src/engine/views/worldClock.ts`, words and numbers in `src/data/world-clock-content.ts`, drawn by `frame/WorldClock.tsx`). Time runs only while nothing needs the player: the clock stops by itself for a scene, an offer, an open move, the god's arrival and a held mortal idle for `IDLE_STOP_TICKS`, once per idle spell.

**Display rule:** gold with a bright leading part while time runs, pale when it stands still, when the map also dims and a card names the reason with one press to look and "Go on". After `QUIET_SKIP_AFTER_TICKS` quiet ticks the clock runs `QUIET_SKIP_FACTOR` times faster until something needs the player.

---

### AxiologicalProfile

**Aliases:** Axiological Profile, Value Profile, Agent Values
**Also see:** `[[ValuePair]]`, `[[Reach]]`, `[[Agent]]`
**Status:** canonical

An actor's signed score across every `ValuePair` — `Record<ValuePair, number>` ranging from −1.0 (flaw pole) to +1.0 (virtue pole). Drives epithet generation, social-encounter responses, ambition selection, and cross-agent compatibility scoring. The eight Reach-bound pairs plus the meta pair `courage_prudence` make nine slots per profile. Definition: `src/types/agent.ts`.

---

### ValuePair

**Aliases:** Axiological Pair, Virtue/Flaw Axis
**Also see:** `[[AxiologicalProfile]]`, `[[Reach]]`
**Status:** canonical

A single virtue-flaw axis composing an `AxiologicalProfile`. The eight Reach-bound pairs are: `mercy_ruthlessness` (Iron), `asceticism_extravagance` (Gold), `honesty_cunning` (Shadow), `tradition_novelty` (Veil), `loyalty_ambition` (Heart), `revelation_discretion` (Eye), `preservation_transformation` (Stone), `sacrifice_survival` (Star). Plus one meta pair: `courage_prudence`. Convention: +1.0 = first pole (virtue), −1.0 = second pole (flaw). The pre-TB-075 pairs `frankness_propriety`, `humility_pride`, and `stoicism_passion` are deprecated; do not reintroduce them.

---

### mentor

**Aliases:** Mentor Agent
**Also see:** `[[apprentice]]`, `[[mentors (edge)]]`, `[[Train Apprentice]]`, `[[Domain Capability]]`
**Status:** canonical

An agent at Domain Capability tier ≥ `MENTOR_MIN_TIER` (currently 6) in any Reach, on the source end of an active `mentors` graph edge. A mentor actively teaches an apprentice through the Train Apprentice initiative. The minimum tier ensures the mentor has genuine mastery to pass on rather than shallow familiarity.

Code anchor: `src/data/mentorship-constants.ts:17`.

---

### apprentice

**Aliases:** Apprentice Agent
**Also see:** `[[mentor]]`, `[[mentors (edge)]]`, `[[Train Apprentice]]`, `[[Domain Capability]]`
**Status:** canonical

An agent at Domain Capability tier between `APPRENTICE_MIN_TIER` and `APPRENTICE_MAX_TIER` (currently 2–4) in the taught Reach, on the target end of a `mentors` edge in `offered` or `training` phase. The tier window ensures the apprentice has enough foundation to learn but still needs a mentor's guidance.

Code anchor: `src/data/mentorship-constants.ts:21,25`.

---

### mentors (edge)

**Aliases:** Mentors Edge, MentorsEdgeProperties
**Also see:** `[[mentor]]`, `[[apprentice]]`, `[[bondQuality]]`, `[[Train Apprentice]]`
**Status:** canonical

Directed graph edge from `mentor → apprentice` carrying the persistent mentorship relationship. Required properties: `domain` (ReachDomain), `progress` (0–1), `phase` (`offered` | `training` | `graduated` | `estranged`), `startedTick`, `lessonsCompleted` (0–4), `bondQuality` (−1..+1). Optional: `initiativeId`, `severedByDivineWill`. The edge persists even after the backing initiative ends — a `graduated` or `estranged` phase is the lasting record of the relationship.

Code anchors: `src/types/graph.ts` `MentorsEdgeProperties`, `src/types/edgeSchema.ts`.

---

### bondQuality

**Aliases:** Bond Quality, Bond Health
**Also see:** `[[mentors (edge)]]`, `[[Train Apprentice]]`, `[[Falling Out]]`, `[[The Surpassing]]`, `[[Quiet Parting]]`
**Status:** canonical

The narrative-derived health of a mentor↔apprentice bond, clamped to `[−1, +1]`. Initial value `BOND_QUALITY_INITIAL` (currently 0.0). Drifts on backing-initiative checkpoints: `BOND_DRIFT_ON_SUCCESS` (currently +0.15) on pass, `BOND_DRIFT_ON_FAILURE` (currently −0.20) on fail. Failures cut deeper than successes heal, reflecting the asymmetry of trust. Decides the terminal arc at graduation: ≥ `GRADUATION_BOND_THRESHOLD` → Graduation or The Surpassing; < `FALLING_OUT_BOND_THRESHOLD` → Falling Out; between the thresholds → Quiet Parting. Force-floored to `SEVER_BOND_QUALITY_FLOOR` (currently −1.0) by the Sever the Bond divine action.

Code anchor: `src/data/mentorship-constants.ts:47–55,59,63,94`.

---

### Train Apprentice

**Aliases:** initiative.train-apprentice, Apprenticeship Initiative
**Also see:** `[[mentor]]`, `[[apprentice]]`, `[[mentors (edge)]]`, `[[bondQuality]]`
**Status:** canonical

A multi-tick `social`-category initiative of type `initiative.train-apprentice` that wraps the mentorship relationship. The `mentors` edge is the persistent relationship; the initiative is the occupation wrapper that drives `progress` toward 1.0 over `MENTORSHIP_BASE_DURATION ± MENTORSHIP_DURATION_VARIANCE` (currently 8 ± 3) ticks, with `MENTORSHIP_CHECK_INTERVAL`-tick (currently 2) checkpoints. An apprentice straying beyond `MENTORSHIP_MAX_SEPARATION_HEXES` hexes (currently 3) fails the initiative.

Code anchor: `src/data/mentorship-constants.ts:29–41`.

---

### The Surpassing

**Aliases:** Surpassing Arc, mentorship.the-surpassing
**Also see:** `[[bondQuality]]`, `[[Train Apprentice]]`, `[[Falling Out]]`, `[[Quiet Parting]]`, `[[Dissolution]]`
**Status:** canonical

Terminal mentorship arc reached when the apprentice's Domain Capability tier in the trained Reach meets or exceeds the mentor's (by `SURPASSING_TIER_DELTA`, currently 0 — equal-or-greater triggers) AND `bondQuality ≥ GRADUATION_BOND_THRESHOLD`. Bittersweet: pride and loss in the same breath. Resolved via `mentorship.graduation` encounter seed with the `mentorship_surpassing` flavor in Phase 1; promoted to its own template `mentorship.the-surpassing` in Phase 2.

Code anchor: `src/engine/mentorshipOutcomes.ts:82–88`.

---

### Falling Out

**Aliases:** Falling Out Arc, mentorship.the-falling-out
**Also see:** `[[bondQuality]]`, `[[Train Apprentice]]`, `[[The Surpassing]]`, `[[Quiet Parting]]`, `[[Dissolution]]`
**Status:** canonical

Terminal mentorship arc reached when `bondQuality < FALLING_OUT_BOND_THRESHOLD` (currently −0.3) at resolution time. Cool failure: seeds the `mentorship.the-falling-out` encounter and creates a `hostile_to` edge if sentiment is below `HOSTILE_THRESHOLD` (currently −0.6), or a negative `relates_to` edge otherwise. The apprentice retains `FALLING_OUT_TRANSFER_FRACTION` (currently 0.5) of the partial Mastery gain — the learning was real even when the relationship wasn't.

Code anchor: `src/engine/mentorshipOutcomes.ts:89–90, 182–204`.

---

### Quiet Parting

**Aliases:** Quiet Parting Arc
**Also see:** `[[bondQuality]]`, `[[Train Apprentice]]`, `[[The Surpassing]]`, `[[Falling Out]]`, `[[Dissolution]]`
**Status:** canonical

Terminal mentorship arc reached when the Train Apprentice initiative completes (`progress ≥ 1.0`) AND `bondQuality` falls between `FALLING_OUT_BOND_THRESHOLD` and `GRADUATION_BOND_THRESHOLD` — neither a proud graduation nor a dramatic rupture. The default "neither great nor terrible" outcome: a competent professional relationship that simply ran its course. The apprentice graduates with partial Mastery gain.

Code anchor: `src/engine/mentorshipOutcomes.ts:92, 218`.

---

### Dissolution

**Aliases:** Dissolution Arc
**Also see:** `[[bondQuality]]`, `[[Train Apprentice]]`, `[[The Surpassing]]`, `[[Falling Out]]`, `[[Quiet Parting]]`
**Status:** canonical

Terminal mentorship arc reached when the backing `train-apprentice` initiative status is `failed`. Bond dissolved by external cause — death, exile, or separation beyond `MENTORSHIP_MAX_SEPARATION_HEXES` tolerance — rather than a natural completion. Unlike Falling Out, Dissolution carries no hostility; both parties were willing but circumstance intervened.

Code anchor: `src/engine/mentorshipOutcomes.ts:79–80, 241`.

---

### Group

**Aliases:** Group Node, Company (player-facing)
**Also see:** `[[Company]]`, `[[Group Cohesion]]`, `[[Actor]]`, `[[ActorType]]`, `[[Faction]]`
**Status:** canonical

The engine-layer collective of `GROUP_MIN_MEMBERS`–`GROUP_MAX_MEMBERS` (currently 2–10) uniquely-named agents who travel and act together. Stored as an actor node with `actorType: 'group'` carrying a `groupType` property. It reuses existing edges only — no new node or edge types: members attach via `member_of`, the leader via `commanded_by`, a shared goal via `pursues`.

`groupType` selects the decision mode: `party` (consensus vote), `squad` (leader decides), `faction_band` (faction objective directs). A group carries **no `located_at` edge** — its position is derived from its leader via `getGroupPosition`, so members' own `located_at` edges remain the sole spatial authority. Do not add `located_at` to a group node; it would create a second, silently-diverging position authority.

Armies also occupy `actorType: 'group'`, so a group is discriminated by `groupType` being present *and* `armyState` being absent (`isCompanyNode`). Never widen a group query to "all `actorType: 'group'` nodes". Distinct from a `[[Faction]]` — a structured, persistent organization — and from an army, which is faction-scale war machinery with an abstract headcount rather than named members.

Code anchors: `src/engine/groups/groupQueries.ts` (`GroupNodeProperties`, `GroupType`, `isCompanyNode`), `src/data/group-constants.ts`.

---

### Company

**Aliases:** the company, Party (internal `groupType` value only)
**Also see:** `[[Group]]`, `[[Group Cohesion]]`, `[[Bless this Company]]`, `[[Draw Together]]`
**Status:** canonical

The player-facing word for a `[[Group]]`. Prose and UI say **company** — or the group's generated proper name — and never "party" (user default, 2026-07-23). "Party" survives only as the internal `groupType: 'party'` value and must not reach player-visible text.

"Group" is the engine term and "company" the narrative one, the same relationship `[[Actor]]` has to `[[Agent]]`.

Code anchors: `src/data/group-constants.ts` (header note), `src/engine/groups/groupNames.ts` (`generateGroupName`).

---

### Companion

**Aliases:** companion attachment, the `'companion'` `AttachmentCategory`
**Also see:** `[[Company]]`, `[[Retinue]]`, `[[BOND]]`, `[[Group]]`, `[[Agent]]`
**Status:** canonical

A person-shaped attachment: a named individual who travels with **one** mortal and grants small, always-on bonuses. A companion is explicitly **not** an `[[Agent]]` — no actor node, no decisions, no movement, no encounter participation. They are gained and lost only through story, and surface as a `[[BOND]]` consequence when an encounter grants or removes one.

The reference frame is Eldritch Horror's Ally cards: a face and a name that travel with you and quietly change what you can do, never a second character to run. Bonuses reach the roll through the ordinary attachment stat-contribution path, so a companion appears as a factor line like any other modifier.

**Not a `[[Company]]`, despite the shared root — this pair is the one to keep straight.** A Company is 2–10 *simulated* agents travelling together, each deciding for themselves; a Companion is one *unsimulated* person riding on a single mortal's sheet. A mortal in a company may also carry companions, and the two never merge into one another. Player surfaces say **"Companions"** for this and never `[[Retinue]]` — see that entry for the 2026-08-13 arbitration that settled the word.

Design: `Docs/plans/2026-08-12-thr-1096-companion-attachments.md`. Code anchors land with the implementation (THR-1096): `NodeType` `companion`, `EdgeType` `accompanies`, `src/engine/companions.ts`.

---

Since 2026-12-31 a companion can also come out of a held mortal's own scenes: a place person she has stood with in two scenes (`met_in_scene` edge) joins her after a won story under the same name, and the `walks_as` edge says which place person the companion is (`src/engine/walksWithHer.ts`).

### Group Cohesion

**Aliases:** Cohesion (group-scoped)
**Also see:** `[[Group]]`, `[[Company]]`, `[[Bless this Company]]`, `[[Freehold]]`
**Status:** canonical

The event-driven 0–1 aggregate on a group node measuring how well a company holds together — its health bar. Starts at `GROUP_COHESION_START_BASE` (currently 0.55, adjusted by formation quality) and moves on events rather than per-tick drift: shared encounter success `+0.06`, failure `−0.08`, a positive member-to-member social `+0.03`, a member's death `−0.15`, each registered dissent `−0.04`.

UI renders a **prose state**, never the number (`getCohesionState`): `bound` at or above `GROUP_COHESION_BOUND_THRESHOLD` (0.75), which also earns the resolution bonus; `holding` at or above `GROUP_FRAY_THRESHOLD` (0.4); `frayed` at or above `GROUP_DISSOLUTION_THRESHOLD` (0.15), where the fray drama pool activates; and `breaking` below that, where dissolution triggers. The DebugPanel is the one surface that shows the raw value.

This is the group-scoped sense only. Army cohesion is a separate quantity on the sibling army system — do not conflate the two.

The `holding` band is a **participle** — the company *is holding*, one notch below `bound`. It is not the count noun "a holding"; that ownership sense is player-facing as `[[Freehold]]`, which see for the full disambiguation (THR-1314).

Code anchors: `src/engine/groups/groupQueries.ts` (`getCohesionState`, `CohesionState`), `src/data/group-constants.ts`.

---

### Draw Together

**Aliases:** company.draw_together, The Gathering Thread
**Also see:** `[[Group]]`, `[[Company]]`, `[[Thread]]`, `[[Bless this Company]]`, `[[Ascendant]]`
**Status:** canonical

The Ascendant action (`company.draw_together`, Heart reach, 4 essence) that spends essence to make scattered threaded mortals converge until a company forms among them. It targets one threaded mortal — the convergence *anchor* — and stamps a convergence pull on the anchor plus every living, ungrouped, threaded mortal within `DRAW_TOGETHER_RADIUS_HEXES` (currently 8).

While the window holds (`DRAW_TOGETHER_DURATION_TICKS`, currently 36), each pulled mortal's own encounter candidates are boosted by up to `DRAW_TOGETHER_PULL_WEIGHT` in inverse proportion to hex distance from the anchor. It is a **tilt on their own choices, never a command**: the mortals bend their roads without quite knowing why, and a company that then forms among them records `cause: 'draw_together'`. Fail-soft on a missing, non-mortal, or unthreaded anchor; it fires without refund even when no eligible mortals are in range. (That clause said "no companions are in range" until THR-1099 seated `[[Companion]]`; it always meant *other threaded mortals to form a company with*, never companion attachments.)

Code anchors: `src/data/unified-action-templates.ts` (`company.draw_together`), `src/engine/graphOpExecutor.ts` (`draw_together` op), `src/engine/encounterScoring.ts` (`computeConvergenceBonus`).

---

### Bless this Company

**Aliases:** company.bless, Blessing of the Bound Road
**Also see:** `[[Group Cohesion]]`, `[[Company]]`, `[[Group]]`, `[[Ascendant]]`
**Status:** canonical

The Ascendant action (`company.bless`, Heart reach, 4 essence) that spends essence to steady a company: an immediate `BLESS_COMPANY_COHESION_DELTA` (currently +0.2) cohesion boost plus a dispute-suppression window of `BLESS_COMPANY_DURATION_TICKS` (currently 24 ticks, two in-game days), stamped as `blessedUntilTick` on the group node.

While the window is open, `isGroupBlessed` suppresses negative dissent, fray-driven dissolution, and movement dissent — the small resentments that pull a band apart lose their teeth. It targets a group actor; because armies share `actorType: 'group'`, the graph-op gates on `isCompanyNode` and fails soft on an army.

Code anchors: `src/data/unified-action-templates.ts` (`company.bless`), `src/engine/graphOpExecutor.ts` (`bless_company` op), `src/data/group-constants.ts`.

---

### Broken

**Aliases:** Broken mortal state, broken agent
**Also see:** `[[Rebuild Road]]`, `[[Dissolution Threshold]]`, `[[Agent]]`
**Status:** canonical

The behavioural state of a mortal whose quintessence has fallen into `BROKEN_ENTER_STATE` (`'critical'`). A Broken mortal is **out of the story**: they decline encounter candidacy except for `[[Rebuild Road]]`s, and they drift homeward toward tended ground.

Not dead and not wounded — worn out of the narrative for a while. The state is **mendable and common by design**; death stays rare and stays owned by the existing zero-state paths. Erosion alone can never reach zero (`QUINTESSENCE_RATIO_FLOOR`).

Release has **hysteresis**: a Broken mortal must climb past `BROKEN_EXIT_STATE` (`'strained'`), which is deliberately above the entry threshold, so an agent cannot flicker in and out tick by tick.

**Read it through `isBrokenMortal()`, never by comparing against the threshold enum literal.** The literal `'broken'` is a different concept — see `[[Dissolution Threshold]]`.

The *consequences* ship behind `BROKEN_GATE_ENABLED = false`. Erosion scaling, the `brokenSince` bookkeeping, and every trace stay live regardless, so telemetry accrues before the gate opens. Code: `src/engine/brokenState.ts`, `src/data/nudge-constants.ts`.

---

### Dissolution Threshold

**Aliases:** the `'broken'` QuintessenceThresholdState literal
**Also see:** `[[Broken]]`
**Status:** canonical

The existing `QuintessenceThresholdState` literal `'broken'` — quintessence ratio zero, the zero-state.

**This is a naming-collision fix, not a new mechanic.** The code literal predates the `[[Broken]]` mortal state and is untouched; the UL says "Dissolution threshold" in prose so the two never get conflated. They are genuinely different: the Dissolution Threshold is a *ratio band* at zero, while `[[Broken]]` is a *behavioural state* entered at `'critical'` and released at `'strained'`. An agent can be Broken without being anywhere near dissolution.

When you read `'broken'` in a `QuintessenceThresholdState` comparison, that is this term. When you read "broken mortal", that is the other one.

---

### Undertaking Verb

**Aliases:** verb × object, cell (a verb on one object type), `UndertakingVerb` / `UndertakingVerbVariant` (engine)
**Also see:** `[[Undertaking]]`, `[[Work]]`, `[[World Object]]`, `[[Rivalry]]`, `[[Grudge]]`, `[[Motive gate]]`
**Status:** canonical

The six things a mortal's work can do to a thing the world keeps (Christian, 2026-09-03): **Create** makes one; **Change** alters one — *raise* one's own, *lower* another's; **Use** spends what one gives; **Control** takes one — *claim* an unheld one, *seize* another's; **Destroy** unmakes one (the object as it was is gone — ruined, razed, disbanded, split, exposed); **Observe** learns one. The four data verbs plus the two the game adds, ownership and yield. Lower, seize and destroy are `[[Motive gate]]`d — licensed only by a `[[Grudge]]`, a `[[Rivalry]]`, a contested ambition or a faction war held toward whoever owns the target. A *cell* is one verb on one `[[World Object]]` kind; the grid of every kind × every verb is generated (`Docs/canon/undertaking-grid.generated.md`). The plain verb is the model's; the word the player reads is the object's (a warband is *raised*, a masterwork *crafted*).

---

### Undertaking

**Aliases:** strategic project, the `StrategicProjectRuntime` (engine)
**Also see:** `[[Work]]`, `[[Kind Row]]`, `[[Christening]]`, `[[Failure-Name Register]]`, `[[Freehold]]`
**Status:** canonical

A multi-tick project an agent takes on of its own motion — the proactive counterpart to an `[[Encounter]]`, which the world offers *to* an agent. An undertaking runs to completion or failure across ticks and, on completion, leaves a `[[Work]]` behind.

The word was settled by THR-1281's grammar verdict and used throughout THR-1297's six slices, but was never filed here; this entry closes that gap (THR-1314) rather than proposing anything new. Each undertaking is declared by a `[[Kind Row]]` and its verbs come from the strategic packs — a row declares what a verb *builds* and how the world can take it back, never whether the verb is offerable.

Code anchors: `src/engine/strategicActionLifecycle.ts`, `src/types/strategicAction.ts` (`UndertakingKindId`, `UndertakingKindRow`), `src/data/undertaking-kinds.ts`.

---

### Kind Row

**Aliases:** undertaking kind row, a `UndertakingKindRow`
**Also see:** `[[Undertaking]]`, `[[Work]]`, `[[Freehold]]`
**Status:** canonical

A registry entry declaring one kind of `[[Undertaking]]`: the CRUD closure for one kind of `[[Work]]` — what builds it, what changes it, and, non-negotiably, what can undo it.

**A row must name at least one reachable, motive-gated destroy.** This is the rule the registry exists to enforce, stated in THR-1297 §1 as *"until a kind can be undone, it is not a kind"* — the registry shipped deliberately **empty** in slice 2 rather than register rows against create verbs, and the rows arrived only in slice 5 alongside the destroy verbs that undo them. Registering a row whose destroy does not exist, or exists ungated, is the vacuous satisfaction the plan names as a kill criterion.

Adding a kind is a row, not a code path (NFP #1). A malformed row is a build-time failure via the schema test, never a runtime throw; `validateKindRegistry` returns named problems rather than a boolean.

Code anchors: `src/data/undertaking-kinds.ts` (`UNDERTAKING_KIND_ROWS`, `validateKindRegistry`, `getUndertakingKindRow`), `src/data/strategic-action-constants.ts` (`MOTIVE_GATE_KINDS`).

---

### Work

**Aliases:** the work, a completed undertaking's object
**Also see:** `[[Undertaking]]`, `[[Christening]]`, `[[Kind Row]]`, `[[Freehold]]`, `[[Failure-Name Register]]`
**Status:** canonical

The named object a completed `[[Undertaking]]` leaves behind — the thing that outlives both its maker and its owner. A road, a hall, a mine, a network, a masterwork.

A work is not a new node type: it is an ordinary world node (location, sublocation, resource, artifact) that has been through `[[Christening]]`. What makes it a work is that it carries an earned proper name and, usually, an `owns` edge naming whoever holds it — see `[[Freehold]]`.

Names are a pure function of the named node's id (NFP #3), with phonetic flavour drawn from a *separately salted* stream so that whether a culture signature is available cannot shift the main sequence. The namer never throws, never returns blank, and never lets a raw template or kind id reach a player surface: the ladder is anchored name → flavoured name → possessive → terminal family noun.

**One set of naming primitives, two grammars.** `generateWorkName` generalises the primitives the company namer already had (possessive, seed rule, fallback discipline); the company namer's own pattern set and draw sequence are deliberately untouched, since folding companies onto the work grammar would have re-rolled every company name in every existing world.

Code anchors: `src/engine/naming/workNames.ts` (`generateWorkName`, `workingName`, `possessive`, `WorkNameContext`), `src/engine/naming/__tests__/groupNameStability.test.ts`.

---

### Christening

**Aliases:** the christening, naming-at-completion
**Also see:** `[[Work]]`, `[[Undertaking]]`, `[[Freehold]]`, `[[Failure-Name Register]]`
**Status:** canonical

The moment a `[[Work]]` earns its proper name: **at completion, and only at completion.**

Until then the work carries a **working possessive** — `workingName` renders "Corran's Road", the maker's name plus a family noun — because an undertaking in progress belongs to whoever is doing it, while a finished one belongs to the world and takes a proper name (THR-1291 §2). **Failures are never christened**; what a visible failure leaves is a register entry, not a name — see `[[Failure-Name Register]]`.

Fail-soft (NFP #4): a christening that cannot resolve leaves the created node's minted name untouched and returns `undefined`. **A christening that cannot happen is not an error.** Where the same mutation already granted the work as a `[[Freehold]]`, the bearer-side face is refreshed in the same pass rather than at the next reconcile, so the character sheet and the world never disagree about what a thing is called even for one tick.

Code anchors: `src/engine/strategicActionLifecycle.ts` (`christenCompletedWork`, `nounForCreatedNode`), `src/engine/naming/workNames.ts` (`workingName`).

---

### Failure-Name Register

**Aliases:** failure scar, the register, `failureScars`
**Also see:** `[[Christening]]`, `[[Work]]`, `[[Undertaking]]`
**Status:** canonical

Where a **visible** failed `[[Undertaking]]` is recorded on the ground it failed on, so that failure leaves a story artifact rather than dead air — "Corran's Folly".

**A register, not a name.** The distinction is deliberate (THR-1297 review ruling 2.2): the work earned nothing, but the ground remembers that someone tried here and it went badly. That is a fact about the place, not a name the work earned — which is why it is never a `[[Christening]]`.

**Clean failures write nothing.** The caller gates on the residue class (`undertaking_failed_visible`), not the namer, so an undertaking that fails without visible residue leaves the site untouched.

Additive by construction (NFP #6): entries are a property array on an existing location node, so nothing is minted and no reader that does not know about scars is affected.

Code anchors: `src/engine/strategicActionLifecycle.ts` (`recordFailureScar`), `src/engine/naming/workNames.ts` (`generateFailureScarName`, `FAILURE_SCAR_LEXICON`).

---

### Freehold

**Aliases:** the `'holding'` `AttachmentCategory` (engine literal only)
**Also see:** `[[Work]]`, `[[Undertaking]]`, `[[Group Cohesion]]`, `[[Companion]]`, `[[Attachment]]`
**Status:** canonical

The attachment category for a place or resource an actor owns — a mine, a road, a hall. Seize-transferable and exempt from slot caps, and earned through an `[[Undertaking]]` rather than looted.

**The `owns` edge is the authority; the freehold attachment is a face.** A freehold is three objects that must agree: the world object node (an existing type — the module never mints it), the `owns` edge actor → object, and the bearer-side attachment held via `possesses`, which is pure bookkeeping. Where edge and face disagree the edge wins and the face is re-minted — never the reverse. **Nothing downstream may decide ownership by reading the face.**

Deliberately **not** a `PossessionSubcategory`: a freehold is a different *kind* of thing from an item in a bag, so `categoryWeights` stays freehold-free and `rewardCategoryNodeQuery` answers `null` for it on purpose. It is uncapped by construction — an absent `SLOT_CAPS` row reads as uncapped, so freeholds need no exemption logic anywhere.

**This is a naming-collision fix, not a new mechanic (THR-1314).** The engine literal is `'holding'` and is **untouched**; the UL and every player surface say *freehold*, so the two never get conflated — the same engine-term/narrative-term split `[[Group]]`/`[[Company]]` and `[[Dissolution Threshold]]`/`[[Broken]]` already use. The word "holding" was measured as a **six-way** player-facing collision, not the two-way one the proposal assumed: it renders as the `[[Group Cohesion]]` band, the mandate trend, an army's defensive stance, the ascendant bar's steady state, a Fury tier word, and a `hunger.preserve` remembrance word. Every one of those is a **participle** meaning *steady, enduring*; the ownership sense was the lone count noun, so it is the sense that moved. Renaming the engine literal instead was measured at ~30 identifiers, five strategic verbs and ~500 sites — a destructive sweep (against NFP #6) that would still have left the other five senses colliding.

When you read `'holding'` as an `AttachmentCategory`, that is this term. When you read "the company is holding", that is `[[Group Cohesion]]`.

Code anchors: `src/engine/holdings.ts` (`grantHolding`, `reconcileHoldingFaces`, `refreshHoldingFaceNames`), `src/types/attachments.ts` (`AttachmentCategory`, `ATTACHMENT_CATEGORY_NAMES`), `src/data/attachment-slot-constants.ts` (`SLOT_TAG_DISPLAY_NAMES`).

---

### Undertaking Contract

**Aliases:** the undertaking contract; `check:undertaking` (the command that runs it)
**Also see:** `[[Undertaking]]`, `[[Kind Row]]`, `[[Batch Brief]]`, `[[Work]]`, `[[Undertaking Verb]]`
**Status:** canonical

*Seated 2026-09-03 (THR-1390); the implementation is THR-1300 slice 1.*

The authoring-time contract a strategic action template must satisfy to be **contract-complete** — the undertaking factory's machine gate. Ten blocks, ordered structural-first so a template missing its `[[Kind Row]]` is told that before it is told about a weak sentence: `identity`, `kind_membership`, `counter_play`, `cast`, `creation`, `bands`, `board`, `reachability`, `register`, `tokens`.

**It composes the validators that already exist rather than restating them** — kind membership and counter-play through `validateKindRegistry`, board authoring through `findMotivationDefects`, register through the encounter line's own `countVagueness` / `countSecondPerson` detectors at the encounter standard. A gate that re-implements one of those is a second rule that will drift.

**A named, shrinking ratchet instead of exemptions.** `UNDERTAKING_RETROFIT_PENDING` holds the templates that predate the contract; there are no exemptions and no per-template escape hatch. The runner exits non-zero when an unlisted template fails **and equally when a listed one now passes** — a stale ratchet entry is a lie about the corpus, and that second exit condition is what makes the list shrink.

**Not the Composition Contract.** That is the encounter line's sibling gate (`src/data/content-eval/compositionContract.ts`), and it decided this one's shape: same blocks-and-violations structure, same warn channel that prints without failing, different substrate. **Passing one says nothing about the other.** Law 56 also inverts between them — undertaking chips are engine-derived, so chip backing holds by construction and the leak is prose *claiming* state, which the `creation` write-set rule gates.

Code anchors: `src/data/content-eval/undertakingContract.ts` (`UNDERTAKING_BLOCKS`, `checkUndertakingContract`, `buildUndertakingContractContext`), `src/data/content-eval/undertakingRetrofitPending.ts` (`UNDERTAKING_RETROFIT_PENDING`), `scripts/check-undertaking.ts`, `Docs/canon/undertakings.md`.

---

### Calling

**Aliases:** the `calling` / `callingTitleKey` / `callingSinceTick` node properties (engine); "what the world calls them"
**Also see:** `[[Undertaking]]`, `[[Ambition]]`, `[[AxiologicalProfile]]`, `[[Moment]]`, `[[Chronicle Entry]]`
**Status:** canonical (seated by THR-1380 with the THR-1299 implementation)

The player-visible identity title a mortal carries for what they do — *Trader*, *Reaver*, *Mender*, *Spider*. **Derived, never stored as a stat**: a deterministic argmax over the naming table (`src/data/calling-content.ts`) from the mortal's leading reach pair, their active `[[Ambition]]` (its category and the undertaking kinds its templates build — the volatile input, weighted heaviest), and their personality lean. It replaces the retired `BehaviorFamily` as the readable pattern (THR-1281 §7b): the family enum survives as mechanics for the docs 4/6 conversion, but no player surface renders a family word.

A calling **recomputes only on a life-change** — an ambition taken up, completed or abandoned; an undertaking finished; a reach tier crossed — never per tick, and a challenger replaces the incumbent only past both hysteresis gates (`CALLING_MIN_HOLD_TICKS`, `CALLING_SCORE_MARGIN`). A change on a spotlight mortal is a `[[Chronicle Entry]]` (`calling_changed`); every derivation traces `calling_change` with both scores. A mortal the scorer cannot place — no capabilities, no ambition — stays unnamed and renders the fallback title.

**Disambiguation.** The faction verb *Kindle a Calling* (`factionGovernanceVerbs.ts`, THR-433) biases a faction's latent ambition candidates and is unrelated to this term; the agent sense is the primary UL entry, and the verb keeps its authored name as a fixed phrase.

Code anchors: `src/engine/calling.ts` (`deriveCalling`, `recomputeCalling`, `getCallingPresentation`), `src/data/calling-content.ts` (`CALLING_ROWS`, `BEHAVIOR_FAMILY_TO_CALLING`), `src/data/strategic-action-constants.ts` (`CALLING_*`), `window.__DEBUG.getCalling`.

---

### Moment

**Aliases:** undertaking moment, `UndertakingMomentRecord` (engine), moment card / moment badge (surfaces)
**Also see:** `[[Undertaking]]`, `[[Follow]]`, `[[Chronicle Entry]]`, `[[Encounter]]`
**Status:** canonical (seated by THR-1380 with the THR-1299 implementation)

What a long work says to the player — one of six turns of an `[[Undertaking]]`: `started` (its founding), `at_cost` (a step dearly bought), `complication` (serious trouble, naming the lost cast member where the binder lost one), `fork` (doubling down after repeated halts), `abandoned`, and `completion`. Every moment lands as a `TickEvent` **and** as a record in `state.pendingUndertakingMoments`, a capped queue with one writer, and traces `moment_surface` as it is queued, opened, acknowledged or dropped.

A moment has a **presentation** stamped at emission and never recomputed — *interrupt*, *badge* or *none* (THR-1279 ruling 2.1). An interrupt stops the world and opens the moment card; a badge waits on the mortal's thread row as the recovery route and opens the same card; acknowledging never destroys the record, the badge counts it until it ages out. Only a `[[Follow]]`ed mortal's moments interrupt, and only the first at-cost step per work does; foundings always badge.

**Disambiguation.** Not the retired encounter concept *Defining Moment* (a rejected authored-choice scene, see Encounters.md): a moment is reported, never chosen.

Code anchors: `src/engine/undertakingCheckpoints.ts` (`buildMoment`, `resolveMomentPresentation`), `src/engine/undertakingMoments.ts` (the queue's writer), `src/components/Game/MomentCard.tsx`, `src/components/Game/momentBadgeModel.ts`, `src/data/moment-card-content.ts`.

---

### Follow

**Aliases:** followed / following, `followedAgentIds` + `mutedAgentIds` (engine), the follow toggle (surfaces); **mute** is its negative
**Also see:** `[[Thread]]`, `[[Court Position]]`, `[[Retinue]]`, `[[Moment]]`, `[[Ascendant]]`
**Status:** canonical (seated by THR-1380 with the THR-1299 implementation)

The attention the player confers on a mortal, which upgrades that mortal's `[[Moment]]`s from badge to interrupt. One predicate, three terms: a mortal is followed when they are on the explicit list *or* the Ascendant's `[[Thread]]` to them sits at the `the_first` or `retinue` `[[Court Position]]` — and in both cases not muted. A `dormant` or `watched` thread does **not** follow, so `thread.dormant` means what its text says on both channels. **Mute** is the un-follow of a bond-followed mortal: it drops the interrupt upgrade and nothing else — the thread stays, the moments still queue and badge. Follow state is game state, per save, never a preference.

The affordance renders the three-way read honestly — *Following*, *Followed by bond*, *Muted* — on the arc panel and on the encounter that concerns the mortal, and the single writer decides mute-versus-unfollow from the state of the world, never the surface. Copy on the affordance keeps *retinue* in its court sense only (THR-1099 arbitration); it never means travelling companions.

Code anchors: `src/engine/followedAgents.ts` (`isFollowed`, `followAgent`, `unfollowAgent`, `getFollowState`), `src/components/Game/FollowToggle.tsx`, `window.__DEBUG.followAgent` / `unfollowAgent` / `getFollowedAgents`.

---

### Grievance

**Aliases:** vendetta (prose), the `grievance` block on a `pursues` edge (engine)
**Also see:** `[[Grudge]]`, `[[Heat]]`, `[[Undertaking]]`, `[[Broken]]`, `[[AxiologicalProfile]]`
**Status:** canonical

A drive minted from a harm — an ambition that names *who it is against*. Where an ordinary ambition says what an agent wants, a grievance says what they want **and because of whom**.

**Not a node type and not a new ambition.** A grievance is the optional `grievance` block on an ordinary `pursues` edge: `grievance: true`, `culpritAgentId`, `harmMagnitude`, `heat`, `chainDepth`. It is therefore **per-instance, not per-ambition** — two mortals avenging two different harms pursue the same ambition, and only their own edge knows whose harm it was. Milestone conditions read the culprit off the edge they are being evaluated for (`grievance_culprit_eliminated` carries no fields for exactly this reason), which is what makes a vengeance beat authorable without an author naming a target nobody can know at authoring time.

**One slot per agent.** A repeat harm from the same hand *feeds* the standing grievance's heat (`GRIEVANCE_HEAT_FEED`, below 1.0 so a second injury reignites rather than stacks); only a decisively heavier harm takes the slot (`GRIEVANCE_REPLACE_RATIO`, above 1.0 so ties and near-ties never displace and the agent never trades the slot back and forth pursuing neither). Nobody queues vendettas.

**A vendetta may take an ordinary want's slot** (THR-1383). A mortal whose two ambition slots are full is offered only grievance-class drives, and only for a harm at or above `GRIEVANCE_DISPLACE_MIN_MAGNITUDE`; the drive **displaces** the *secondary* want, which closes as `abandoned` with `abandonedReason: 'displaced_by_grievance'`, traced as `ambition_displaced` and told to the chronicle. The primary is never displaced. A harm done to a faction reaches its **leader** through a second `participated_in` target edge tagged `viaFactionId`; the mint window `MINT_LOOKBACK_TICKS` is derived from the two pass cadences so every harm is offered to exactly one pass.

**Who can hold one.** A victim who cannot carry it — dead, or `[[Broken]]` — passes it to kin or closest sworn bond. An **ambient** victim gets a `[[Grudge]]` instead of a drive: an agent who never consults the decision board would otherwise carry a promise the world cannot keep. Chains stay shallow — past `GRIEVANCE_CHAIN_DEPTH_MAX` (2), further victims get grudge edges only, whatever their tier, so one razed village does not end with every agent in the region pursuing somebody. **The god is never a party:** no mortal holds a grievance against the Ascendant.

**Four ways an account closes**, and the asymmetry between them is why the loop terminates rather than compounding. *Satisfaction* (the grievance's own ambition completes, or the culprit dies) and *settlement* (somebody buys the quarrel off) deliberately write **no** grudge edge; *cooling* (see `[[Heat]]`) and replacement both do. A grudge is what remembers an account that was never closed — writing one after a successful revenge would leave the pair *more* hostile than the harm did, and no chain could ever end. *Suppression* is the fourth: a **proportionate** reprisal mints nothing back, and only an answer overshooting `GRIEVANCE_OVERSHOOT_RATIO` re-opens the account, which is what ends most feuds at one round by construction rather than by a cap.

Code anchors: `src/engine/grievance/grievanceLifecycle.ts` (`GrievanceSeed`, `resolveGrievanceDisposition`, `findActiveGrievanceEdge`, `satisfyGrievance`, `settleGrievance`, `demoteGrievanceToGrudge`), `src/engine/ambitionTick.ts` (`MINT_LOOKBACK_TICKS`, the displacement block at the mint gate), `src/engine/grievance/undertakingOutcomeNode.ts` (the leader edge), `src/types/ambition.ts` (the `grievance` block, `abandonedReason`, `grievance_culprit_eliminated`), `src/data/grievance-constants.ts`, `src/data/ambition-minting-rules.ts`.

---

### Grudge

**Aliases:** standing blood, a `hostile_to` edge with an *injury* provenance
**Also see:** `[[Rivalry]]`, `[[Covet Rivalry]]`, `[[Grievance]]`, `[[Heat]]`, `[[Falling Out]]`, `[[Company]]`, `[[Group]]`
**Status:** canonical

The standing hostility between two actors *where one has wronged the other*: a **bidirectional** `hostile_to` edge stamped with the tick it began and an injury `cause`. Relationship colour, **not a driver** — a grudge never puts anything on the decision board by itself, with one exception: **two grudge-holders standing in the same place can boil over into a `[[Duel]]`** (THR-1558 — the colocation phase rolls for it, on the pair's own stream; `old_quarrel`, a rivalry, never does). Bidirectional because a grudge is a state of the relationship rather than of one party: having razed someone's home puts you at odds with them whether or not you feel wronged in return. *(Amended 2026-09-25, THR-1558: "bidirectional" is the writer's rule, not an invariant of the edge. A failed plot writes a **one-way** `attempted_killing` hostility on the survivor, and skips the write when an edge already exists; a `faction_war`-licensed plot can therefore leave a grudge only the survivor holds. Readers must accept either direction — the duel trigger does.)*

**Not every `hostile_to` is a grudge (THR-1391).** The edge carries two readings and the motive gate names both. A provenance in `GRUDGE_PROVENANCE` — `group_engagement`, `mentorship_break`, `grievance_cooled`, `attempted_killing` (THR-1430), `command_seized` and `usurpation_failed` (THR-1438), and `blood_drawn` (THR-1548: a fight that struck one of them down and left them alive, toward a monster as readily as a mortal) — reads as a **grudge**: one wronged the other. *(Corrected 2026-09-25, THR-1548: the list here had stopped at three while the gate's set grew to seven.)* *Any other* provenance, and **no provenance at all**, reads as a `[[Rivalry]]`: the two are merely in each other's way. Grudge is the more specific reading of the same edge, so a caller that accepts both is told `grudge` when an injury is on it and `rivalry` when none is. The carve-out is load-bearing rather than tidy: the re-ignition rule and the vendetta lane key on the *injury* reading, so a rivalry cannot mint a vendetta by itself — only the harm it licenses can.

**One edge with a provenance field, not two senses.** The word already appeared in canon prose for band contests — *"There is blood between them and …"* — before the reactive loop existed, and the two uses are the same mechanism, not a collision. Band opposition has written this edge since THR-731 with `cause: 'group_engagement'`; a cooled grievance writes the *same* edge with `cause: 'grievance_cooled'`, through the *same* single writer. The mortal sheet renders both through one clause map, so the sentence a player reads is identical in shape and differs only in why. Reconciled, not forked (THR-1379).

**Actors of any kind.** Bands write grudges between `[[Group]]` nodes; grievances write them between individuals. The edge does not care which.

**It never fades, and it makes the next harm worse.** A fresh harm from a culprit who already holds a grudge edge with the victim opens hotter (`GRIEVANCE_REIGNITION_BOOST`) — this is what makes the second betrayal worse than the first. Writing is idempotent and leaves an existing edge exactly as it is: refreshing `since` on every pass would make an old grudge indistinguishable from a fresh one, and the re-ignition rule reads the edge's *existence*, not its age. **The permanence is the edge's, not the grudge's** — nothing anywhere in the engine removes a `hostile_to`, so "never fades" is true of every reading of it, `[[Rivalry]]` included. That is a property of the substrate rather than a designed decay curve: any future forgetting is a removal sweep somebody has to write, with its own phase and trace.

**Provenance is a closed set, and its key diverges by writer.** `GrudgeCause` is an enum rather than a free string because motive gates classify it to decide whether a destroy verb is licensed, and a typo in a free-form cause would silently read as "no grudge" — a gate that fails open on a misspelling is worse than one that fails closed on an unknown enum. Three older writers stamp provenance under three *different* keys (band opposition `cause`, excommunication `reason`, mentorship severance `basis`); the grievance writer joined the `cause` camp rather than widening a documented divergence, and readers must still handle all three. A feud declared by a notable writes the edge with no provenance key at all, which the prose reports honestly as *"something neither of them speaks of"* rather than guessing. **`covets` is a closed set of its own, deliberately beside this one:** the covet writer types its provenance as `CovetCause`, *not* as a fourth `GrudgeCause`, and `GRUDGE_PROVENANCE` was left unextended on purpose — that omission is the whole mechanism by which a `[[Covet Rivalry]]` stays a rivalry.

Code anchors: `src/engine/grievance/grudgeEdge.ts` (`writeGrudge`, `hasGrudge`, `GrudgeCause`), `src/engine/groups/bandOpposition.ts`, `src/data/grievance-prose.ts` (`GRUDGE_CAUSE_CLAUSES`, `getGrudgeCauseClause`), `src/engine/undertakingMotive.ts` (`GRUDGE_PROVENANCE`, `isInjuryProvenance`).

---

### Duel

**Aliases:** agent-mode fight, *Old Blood* (`fight.duel.grudge`)
**Also see:** `[[Grudge]]`, `[[Rivalry]]`
**Status:** canonical (seated by delegation 2026-09-25, THR-1558)

A **fight in which both sides are mortals who roll**: a fight block written with `mode: 'agent'`, whose opponent's roll is synthesized every exchange on its own stream and whose opponent carries a per-fight clock, harm, conditions and forks of its own (THR-1556). Two blows decide it; the victor's nature decides mercy over a beaten loser, and a loser who yielded or fled is never killed (THR-1557). The first systemic duel is **Old Blood**, which the colocation phase spawns when a `[[Grudge]]` between two co-located mortals boils over (THR-1558); a mortal fights one duel at a time, and both duellists are busy from the spawn.

**Not the older senses of the word.** `encounterType: 'duel'` and the `duel` reveal family name authored, **single-roller** encounters (`social.challenge_duel`, `encounter.honor_duel`, `encounter.arcane_duel`, and the two god-choice duels): the opponent's side there is prose. They stay as they are in v1. Say *duel* for the agent-mode fight; say the encounter's own name for the others.

Code anchors: `src/data/fights/fightBlock.ts` (`mode`), `src/engine/fights/opposedRoll.ts`, `src/data/encounters/fight-duel-grudge.ts`, `src/engine/fights/grudgeDuelTrigger.ts`, `src/engine/fights/fightParticipants.ts`.

---

### Rivalry

**Aliases:** the `rivalry` motive (engine), a non-injury `hostile_to`; *two in each other's way* (prose framing)
**Also see:** `[[Grudge]]`, `[[Covet Rivalry]]`, `[[Grievance]]`, `[[Undertaking Verb]]`, `[[Kind Row]]`
**Status:** canonical

*Seated 2026-09-04 by THR-1391, naming a reading the motive gate had used unnamed since THR-1297.*

The **non-injury** reading of a standing `hostile_to`: these two are in each other's way, but neither has wronged the other. One of the four motives that license a motive-gated destroy — the others being `[[Grudge]]`, *contested ambition* (both actively `pursues` the same ambition node) and *faction war* (`relates_to.isRival`).

**Defined by exclusion, which is why it is the wide one.** The gate reads provenance from all three keys the edge's writers use (`cause`, `reason`, `basis`) and asks one question: is the value in `GRUDGE_PROVENANCE`? If yes it is a grudge; **everything else is a rivalry**, including an edge carrying no provenance at all. So the term covers, today: a `[[Covet Rivalry]]` (`cause: 'covets'`), an excommunication (`reason: 'excommunicated'`), a quarrel opened by an undertaking's *destroy* on a standing (`cause: 'quarrel'`), and a notable's declared feud (no key). None of those is an injury the vendetta lane can read, and each is a real reason to move against someone.

**Directional, unlike a grudge.** The gate only ever asks the *actor's* outgoing edges, so a rivalry licenses the holder's destroys and says nothing about the other party's. A grudge is written both ways because being wronged is a fact about the pair; a rivalry can stand one way, because wanting what someone holds is a fact about the wanter.

**Ordered after grudge, deliberately.** A caller that accepts both motives is told `grudge` whenever an injury provenance is present, because the specific reading is the more informative one for the trace — *why* the razing was allowed, not merely that it was. Rivalry is what remains when the more specific reading does not apply.

**It licenses harm; it does not carry it.** A rivalry puts nothing on the decision board on its own (it is not a drive, exactly as a grudge is not) and cannot mint a `[[Grievance]]` — only the harm it licenses does, through the existing lane, at which point the pair holds a real grudge. That one-way street is what stops the loop feeding on its own output.

Code anchors: `src/engine/undertakingMotive.ts` (`holdsMotive`, `GRUDGE_PROVENANCE`, `HOSTILE_PROVENANCE_KEYS`, `isInjuryProvenance`), `src/types/strategicAction.ts` (`MotiveKind`).

---

### Kin

**Aliases:** `lineage`, `heir`, `exile_kin`, `kinship` (reader words folded onto `kin`); *family* (prose framing)
**Also see:** `[[Rivalry]]`, `[[Grievance]]`, `[[Spotlight tier]]`
**Status:** canonical

*Seated 2026-09-28 by THR-1630, which gave the word its first writer.*

A `relates_to` bond of family: `basis: 'kin'`. Every named hero starts the game with one kin among their neighbours (the people of their home settlement, or the nearest settlement of their culture when they live outside one), written in both directions and stamped `origin: 'worldgen'`, alongside one friend and one rival.

**One word, several spellings.** Ambition templates were authored against `lineage`, `heir` and `exile_kin` long before anything wrote a family tie, so every kin-reading template was dead. `kin` is the canonical word a writer stamps; a reader compares through `bondBasisMatches`, which folds `lineage`, `heir`, `exile_kin` and `kinship` onto `kin` (and, in the same table, `enemy` onto `rivalry` and `spouse` onto `romantic`).

**What kin does.** Kin is the heaviest seeded tie (strength 0.8), so when a hero dies their grievance passes to kin (the heir is the strongest positive bond), grief routes to them, and the binder casts them in each other's scenes. A seeded kin tie never counts toward graduation into the deciding tier: seeding gives people family, not agency.

Code anchors: `src/data/bond-basis.ts` (`CANONICAL_BOND_BASES`, `BOND_BASIS_ALIASES`, `bondBasisMatches`), `src/engine/seedLivingWorld.ts` (`seedTies`), `src/engine/npcGraduation.ts` (the `origin` filter).

---

### Covet Rivalry

**Aliases:** the covet edge, `cause: 'covets'` (engine); *a holding one of them kept reaching for* (the sheet's clause)
**Also see:** `[[Rivalry]]`, `[[Grudge]]`, `[[Grievance]]`, `[[Undertaking]]`, `[[Undertaking Verb]]`
**Status:** canonical

*Seated 2026-09-04 by THR-1391, with the THR-1388 implementation ([PR #1794](https://github.com/christianspliid-ui/threadbare/pull/1794)).*

The `[[Rivalry]]` **the world writes out of frustrated wanting**: a mortal pursuing a destroy-heavy ambition who is refused a destroy against the same owner `COVET_RIVALRY_THRESHOLD` boards running comes to hold a `hostile_to` toward that owner, stamped `cause: 'covets'`. What a mortal cannot take, they come to hate.

**It exists because the gate was starving, not tight.** The motive gate asks a destroy for a quarrel; on the default seeds the world never wrote one — every `no_motive` refusal measured was a conqueror aiming at a holding whose owner simply was not their rival, and the only writers of mortal-to-mortal `hostile_to` were mentorship breaks and the vendetta lane itself, so the loop's seed was its own output (zero culprit-carrying harms in 300 ticks on seeds 42 and 99). The fix seeds a quarrel rather than widening a motive: the gate is unchanged, and reads this edge exactly as it reads every other rivalry.

**The counter is a property; the relationship is the edge.** Refusals accumulate on the actor as `properties.covet` — one live record per mortal, naming the owner, the count, the last refused target and the driving ambition — because a mortal's private frustration is bookkeeping, not a relationship. It becomes an edge only at the threshold, and the record is cleared as the edge is written. A newer owner displaces the counted one only while the count is still below `COVET_SWITCH_BELOW`, so a mortal near a rivalry does not forget it for the next warehouse; one board refusing the same owner several ways counts **once**, because that is one day of coveting, not three.

**Bounded, and never against the wrong party.** At most `MAX_COVET_RIVALRIES_PER_ACTOR` (1) live covet edge per mortal. The Ascendant is never coveted — the god holds nothing a mortal can raid — nor is the actor's own faction, nor a fellow member of it. Only `no_motive:` refusals count: `no_motive_unowned:` means nobody holds the target, and coveting nobody is not a story.

**It never fades, and that is a substrate fact, not a design one.** An earlier draft gave the edge a decay riding "the grievance-cooling sweep"; there is no such exit — `grievance_cooled` is a *write*, and nothing removes a `hostile_to` anywhere — so the TTL was dropped rather than half-built. A covet rivalry stands until a harm turns the pair into a `[[Grudge]]` through the existing lane, which is the loop closing. If a standing covet ever proves to over-supply against the vendetta-share ceiling, decay gets designed then, with its own phase and trace.

**One clause on the sheet, no number.** The rivalry surfaces through the mortal sheet's existing hostility line, which renders the cause word through one clause map — *a holding one of them kept reaching for*. The count never renders (Law 13); the owner is already a chip beside the clause, so the clause never names them. Seeding emits `covet_rivalry_seeded`.

Code anchors: `src/engine/grievance/covetRivalry.ts` (`recordCovetRefusals`, `readCovetRecord`, `covetEdgeCount`, `destroyHeavyAmbitionId`), `src/engine/grievance/grudgeEdge.ts` (`writeCovetRivalry`, `CovetCause`), `src/data/grievance-constants.ts` (`COVET_RIVALRY_THRESHOLD`, `COVET_SWITCH_BELOW`, `MAX_COVET_RIVALRIES_PER_ACTOR`), `src/data/grievance-prose.ts` (`GRUDGE_CAUSE_CLAUSES.covets`), plan `Docs/plans/2026-09-03-thr-1388-covet-rivalry.md`.

---

### Heat

**Aliases:** grievance heat
**Also see:** `[[Grievance]]`, `[[Grudge]]`
**Status:** canonical

A `[[Grievance]]`'s decaying urgency. It opens at the founding harm's magnitude scaled by `GRIEVANCE_HEAT_INITIAL_SCALE` and clamped to `GRIEVANCE_HEAT_INITIAL_MAX`, loses `GRIEVANCE_HEAT_DECAY_PER_CHECK` on each 15-tick milestone pass, and at or below `GRIEVANCE_COOL_THRESHOLD` the drive demotes to a `[[Grudge]]` and leaves the board.

**Heat *is* the urgency mechanism — there is no revenge scheduler.** It contributes `GRIEVANCE_URGENCY_WEIGHT` scaled by `heat / GRIEVANCE_HEAT_INITIAL_MAX` to the strategic candidate's weight on the one shared decision board, so a fresh vendetta outranks ordinary ambitions, competes fairly as it cools, and eventually leaves on its own. Urgency is the decay curve rather than a scheduling special case.

**The demotion floor sits above zero deliberately.** A drive decaying to exactly nothing would sit at the bottom of the board forever — technically active, never chosen, the starved-shelf shape. Demoting at a floor means a cold grievance leaves the board outright and keeps existing as relationship colour instead.

**Player-facing as three words, never a numeral:** *burning* (≥ `GRIEVANCE_HEAT_BAND_BURNING`) · *hot* (≥ `GRIEVANCE_HEAT_BAND_HOT`) · *cooling* (below it, down to the demotion threshold — a real window an agent lives in, not a floor label nobody sees). Heat is a real quantity in the engine and the player has no instrument that reads it. The thresholds live in tuning and the words in content, so moving a threshold moves which word is on screen without either file learning the other's job. The band function fails soft over the whole real line rather than the 0–1 band alone: an over-ceiling heat reads `burning`, a negative or non-finite one reads `cooling` — a grievance rendering no word at all would be worse than one rendering the mildest, since the drive is on the board either way.

Code anchors: `src/data/grievance-constants.ts` (the tuning constants plus the two band thresholds), `src/data/grievance-prose.ts` (`getGrievanceHeatWord`, `GrievanceHeatWord`), `src/engine/grievance/grievanceLifecycle.ts` (`decayGrievance`, `grievanceHeat01`, `demoteGrievanceToGrudge`).

---

### hold

**Aliases:** the `controls` edge; `StrategicControlState`; "holds the Saltway"
**Also see:** `[[Freehold]]`, `[[Undertaking]]`, `[[Undertaking Verb]]`, `[[Work]]`, `[[Motive gate]]`
**Status:** canonical (seated by THR-1449, delegated seating 2026-09-11)

A place or resource kept by a mortal's ongoing **commitment** — the `controls` edge, backed by a `StrategicControlState` that records when control was established, how long it has gone unworked (`neglectTicks`), whether it is still `active`, and how far it has decayed (`degradation`, 0 healthy → 1 about to collapse).

**A hold is a commitment, not a possession, and that is the whole distinction from `[[Freehold]]`.** A freehold is *owned* — the `owns` edge is its authority and it persists whether or not anyone tends it. A hold is *kept*, renewed by working it, and it degrades when it is not. The two words are never used for each other: if the question is "whose is it?" the answer is a freehold; if the question is "who is still holding it?" the answer is a hold.

**Upkeep is live (THR-1287, shipped 2026-09-10).** A completed `use` (the harvest) or `change:raise` on the held Location resets `neglectTicks` and takes back `STRATEGIC_CONTROL_RENEWAL_RECOVERY` of the degradation — `renewControlStance` in `src/engine/strategicActionLifecycle.ts`. A hold nobody works still collapses on the fixed clock. *(The earlier reading of this paragraph — "upkeep is the live gap" — described the state before that ticket landed; the word was seated on what the model means, so the entry did not move.)*

**A hold on a Realm's ground opens a standing with that Realm (THR-1448, shipped 2026-09-22).** The keeper is, in the crown's eyes, the one who keeps that town: the hold opens a `member_of` edge with the Realm whose *ground* the town sits on (the political map's `hexRealmId`, never the town's holder — a claimable town has no faction edge by rule), seeded inside **subject**, the ladder's second rung. From there the rank climbs or fades by the court's own work, while the town's business keeps coming to the keeper's door whatever the rank — content carrying `requiresHold` is gated on the hold, never on the rank, and is supplied past the rank's `encounterAccess` allowlist. The standing is **read from the hold** (`holdStanding`, a pure reading over the stances and the map; no field on the stance) and ends with it; the membership it opened outlives it and fades by the court's own decay. A hold in unclaimed wilds opens no standing — a hold in the wilds is just a hold. The player word is the ladder's (*a hold makes you a subject of the Realm*; the sheet reads *keeps Ashford for the Realm of the Vael · grip firm*); **position** is not used on a surface — it names the divine `[[Court Position]]`. The grip is a word (*firm · slipping · failing*, `HOLD_GRIP_WORDS`), never the number.

Code anchors: `src/types/strategicAction.ts` (`StrategicControlState`), `src/types/graph.ts` (`'controls'`), `src/engine/undertakingMotive.ts` (`resolveTargetOwners` reads `controls` first when asking who holds a target), `src/engine/holdStanding.ts` (`holdStanding`, `heldTownAffinity`, `gripWord`), `src/engine/strategicActionLifecycle.ts` (`reconcileHoldStandings`, the one write), `src/types/unifiedAction.ts` (`requiresHold`).

---

### Agreement

**Aliases:** favour (`owes_favor`) · mark (`knows_secret_of`); "leverage"
**Also see:** `[[Means]]`, `[[Reputation]]`, `[[Undertaking Verb]]`, `[[Grievance]]`
**Status:** canonical (seated by THR-1441, delegated seating 2026-09-11)

A standing obligation between two actors, in two classes: a **favour** (`owes_favor`, debtor → creditor) and a **mark** (`knows_secret_of`, discoverer → secret subject). Both are what one actor can call on from another, and together they are the game's leverage economy.

**An Agreement is an edge, never a node.** There is no agreement object to spawn, look up, or attach — the relation *is* the thing, which is why theft of one is a `retargetEdgeSource` (the edge moves, its id survives for every reader keyed on it, and the holder genuinely loses it) rather than a copy. A copied secret would make theft free.

**The two classes are held from opposite ends, and the difference is not cosmetic.** An edge object is held by its **source**, which is right for seizing a mark and wrong for calling in a favour — so the `use` and `destroy` verbs carry `ownershipOverride: 'any'` and the eligibility hooks gate per class. Reading "the holder" off the edge direction without asking the class is how a favour ends up owned by the wrong party.

Code anchors: `src/types/graph.ts` (`'owes_favor'` / `OwesFavorEdgeProperties`, `'knows_secret_of'` / `KnowsSecretOfEdgeProperties`), `src/data/undertaking-objects.ts` (the Agreement kind row and its `ownedVia`).

---

### Means

**Aliases:** the `wealth` property (engine literal only)
**Also see:** `[[Agreement]]`, `[[Freehold]]`, `[[Work]]`, `[[Reputation]]`
**Status:** canonical (seated by THR-1441, delegated seating 2026-09-11)

The player word for what an actor can afford — the narrative face of the engine's `wealth`. Banked through `bankWealth` (`src/engine/wealth.ts`), the single funnel the active harvest, the passive tithe and the money encounters all write through. **Every mortal who makes choices is born with Means** (their walk of life, shifted by their home town's fortune), and a money encounter's outcome table pays or costs it by band through the `economy_shift` effect (THR-1936). A mortal's Means is also a **want**: the poorer (or greedier) they are, the more their decision board weighs paying work — an encounter whose outcome table pays them on a success, or an earning undertaking cell (THR-1952). The same outcome tables move the world around the mortal: a settlement's Prosperity, Unrest or stock, the volume on its busiest lane, and the purse of the faction the coin was paid to — Means stays the mortal's own ledger, and the town's fortunes reach it only through those writes and holding income (THR-1953).

**Always a tier word, never a number (Laws 4 and 13).** The quantity is real in the engine and the player has no instrument that reads it, so every surface says a band. A numeral on screen is the defect, not a precision improvement — the same engine-term/narrative-term split `[[Freehold]]`/`'holding'` and `[[Group]]`/`[[Company]]` already use.

**Faction treasuries write through `applyTreasuryDelta`** (0–`FACTION_TREASURY_CAP`), beside the mortal funnel `bankWealth`, so a faction's coin is never clipped to a mortal's 0–100 (THR-1931). **A faction's Means band measures days of upkeep in hand** — or coin alone when it fields no army — on the same five words a mortal's does (Destitute · Getting by · Comfortable · Wealthy · Magnate); only the measure differs.

Code anchors: `src/engine/holdingIncome.ts` (`bankWealth`, `payHoldingIncome`); `src/engine/factionPurse.ts` (`runFactionPurse`, `meansBand` via `factionPurse/means.ts`).

---

### Motive gate

**Aliases:** the destroy motive gate; `motiveGate` (template field); `evaluateMotiveGate`
**Also see:** `[[Undertaking Verb]]`, `[[Grievance]]`, `[[Grudge]]`, `[[Rivalry]]`, `[[hold]]`, `[[Agreement]]`
**Status:** canonical (seated by THR-1408, delegated seating 2026-09-11)

The licence a destroy verb needs before it may fire: a template naming a `motiveGate` is refused unless the actor holds one of the named motives toward whoever owns the target. **No motiveless demolition** — every destroy is narratable, which is what the downstream grievance minting consumes.

**Four motives, each reading a mechanism the world already writes.** The gate introduces no relation of its own:

- **grudge** — a `hostile_to` edge minted by a specific past injury (its provenance names the harm)
- **rivalry** — any other standing `hostile_to` from actor toward owner
- **contested ambition** — actor and owner both actively `pursues` the same ambition node
- **faction war** — the two factions are declared rivals (`relates_to.isRival`)

*Contested ambition* and *faction war* are senses of this word, not headwords of their own; `[[Grudge]]` and `[[Rivalry]]` are separately seated because they exist outside the gate too.

**Three properties that are easy to get backwards.** The gate is **opt-in** — an ungated template is allowed unconditionally, which is what keeps it additive over the templates that never needed it. An **unowned** target is **refused**, not allowed: a gated verb asked for a reason and the world supplied none, and a destroy that fires unaimed costs the chronicle its "why". And a type may **un-gate** one verb for a relation the actor holds toward the holder (THR-1436 — curing an ally's wound needs no quarrel), consulted before the owner walk and failing closed, so a reader that throws leaves the gate standing.

The result names *which* motive licensed the verb (NFP #2), so a trace can say why a razing was allowed rather than only that it was.

Code anchors: `src/engine/undertakingMotive.ts` (`evaluateMotiveGate`, `holdsMotive`, `resolveTargetOwners`, `resolveGateExemption`), `src/types/strategicAction.ts` (`MotiveKind`, `MotiveGateResult`).

---

### Crossroads

**Aliases:** the roads a mortal weighs next
**Also see:** `[[Lean]]`, `[[Thread]]`, `[[The First]]`
**Status:** canonical (seated 2026-12-11)

A held mortal's next few choices, read off their own decision board and shown to the god: as numbered marks on the map with a panel at its lower left, and on the mortal's page. The mortal decides; the god can only `[[Lean]]`. Code anchor: `src/engine/crossroads.ts`, `map.crossroadsRoads`.

---

### Lean

**Aliases:** tip (prose), `crossroadsLean` (node property)
**Also see:** `[[Crossroads]]`
**Status:** canonical (seated 2026-12-11)

The god's one way to steer where a held mortal goes: pay essence to make one road at the `[[Crossroads]]` more likely (toward) or less (away). It is one more multiplier on the mortal's board, held until they next face that road (at most `CROSSROADS_HOLD_MAX_TICKS`); the mortal may still keep to their own road. On screen it is a weight on a beam: one press places it, one more lifts it, and within a day of placing (`CROSSROADS_LIFT_GRACE_TICKS`) lifting returns the essence. The weight wears the Reach the road mostly tests. Never *move* or *send*: the god cannot walk a mortal anywhere. Code anchor: `crossroadsLeanMultiplier` in `src/engine/crossroads.ts`.

---

### Loss Wear

**Aliases:** wear; `lossWear` (0 to 1, node property). On screen: the quintessence meter on a held mortal's rail row and on a scene's At stake chip, with the chance that the next lost story is the last as a percent (`storyRiskOf`, `StoryMeter`)
**Also see:** `[[Quintessence]]`, `[[Thread]]`
**Status:** canonical (seated 2026-12-11; Christian, 2026-12-10: "as the losses mount the quintessence stat should fall")

What mounting losses do to a held mortal. Each lost scene adds wear and takes the same share of `[[Quintessence]]`, and the bar refills only as far as the wear allows; a won scene lifts some. Below `STORY_ENDING_BELOW_RATIO` a loss can end the mortal's story, more likely the lower they are: a lost fight or labour in death, a loss among people in grief, a loss of the mind in madness. The First can only die. Code anchor: `src/engine/lossWear.ts`. Measured on the dashboards by the scorecard rows `held-keep-story` and `first-alive`.
