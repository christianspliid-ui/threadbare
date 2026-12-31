# Ubiquitous Language — Index

**The canonical glossary for Threadbearer** — the game at [threadbearer.co](https://threadbearer.co); "Threadbare" is the repo codename, "The Fantasy World Simulator" the retired working title. When docs, code comments, Obsidian, or agent output disagree on terminology, UL wins.

> **In-app dashboard:** browse + search this glossary at [`?view=ul`](http://localhost:5173/?view=ul) (UL Interactive Dashboard, THR-289). Cross-shard search, See-Also navigation, drift badges. Reads a build-generated snapshot of the markdown shards.

Do not load this file whole: it is 46 KB. Search it for the term you need (`grep -n -i "<term>" Docs/ubiquitous-language/*.md`) and read that entry in its shard. How the systems these terms belong to connect is in [`Docs/design/`](../design/README.md).

---

## Shards

| Shard | Content | Content-adjacent |
|---|---|---|
| [Cosmology.md](./Cosmology.md) | Reaches, Spheres, Foundation/Creation, Tradition, domain capability, prerequisites | ✅ |
| [Agents.md](./Agents.md) | Agent, Actor, Ascendant, The First, Rite of the Thread, The God's Mark, Faction, Realm, Pulling seat, Congregation, Fringe, Monster, Rival, Thread, Avatar, Cast range, Circle of influence, Held ground, Lesson, Anchor, Claimed place, Open move, Day line | ✅ |
| [Encounters.md](./Encounters.md) | Encounter, Template, UAT, Aftermath, Reaction, Seed, Hidden Mark, Awareness | ✅ |
| [Traits.md](./Traits.md) | Trait, Trait Category, Destiny, Trait Ref, TraitPredicate, Trait Hook, Visibility — plus the attachment layer: Attachment, Effect, Power, Spell, Bestowal, Innate Power, Temper, Strained | ✅ |
| [Prose.md](./Prose.md) | IPK, Enrichment Placeholder, Resolver, Strata, Narrative Lexicon, Chronicle | ✅ |
| [Graph.md](./Graph.md) | World Object, Area, Location, Place, Population, Building, Waypoint, Route, Surplus route, Unrest, Fortunes, Node, Edge, WorldGraph, NodeType, EdgeType, versioning, position model | ❌ |
| [Process.md](./Process.md) | NFPs, Three-Pillar Rule, Definition of Done, Design Governance, UL, Drift Scan | ❌ |

---

## Term Index

### Cosmology

- **[Reach](./Cosmology.md#reach)** — one of eight action domains (iron, gold, shadow, veil, heart, eye, stone, star); classifies *what* an actor does; player text never says "reach" for the god's hold on a place (that is Dominion)
- **[Sphere](./Cosmology.md#sphere)** — a cosmic energy that fuels action; orthogonal to Reaches, not a subcategory of them
- **[Tradition](./Cosmology.md#tradition)** — the school of magic a caster belongs to; decides which spells they can learn and how that magic is paid for; a `magic-tradition` catalog id, never a graph node, and not a Sphere
- **[Foundation](./Cosmology.md#foundation)** — root Sphere anchoring stability and permanence
- **[Creation](./Cosmology.md#creation)** — root Sphere driving change and generativity
- **[Sphere Alignment](./Cosmology.md#sphere-alignment)** — an actor or location's affinity for a Sphere; stored as `aligned_with` edge
- **[Dominion](./Cosmology.md#dominion)** — how much a world object is the god's: graded match of its sphere scores to the god's bought affinities; home turf is cheaper and stronger to influence
- **[Dominion Band](./Cosmology.md#dominion-band)** — Hostile · Foreign · Touched · Held · Sovereign; the one read every consumer uses, never a number
- **[Opposing Dominion](./Cosmology.md#opposing-dominion)** — the opposite pole of each sphere the god holds, per `SPHERE_OPPOSITES`
- **[Domain Capability](./Cosmology.md#domain-capability)** — tiered proficiency across a Reach; gates action access with a tier + alignment prerequisite check
- **[Cosmology Profile](./Cosmology.md#cosmology-profile)** — the seeded sphere configuration for a world instance; stored in `GameState.cosmology`
- **[Quintessence](./Cosmology.md#quintessence)** — the system that absorbed the deprecated Flesh Reach in TB-075; not a ninth Reach
- **[Prerequisite](./Cosmology.md#prerequisite)** — domain tier + sphere alignment check gating action availability; uniform for Ascendants and mortals
- **[Run](./Cosmology.md#run)** — one god's life in one world; each run wakes in a new world (*age* on screen, *cycle* in code); notes the Harvest and Remembrance collisions
- **[Cold Open](./Cosmology.md#cold-open)** — how a run begins: three mortals, the one chosen is the First and decides the god's hunger; the god starts as The Unnamed
- **[World Introduction](./Cosmology.md#world-introduction)** — four short pages after the bond of a cold open that introduce the world from the Chronicle's own lines
- **[Remembering](./Cosmology.md#remembering)** — one of three screens that give the god of a cold open its origin, grudge and name back, between the First's stories
- **[Echo](./Cosmology.md#echo)** — what a run leaves the next world: Monument, Legacy, Relic or card echo; divine (the god's own) or cosmic
- **[Memory Word](./Cosmology.md#memory-word)** — how faded an echo is, as a word: still warm / fading / almost gone
- **[Account Record](./Cosmology.md#account-record)** — the small versioned record that carries between runs; not a world save
- **[World Tilt](./Cosmology.md#world-tilt)** — how far a new world leans toward the spheres earlier gods drew on, through the cosmology profile
- **[Offering](./Cosmology.md#offering)** — the daily beat in which the world offers a god three cards, paid in essence earned through the card's sphere, or lets them pass
- **[Season](./Cosmology.md#season)** — one of the god's four seasons in a run (one age is one year): spring the Call, summer the Trials, autumn to the Ordeal, winter the Return
- **[Rung](./Cosmology.md#rung)** — one of four steps of a run's card ladder, opened by the god's attunement marks; only rises, never shown as a number
- **[Key Card](./Cosmology.md#key-card)** — a card gifted when a rung opens (`progression.giftBy: 'rung'`) because it opens a card family, drives the Dominion loop, or tends the god's threads
- **[Card Progression](./Cosmology.md#card-progression)** — the data on a god card that places it on the ladder: `tier`, `offer`, `giftBy`, `generic`, `pricedIn`, `offerWeight`, `flags`; tuned by editing the card, never code
- **[Mandate](./Cosmology.md#mandate)** — what the god is trying to do in an age and the game's win condition; fulfilled by the first way to win to reach its target; races the Doom
- **[Way to Win](./Cosmology.md#way-to-win)** — one of four ways to fulfil the Mandate, open all age: Remembrance, Legend, Dominion, Apotheosis (`WinPathId`)
- **[Doom](./Cosmology.md#doom)** — the age's timer and threat: a bar that fills in named stages and ends the age unless the Mandate is fulfilled first
- **[Honour](./Cosmology.md#honour)** — a mark an age earns when it ends, kept across games: By a Hair, and one for each way to win

### Agents

- **[Agent](./Agents.md#agent)** — an individual actor node (`actorType: 'individual'`); the basic simulated person
- **[Actor](./Agents.md#actor)** — graph node type `'actor'`; covers individual, faction, culture, group, god, ascendant
- **[ActorType](./Agents.md#actortype)** — actor subtype taxonomy: `god`, `ascendant`, `faction`, `culture`, `group`, `individual`
- **[Ascendant](./Agents.md#ascendant)** — the player-character; a former mortal transcended to divine status; uses same prerequisite system as mortals
- **[The First](./Agents.md#the-first)** — the bonded mortal agent anchoring the Ascendant's divine presence: the first mortal the god threads, by any route; seeded in `?view=game&seeded`
- **[Rite of the Thread](./Agents.md#rite-of-the-thread)** — the ceremony every thread plays; the meeting is its fullest form, later threads shrink to one test and the bond, then the bond alone (`threadingRite.ts`)
- **[The God's Mark](./Agents.md#the-gods-mark)** — the one `destiny` trait The First gets at the bond, in their spark's Reach (`GOD_GIVEN_TRAITS`, `trait.god.*`)
- **[Thread](./Agents.md#thread)** — a `thread` edge from Ascendant to mortal; the mechanism for divine influence
- **[Retinue](./Agents.md#retinue)** — the mortals an Ascendant holds close (`CourtPosition: 'retinue'`); arbitrated 2026-08-13 to the divine-court sense only, never a mortal's companions
- **[Faction](./Agents.md#faction)** — structured social entity; `actorType: 'faction'`; agents join via `member_of` edges
- **[Congregation](./Agents.md#congregation)** — *(code word: chapter)* one Temple of the Spheres instance per living culture, seated at its capital, venerating its people's first sphere; a Faction, never *chapter* on screen
- **[Fringe](./Agents.md#fringe)** — a settlement outside every heartland carrying the nearest culture as a weak, current-only link; never Realm territory
- **[Realm](./Agents.md#realm)** — *(alias: nation)* a Faction of class `realm`: a culture's landed polity, seated at a capital, holding towns through `controls`; the map's red border is a projection of them, never a stored stamp
- **[Pulling seat](./Agents.md#pulling-seat)** — a faction's seat that draws resources in (holds another settlement, or ≥2 surplus routes run into it); only it grows past town; player word *seat* or *court*
- **[Monster](./Agents.md#monster)** — a lair's beast: a class of Mortal, not a kind; an individual actor with `isMonsterElite` or a `monsterState` card, read through `isMonster`; the plot never targets one, the hunt does (THR-1559)
- **[Reputation](./Agents.md#reputation)** — the social score that modifies interactions between a and b; directional, band-worded, four legs behind one `getReputationWith`
- **[Reputation Tally](./Agents.md#reputation-tally)** — what a mortal is becoming known *for*, on a `<reach>.<polarity>` key; not reputation with anyone
- **[Reputation Score](./Agents.md#reputation-score)** — one-sided world renown ("how the world at large regards X"); shares the band vocabulary, not the concept
- **[reputation_set](./Agents.md#reputation_set)** — *deprecated*: absolute-value standing effect; retired from authoring, handler retained for saved worlds
- **[standing_welcome](./Agents.md#standing_welcome)** — *deprecated*: bespoke welcome condition, zero writers; superseded by reputation-with-a-place
- **[Rival](./Agents.md#rival)** — competing divine entity generated from the World-Soul; always procedural, never hand-authored
- **[Portfolio Pin](./Agents.md#portfolio-pin)** — player-marked agent (`isPortfolioPinned: true`) with elevated narrative prominence
- **[Avatar](./Agents.md#avatar)** — a physical Ascendant manifestation connected via `avatar_of` edge
- **[Cast range](./Agents.md#cast-range)** — how far from the god's presence a card lands: touch (default), near, far, anywhere
- **[Circle of influence](./Agents.md#circle-of-influence)** — the hexes around the god's presence where its cards land harder for a held mortal; grows with the places held, up to a ceiling set by the god's rung
- **[Anchor](./Agents.md#anchor)** — something the god has invested in (a claimed place, a bound mortal) that gives sight and a place to cast from
- **[Lesson](./Agents.md#lesson)** — one step in the order the god's own controls arrive, opened by doing the one before
- **[Held ground](./Agents.md#held-ground)** — a place held for the god and the hexes beside it; a held mortal's story step there is easier
- **[Claimed place](./Agents.md#claimed-place)** — a place the god has made its own, which pays essence every day and which a rival god can contest and desecrate
- **[Open move](./Agents.md#open-move)** — something the god can do on the map right now, marked on the place with its price; a closed chapter may hold the clock on the best one
- **[Day line](./Agents.md#day-line)** — the line along the map's top edge that fills once a day while time runs and goes pale when it stands still
- **[AxiologicalProfile](./Agents.md#axiologicalprofile)** — signed score across every ValuePair; drives epithet, social response, ambition selection
- **[ValuePair](./Agents.md#valuepair)** — a single virtue/flaw axis (e.g. mercy_ruthlessness); nine pairs total, eight Reach-bound plus one meta
- **[mentor](./Agents.md#mentor)** — agent at Domain Capability tier ≥ `MENTOR_MIN_TIER` (6) on the source end of an active `mentors` edge; teaches via Train Apprentice
- **[apprentice](./Agents.md#apprentice)** — agent at tier 2–4 in the taught Reach, on the target end of a `mentors` edge in `offered` or `training` phase
- **[mentors (edge)](./Agents.md#mentors-edge)** — directed `mentor → apprentice` edge carrying domain, progress, phase, and bondQuality; outlives the backing initiative
- **[bondQuality](./Agents.md#bondquality)** — narrative health of a mentorship bond, clamped `[−1, +1]`; failures cut deeper than successes heal; decides the terminal arc
- **[Train Apprentice](./Agents.md#train-apprentice)** — the multi-tick `social` initiative wrapping a mentorship; the edge is the relationship, the initiative is the occupation
- **[The Surpassing](./Agents.md#the-surpassing)** — terminal mentorship arc: apprentice matches or passes the mentor's tier on a good bond; pride and loss in the same breath
- **[Falling Out](./Agents.md#falling-out)** — terminal mentorship arc below `FALLING_OUT_BOND_THRESHOLD`; seeds hostility, apprentice keeps half the Mastery gain
- **[Quiet Parting](./Agents.md#quiet-parting)** — terminal mentorship arc on a completed initiative with a middling bond; neither graduation nor rupture
- **[Dissolution](./Agents.md#dissolution)** — terminal mentorship arc when the backing initiative fails (death, exile, separation); carries no hostility, unlike Falling Out
- **[Group](./Agents.md#group)** — engine-layer collective of 2–10 named agents; `actorType: 'group'` + `groupType`, no `located_at` edge
- **[Company](./Agents.md#company)** — the player-facing word for a Group; prose and UI never say "party"
- **[Companion](./Agents.md#companion)** — a person-shaped attachment travelling with one mortal, granting always-on bonuses; not an agent, and not a Company
- **[Group Cohesion](./Agents.md#group-cohesion)** — event-driven 0–1 aggregate on a group node; UI renders bound/holding/frayed/breaking, never the number
- **[Draw Together](./Agents.md#draw-together)** — Ascendant action; pulls scattered threaded mortals toward an anchor until a company forms
- **[Bless this Company](./Agents.md#bless-this-company)** — Ascendant action; boosts group cohesion and suppresses disputes for a window
- **[Broken](./Agents.md#broken)** — behavioural state of a worn-out mortal: out of the story, drifting home, mendable; read via `isBrokenMortal()`
- **[Dissolution Threshold](./Agents.md#dissolution-threshold)** — the `QuintessenceThresholdState` literal `'broken'` (ratio zero); renamed in prose to avoid colliding with Broken
- **[Undertaking](./Agents.md#undertaking)** — a multi-tick project an agent takes on of its own motion; the proactive counterpart to an Encounter
- **[Undertaking Verb](./Agents.md#undertaking-verb)** — create · change (raise | lower) · use · control (claim | seize) · destroy · observe; a *cell* is one verb on one World Object kind, and the grid of all of them is generated
- **[Kind Row](./Agents.md#kind-row)** — registry entry declaring one undertaking kind; must name a reachable, motive-gated destroy — until a kind can be undone, it is not a kind
- **[Work](./Agents.md#work)** — the named object a completed undertaking leaves behind; outlives its maker and its owner
- **[Christening](./Agents.md#christening)** — naming at completion, and only at completion; a working possessive holds until then and failures are never christened
- **[Failure-Name Register](./Agents.md#failure-name-register)** — where a *visible* failed undertaking is recorded on the ground; a register, not a name, and clean failures write nothing
- **[Freehold](./Agents.md#freehold)** — the attachment category for an owned place or resource; engine literal `'holding'`, said *freehold* in prose so it never collides with the Group Cohesion band
- **[Undertaking Contract](./Agents.md#undertaking-contract)** — the authoring-time contract a strategic action template must satisfy; ten structural-first blocks, a shrinking ratchet instead of exemptions; not the encounter line's Composition Contract
- **[Calling](./Agents.md#calling)** — the player-visible identity title a mortal carries for what they do; derived on life-changes, never stored as a stat
- **[Moment](./Agents.md#moment)** — one of six turns of an Undertaking a long work reports to the player; presentation (interrupt / badge / none) stamped at emission
- **[Follow](./Agents.md#follow)** — the attention the player confers on a mortal, upgrading that mortal's Moments from badge to interrupt; mute is its negative
- **[Grievance](./Agents.md#grievance)** — a drive minted from a harm, naming its culprit; a `grievance` block on a `pursues` edge, one slot per agent, per-instance not per-ambition
- **[Grudge](./Agents.md#grudge)** — standing blood as a bidirectional `hostile_to` edge with an *injury* provenance; relationship colour, never a driver — one edge, band and grievance senses reconciled
- **[Duel](./Agents.md#duel)** — a fight in which both sides are mortals who roll (agent mode); *Old Blood* is the systemic one, spawned when a grudge boils over — not the single-roller `duel` encounters
- **[Rivalry](./Agents.md#rivalry)** — the non-injury reading of the same `hostile_to`: two in each other's way, neither wronged; licenses a motive-gated destroy but can never mint a vendetta
- **[Covet Rivalry](./Agents.md#covet-rivalry)** — the rivalry the world writes from frustrated wanting: refused a destroy against the same owner enough boards running, a mortal comes to hate them
- **[Heat](./Agents.md#heat)** — a grievance's decaying urgency on the one decision board; player-facing only as *burning · hot · cooling*, never a number
- **[hold](./Agents.md#hold)** — a place kept by a mortal's ongoing commitment (`controls` + `StrategicControlState`), renewed by working it; never the `owns` edge, which is a Freehold
- **[Agreement](./Agents.md#agreement)** — a standing obligation as an *edge*, never a node: a favour (`owes_favor`) or a mark (`knows_secret_of`); the leverage economy, held from opposite ends
- **[Means](./Agents.md#means)** — the player word for the engine's `wealth`; always a tier word, never a number (Laws 4/13)
- **[Motive gate](./Agents.md#motive-gate)** — the licence a destroy verb needs: grudge, rivalry, contested ambition or faction war toward the owner; opt-in, and an unowned target is refused
- **[Spotlight Tier](./Agents.md#spotlight-tier)** — how much of a mortal the world simulates in full — ambient, notable, spotlight; only spotlight mortals run the decision loop; an ambition with a strategic profile pulls its holder in
- **[Kin](./Agents.md#kin)** — a `relates_to` bond of family (`basis: 'kin'`); every named hero starts with one; readers compare through `bondBasisMatches`, which folds `lineage`, `heir`, `exile_kin` and `kinship` onto it
- **[Crossroads](./Agents.md#crossroads)** — a held mortal's next few choices, shown to the god on the map and on the mortal's page; the mortal decides
- **[Lean](./Agents.md#lean)** — the god pays essence to make one road at the Crossroads more or less likely; never *move* or *send*
- **[Loss Wear](./Agents.md#loss-wear)** — what mounting losses do to a held mortal: quintessence falls and stays low, and a worn mortal can lose their story to death, grief or madness


### Encounters

- **[Encounter](./Encounters.md#encounter)** — a narrative event resolved through the encounter pipeline
- **[EncounterTemplate](./Encounters.md#encountertemplate)** — retired format (THR-108); the live authored unit is [UnifiedActionTemplate](./Encounters.md#unifiedactiontemplate)
- **[UnifiedActionTemplate (UAT)](./Encounters.md#unifiedactiontemplate)** — unified definition covering divine interventions and mortal encounter actions; replaces fixed action slots
- **[Aftermath](./Encounters.md#aftermath)** — the resolution phase; presents Reactions, applies world-graph consequences
- **[Reaction](./Encounters.md#reaction)** — a player/agent choice in the Aftermath phase; applies world-graph mutations
- **[Consequence Chip](./Encounters.md#consequence-chip)** — one line in an ending reporting a single real state change; the surface SCAR/BOND/BOON/PATH are categories of; Law 56 forbids a chip nothing wrote
- **[SCAR](./Encounters.md#scar)** — consequence category: what the encounter cost the character; absorbs TOLL + WOUND, and carries the four-category taxonomy note
- **[BOND](./Encounters.md#bond)** — consequence category: who now stands with or against the character; absorbs STANDING; not Bond Reception
- **[BOON](./Encounters.md#boon)** — consequence category: what they earned *and why*; absorbs PRIZE + growth chips
- **[PATH](./Encounters.md#path)** — consequence category: a way that has opened; absorbs SEED; the one category with no magnitude
- **[Name Scene](./Encounters.md#name-scene)** — a scene an earned reputation brings to a held mortal; its header says "A name gets around"
- **[Encounter Seed](./Encounters.md#encounter-seed)** — a `PendingEncounterSeed` that matures into an encounter at a future tick
- **[Drawable](./Encounters.md#drawable)** — whether the decision board may offer a template unprompted; `drawable: false` marks a seed-only sequel only its planter starts (THR-1526)
- **[Hidden Mark](./Encounters.md#hidden-mark)** — a concealed seed attached to an agent; invisible until triggered
- **[Encounter Awareness](./Encounters.md#encounter-awareness)** — hex-granular visibility; agent sees all encounters on hexes within awareness range
- **[Court Position](./Encounters.md#court-position)** — the role an agent plays in an encounter's framing; affects scoring and prose
- **[Causation](./Encounters.md#causation)** — the `caused_by` edge linking encounter events to their seeds; makes causal chains inspectable
- **[Chapter](./Encounters.md#chapter)** — the reading unit of a resolved or in-progress encounter; opening, steps, interventions, aftermath
- **[Chapter Record](./Encounters.md#chapter-record)** — compact post-`enrichProse()` snapshot of a resolved encounter (`ChapterRecord`) appended to `chapterArchive`
- **[Chapter Ledger](./Encounters.md#chapter-ledger)** — always-readable list (`game.chapter-ledger`) merging active encounters and resolved chapters
- **[Scene](./Encounters.md#scene)** — the world context of one action or encounter: its Target, its Cast, and its place; what makes prose name real graph entities
- **[Cast](./Encounters.md#cast)** — an encounter's `supportBindings` viewed as characters; prose uses `{cast:<key>}`, aftermath effects use `$cast:<key>`; declared keys always resolve
- **[Target](./Encounters.md#target)** — the node an action is performed on (`action.targetId`), distinct from the actor; addressable in aftermath via the `$target` sentinel
- **[Support Bundle](./Encounters.md#support-bundle)** — the template-side declaration of supporting entities, resolved into the Cast at instantiation; the bundle is the recipe, the Cast is the dish
- **[Nudge](./Encounters.md#nudge)** — authored, essence-priced micro-intervention played into an attended step; shifts the odds, never picks the outcome
- **[Rider](./Encounters.md#rider)** — mechanical remap of an already-resolved band (`no_crit_fail`, `floor_at_cost`); zero PRNG draws, never stacks
- **[Band Fragment](./Encounters.md#band-fragment)** — prose appended when a nudge was active for that band; **not** a Rider, **not** a Context Fragment
- **[Repertoire](./Encounters.md#repertoire)** — the nudge cards a god holds for a run, gated by access (sphere identity) **and** unlock (earned); per-run and library-level, **not** a per-step hand
- **[Sphere Attunement](./Encounters.md#sphere-attunement)** — lifetime essence earned per sphere (`essenceEarnedBySphere`); the fourth card-unlock channel, deepening families the sphere identity already opens
- **[Play Profile](./Encounters.md#play-profile)** — the mechanical half of a library card (`PLAY_PROFILES`), joined to the face at mint time; data that *becomes* a Nudge, and is not one
- **[Card Offer](./Encounters.md#card-offer)** — the three cards a won story offers, of which the player keeps one; the deck starts small (seven cards by god type) and grows by these picks
- **[Card job](./Encounters.md#card-job)** — the one thing a scene card does for the player (better odds, a floor, an urge), read off its rules by `cardJob`; a dealt hand holds one card per job, and the card shows it as an icon
- **[Card slot](./Encounters.md#card-slot)** — one of the two places a story step has for a card that costs something; a free card takes none (`STEP_PLAY_LIMIT`)
- **[Trade card](./Encounters.md#trade-card)** — a card that pays for its plus with wear, notice, Doom or all or nothing; every story hand holds one (`HAND_ALWAYS_HOLDS_A_TRADE`)
- **[Dealt Hand](./Encounters.md#dealt-hand)** — the part of a step's hand supplied by the god's Repertoire rather than authored as the encounter's specials; zero-PRNG, so "dealt" never means random
- **[Deal Declaration](./Encounters.md#deal-declaration)** — the authored `ActionStep.deal` opt-in (`count`, `tags`, `exclude`); its tag vocabulary is a **closed** union, and absence means byte-identical behavior
- **[Rebuild Road](./Encounters.md#rebuild-road)** — quintessence-rebuilding encounter; the only content a Broken mortal may draw
- **[Surface](./Encounters.md#surface)** — a template bound to its context axes (`SurfaceKey`); the unit novelty and recency are tracked at, not a prose variant
- **[Context Fragment](./Encounters.md#context-fragment)** — context-keyed authored prose spliced via `{frag:<slot>}`, `'*'` default required; **not** a Band Fragment, and its axes are not Surface-key axes
- **[Formative Test](./Encounters.md#formative-test)** — present-tense trial in Meet The First; the god leans a value pole, fate writes which pole is true; replaces the retired "Defining Moment" choice scene
- **[Bond Reception](./Encounters.md#bond-reception)** — how the mortal receives the god at the bond climax (`awe | devotion | bargain | doubt | defiance`); the bond always forms, the reception colors it
- **[Unset Weave](./Encounters.md#unset-weave)** — **rejected** framing (nudging inside a still-settling past); recorded so it is not reintroduced from the brainstorm doc
- **[Batch Brief](./Encounters.md#batch-brief)** — the Stage 0 planning doc opening a factory batch of six; names variance (reaches/shapes/settings, or the kind × CRUD grid), never content; agent-drafted, chat-approved
- **[cast (verb)](./Encounters.md#cast-verb)** — what a god does with a divine action card; rolls the mortal ladder with one asymmetry, a floor at success-at-cost. Unrelated to the noun [Cast](./Encounters.md#cast)
- **[Forecast tier](./Encounters.md#forecast-tier)** — the five-word **pre-roll** odds reading (*doomed · perilous · uncertain · favorable · fated*); never an outcome word, and never interconverts with one
- **[Fate needle](./Encounters.md#fate-needle)** — the spark that circles the chance wedge when a scene reopens and stops where the step's roll landed; inside the fill it held, outside it broke
- **[Composition Contract](./Encounters.md#composition-contract)** — the encounter line’s authoring gate; shrinking ratchet, no exemptions; not the Undertaking Contract, and it scopes to the `encounter.*` prefix
- **[Motivations](./Encounters.md#motivations)** — the template field naming the values a scene is *about*; mortals who lean strongly either way are drawn (THR-1525); optional `motivationPoles` pin narrows one axis to one pole
- **[Fight](./Encounters.md#fight)** — a nerve step then up to three clash steps, rated against one opponent; ordinary steps marked `fightRole`, no new resolver; not an army battle (THR-1537)
- **[Opponent Card](./Encounters.md#opponent-card)** — a fight's rating record for its opponent (Dread, Might, reach overrides, clock, temper); not a repertoire Card or a nudge card
- **[Dread](./Encounters.md#dread)** — opponent rating for the nerve step; not the Iron lexicon word
- **[Might](./Encounters.md#might)** — opponent rating for each clash; derived from a mortal's raw Iron score
- **[Nerve Step](./Encounters.md#nerve-step)** — a fight's first step: whether the mortal stands at all
- **[Clash Step](./Encounters.md#clash-step)** — one exchange of blows; after the roll it is the step it actually was (the resolved reach)
- **[Fight Clock](./Encounters.md#fight-clock)** — an opponent's wear in segments; a full clock falls to the next landing blow; a monster's persists on its node; not the Doom Clock (THR-1538)
- **[Fight Result](./Encounters.md#fight-result)** — how a fight ended (overcome … struck down); ends the encounter at once and sets its outcome; recorded as `fight:<result>`
- **[Fight Advantage](./Encounters.md#fight-advantage)** — what the world lends a fighter at fight start (old wound, their secret, a favour called, company, Storied arms, Blessed, Cursed), each a named term on the odds; not a graph Edge (THR-1543)
- **[Lead](./Encounters.md#lead)** — what a mortal knows about where a ruin or wonder lies; three rungs (vague / narrowed / located), sharpened by a survey, stale if unworked; a `knows_clue_of` edge (THR-1662)
- **[Clue](./Encounters.md#clue)** — the code word for a Lead; code and traces only, never a player surface (THR-1662)
- **[Delve](./Encounters.md#delve)** — an expedition into a ruin, admitted when a mortal with a *located* lead stands on the ruin's hex (THR-1662)
- **[Appointment](./Encounters.md#appointment)** — an Encounter Seed bound to a place and a due tick — kept by being on the place's hex within the window, missed otherwise
- **[Daily Life](./Encounters.md#daily-life)** — a mortal's ordinary chores (`threatRating: 'trivial'`): they happen and archive but never ask the god, notify, or show in the Ledger's default view
- **[Content Object](./Encounters.md#content-object)** — a kind of thing a person writes into a catalog (twelve kinds, `src/data/content-objects.ts`); the authoring twin of World Object
- **[Content Tag](./Encounters.md#content-tag)** — a word from a closed `#`-prefixed vocabulary saying what authored content *is*; projected from typed fields where one exists, never authored twice
- **[Content Query](./Encounters.md#content-query)** — a request for content by kind and tags rather than by id; resolved by one pure resolver, gated at authoring time
- **[Omen](./Encounters.md#omen)** — a track of signs the world shows before something breaks (five categories); pressure on encounter scoring, never a thing a mortal holds
- **[Struck Down](./Encounters.md#struck-down)** — a fight's clash critical failure — the one ending that can kill; *mauled* (survives, Scarred) or *slain*
- **[UnifiedAction](./Encounters.md#unifiedaction)** — one action in flight: the live instance minted from a UnifiedActionTemplate, keyed by `actionId` with its actor, target, template, scale and source
- **[ActionStep](./Encounters.md#actionstep)** — one step of an action or encounter template: the `reach` it tests, its `duration` range and its `difficulty`; resolves to one StepOutcome
- **[ActionStepBranch](./Encounters.md#actionstepbranch)** — a step whose definition depends on an earlier choice (`branchOnStep`, `variants`, `fallback`); branching encounters only
- **[StepOutcome](./Encounters.md#stepoutcome)** — the six-way result of one step: critical success, success, success at cost, near miss, failure, critical failure

### Traits

- **[Trait](./Traits.md#trait)** — a named piece of identity on a graph object; definitions are nodes, assignments are `has_trait` edges; inert on the bearer, powered by whoever references it
- **[Trait Assignment](./Traits.md#trait-assignment)** — the `has_trait` edge carrying level, source, visibility, and the `ticksRemaining` countdown; bearers are actor, location, sublocation, and (THR-1521) artifact
- **[Location Trait](./Traits.md#location-trait)** — a `condition` trait whose bearer is a place-tier Location, declared by the `trait.condition.location.*` id prefix; planted by an aftermath with a term, or minted by `phaseLocationTraits` from the world's own scalars with none (THR-790)
- **[Artifact Trait](./Traits.md#artifact-trait)** — a `condition` trait whose bearer is a thing (`artifact` / `artifact_legendary`), declared by the `trait.artifact.*` id prefix; *Storied* (stamped by `mintMasterwork`, climbs with encounter presence) and *Cursed* (the readable form of `curse_artifact`); a holding face is never a bearer (THR-1521)
- **[Trait Category](./Traits.md#trait-category)** — one of twelve classes stored as `subcategory`; a lifecycle contract (acquisition, removal, trigger), not a label
- **[Destiny](./Traits.md#destiny)** — the forward-contract category: a world-minted promise, always visible; currently reserved and empty
- **[Trait Ref](./Traits.md#trait-ref)** — how content names a trait: node id, short id, display name, or tag; resolves to a set, predicates ANY-match
- **[TraitPredicate](./Traits.md#traitpredicate)** — the canonical gate `{ traitId, minLevel? }`; settles the ambition-key vs template-predicate `requiredTraits` collision
- **[Trait Visibility](./Traits.md#trait-visibility)** — `public` / `discoverable` / `divine_only`; governs whether a trait is known yet, never whether a known trait is shown
- **[Trait Hook](./Traits.md#trait-hook)** — any authored reaction to a trait: gate, variant, trait-only nudge, or trait fragment; every hook names its trait; authoring word only, never bare "Hook"
- **[Hook](./Traits.md#hook)** — player-facing: a mark, clue or vow that ties the god to something unfinished, counted on the god rail's Hooks row; not a Trait Hook (THR-2181)
- **[Selection-Competence Separation](./Traits.md#selection-competence-separation)** — selection steers through `scoringModifiers`; competence only through capped `domainContributions` and the resolution-bonus cap
- **[Attachment](./Traits.md#attachment)** — the broad code umbrella for anything borne by a bearer that changes what it can do; eight `AttachmentCategory` members, not a player-facing word
- **[Effect](./Traits.md#effect)** — the substrate word: the `AttachmentEffect` primitives powers and items are built from; never player-facing as a family name
- **[Power](./Traits.md#power)** — player-facing family name for a carried, capability-granting thing: spell, bestowal, innate power; a conceptual family, not an `AttachmentCategory`
- **[Spell](./Traits.md#spell)** — a Power learned from a magic [Tradition](./Cosmology.md#tradition); carries an agency, an arena, and a price
- **[Bestowal](./Traits.md#bestowal)** — a god-given Power; player-facing name for the `bestowed_power` kind, whose code identifier stays; not the `bestowed` trait category
- **[Innate Power](./Traits.md#innate-power)** — a Power that is anatomy — the `innate_power` class, one `power.innate.<family>` per monster family, stamped on a lair's elite at `createNamedElite` (THR-1671); not the `innate` trait category
- **[Strained](./Traits.md#strained)** — a timed condition that thins one Reach, the price a strain spell charges (`condition.strained.<reach>`, THR-1571 / THR-1673); not Exhausted, never a permanent Reach loss
- **[Temper](./Traits.md#temper)** — how a creature breaks when a fight turns (*stubborn*, *berserk*, *skittish*, *bargains*); a `trait.temper.*` trait each lair monster is minted with, read at the fight's temper checkpoint (THR-1544)
- **[Tag Namespace](./Traits.md#tag-namespace)** — every content tag is written `#`-prefixed across one shared namespace; `normalizeTag` strips one leading `#` as a safety net, but the convention is the rule
- **[Rarity Band](./Traits.md#rarity-band)** — how remarkable a thing is in four words — Mundane, Storied, Mythic, Legendary; shown as a badge, never a numeral
- **[Scarred](./Traits.md#scarred)** — the one fight wound that never heals: a `scar`-class condition on a mortal who was struck down and lived

### Prose

- **[IPK (Instant Prose Kernel)](./Prose.md#ipk-instant-prose-kernel)** — the minimal core prose fragment before enrichment resolution
- **[Enrichment Placeholder](./Prose.md#enrichment-placeholder)** — template variable (`{name}`, `{artifact}`, `{ally}`) resolved at display time by walking the graph
- **[Resolver](./Prose.md#resolver)** — prose pipeline component that fills Enrichment Placeholders; implemented via `enrichProse()`
- **[Strata](./Prose.md#strata)** — layered prose tiers that compose a full narrative beat from multiple engine signals
- **[Narrative Lexicon](./Prose.md#narrative-lexicon)** — 10-tier per-Reach vocabulary (`NARRATIVE_LEXICON`); translates capability scores into evocative prose labels
- **[Chronicle Entry](./Prose.md#chronicle-entry)** — persistent record of a significant event in an agent or faction's history
- **[Narrative Event](./Prose.md#narrative-event)** — `TickEvent` carrying a prose message; flows to the UI event feed
- **[Thread Tug](./Prose.md#thread-tug)** — attention signal (`ThreadTug`) directing player focus to stressed divine threads
- **[Narrator Mode](./Prose.md#narrator-mode)** — the binding encounter-prose mode since 2026-08-25: a GM reading a module aloud, reporting from outside the scene; reverses foreshadow-never-announce and show-don't-tell by name
- **[Register](./Prose.md#register)** — the three-way classification of every player-facing string (`baseline` / `character` / `peak`); absent `register?` means baseline, and peak is rationed to non-encounter surfaces
- **[Band Fragment (Prose)](./Prose.md#band-fragment)** — the authoring side of the term the Encounters shard owns mechanically: every nudge owes a failure-band fragment, and base band text must read with any subset of the hand active
- **[Vagueness Field Class](./Prose.md#vagueness-field-class)** — the scope a prose field is linted under (`outcome` / `scene` / `interactive`); decides whether natural indefinites are a defect or correct prose
- **[Register Compliance](./Prose.md#register-compliance)** — the deterministic prose-QA dimension measuring register drift; **report-only by settled verdict** (THR-1250) — it ranks, it does not identify defects
- **[Motive Receipt](./Prose.md#motive-receipt)** — the decision-time causal record behind an encounter choice; prose *renders* it and never reconstructs it, so every surface gives one answer

### Graph

- **[World Object](./Graph.md#world-object)** — a kind of thing the world keeps, in game words: a node/edge/state shape plus a named subtype; registry `src/data/world-objects.ts`, catalogue `Docs/canon/world-objects.md`
- **[Area](./Graph.md#area)** — a multi-hex terrain cluster containing its Locations; the `region` node; geographic, never political
- **[Location](./Graph.md#location)** — the outer place tier: a `location` node without `parentLocationId`; seven classes over `locationSubtype`
- **[Place](./Graph.md#place)** — the inner place tier inside a Location: a `location` node with `parentLocationId`; the code word is *sublocation*; never "room" or "structure"
- **[Population](./Graph.md#population)** — how many people live in a settlement; the food sink; never a number to the player, who reads a size word and a trend
- **[Building](./Graph.md#building)** — a Place the settlement economy raised from wood and stone surplus, into slots by size (hamlet 2 · town 3 · city 5 · capital 6); `isBuilding: true`; never "structure"
- **[Waypoint](./Graph.md#waypoint)** — a transit Location movement pathing mints (`loc.transient.*`, subtype `wilderness_waypoint`, wild class); permanent, never a settlement or an endpoint
- **[Route](./Graph.md#route)** — an edge between two Locations (`road`, `trades_with`, `sacred_route`) that grows an identity node when nameable or ownable; classes road · trail · trade_lane · pilgrim_way · portal
- **[Surplus route](./Graph.md#surplus-route)** — a trade route born to sell a surplus with nowhere to go (`establishedBy: 'surplus'`); a Trade route, not a second route kind
- **[Unrest](./Graph.md#unrest)** — how close a settlement is to turning on its holder; bounded inputs, shown only as Restless · Lawless · On the edge · Rising chips; Happiness is its economy input, not a stat
- **[Fortunes](./Graph.md#fortunes)** — the place page's one sentence: prosperity word plus, under a band chip, the band and its largest cause; never a number
- **[Node](./Graph.md#node)** — `GraphNode`; the basic entity in the world graph; everything is a node
- **[Edge](./Graph.md#edge)** — `GraphEdge`; typed directed relationship between nodes; everything meaningful is an edge
- **[WorldGraph](./Graph.md#worldgraph)** — central data structure; mutated in place; object reference never changes; use version counters for stale-detection
- **[NodeType](./Graph.md#nodetype)** — node categories: `actor`, `location`, `trait`, `artifact`, `action_template`, `event`, `cosmology`, `region`, `ambition`
- **[EdgeType](./Graph.md#edgetype)** — edge categories; see `src/types/graph.ts` for full list; check before adding a new type
- **[Property-vs-Edge Rule](./Graph.md#property-vs-edge-rule)** — relationships are edges, not property fields; traversal is the default
- **[Three-tier Position Model](./Graph.md#three-tier-position-model)** — spatial hierarchy: hex → location → sublocation; agent occupies exactly one tier via a single `located_at` edge
- **[located_at Edge](./Graph.md#located_at-edge)** — the single edge connecting an agent to their current position; authoritative source of agent location
- **[worldVersion / touchWorld()](./Graph.md#worldversion-touchworld)** — version counter bumped on graph mutations; UI selectors depend on this, not object reference
- **[structuralCacheVersion / touchStructure()](./Graph.md#structuralcacheversion-touchstructure)** — version counter for distance matrix and encounter cache; call after structural mutations
- **[SimulationRuntime](./Graph.md#simulationruntime)** — per-session cache owner; scoped to playthrough; module-level singletons were rejected
- **[GameState](./Graph.md#gamestate)** — per-session simulation container; mutated in place per tick; UI reads via worldVersion
- **[HexTile](./Graph.md#hextile)** — one cell on the world's hex grid; top tier of the three-tier position model
- **[TerrainType](./Graph.md#terraintype)** — 42-value biome enum on every HexTile; drives encounter scoring and awareness
- **[WorldRef](./Graph.md#worldref)** — the normalised reference to a world object (13 kinds); the membership spine the anchor catalog projects seven consumer vocabularies against; deliberately not called "anchor"

### Process

- **[Threadbearer](./Process.md#threadbearer)** — the game's name (threadbearer.co); "Threadbare" = repo/Linear codename, "The Fantasy World Simulator" = retired working title surviving only in paths
- **[Non-Functional Priority (NFP)](./Process.md#non-functional-priority-nfp)** — seven ordered priorities: Tunability, Inspectability, Determinism, Fail-soft, Narrative, Additive, Performance
- **[Three-Pillar Rule](./Process.md#three-pillar-rule)** — every feature addresses Engine, Content, and UI; mark each N/A with rationale if not applicable
- **[Definition of Done](./Process.md#definition-of-done)** — mandatory closeout: commit, push, merge, deploy, update docs, log deferrals + impediments
- **[Design Governance](./Process.md#design-governance)** — the pre-implementation design checklist; authoritative home `Docs/canon/design-governance.md` (this index deliberately carries no step list — the last copy drifted to 8 steps against the authority's 15)
- **[Ubiquitous Language (UL)](./Process.md#ubiquitous-language-ul)** — this sharded glossary; authority on terminology when sources disagree
- **[Steering Tools](./Process.md#steering-tools)** — the three views a director reads: this glossary (what a concept is called), the symbol page (how it looks), the dashboards (what it does in play)
- **[Symbol Language](./Process.md#symbol-language)** — every mark a player reads instead of a word; the icon on screen, the word in the tooltip (Christian, 2026-12-11); shown at threadbearer.co/symbols
- **[Game Dashboards](./Process.md#game-dashboards)** — numbers from played ages at threadbearer.co/dashboards, refreshed after each merge and nightly
- **[Domain Canon Page](./Process.md#domain-canon-page)** — ≤200-line navigation doc at `Docs/canon/<domain>.md`; agent Step 0 for authoring; points at specs, never owns definitions
- **[Grill-me](./Process.md#grill-me)** — adversarial pre-design questioning skill; Design Governance step 0 for non-trivial work
- **[Vision Audit](./Process.md#vision-audit)** — Design Governance step 7; verify design doesn't silently contradict a Vision premise
- **[Wiring Checklist](./Process.md#wiring-checklist)** — `Docs/plans/wiring-checklist.md`; verification that new modules are connected across all surfaces
- **[Drift Scan](./Process.md#drift-scan)** — weekly GitHub Action producing `drift-scan`-labeled Linear issues from four codebase health signals
- **[Retrospective](./Process.md#retrospective)** — weekly synthesis of impediment log + drift scan issues; run via `retrospective` skill
- **[UL-proposal](./Process.md#ul-proposal)** — Linear issue label for proposed new terms or retirements; seated by an agent under delegation with Christian's veto retained (process.md rule 4, 2026-09-11), never auto-merged
- **[Implementation Plan](./Process.md#implementation-plan)** — design-session-authored artifact in Docs/plans/; the executor's input
- **[claim-without-anchor](./Process.md#claim-without-anchor)** — interface text names a simulation object without declaring a referent; alias *Law 56-hollow*; badged 🟣 HOLLOW on the interface map
- **[write-without-consumer](./Process.md#write-without-consumer)** — a write nothing acts on; the interface map's 🔴 LEAKED class, now derived by the consumption ledger rather than asserted
- **[render-private-pipeline](./Process.md#render-private-pipeline)** — a surface rendering from a pipeline no other consumer can reach; the map covers it only partially, stated rather than badged

---

*Census: 7 shards, **260 terms: 253 canonical, 2 deprecated, 1 rejected, 3 proposed, 1 retired**; per-shard: Agents 76, Encounters 71, Graph 26, Cosmology 30, Traits 23, Process 20, Prose 14; index coverage: **260 of 260**. Machine-checked by `src/data/__tests__/ulReadmeCensus.test.ts` (THR-2271; the self-detecting guard THR-959 asked for) — it counts `**Status:**` lines and `### ` headings, and diffs shard headings against index rows both directions with `slugifyHeading`. Seat a term, index it in the same commit, and edit these numbers to what the test reports.*
