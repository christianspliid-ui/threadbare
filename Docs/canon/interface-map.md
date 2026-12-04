---
domain: interfaces
last_reviewed: 2026-08-06
reviewer: claude-code
ul_shards: [Graph, Agents, Encounters, Cosmology]
status: live
---

# Canon — System Interface Map

> Who consumes what, across subsystem boundaries — the contract layer between the systems
> inventory ("what exists") and the rulebook ("how it plays"). Load this **whenever a plan
> touches a subsystem that other subsystems read from or write to** — i.e. nearly always.

**This page carries the protocol. The rows live in
[`interface-map.generated.md`](interface-map.generated.md)**, generated from
`scripts/interface-contracts.ts` by `npm run generate-interface-map`. Edit the registry,
never the generated file.

## Why this page exists

`Docs/canon/systems-inventory.md` answers "does system X exist?" It cannot answer "who
depends on X, and does that dependency still function?" Features leak exactly there: a
producer keeps writing data whose consumer was rewritten away (or vice versa), tests still
pass because they assert the write, and the game silently loses richness. The 2026-07-23
attachment audit found **five** such leaked contracts in one subsystem — all invisible to
tests, typecheck, and playtests.

**Three lenses, one stack — don't confuse them.**
1. **Codesight** (`.codesight/graph.md`, MCP) — *file-level imports*. Catches orphan modules
   (a resolver no production file imports). An import edge proves code linkage, **not** a
   live contract: `modifiers.ts` is imported (visibility) while item stat bonuses still flow
   nowhere. Data contracts riding graph node/edge *properties* never appear here at all.
   Advisory only — `.codesight/` is gitignored and its hook does not run in CI, so it is
   never a generator input.
2. **Systems inventory** (`systems-inventory.md`, generated) — *existence + tick wiring*.
3. **This map** — *contract semantics*: design intent ↔ mechanism ↔ consumer ↔ liveness.
   Contract intent uses **UL terms** (a contract is a relationship between UL terms, e.g.
   "Possession modifies Domain Capability"); an undeclared concept in a new contract goes
   through the existing UL-proposal flow.

## Badges

🟢 LIVE · 🟠 PARTIAL (works but a stated gap) · 🔴 LEAKED (one side dead — feature silently
lost) · 🟣 HOLLOW (a claim with no referent) · ⚫ UNWIRED (neither side present) · 🔵
UNVERIFIED-OK (both sides grep clean, liveness unproven) · ⚪ UNAUDITED (no contract row yet).

**🟣 HOLLOW is defined by pointer, and the pointer is the point.** Its definition is the UL
entry [`claim-without-anchor`](../ubiquitous-language/Process.md#claim-without-anchor) — alias
*Law 56-hollow*, already in-tree at `src/types/unifiedAction.ts` — and the rule it violates is
UI Law 56. This page does not restate it. That is the absorbed ruling from
`Docs/plans/2026-08-27-shared-anchor-machinery.md` (THR-1212 ruling 3, seated by THR-1316):
the UL is the authority for the three violation classes, this map points at it, and there is
no third home. The other two classes need no new badge — `write-without-consumer` **is** 🔴
LEAKED under a general name, and `render-private-pipeline` is covered only partially, which
the UL entry states rather than this map pretending otherwise.

**HOLLOW is pin-only, and no row carries it today.** It arrives solely via `badgeOverride`,
because symbol matching cannot see the absence of a referent it was never told to look for —
so unlike LEAKED there is no mechanical path to it. The class is real and measured, just not
at *this* registry's granularity: `check:chip-anchors` counts it per template (clause 2 for
chips that declare a referent, the `--baseline` ratchet for the 443 that declare none), and
the encounter-factory retrofit line drains that population. Stated here rather than left as
an apparent oversight — an unused badge with no note reads as vocabulary nobody wired.
HOLLOW joins LEAKED in `TICKETED_BADGES`, so the first row ever pinned to it must carry a
remediation ticket or the generator exits non-zero.

**Classification is downgrade-only — this is the load-bearing invariant.** Static analysis
can prove a contract dead; it can never prove one alive. Both headline leaks would have been
re-badged 🟢 by a naive "write site exists AND read site exists → LIVE" rule:
`domainContributions` greps clean while every catalog writes `{}` (*value-level* deadness),
and `modifiers` has a real production reader that only ever asks for `los_range`
(*argument-level* deadness). So:

- 🟢 LIVE comes **only** from a dated `verifiedLive` entry carrying its evidence.
- A mechanically passing row earns at most 🔵 UNVERIFIED-OK.
- `badgeOverride` pins a row 🔴/🟠 when a production read site exists but does not count —
  display-only readers (tooltips), documented-dead components (`AgentDetailPanel.tsx`).
- Mechanical deadness **beats** a stale `verifiedLive`, which is then reported as stale.

## Interface stewardship protocol (binding for design sessions)

1. **Step 0.7 — Interface impact check.** After the substrate-existence check (Step 0.6),
   find every subsystem your plan touches in this map. The plan doc must carry an
   `## Interface impact` section: one row per touched contract with an action —
   `preserve` / `extend` (name the new consumer/producer) / `add` (new contract → register
   the row in `scripts/interface-contracts.ts` in the same change) / `retire` (explicit,
   with a user verdict if player-facing). `npm run lint:plan-doc` flags a plan that names a
   mapped subsystem with no such section (advisory).
2. **No producer without a consumer.** A plan that adds a write (new property, edge, event,
   trace meant for cross-system use) must name the production read site in the same plan —
   or open a `Deferral`-labeled Linear issue and cite it in the contract row. "Something
   will read this later" without a ticket is how features leak.
3. **Executors update rows they touch.** DoD: if your change adds, retires, or reroutes any
   read/write named here, update the registry row in the same PR. **Retiring a contract
   deletes or repoints the tests asserting its dead side** — green tests on a dead contract
   are the pathology this map exists to kill.
4. **Audit-on-touch.** ⚪ UNAUDITED subsystems get their contract rows written by the first
   design session that touches them — verify with greps, don't transcribe intentions.
   **UNAUDITED is a to-do marker, never an exemption from Step 0.7.** Cold subsystems no
   session touches get swept by a weekly audit ticket from the Friday drift scan.
5. **The ratchet.** A 🔴 LEAKED contract must carry a `deferralTicket`. The generator exits
   non-zero otherwise, failing `prebuild` and therefore CI — the freshness diff alone would
   pass an executor who kills a read site and commits the regenerated, now-LEAKED map.
6. **Player-loop chain (mandatory when the subsystem has player verbs).** A player-facing
   contract is a four-link chain, and each link is its own contract row in the registry:
   **verb authored** (template exists) → **verb reachable** (starter or beat grant — an
   ungranted card is unreachable *by construction* under THR-613/THR-501; check
   `__DEBUG.listUnreachableActions()`) → **effect wired** (resolution/GraphOps actually
   fire) → **world visibly responds** (a scene, chronicle entry, or map change the player
   can see). A break at any link is a leak with a ticket. A design that strengthens
   simulation without closing this chain ships background richness the player never
   touches; a verb without a world response ships a button that lies. Found 2026-07-23:
   `action.secrets.plant_secret` / `reveal_secret` / `hex.incite_exodus` break at link 2;
   the four granted economic verbs (`loc.bless_harvest`, `loc.blight`, `loc.open_markets`,
   `loc.reveal_vein`) break at link 4 — no economic term in encounter scoring.
   Method + evidence: `Docs/audits/2026-07-23-simulation-coupling-assessment.md`.

## Audited subsystems

**Attachments, Items & Possessions** and **Ambitions & Initiatives** — 20 contracts, audited
2026-07-23 (THR-717). Current badges and per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

Standing remediation backlog (user-verdicted 2026-07-23, see
`Docs/plans/2026-07-23-system-interface-map.md` § User verdicts): **THR-718** items→tiers via
an `effects[]` primitive + StepDots magnitude indicator · **THR-719** on-use triggers as
effect primitives · **THR-720** `activatedEffects` parked · **THR-721** ambition visibility +
ChronicleTab completed list · ~~**THR-722** retire edge `grants[]`~~ (done 2026-07-24 — the
edge property is deleted and its authored payload re-expressed as `effects[]` `trait_grant`;
the intent's row is now `attachment-trait-grant-effects`, still LEAKED because the *consumer*
is missing, tracked by **THR-737**) · ~~**THR-723** dead stat path~~ (done 2026-08-06 —
`attachmentTierAdvancement` now scales the artifact's `stat_contribution` effects, the live
substrate `computeRawScore` reads, clamped to `ITEM_STAT_BAND_LEGENDARY`; it no longer scales
Reach-domain edge `modifiers`, while non-Reach keys like `los_range` keep working. Both rows
stay 🔴 LEAKED for the halves THR-723 deliberately did not take: the resolver still has **no
production caller**, a design call deferred to **THR-996**, and the reach-keyed *seed* writes
in `gameInit.ts`/`seedAttachments.ts` remain, deferred to **THR-997**).

One contract added since that audit, **`attachment-effect-event-raises`** (THR-1239,
2026-08-25) — game events reaching the event-triggered effect primitives (`reactive`,
`until_event`, `stacking`, `transform`, one-shot `resource_manipulate`). It is 🟢 LIVE and was
never LEAKED, but it earns a line here for *how* it was broken: the consumer half
(`processEffectEvent`) was fully live and correct, and the producer half was almost entirely
absent — outside a single `encounter_outcome` raise inside the orchestrator, no site in the
engine ever constructed an `EffectEvent`, so the whole executor family was unreachable in
normal play while every part of it read as wired. **A one-sided contract with a healthy
consumer is the hardest shape for this map to catch**, because every symbol an audit greps
for exists. Producers are now `phaseMovement`, `battleResolution`, `orchestrator`,
`phaseDoom` and — since THR-1244, 2026-08-26 — `conditionProxyEvents` raising from the three
aftermath condition writers, all through one `raiseEffectEvent`, and each raise emits
`effect.event_raised` carrying its site — including when nothing was listening, which is the
signal that separates a live-but-unheard producer from an unwired one.

The condition producer is worth a line of its own, because it is a **third** shape of
one-sidedness this map should learn to name. `damaged` / `healed` had no producer not through
oversight but *by construction*: the game has no per-agent damage model, so there was no
hit-point subtraction to raise from, and three trigger families sat behind a number that does
not exist anywhere in the codebase. An audit grepping for producers and finding none would
have been correct and useless — the answer was not "wire the missing call" but "decide what,
in this game's own vocabulary, being hurt *is*". A wound is a condition with a countdown, so
that is the proxy. **The generalisable warning: when a contract's producer half is missing,
check whether the thing it would produce exists in the domain at all before filing it as
unwired work.** A fourth writer of the same edge (`actionTriggerPayloads`) remains silent and
is ticketed as **THR-1257**, together with the tag-vocabulary mismatch that would make wiring
it *silently wrong* rather than merely incomplete if the two were done apart.

Its mirror image landed a day later: **`rule-overrides-reach-owning-sites`** (THR-1241,
2026-08-26) — the *read* half of what THR-1240 opened. Where the event contract had a healthy
consumer and no producer, this one had a healthy producer and **eleven of thirteen keys with no
consumer at all**. The store kept every `ActiveRuleOverride` correctly, `getActiveRuleOverride`
folded them correctly, and nothing asked: an artifact could promise `death_prevented` and the
mortal wearing it still died, because the only function that decides a death never read the key.
Five keys had shipped catalog content making a promise the engine could not keep. Every symbol an
audit greps for existed on both sides — the same blindness, entered from the other end, which is
why the two rows sit together here rather than one being filed as a repeat of the other.

The fix is one shared reader (`ruleOverrideConsumers.ts`) called from the single site that owns
each rule, because the alternative — eleven inline reads — is eleven chances to disagree about the
neutral, the fold, or the trace, and an inline `?? 1.0` at a `*_bonus` site is a permanent bug no
test catches, since the number it produces is plausible. `doom_rate_multiplier`, the one key that
*did* have a consumer, was migrated onto the same reader: its hand-rolled scan saw only
attachment-declared overrides, folded unclamped, and ignored duration and cooldown state, so the
single wired key was also the single disagreeing one. Since THR-2207 (2026-11-14) the key has a
second, player-held producer: `held-control-slows-doom`. Stay the Unmaking is a sustained god card
whose active control effect carries an `ownerRuleOverride`, and `phaseControlEffects` keeps the
matching persisted entry on the god for exactly as long as the effect is active
(`syncControlRuleOverrides`). The same change fixed the consumer: `phaseDoom` used to write the
multiplied `tickModifier` back into state, so any active multiplier compounded every tick; the
multiplier now scales one tick's advance in `advanceDoomClock(state, rateMultiplier)`, clamped at
`DOOM_RATE_FLOOR`, and is never stored. One partial reach is stated rather than
hidden — `backlash_severity_multiplier` reads inside `evaluateBacklash`, whose caller
`activateSpell` still has no production caller, so that key is live in code and goes live in play
when spell activation does.

**Personality & Emergent Traits** — first slice, 2 contracts, audited 2026-07-26 (THR-786),
audit-on-touch triggered by the trait-predicate unification. `trait-predicate-resolution` is
🟢 LIVE: all six trait-predicate read sites (encounter filter pipeline, effect-predicate
context builder, `graphConditions`, ambition snapshot eligibility, spell prerequisites,
item-granted keys) route through one `resolveTraitPredicate` / `collectBearerTraitRefs`, held
by an unchanged-behavior contract suite. `trait-ref-authoring-vocabulary` is 🔴 LEAKED and
**measured, not assumed**: `__DEBUG.validateTraitRefs()` reports 62 authored trait refs that
resolve to no trait definition, because authored refs are bare snake_case keys while every
definition uses `trait.<category>.<kebab>` ids / Title Case names / `#tags` — two
vocabularies that have never intersected. Remediation: **THR-800**. Trait *minting* began with
`location-traits-shift-encounter-pool` (THR-790, 2026-09-22 — `phaseLocationTraits` mints four
`trait.condition.location.*` traits from the world's own scalars and `scoreAndSelect` reads them
as one pool term); decay and display rows for the remaining waves are still unwritten (THR-791). A fifth minted trait, *Blood-soaked*, reads records rather than a scalar: `battles-leave-a-record-on-the-ground` (THR-1528, 2026-09-26, 🟢 LIVE) has `resolveBattle` write a `battle_fought` Event on the battle's ground, which the rule, the place MEMORY and the debug readout read; the pool and movement-tax rows above each gained a fifth trait row. Slice 2, `fights-leave-a-record-on-the-ground` (THR-1574, 2026-09-27, 🟢 LIVE), has the first fight-end dispatcher branch write a `fight_fought` Event where a fight with a real exchange was fought, read by the same three readers at a third of a battle's weight.

Death-site haunting (THR-1925, 2026-10-16, 🟢 LIVE, no contract row yet) is an Agents → Economy read: `markMortalDead` (`agentLifecycle.ts`) writes `deathCount` and a new `lastDeathTick` on the place a mortal fell, and `phaseProsperity` step 9.5 reads them — plus the `lastFightTick` / `lastBattleTick` stamps above — through `computeDeathSiteUnrestTarget` (`src/engine/deathSiteHaunting.ts`) to lift unrest toward a capped target that fades over ten days. It writes `deathSiteUnrestTarget` on the place; the hunger-and-unrest S1 build (THR-1934) reads that as its `deathSite` input.

**Unrest as pressure** — 5 contracts, written 2026-10-17 (THR-1934 S1), 🟢 LIVE: `unrest-pressure-inputs` (Economy → Ambitions: the daily `unrestTarget` / `unrestInputs` / `hungerDays` the Flee mint, the Fortunes sentence and the debug readout read), `siege-state-raises-unrest` (War → Economy: siege actors stamp `lastSiegeSeenTick`), `lawless-halves-town-tax` (Effects & Conditions → Economy: `townTaxOf(settlement, graph)` halves on the lawless trait edge; war aims' `townValueFor` passes the graph), `restless-moves-people` (Economy → Movement: a `relocationIntent` with `source: 'unrest'`, and `population` −1 / +1 once the settlement economy counts people) and `scarcity-arc-seeds-granary-riot` (Economy → Encounters). THR-1925's death-site target is now the `deathSite` input, no longer a lift in `phaseProsperity`. **+1 (2026-10-28, THR-2040), 🟢 LIVE:** `larder-seeds-hunger-stories` (Economy → Encounters: beside the riot, the daily pass reads `hungerDays` and `foodSurplusDays` / `foodBalance` and plants one famine scene on a town's second hungry day, or one plenty scene per glut run on its first day the guards allow, for a resident; `larderSeeds.ts`, one per town per 10 days, never within 10 days of a riot seed; the scarcity arc's hoarding seed waits on a recent famine plant, `larderLastFamineSeedTick`).

**The town turns** — 2 contracts, written 2026-10-20 (THR-1957 S2), 🟢 LIVE: `town-defection-moves-controls` (Economy → Factions: a held town On the edge retargets its holder's `controls` to the lord its view prefers by `DEFECTION_MARGIN` 0.4, with `via: 'defection'` and `takenFrom`; the old holder's `relates_to` drops to −0.35 and it pursues `revenge` with `grievanceSourceId` / `targetNodeId`, the first writer of those declared fields; the crown and war aims' `isEnemyFaction` read it) and `rising-founds-rebel` (Economy → Factions: at 90 the holder's resident members split off through the shared `splinterFaction` writes and the new `resident_of` selector, or a resident founds a free town through `foundFaction`; the new faction takes `controls` with `via: 'rising'` and is `hostile_to` the old holder both ways). The unrest phase now takes the crown phase's `onStructure` / `getProjection` hooks.

**The settlement economy** — 9 contracts, written 2026-10-25 (THR-1923), 🟢 LIVE: a new daily phase `settlement_economy` (pre-economy, before `resource_stock_tiers`) has every settlement work its land, grow or starve, raise buildings and sell its surplus. `settlement-economy-writes-resource-balance` (it now writes `resourceBalance`; `phaseProsperity`'s reader is unchanged), `settlement-economy-drives-tier` (`targetTier` → `phaseSettlementPromotion`, a capital included, behind `SETTLEMENT_ECONOMY_DRIVES_TIER`), `settlement-economy-raises-buildings` (building Places, `isBuilding`; Economy → World Generation & Places), `surplus-route-carries` (`trades_with` with `establishedBy: 'surplus'`, `carriedPerDay` — the undertakings trade run reads it), `building-trait-grant` (Economy → Effects & Conditions: fourteen location-trait rules), `happiness-term-into-unrest` (`economyContentment` becomes THR-1934's contentment input, hunger left out), `god-verb-land-shock` (Essence & Divine Economy → Economy: the four economic verbs append `landShocks`; the cast receipt gains a land line), `siege-cuts-settlement-land` (War → Economy, a read of siege actors; war code unchanged) and `food-balance-sets-famine-tier` (`foodBalance` sets the food staples' stock tier). A worldgen settling run (100 muted days) sets day-0 sizes.

**Dealt hands** — 1 contract, written 2026-08-25 (THR-1247), **LIVE since 2026-08-26 (THR-1254)**.
`repertoire-deals-into-encounter-hand` covers the Repertoire supplying most of an encounter's
hand: the encounter authors 0–2 specials and declares a fill, and `dealHand` mints the rest
from cards the god already holds. It was badged **PARTIAL** through two tickets for one
narrowing reason at a time — first that the play-profile corpus was thin (THR-1247), then
that no *shipped* template declared `ActionStep.deal`, so nothing travelled the path in a
real run (THR-1248). Badging LIVE on a wired path alone would have been the THR-614 error
class again, which is why the override outlived the code by two tickets.

What retired it is a shipped encounter, not an argument: **The Unfinished Rite**
(`encounter.delve.the_unfinished_rite`) is registered in both catalog arrays and its step 0
declares `deal`, so `check:encounter-live` can and does return `proved` for it. The golden
exemplar could never have discharged this — it is registered in no pool, and an unregistered
template never advances a step. The evidence worth carrying forward is that the *same* step
composes a different hand per god: darkness/order is dealt Follow The Book, Hide The Deed and
Open The Ledger where force/matter is dealt Throw Full Weight and Find What Remains, with the
two authored specials constant across both. That is the contract's intent sentence
demonstrated rather than asserted, and it is what a corpus-wide `deal` rollout now rests on.

The row is worth reading for **which read sites it names**, because that is where the design
nearly went wrong. It names two: the stage adapter *and* `unifiedActionResolution.ts`. The
plan specified only the adapter — and resolution never receives the hand the player saw. It
re-derives its step from the template, where `nudges` holds the authored cards alone, and
`collectNudgeModifiers`, `selectActiveRider`, `dispatchNudgeCommitments` and
`collectNudgeBandProse` each resolve a committed id against that list and skip what they
cannot find. A dealt card would have rendered, priced, charged, and then contributed nothing
at all — a contract with a live producer and a consumer that silently drops its operand,
which is the exact shape this map exists to make visible. It is sound to re-derive because
dealing is pure and zero-PRNG; that determinism is load-bearing, not a nicety.

**+1 read (2026-11-14, THR-2212), 🟢 LIVE:** the dealer now reads the step's authored
`difficulty` (Content → Encounters, same contract row, `ActionStep` already a write site).
`stakesTermFor` leans the sphereless core cards by band — easy steps toward Buy The Floor and
Spare The Worst, middle toward Draw On Character, hard toward Press The Odds and Draw On
Character (`DEAL_STAKES_*` in `nudge-constants.ts`) — and the sphere-spread pass guarantees
only the primary signature (`DEAL_SPREAD_PRIMARY_ONLY`). Both read sites still re-derive the
same hand: the adapter and resolution pass the full step, so `difficulty` reaches both, and
the term is pure. Reported as `stakesTerm` in `__DEBUG.getRepertoire().lastDeal`.

**Nudge card dispatch** — 4 contracts, written 2026-07-30 (THR-885) and extended 2026-08-09
(THR-886), audit-on-touch triggered by the card-system engine.
`nudge-card-grants-dispatch-to-host-systems`, `nudge-card-cost-channels-detection-and-doom`,
`nudge-hand-runtime-filters-and-sphere-discount`, and
`compulsion-card-plants-agent-decision-bias` are all wired and test-covered but
deliberately **not** badged LIVE: no shipped card authors a `grants` block or a cost channel,
because card content lands under **THR-883**. Badging a path nothing travels is the THR-614
error class, so the rows carry `deferralTicket: THR-883` until the first authored hand ships.

Three of the four needed a host-side addition rather than a new path, and the distinction is
the point: card grants reuse the existing `EncounterAftermathReactionEffect` vocabulary
(`emit_omen`, `remove_condition`, `spawn_artifact`, `hidden_mark`, `favor_creation`) through
the existing applier, so five of the six dispatch hooks cost no new machinery at all. The
exceptions — `assign_ambition`, `applyRawDetectionDelta`, and `plant_compulsion` — exist
because the capability genuinely was missing: reactive ambition templates had no assignment
path outside `ambitionTick` (THR-812 / THR-726), and every detection writer priced by
choice-cost band, which can only *raise* pressure. Both were added to the owning module, not
beside it.

The sixth hook, **The Compulsion**, was the one that needed a design call before it could be
wired at all (THR-886). Its apparent host, `buildCompulsionEvent`, takes the decision
pipeline's `ScoredCandidate[]` — a list that exists only mid-`phaseAgentDecision` and that
aftermath cannot obtain, so THR-885 stopped rather than synthesize fakes to fit the signature.
Christian resolved it 2026-08-09: the card plants a *weight*, not a candidate menu, and a
weight **is** available at the aftermath seam. So `plant_compulsion` writes a per-agent
`PlantedCompulsion` and `phaseAgentDecision` folds it into the same `combinedBias` the omen
path already feeds — one reader, not two. `premonitionCompulsion` is untouched, which keeps
the pick-one-of-three vision on the god's own premonition turn where it already lives. The
carrier is deliberately **not** `state.emittedOmens`: an omen is addressed to a place and
catches whoever passes, a compulsion to a person and travels with them, and that difference
is the card ("steer them, not the world").

**Two contracts added by THR-1155 (2026-09-10/11), and both are *negative first*** —
`area-partition-to-map` and `realm-holdings-to-political-map`. They earn a line here because
of the shape they were written to forbid rather than the wiring they record. The map used to
answer "which Area is this hex in" and "which nation holds this hex" **twice**: once from the
graph, once from a detector or a stamp living inside the render layer, with nothing
reconciling them. Neither half was missing, so no audit that greps for symbols would have
flagged either. The contracts are therefore written as prohibitions — *no module may run a
second Area detector*, *no module may store a per-hex realm stamp* — with one named producer
(`buildAreaProjection` / `buildRealmProjection`) and one named accessor (`ensureAreaProjection`
/ `ensureRealmProjection`) apiece.

What that buys is the thing the old shape could not do: because the political map is
*derived* from the `controls` edges rather than stored beside them, a town changing hands
moves the border in the same tick, and conquest became expressible at all. It also means the
contract has three readers that must never disagree — the border mesh, the `getLocationHolder`
point reader behind the *held by* line, and the `$realm` scene sentinel — so each is pinned to
the same generated-world population (33 Realm-held towns on seed 42 / medium, 0 disagreements)
rather than to a fixture of its own. A fingerprint belt traces `reason: 'fingerprint'` when a
writer forgets to `touchStructure`, and a participation tripwire enumerates all 14 production
modules that mutate a faction `controls` edge and fails on an unclassified one. That tripwire
already caught an uncounted writer (`lairEscalation` → `seedMonsterFaction`). Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

This moves **War & Armies** and **Factions & Succession** off the unaudited list only for the
territorial seam — the rest of both subsystems is still audit-on-touch.

**One contract added by THR-1564 (2026-09-24), negative first** — `war-news-reaches-chronicle`.
The war lines were built by a phase that read the trace buffer, and traces are off unless the
debug panel is open, so in normal play the player was never told a war was happening. Every
writer existed and every reader existed; what was missing was a path that did not run through
the debug layer. The contract is therefore written as a prohibition — *nothing player-facing
reads a trace* — with one named door, `reportWar`, that each war writer calls where its event
happens. Its asserting tests run with tracing **disabled**, and one of them requires a
tracing-on and a tracing-off run to write identical lines. Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**Two contracts added by THR-1635 (2026-09-27), audit-on-touch for Culture and Spheres &
Quintessence** — `culture-custom-reaches-encounter-opening` and
`place-sphere-reaches-encounter-opening`. Cultures and place sphere affinities were generated for
every world and read by no encounter prose, so an opening in a town of open witnesses read the
same as one in a town of sworn silence. Both rows now end at one reserved slot, `{frag:place_fact}`,
compiled into step 0 of every encounter-shaped template. The culture row's write is a
worldgen stamp (`cultureIdentity.customVariant`, an ordinal among same-foundation cultures) plus
the Location's current `belongs_to` edge. The sphere row's write is the worldgen
`sphereAffinity` seed. Both are keyed on the scene's **town**, never the actor's own culture,
because a stranger reads the town's custom. Their asserting tests run on **generated** medium
worlds (seeds 42 and 99) and require at least one culture line and one sphere line per seed,
so they cannot pass vacuously. This moves the culture-to-opening and sphere-to-opening seams off
the unaudited list; the rest of both subsystems remains audit-on-touch. Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**One contract added by THR-1636 S1 (2026-09-28), trade lanes that carry** — `blockade-suspends-lane-traffic`
(UNVERIFIED-OK). A warlord's blockade (`blockadedBy` + `threatened`, written by `blockadeRoute`) is read
by `laneTraffic`, which classes the lane `suspended`: kept fresh, never dissolved, volume settling
toward 1 until `routeEvents` lifts the threat. Proven by `phaseTradeRouteDecay.laneTraffic.test.ts`;
no blockade landed on a lane in 300 ticks on seeds 42 and 99, so no live evidence yet.

**Two contracts added and one extended by THR-1632 S1 (2026-09-28), faith and politics at game
start** — `seeded-pilgrim-route-pools-pilgrimage` (LIVE) and
`congregation-sphere-reaches-faction-page` (LEAKED with ticket THR-1659 until the faction page
line ships in S2). The pilgrim-route row activates a stranded writer: `sacred_route`'s only
producer was a legacy strategic template never offered under the cells model, so worldgen now
seeds one route per Temple congregation to its seat capital and the encounter cache pools the
pilgrimage there. `culture-custom-reaches-encounter-opening` is **extended**: its producer now
includes fringe links (a settlement outside every heartland taking the nearest culture, current
layer, half strength), which are never Realm ground. Since THR-1793 (2026-10-14) the default
fringe reach is the setting's 24-hex ceiling (`CULTURE_FRINGE_MAX_HEXES_MAX`, was 4), so the producer
covers every settlement within it — same edge shape, more towns. Since THR-1839 (2026-10-14) a settlement founded during play takes its fringe in the tick by the same draw-free rule (`assignFringeCultureToFoundedPlaces`, called from the orchestrator after settlement promotion), and a worked mine (`mining`) is a fringe subtype. Since THR-1849 a place founded on a living province hex takes that culture as a heartland instead (current + historical, full strength), read from `HexTile.provinceCultureId`, stamped once at worldgen by `stampProvinceCultureOnTiles` in `gameInit`; a runtime heartland link does not feed Realm holding (which reads `controls`). `authored-faction-ids-resolve-to-seeded-faction-nodes`
is **preserved** — a Temple reputation effect lands on the actor's own congregation, asserted on a
generated world. Per-row evidence: [`interface-map.generated.md`](interface-map.generated.md).

**Three contracts added by THR-1631 S1 (2026-09-28), audit-on-touch for World Generation's
past** — `world-past-reaches-the-chronicle`, `world-past-descent-feeds-clue-scoring` and
`seeded-dead-stay-dead`. Worldgen placed dead empires and about a hundred of their ruins and
said nothing about them, and the one reader of descent (`clueLifecycle`) had no writer. The
past pass (`worldPast.seedWorldPast`) now writes an elder war, founding ages, wars in living
memory and up to ten dead onto the graph — never into `chronicleEntries`, which cycle end
empties. The chronicle row was pinned **PARTIAL** to THR-1656 until the S2 surfaces read it;
THR-1656 (2026-09-29) registered its reader half — `readWorldPastForPlayer` (fog-gated) feeding
the pinned "Before you woke" chronicle section, the place line on a settlement or ruin page and
the line on a dead person's sheet through `worldPastWords`, plus four enrichment placeholders
in `proseEnrichment` — and the override is gone.
The dead row is written negative-first: its census caught `routeEvents.pickTargetAgent`
handing a scarcity quest to a seeded founder, and the fix went into that reader and the three
location readers that counted the dead as residents, never into the dead. The run-time dead
had the same leak. Per-row evidence: [`interface-map.generated.md`](interface-map.generated.md).

**One contract added by THR-1657 (2026-09-29), the past's third slice** —
`world-past-mints-ambitions`. The past now gives the living reasons: at the tail of
`seedWorldPast`, a fallen commander's kin (the losing Realm's highest-standing protagonist with
a free slot) inherits a `seek_revenge` grievance against the winning Realm's current leader —
routed through `resolveGrievanceDisposition`'s succession, the same path a dead victim's drive
takes at run time — and the protagonist nearest a wonder with a finder comes to chase it.
Deciders only and no spotlight pull, so the t0 decider headcount is unchanged. A past drive
changes its holder's t0 calling, which `recomputeCalling` derives from ambitions — expected.
Per-row evidence: [`interface-map.generated.md`](interface-map.generated.md).

**Two contracts added by THR-1702 (2026-10-06), audit-on-touch for Ruins & Delves** —
`found-lead-becomes-known-place` and `lead-pass-reads-delve-road`. A `located` lead on a site
no delve can ever enter (a wonder, a plain worldgen ruin; `delveRoadOf === 'never'`) is
*spent*: the lead pass (`heldLeadRuinIds`) stops pulling its holder back, the survey reader
(`maybeSpawnSiteClue`) refuses `already_found` instead of refreshing it, and the next
`phaseClueDecay` sweep writes `knows_of.foundTick` (`recordPlaceFound`), removes the lead and
emits `ruins.lead_found`. The sheet's known places read `foundTick` as "found it".
`CLUE_SPENT_LEAD_ENDS_CLIMB = false` restores the old climb exactly. Delve admission still reads
`isDelvableRuin`, now `delveRoadOf === 'now'` (preserved). Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**One contract added by THR-1768 (2026-10-08), sphere scores land where Dominion reads them** —
`faction-sphere-aggregate-reaches-battle-aftermath` (LIVE). A faction's sphere scores were never
derived, so every mortal faction's bag stayed all-zero and a victor's sack pressed `chaos` (the
first sphere in the reduce). `phaseSphereAggregation` now writes each faction's
`sphereAggregate` — the rounded mean of its individual members — and `battleAftermath` reads
own + aggregate through `getFactionSphereScores`; a faction with no sphere presses nothing.
`place-sphere-reaches-encounter-opening` is **preserved**: same producer field, more places
seeded (lairs and elder ruins carry `LOCATION_TYPE_BONUS` in their declared sphere; every late-minted
place is caught by the backfill sweep). Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**Three contracts added by THR-1750 (2026-10-13), Dominion on the map and on every sheet** —
`dominion-band-projected-to-hex-map` (each land hex takes the band of the nearest top-level
place within two hexes; `ensureDominionProjection` owns the cache, the lens and the band-drop
badge read it), `dominion-band-on-card-and-cast-bar` (`WheelSlot.dominionParCost` beside the
band price feeds the card chip and the cast-bar clause) and `dominion-band-on-sheets`
(`dominionSheetVM` → the place, faction and artifact box and the mortal row).
`dominion-band-prices-god-casts` is **extended**: `DOMINION_PRICES_LIVE` is now true, so card
cost and cast odds read the band. `BorderMesh` exports its two edge helpers; `createBorderMesh`
is unchanged (preserved). Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**One contract added by THR-1900 (2026-10-16), the map's opening view** —
`explored-hexes-frame-opening-view`: the fog `visibilityMap` frames the camera. `fitKnownLand`
fits every hex that is not `unexplored`; `computeOpeningView` clamps that zoom to [6, 10] and
centres on the First, else the god's seat, else the known land (ZOOM-05's close-up on the
retinue retired). "Show known land" (button and key `F`) reads the same fit. A UI read only:
no state is written. Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**One contract added by THR-1901 (2026-10-20), the minimap** — `explored-hexes-draw-minimap`:
the same fog `visibilityMap` draws the minimap. `buildMinimapVM` (`map.minimap`) marks every hex
that is not `unexplored` with its terrain family (`MINIMAP_TERRAIN_FAMILY`) and the rest as
uncharted; fog off counts every hex as known. A UI read only: no state is written. Per-row
evidence: [`interface-map.generated.md`](interface-map.generated.md).

**One contract added by THR-1915 (2026-10-20), Find** — `knowledge-floor-gates-find`: the
seen floor (`views/knowledge.ts`, `createSeenFloor`) gates what Find can name. Fog, familiarity
and the god's threads decide it — a place on a seen or remembered hex, a person known to
`recognised`, threaded or in sight, a power with a nameable member or place, an army in sight,
an artifact the god's people hold or one at a nameable place. `buildFindIndex` lists nothing
else, so a miss on an unseen name equals a miss on nonsense. A UI read only: no state is
written. Per-row evidence: [`interface-map.generated.md`](interface-map.generated.md).

**One contract added by THR-1878 (2026-10-18), the Threads lens** —
`thread-destination-on-threads-lens`: `phaseMovement`'s `movementState.destinationId` reaches the
map for the first time. The Threads lens (`views/lenses/threadsLens.ts`, on the seam as
`lens.hex`) lights each threaded mortal at court the_first / retinue / watched, resolves a
moving mortal's destination to its place-tier Location and draws a dashed arrow there, with a
hover line naming the place; nothing lands on an unexplored hex (`views/knowledge.ts`).
`dominion-band-projected-to-hex-map` is **extended**: the hover line carries a pressure clause
read from the lending place's sphere scores (`dominionPressureClause`). A UI read only: no state
is written. Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**Three contracts added by THR-1898 (2026-10-18), Lenses II** —
`local-omen-on-trouble-lens`: `state.emittedOmens` (local scope) reaches the map for the first
time — the Trouble lens lights an omen's reach and rings it. `unrest-on-trouble-lens`: per-Location
`unrest` and the Lawless condition light the Trouble lens in the chip's word and the hex survey's
mood bucket; the conflict pulse lights it as Strife, and the rival-marker producer's consumer moved
from the deleted `RivalInfluenceMesh` into `troubleLens.ts`, which now names the rival.
`prosperity-on-trade-lens`: the route producers' `trades_with` edges and each end's prosperity
and scarce stock reach the Trade lens; the route words moved there from the plain hex tooltip.
UI reads only: no state is written. Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**One contract added by THR-1986 (2026-10-20), growth told only about followed mortals** —
`threaded-growth-reaches-chronicle` (a tier-up, rarity graduation or critical success declares
`chronicleGate: 'threaded_only'` and a word-only `playerProse`; `phaseNarrative` and the rarity
blocks' direct pushes admit it only when `isThreadedByPlayer` holds, tracing each skip as
`chronicle.intake.skipped`). `message` is preserved for every existing reader. Per-row evidence:
[`interface-map.generated.md`](interface-map.generated.md).

**One contract extended by THR-2051 (2026-10-27), an oath from tribute** —
`encounter-brokers-oath-of-fealty` gains a second liege source. With `liegeFrom: 'scene_town'`
(*The Tribute Exchange*'s winning bands) the liege is the crown the scene's town answers to:
`getLocationHolder`'s realm holder (or that realm's liege), else the realm its non-realm holder
(a temple order, company or guild) is sworn to (`liegeOf`). The vassal is the actor's own house
(`vassalAgentId: '$actor'`). The default `broker_realm` source and every read site are
unchanged. Per-row evidence: [`interface-map.generated.md`](interface-map.generated.md).

**Two contracts added and one extended by THR-2077 (2026-10-27), a sealed mill lease gives the
town's mill to a guild** — `encounter-outcome-guild-holds-a-building` (Encounters → Factions):
`guild_hold_place` writes the first encounter-made faction → Place `controls` edge
(`role: 'guild_holding'`) from the town's guild (`pickTownGuild`, never a realm), read by the
purse, the faction page's Connections, war-aim defence and the realm fingerprint (non-realms move
no border). `encounter-outcome-raises-settlement-building` (Encounters → Economy): with none
standing and a slot free it raises the building through `raiseBuilding` + `markMortalBuilding`.
`faction-purse-pays-faction-holders` gains held-building dues (`heldBuildingDuesOf`, booked as
place yield). Per-row evidence: [`interface-map.generated.md`](interface-map.generated.md).

Ambition display lives on the person page (`views/subjects/personRows.ts`); the older sheets
(`AgentDetailPanel`, then `AgentProfileModal`) were deleted in THR-1492 and THR-1912.

## Unaudited subsystems (audit-on-touch)

Contract rows not yet written for: War & Armies (the territorial seam, since THR-1564 the war news — `war-news-reaches-chronicle` — and since THR-1922 the enemy guard on march and siege — `faction-relations-to-army-war-aims` — are covered; the rest audit-on-touch) · Factions & Succession (the territorial seam and, since THR-1448, the held-town standing — `held-town-opens-realm-standing`, `held-town-supplies-keeper-content-past-rank-access` — are covered; the rest audit-on-touch) · Rival Schemes ·
Doom/Journey (since THR-1774 the archetype is drawn at init: `selectDoomArchetype` in `doomArchetypeSelection.ts` writes `doomDefinition.archetype`, which every identity-matrix and omen reader already keys on, shape unchanged; the doom bar sigil ↔ doom-card sphere seam reads one table, `DOOM_ARCHETYPE_SPHERE` in `doom-archetype-presentation.ts`, held equal to `getDoomCardSpheres` by test; since THR-1854 a journey choice writes the First's `axiologicalProfile` and raw `domainCapabilities` through `applyBeatChoiceEffects`, the same fields and ×100 scale `createAgentFromMeeting` writes, read by every capability and value reader unchanged, and traced as `journey.choice_applied`; since THR-2226 `ordeal-roll-writes-thread-outcome`: the Ordeal choice is a lean, `recordJourneyChoice` → `rollOrdeal` rolls `resolveStepCore` on the First's marble bag at a difficulty fitted once to `CLIMAX_BARE_FORECAST` (`fitDifficultyToForecast`, stored on the vision as `ordealRoll`), and writes `ordealOutcome` to the thread edge for `executeReturn` (since THR-2229 also `ordealBand` / `ordealGodPaid` / `ordealLean`); and `vision-reads-first-scene`: `readVisionScene` reads the First's place and an active undertaking's verb, `selectTemplate` scores and filters variants by `scenes`, traced as `journey.vision_scene` and `journey.ordeal_roll`; since THR-2227 `climax-fit-sizes-apotheosis-hand`: `ensureClimaxFits` (orchestrator, after step progress and after seeding) stores `UnifiedAction.climaxFit` on entering an Apotheosis step — the difficulty fitted once to `CLIMAX_BARE_FORECAST` and the earned slots from `chapterArchive[].godPaid` (`apotheosisEarnedSlots`) — and `resolveStepDefinition` hands every reader (Stage, forecast, roll, dealer) the fitted step, while `dealHand` reads the step's own `handMax` / `handMaxTotalDelta`, set only on the deciding step; and `apotheosis-result-writes-thread-edge`: a finished Apotheosis writes `apotheosisBand` / `apotheosisGodPaid` to the thread edge once (`recordApotheosisResults`), traced as `apotheosis.hand_built` and `apotheosis.premonition`, read since THR-2229 by the Twilight's beat 2; since THR-2234 `first-apotheosis-follows-ordeal`: for a journey thread `seedApotheosisEncounters` offers the Apotheosis once after the Ordeal vision is answered at tier 4 (`firstApotheosisStep`, stamps `apotheosisOfferedForJourney` / `apotheosisPassedForJourney`, traced `apotheosis.first_offer` / `apotheosis.first_passed`), and `phaseJourneyBeat` holds the Return while `isFirstApotheosisPending` reads it due, seeded or active, until `FIRST_RETURN_APOTHEOSIS_WAIT_DOOM_CAP` (traced `journey.return_waits`); since THR-2229 `first-thread-tells-the-ending`: the Ordeal facts and `returnEnding` (written by `applyReturnOutcome`) on the First's thread are read back at the end of the age — `readFirstStory` (cycleEnd) finds the First through the thread a Return closed, `firstEndingLines` (twilight) adds beat 2's threshold and Ordeal lines (traced `twilight.first_lines`), the harvest summary leads with the First's ending, and `getThreadedNodes` sets `endingWord` ("Gone" / "Transcended") for Threads; the rest audit-on-touch) · Mandate (since THR-2081 the pressure seam is covered: `sphere-pressure-credits-mandate`, producer `phaseSpherePressure` writing `pendingMandateCredits` from the god's share of each score change → consumer `phaseMandate` folding them into `mandateState.godLedger`; a pressure writer that sets no `causedBy` never counts; since THR-2090 doom's world-wide stage tide (`sourceId` prefix `DOOM_STAGE_PUSH_SOURCE_PREFIX`) is no longer opposition, its archetype cards and rivals still are; since THR-2094 `god-card-push-lands-in-town-place`: the god's resolved card push scales by price (`godPushScale`, capped at `GOD_PUSH_ESSENCE_CAP` 2) and, at a town, `resolveTownPressureTargets` re-aims it in `phaseSpherePressure` onto the town's least-touched Place, which the ledger credits like any location, leaving an unscaled `townEcho` copy on the town that moves its Dominion reads and credits nothing; since THR-2208 `threaded-chapter-credits-mandate` and `nudge-commit-records-mandate-sphere-spend`: the nudge commit sums each sphere's charge onto the chapter's `mandateSphereSpend`, and a threaded mortal's closed chapter queues a deed credit (`mandateDeedForChapter`) on `pendingMandateCredits`, which `phaseMandate` folds the same tick into the ledger, the one-day trend window and `recentDeeds`; since THR-2249 `god-place-cast-credits-mandate`: a second writer to the same fold — the ascendant's own `source === 'player'` cast on a place resolving in a Mandate sphere queues `mandateCastForPlace` credits (`essencePaid × MANDATE_CAST_POINTS_PER_ESSENCE × MANDATE_DEED_BAND_FACTOR`, `source: 'cast'`, keyed to the place) on the same `mandateDeedCredits` → `pendingMandateCredits` pipe, traced as `mandate.deed_credit`; casts do not join `recentDeeds`; since THR-2250 `mandate-ledger-reckons-twilight`: the Twilight reads `mandateState.godHeld` and `progress` into `AgeEnding.reckon` — a fulfilled Mandate names the entity with the largest held share (`topGodHeldEntity`), a Doom ending says how near the Mandate stood in a word (`doomMandateReckon`); since THR-2254 the race lever reads `godHeld` too (`raceLeverPlaceId`: the god's strongest place in the short sphere); since THR-2251 `doom-clock-paces-mandate-race`: `phaseMandate` samples `doomClock.progress` and the Mandate's `progress` once a day into `mandateState.raceWatch` (`raceForecast.ts`), projects which clock lands first from the fifteen-day paces (Doom never before `doomFloorMetAtTick`), shows a new reading only after it held two days, and on a turn or the first sight pushes one `mandate_progress` alert and traces `mandate.race_turned`; the checkpoint "held" line carries the forecast in place of "on pace"; since THR-2252 the views read it: `selectRaceView` / `selectRaceLever` (godSheet) feed the folded rail word "Goal · Doom lands first" (godRail), the Mandate block's forecast line, the Mandate and Doom dialogs' forecast and lever, and `warmRecap`'s `race` line) · Essence & Divine Economy (since THR-1747 the source-upkeep seam is covered: `source-upkeep-debits-primary-pool`, producer `phaseEssenceSources` → consumers the essence bar's `computeEssenceIncome` and the Covenants block's `selectCovenantRows`; since THR-1749 the income split is covered too: `sphere-points-split-essence-income`, producer `createAscendant` writing the bought `spherePoints` → consumers `computeEssenceGeneration` and `computeEssenceIncome` through the one shared `distributeBySpherePoints`; since THR-1748 the Dominion seams are covered: `dominion-band-prices-god-casts` (the target's band → card cost in `getTargetActionSlots` and `preparePlayerCast`, and the player-only `sphereFactor`, both behind `DOMINION_PRICES_LIVE`), `dominion-band-scales-thread-yield-and-source-income` (`computeThreadYield` / `sourceIncomeMultiplier` → ledger and essence bar), `sphere-points-read-by-dominion`, `essence-earned-attunes-god-spheres`, `rival-presses-god-turf` and `control-effects-tend-god-turf` (`phaseDominion`); the rest audit-on-touch) · Encounters & Dilemmas (core) · Culture (the encounter-opening seam is covered since THR-1635; the rest audit-on-touch) ·
Economy & Prosperity · Ruins & Delves · Stealth & Detection ·
Attention & Chronicle · Omens & Foreshadowing · Strategic Projects · Ascendant Beats (since THR-1811 the card ladder is covered: offering-take-up-unlocks-card, rung-gift-unlocks-key, rung-reads-attunement-marks, offering-respects-reach-gate; the rest audit-on-touch) ·
Movement & Colocation · Reputation & Influence · Secrets & Favors (DORMANT) ·
Effects & Conditions (partially covered) · Agent Lifecycle · Intelligence & Knowledge ·
Spheres & Quintessence — plus the **init-time systems the tick-phase inventory cannot see**:
Worldgen (map + history generation) and Encounter Seeding (seeds/hidden marks, THR-697), both
confirmed real by the 2026-07-23 archive sweep. ⚪ First design session to touch one writes
its rows (protocol §4). The wiki projection (`public/system-interface-map-reference.html`)
draws one box per subsystem listed here — a row without a box there is a wiki bug.

## Current spec
- **Subsystem existence + tick wiring:** `Docs/canon/systems-inventory.md` (generated)
- **Subsystem name authority:** `scripts/subsystems-registry.ts` (shared by both generators)
- **Contract rows (source of truth):** `scripts/interface-contracts.ts`
- **Generated liveness report:** `Docs/canon/interface-map.generated.md`
- **Import-level blast radius:** `.codesight/graph.md` + codesight MCP (advisory)

## Active design plans
- `Docs/plans/2026-07-23-system-interface-map.md` — this page's origin: audit findings, the
  liveness generator, protocol wiring, and the remediation tickets.

## Rejected approaches
- ❌ Hand-maintained interface diagrams with no grep keys — undetectable drift (the reason
  this page exists). Every row carries verifiable symbols.
- ❌ Write-site + read-site symbol match ⇒ LIVE. Would have re-badged both headline leaks
  green. Detection is downgrade-only; see Badges above.
- ❌ Codesight as a generator input — gitignored, hookless in CI, non-deterministic.
- ❌ A wall-clock field in the generated output — makes every parallel PR a merge conflict
  (THR-714, learned the hard way on `ul-dashboard.generated.json`).

## Open questions
*(none — the four launch questions were verdicted by the user via chat review 2026-07-23;
see the plan doc § User verdicts.)*

## Last-reviewed
2026-12-03 by Claude Code (THR-2291 — wants that take aim, slice 1 of THR-2280). **Three contracts added, 🔵 UNVERIFIED-OK:** `want-aim-steers-scene-choice` — `readWantAim()` (`src/engine/wantAim.ts`) reads a fresh want's person from the `pursues` edge's `culpritAgentId` (no field stored); `applyWantAimPull()` stamps `aimPull` on scenes with that person (post-pass in `phaseAgentDecision.ts`, beside `applyFirstPathPull`), the board multiplies it in (`decisionBoard.ts`), the filter's cap keeps those scenes (`aimedPerson`, Phase 1e-quater in `encounterFilterPipeline.ts`), and the board's culprit-first rule for works reads the person through `readWantAimForTemplate`. `want-aim-sets-holder-moving` — the set-out after the board has chosen, the pursuit re-route for a travelling holder, and the `aimJourney` memo; `phaseMovement.ts` reads the memo so a departure posts one row. `want-aim-reaches-sheet-and-receipt` — the Ambitions card's aim line (`agentDetail.ts` → `personRows.ts`), the receipt kind `aim` (`motiveReceipt.ts` → `composeReceipt.ts`) and the grouped set-out row (`useNotifications.ts`, after the fog filter). **Extended (preserved):** `ambition-biases-encounter-choice` (a second term beside Reach), `ambition-motive-receipts` (kind `aim`), `ambition-player-visibility` (the aim line). **Read without change:** `appointment-pulls-agent-movement` (the departing regime's comparison is the model), `harm-on-culprit-answers-grievance`. Evidence: `wantAim.test.ts` and the coherence census in `Docs/status/2026-12-03-thr-2291.md`.
2026-12-03 by Claude Code (THR-2284 — event-born wants cool and end). **No contract added.** **Extended (preserved):** `world-events-mint-ambitions` — the mint lane now writes `heat` on every soft event-born `pursues` edge (harm magnitude for a harm, `WANT_HEAT_BY_MINT_CLASS` for an encounter, × `WANT_HEAT_WITNESS_SCALE` for a witness), read by the cooling pass (`coolWant`) and the sheet's heat word (`getAgentIntents` → `personRows.ts` "Born of …" line); `want-ending-reaches-sheet-and-chronicle` — five more templates close through `closeWant()`, which now also writes `endedByNodeId` (the work raised or town founded), and cooling lines from one minting event are thinned to one by `groupCoolingLines()`; `ambition-progress-milestones` — nine templates now close by ending, never N-of-M. The work-completion door passes the work's node and whether any op succeeded. Evidence: `wantEndingsSoft.test.ts` and the coherence census in `Docs/status/2026-12-03-thr-2284.md`.

2026-12-02 by Claude Code (THR-2283 — a vendetta ends on a deed). **Two contracts added, 🔵 UNVERIFIED-OK:** `want-ending-reaches-sheet-and-chronicle` — `closeWant()` (`src/engine/wantEndings.ts`) is the one writer that closes a want whose template has a row in `WANT_ENDINGS` (`src/data/want-endings.ts`), writing `endedBy` / `endedByEventId` on the `pursues` edge; `getCompletedAmbitions` (`agentDetail.ts`), the arc strip (`agentArc.ts`) and the sheet's Story list (`personRows.ts`) read the ending's Story row from the same table row the chronicle line came from. `harm-on-culprit-answers-grievance` — the work-completion door in `strategicActionLifecycle.ts` stamps `answersGrievance` only when the harm's victim or target is the grievance's culprit, and the new `grievance_culprit_struck` condition (`graphConditions.ts`) sums the holder's own outcome nodes on the culprit against the founding harm × `GRIEVANCE_ANSWER_RATIO`. **Extended (preserved):** `ambition-progress-milestones` (the four templates with rows close by ending, never N-of-M), `ambition-completed-history` (now both outcomes for a want with an ending), `world-events-mint-ambitions` (Avenge the Wrong opens with heat). Evidence: `wantEndings.test.ts`, `grievanceClosure.test.ts`, and the coherence census in `Docs/status/2026-12-02-thr-2283.md`.

2026-11-21 by Claude Code (THR-2266 — a quiet day between chapters). **No contract added.** Presentation-only: GameView's encounter auto-open scan holds the first beat of an unopened chapter for `CHAPTER_BREATHER_TICKS` after an Aftermath is dismissed (React-held tick, no engine state), and passes the held chapter to Needs you as the source `heldChapter` (`needsYou.ts` producer `chapter_waiting`), the same React-held hand-off the interrupt registry's `held` list already uses. The trace `encounter.auto_open_held` is written from GameView.

2026-11-20 by Claude Code (THR-2256 — the Doom panel shows where it feeds). **One contract widened:** `doom-feeds-at-a-place` gains a read site, `src/engine/views/doomFeedings.ts` — the pure view model behind the Doom panel's Where it feeds list (`DoomClockDetail`), the Doom bar's hover line (`DoomBar`) and the place page's doom lead (`placeRows.ts` `doom_fed`). The `doom_feeding` alert now routes to its place (`deriveNavigationTarget`). Reads only; no new writer.

2026-11-20 by Claude Code (THR-2255 — the Doom feeds at a place). **One contract added:** `doom-feeds-at-a-place` — a failure's `doom_micro_tick` (`src/engine/complicationEffects.ts`) now reads the dominion tending index at its top-level place: tended ground absorbs the push (`doom.feed_absorbed`), untended ground writes `GameState.doomFeedings` (`doom.fed`). Rebuke's target filter (`rebukablePlaceIds`, `src/engine/rivalRebuke.ts`) reads it beside `RivalState.lastPressed`; a doom Rebuke tends the place, raises no temper and writes `heldUntil`. `phaseDoom` reads it for the last-stage daily `doom_feeding` alert. The first-rebuke gift keeps the rival-only set (`rivalRebukablePlaceIds`).

Earlier: 2026-11-14 by Claude Code (THR-2211 — stop the world only for real decisions). **One contract added, one extended:** `stop-only-for-real-decisions` — `phaseEncounterVisibility` (`src/engine/encounterVisibility.ts`) posts a pause-thread step whose whole hand is dealt and whose base forecast (`baseStepForecastTier`, `src/engine/views/stage/baseStepForecast.ts`, the call the Stage's `buildNudgePhaseModel` now makes too — Law 18) reads `fated` with `fatedFuse` and `autoResolveTick = tick + FATED_STEP_FUSE_TICKS`; and posts an ending with `godPresentForEncounter` false (no hand on it, none committed — an empty commit counts as present via `activeNudges: []` or the new `UnifiedAction.emptyHandCommitted`, set on step advance) as `badgeOnly: 'untouched_ending'` with its chapter `waitWord`. Readers: `shouldAutoOpenEncounterNotification` (declines `badgeOnly`; the fuse fails its deadline test), `encounterBadgeModel` (fuse meta and tooltip, untouched-ending meta), `aloneLineFor` (the unplayed and failed-fuse ending lines), the debug bridge. `minimised-step-hold` extended: `holdStepsForPostedBeats` never holds a fused step (its deadline is non-null). Kill switches `FATED_STEP_FUSE_ENABLED`, `UNTOUCHED_ENDING_BADGE_ENABLED`. Trace `encounter.stop_skipped`.

Earlier: 2026-11-14 by Claude Code (THR-2209 — Rebuke answers a rival where it pressed). **One contract added, one extended:** `rebuke-tends-rival-pressed-place` — a landed Rebuke cast (`resolveRebuke`, `src/engine/rivalRebuke.ts`, called from `phaseUnifiedActionProgress`) writes `GameState.rebukedPlaces`, which `buildTendingIndex` reads as a fifth `TendedBy` (`rebuke`, through `rebukeTendingOf`) at every tending reader (`phaseSpherePressure`'s `absorbTendedRaid`, `phaseDominion`'s neglect, the rival probe's turf draw, the place page's tend line), and raises the pressed rival's temper with the new cause `rebuked` (`raiseRivalHostility`, moved from the orchestrator so the cast and the rival phase share one rule), shown in the Rival gods panel. The card's target filter reads `RivalState.lastPressed` (now carrying `absorbed`) through `rebukablePlaceIds` in `actOnSlots`. `rival-presses-god-turf` is extended: the probe records whether its landing was absorbed, and its toast names Rebuke only when the god holds it.

Earlier: 2026-11-08 by Claude Code (THR-2189 — an away lean waits for the reach). **One contract extended, no new cross-system write:** `god-leans-mortal-crossroads` — with `CROSSROADS_AWAY_WAITS_FOR_REACH` on, a held away lean whose road is on the board but is not the mortal's unleaned first choice (`awayLeanWaitsForReach` in `src/engine/crossroadsDecision.ts`, reading `boardWinnerWithoutLean`) stays held across decisions (`crossroads_lean_waiting`, `direction: 'away'`) until the mortal reaches for that road again or `CROSSROADS_HOLD_MAX_TICKS`; `placeCrossroadsLean` refuses away on a work (`away_on_a_work`). Symbols updated in `scripts/interface-contracts.ts`.

Earlier: 2026-11-07 by Claude Code (THR-2045 — an expired agreement keeps the pair's bond). **Write site extended, no new contract:** `expireAgreements` (`src/engine/agreementExpiry.ts`) now carries `sentiment` / `trust` off an agreement edge before removing it, through `carryBondOffAgreementEdge` (exported from `src/engine/debtSettle.ts`, which the settle path already used). The bond moves onto the next first `relates_to` edge between the pair — the one `applyBondEdge` writes and the bond readers read — or onto a new `relates_to_bond_*` edge. Audit-on-touch: the reward-pool contract's two removers now share one carry; nothing else changed.

Earlier: 2026-11-07 by Claude Code (THR-2188 — a lean waits for its road). **One contract extended, no new cross-system write:** `god-leans-mortal-crossroads` now also reads the held lean before the filter pipeline — `phaseAgentDecision` flags the leaned encounter's cache entry `leanedRoad` on a per-decision copy, and `capWithDiversity` (`src/engine/encounterFilterPipeline.ts`, Phase 1e-ter) reserves that one road past the cap, not through the story breath. With `CROSSROADS_LEAN_WAITS_FOR_ROAD` on, a held lean whose road is on neither list stays held (`crossroads_lean_waiting`) until `CROSSROADS_HOLD_MAX_TICKS`. Symbols and read sites updated in `scripts/interface-contracts.ts`.

Earlier: 2026-11-06 by Claude Code (THR-2184 — while you were away). **Two read contracts added, no write:** `chapter-archive-feeds-warm-recap` — `buildWarmRecap` (`src/engine/views/warmRecap.ts`) reads The First's non-routine `chapterArchive` records resolved inside a `?warm=` warm-up and names the newest two in the Aftermath's `outcomeSentence`, plus the live chapter they are in; `dominion-bands-feed-warm-recap` — `snapshotWarmRecap` / `buildWarmRecap` diff each place's live `dominionOf` band before and after the warm-up (the ledger is empty before tick one) for the slipped and grew lines (the rival is never named, THR-2172). The production read site is `WarmStartOverlay` via `useWarmStart` → `DialogHost`.

Earlier: 2026-11-03 by Claude Code (THR-2147 — every card says what it buys). **One contract added,** UNVERIFIED-OK: `nudge-writes-reach-aftermath` (Encounters & Dilemmas → itself): `dispatchNudgeCommitments` (`src/engine/encounters/nudgeDispatch.ts`) now applies each committed card's grants as its own reaction, probes the mortal before and after, and returns `nudgeWrites` — one `NudgeWriteRecord` per grant that changed something; `autonomous_aftermath` stores them on the new optional `UnifiedAction.nudgeWrites`; `buildNudgeWriteChanges` (`src/engine/views/stage/buildNudgeWriteChanges.ts`) turns them into Aftermath chips, merged in `buildUnifiedEncounterStageModel` beside `buildCastChanges` (the `stepCasts.writes` precedent). `hidden_mark` never records. **Two pre-existing dispatch gaps closed** (found by this PR's review gate): `autonomous_aftermath` skipped the god's own mortals (heroes) entirely, and its `templateStep` read the template's authored cards only, so a *dealt* card, or any card played on the First, charged essence and never dispatched. The phase now reads the step as resolution does (`resolveStepDefinition` + `composeDealtStepFromState`) and runs a second pass that dispatches committed cards on hero and reaction-less actions once (`UnifiedAction.nudgeGrantsDispatched`); each card after the first takes its own reaction id so effect-derived ids cannot collide. `NudgeBlockedCode` gains `no_target` (withheld); `EncounterStageNudgeCardModel` and `CardFaceModel` gain `resultLine?`.

Earlier: 2026-11-03 by Claude Code (THR-2149 — the sheet says what grew). **Two read contracts added, no write:** `chapter-growth-marks-reach-tile` — the person sheet's reach tiles read the chapter archive's `aftermathSummary` growth changes through `recentReachGrowth` (`src/engine/views/reachGrowthMarks.ts`, window `SHEET_GAIN_MARK_WINDOW_TICKS` = three days) and draw the Aftermath's ▲ cluster with a hover naming the chapter; `meeting-leans-on-nature` — `meetingLeans` (`src/engine/agentDetail.ts`) reads the thread edge's `meetingChoiceRecord.formativeOutcomes` for the person sheet's "leaning {word}" Nature chip. Nature now reads the axis registry's pole words (`natureValueWord`; `VALUE_WORD_MAP` only for `courage_prudence`). `CardTile.mark` is additive.

Earlier: 2026-11-02 by Claude Code (THR-2140 — a chapter step with no move no longer stops the world). **Write site narrowed, no new contract:** `minimised-step-hold`'s engine writer `holdStepsForPostedBeats` (`src/engine/playerStepHold.ts`) now skips a posted beat marked `noPlayerMove` (or already `resolved`). `phaseEncounterVisibility` (`src/engine/encounterVisibility.ts`) writes that flag, and posts the record `resolved`, when `stepOffersPlayerMove` finds no authored choices, nudges or dealt hand on the current step (branches followed); `shouldAutoOpenEncounterNotification` declines it. The step plays out in Phase 1 as an un-held step always has. `EncounterNotification.noPlayerMove` is additive; kill switch `SKIP_STEPS_WITHOUT_PLAYER_MOVE`.

Earlier: 2026-11-02 by Claude Code (THR-2103 — the art-led lists and notices, slice 7). **Read sites only, no new contract.** Presentation reads, no cross-system state handoff: a new `engine/views/rowVisual.ts` (`rowVisual`, `agentRowVisuals`, `toastRowVisuals`, `hoverRowVisual`) reads a named node, the god's `familiarityMap` (the Law 8 knowledge gate on people) and, for a place, its hex's terrain from `tiles`. Callers: `ledgerRail.ts` (Ledger rows from `mortalId`; `entryVisuals`, the first `segments[].ref` with a picture per Chronicle entry), `find.ts` (`visual` on world rows, rebuilt with the index on `findIndexStamp`), `NotablesPanel.tsx` (its in-file builder), `LedgerRail.tsx` (`threadVisuals` for `ThreadsPanel`), `DialogHost.tsx` (`digestVisuals` for Read the Threads, only while open) and `GameView.tsx` (`toastVisuals` memoised on the toast list; `hoverVisual` from `refRouter.hoverCard.ref`). `ceremonyVisuals.echoVisual` now reads actors and places through `rowVisual` (one path, Law 3). `ThreadsPanel`, `ReadTheThreadsPanel`, `ToastStack` and `HoverCard` gain optional descriptor props; `LedgerRailVM` and `FindEntryVM` gain optional `visual` fields. `LIST_HEADING_ICONS` is a content table, not state; `__DEBUG.getListDressing()` reads the DOM and `__DEBUG.pushToastFixture()` pushes a UI-only toast.

Earlier: 2026-11-01 by Claude Code (THR-2102 — the art-led ceremonies, slice 6). **Read sites only, no new contract.** Presentation reads, no cross-system state handoff: `engine/views/ceremonyVisuals.ts`, called once from `CeremonyHost.tsx` when the harvest or the rite mounts, reads each echo's origin node (`echoVisual`: a legacy's actor node through `mortalFace`, gated by the god's `familiarityMap`; a monument's location node with its hex's terrain and sphere influence through `locationHex` + `landProseInputFor`; a relic through `resolveEntityVisual`; a lost origin keeps the designed tile under `echoDisplayName`), the god's portrait through `ascendantPortraitSrc` (`godFaceVisual`), and the rite mortal's actor node through `resolveEntityVisual`, ungated (`riteFaceVisual`). `HarvestScreen` and `ThreadingRite` gain optional descriptor props; `AgeTwilightScreen` keeps its existing graph read for the First's face. `CEREMONY_HEADING_ICONS` is a content table, not state; `__DEBUG.getCeremonyDressing()` reads the DOM.

Earlier: 2026-11-01 by Claude Code (THR-2101 — the art-led dialogs, slice 5). **Read sites only, no new contract.** Presentation reads, no cross-system state handoff: `threadedChapters.ts` `ledgerRowFace` reads a Ledger row's actor node through `mortalFace` → `resolveEntityVisual`, gated by the god's `familiarityMap` (a mortal no longer in the graph keeps the designed tile under the archived name); `engine/views/dialogDressing.ts`, called from `DialogHost.tsx`, reads the receipt target's node (`receiptTargetVisual`: a mortal through `mortalFace`, a place or a faction through `resolveEntityVisual`), the receipt changes' attachment concepts and their node `subcategory` through `getAttachmentArtUrl` (`receiptChangeArt`), and the chooser's, beat subject's and court seats' actor nodes through `mortalFace` (`dialogSubjectFace`, `courtFaces`). `Modal.Header` gains an optional `icon`, `ScryContext` optional `faces`, `DebugOpenHomedSurfaceResult` an optional `dressing`; `DIALOG_HEADING_ICONS`, `COURT_WORDS` and `TITLE_BONUS_WORDS` are content tables, not state.

Earlier: 2026-11-01 by Claude Code (THR-2100 — the art-led Stage moments, slice 4). **Read sites only, no new contract.** Two presentation reads, neither a cross-system state handoff: `stageView.ts` `buildStageView` reads the subject mortal's actor node through `mortalFace` → `resolveEntityVisual`, gated by the god's `familiarityMap` (`getKnowledgeLevel`) — the god rail's and the page's gate — into `StageVM.subjectVisual`; `chipCollaborators.ts` `buildChipIconResolver` reads an attachment chip's node `subcategory` and `getAttachmentArtUrl` (bespoke plate, else the category plate), the person page's relic path, into the chip icon with `routeKind: 'attachment'`. `StageVM`, the chip icon model and `DebugStageState` gain optional fields; the chip VM's `categoryGlyph` and `CONSEQUENCE_CATEGORY_GLYPHS` are retired for `ICON_FOR_CONSEQUENCE` (registry values, not state).

Earlier: 2026-11-01 by Claude Code (THR-2099 — the art-led god rail and top bar, slice 3). **Read sites only, no new contract.** Presentation reads, no cross-system state handoff: `godRail.ts` (The First), `HooksBlock.tsx` (a vow's mortal counterparty) and `needsYou.ts` (`withNeedsYouFaces`, a row whose `navigationTarget` names a mortal) read the mortal's actor node through `mortalFace` → `resolveEntityVisual`, gated by the god's `familiarityMap` (`getKnowledgeLevel`) as the mortal's page header is (Law 8). `godSheet.ts` `selectHomeSeat` reads the seat's `locationSubtype` for `PLACE_ICON`. `GOD_RAIL_SECTIONS` gains a required `icon` column and `TOP_BAR_ITEMS.doom` an icon; both are registry values, not state.

Earlier: 2026-11-01 by Claude Code (THR-2111 — a faction holds its members in regard). **One read site added to `reputation-with-unified-read`, no new contract.** The faction page's "Reputations they hold" (`reputationsTheyHoldResolver`, `src/engine/detailPageResolvers.ts`) now reads the membership leg: incoming `member_of` edges with a numeric `reputation` (written by `joinFaction` / `applyFactionReputationGain`, decayed by `phaseFactionReputationDecay`), most-regarded first, banded by `getReputationWord`. It used to read `faction.properties.reputations`, which nothing in `src/` writes, so every live faction showed the quiet line. Edges without a reputation (army → faction) are skipped. "How they hold her" still reads that property for the god and is unchanged.

Earlier: 2026-11-01 by Claude Code (THR-2098 — the art-led Inspector pages, slice 2). **Read sites only, no new contract.** Two presentation reads, neither a cross-system state handoff: `subjectPage.ts` `placeArt` reads the place's own tile terrain (`tileAt` over `state.tiles`) into `SubjectHeaderVM.visual.terrain`, so `EntityVisual`'s existing `location` branch picks the landscape — one art path (Law 3); a lair's own subtype art wins, as on the land page. `relicGallery.ts` (called from `placeRows.ts` `relics_here` and `factionRows.ts` `relics_held`) reads `getAttachmentArtUrl` over the same `lies_at` / `possesses` edges the Connections block already reads. `SubjectHeaderVM.visual` gains optional `terrain` (additive).

Earlier: 2026-10-31 by Claude Code (THR-2097 — the art-led person page). **Read sites only, no new contract.** Two presentation reads of static content, neither a cross-system state handoff: `personRows.ts` `attachmentTile` reads `getAttachmentArtUrl` (bespoke plate, else the category plate) for the carried gallery; `subjectPage.ts` and the `what_she_is_to_him` resolver read the god's face through `ascendantPortraitSrc`, extracted from `selectAscendantIdentityView` (`godSheet.ts`) so the rail and the person page share one portrait path. The bond strip's thread read is preserved (the same `thread` edge the person sheet already reads).

Earlier: 2026-10-28 by Claude Code (THR-2062 — Attention has a price). **Two contracts added,** both verified live: `thread-tug-spend-single-writer` (Attention, Chronicle & Narrative → itself): answering a Thread Tug spends Attention through the engine's `attendThreadTug` (`src/engine/attentionPool.ts`), which prices, refuses, writes the pool and traces `attention_pool` with `cause: 'attend_tug'`; the badge hook's direct write on `attentionPool` is **retired**; the god rail's gauge reads `attentionCanBeSpent`. `livelihood-tug-once-per-crossing` (Mortal Economy & Prosperity → Attention, Chronicle & Narrative): a livelihood tug fires once per crossing (`livelihoodPulledTier` on the resource instance) and carries `kind: 'livelihood'`, free to answer. Audit-on-touch: the shaping-tier notification gate is preserved; a pause-mode thread now raises no chapter tug (it already bypassed the gate).

Earlier: 2026-10-27 by Claude Code (THR-2072 — a bounty is collected in a duel). **Three contracts added,** all verified live: `bounty-licenses-duel` (Factions & Succession → Encounters & Dilemmas): an open bounty licenses a duel in `runGrudgeDuels` (`src/engine/fights/grudgeDuelTrigger.ts`) between a member of the issuing faction and the target, spawning `fight.duel.bounty` / `fight.duel.bounty_defence`; `bounty-pays-collector` (→ Mortal Economy & Prosperity): `bountyCollectBranch` (`src/engine/fights/bountyCollect.ts`, a `FIGHT_END_BRANCHES` entry) collects it when the target is beaten — escrow paid, a new `collected` edge (hunter → bounty), a decider hunter's Means +`BOUNTY_MEANS_PAY`, `hunted` lifted; and `lapsed-bounty-refunds-purse`: `closeBounties` (every tick in `phaseFactionActions`) refunds an uncollected bounty's escrow through `applyTreasuryDelta`. `executeIssueBounty` now posts only on living individual mortals, at most one open per faction per target.

Earlier: 2026-10-26 by Claude Code (THR-2042 — a faction's commission pays the member who takes it up). **Two contracts added,** both verified live: `commission-pays-member` (Factions & Succession → Mortal Economy & Prosperity): a completed faction encounter by a mortal who makes choices takes up the faction's oldest open commission through `takeUpCommission` (`src/engine/factionCommissions.ts`, called from `executeStepResult`) — Means +`COMMISSION_MEANS_PAY`, a new `took_up` edge (agent → posting), an aftermath `economy` change naming the cause; and `lapsed-commission-refunds-purse`: `lapseCommissions` (every tick in `phaseFactionActions`) returns an untaken posting's escrow through `applyTreasuryDelta`. `processFactionEncounterReputation` now returns the faction it credited (additive; no other caller reads it).

Earlier: 2026-10-26 by Claude Code (THR-2052 — a First's chapter never plays out unseen). **Write site added, no new contract:** `minimised-step-hold` gains an engine writer, `holdStepsForPostedBeats` in `src/engine/playerStepHold.ts`, called by the orchestrator after both encounter-visibility passes (2a.6 and the 2b.2 pause pass): a pause-tier unified step is held from the tick its beat is posted, not only on minimise. Release paths are unchanged (commit, authored choice, dismiss in GameView; step change, thread no longer pause, action resolved in Phase 1). Kill switch `PLAYER_HOLD_ON_POST`. Audit-on-touch: the THR-1608 auto-pause contract is preserved unchanged.

Earlier: 2026-10-25 by Claude Code (THR-2023 — debts in the money encounters). **Write site added, no new contract:** the reward-pool contract's agreement edges gain a second remover, `src/engine/debtSettle.ts` (`settleDebt`, reached from the aftermath effect `debt_settle`): the oldest live `relates_to` debt owed to a creditor is removed before its term, and on `paid` the debtor's Means falls through `applyMeansShift`. Production readers of the removal: `countDebts` (Debt-Laden), `agentAttachments` (the sheet's *Owes* / *Is owed by* rows) and `expireAgreements` (skips what is gone). Audit-on-touch: expiry and `attachment_grant` are preserved unchanged.

2026-11-14 by Claude Code (THR-2214 — the path's road). **Write site and read site added, no new contract:** `restless-road-reaches-chronicle` gains a second producer, `src/engine/firstPathRoad.ts` (`buildFirstPathRoadEvent`, called from agent decision): The First, with no path-fitting scene on her shortlist and her path quiet, sets out for the nearest place whose stories fit the path the god chose, and the Chronicle line carries the same declared-link `segments`. The thread edge gains `lastFirstPathRoadTick`; the road shares `restlessRoadCheckTick`. `first-path-recall-pins-first-chapter` gains a reader, `src/engine/views/subjects/crossroadsRow.ts`: the Crossroads snapshot's new `fitsPath` (written by `buildCrossroadsSnapshotDetailed` from the board entry's `firstPathPull`) shows the fit line under the road. Audit-on-touch: the restless road is preserved (checked first, its own outcomes unchanged; its "may still draw" filter now lifts the tellings cap for a mortal who is not paused, where the cap never applied).

2026-10-24 by Claude Code (THR-1959 — the restless road, THR-1218 S2). **One contract added,** UNVERIFIED-OK: `restless-road-reaches-chronicle` (Encounters & Dilemmas → Attention, Chronicle & Narrative): agent decision, on a paused mortal's six-day story drought with no story among her candidates, moves her to the nearest place holding one she may still draw (`startTravelTo`, forced travel's extracted path) and pushes a tick event carrying `segments` with both names as references; `phaseNarrative` copies them onto the Chronicle entry and `ChronicleEntryCard` renders each referenced segment through `EntityLink`. Audit-on-touch: forced travel preserved (same path code, new caller); the thread edge gains `lastRestlessRoadTick` and `restlessRoadCheckTick`.

2026-10-23 by Claude Code (THR-1218 S1 — the firing rhythm). **One contract added,** UNVERIFIED-OK: `story-start-anchor-and-tellings-cap-pace-paused-mortals` (Encounters & Dilemmas → itself): agent decision writes the thread edge's `lastStoryChapterStartTick` when a paused mortal starts a story chapter; `applyStoryTellingsCap` reads it with `familiarityRecord.attemptCount` (a second, story-only reader beside retirement), and the repeat floor now keys on `isPausedThreadActor` instead of the bonded First. Audit-on-touch: retirement and the story breath are preserved unchanged. The restless road's Chronicle row lands with S2 (THR-1959).

2026-10-21 by Claude Code (THR-1992 — four retired-sheet displays back on the Inspector). **Read sites only, no new contract.** `agent-grudge-reaches-the-mortal-sheet` gains `personRows.ts` (the Bonds tab's Blood row); `pilgrim-way-reaches-location-and-faction-sheets` gains `placeRows.ts` and `factionRows.ts`; `monster-card-shows-on-lair` gains `placeRows.ts` (the lair's place page) and `landIndex.ts` (the land page's Lair row); `player-action-receipts-queue` gains `actOn.ts` (the Act row card's fate word, Law 37). The four `THR-1912 … (THR-1992)` placeholders are gone.

2026-10-20 by Claude Code (THR-1895 — the encounter on the Stage). **One contract added,** `encounter-hex-lights-stage` (Encounters & Dilemmas → Attention, Chronicle & Narrative): the three encounter adapters write the notification's hex into the stage model header, and `resolveMomentHexes` lights it first. This is THR-1822's D16 step-5 row, registered now that its consumer ships. The gate-duty adapter becomes a producer. The encounter builders moved to `src/engine/views/stage/`, and every row that named their old paths now names the new ones.

2026-10-18 by Claude Code (THR-1875 — the top bar and Needs you). **One contract added,** `alert-channel-to-needs-you` (Attention, Chronicle & Narrative → itself): the alert channel's first production reader is Needs you's News group; the router appends instead of overwriting a same-kind same-tick alert, lapses by `NEEDS_YOU_NEWS_KEEP_DAYS` and counts `ALERT_SAFETY_CAP` trims; the interrupt registry (moved to `src/engine/views/`) feeds the Held group. **Read site added:** `player-action-receipts-queue` gains `src/engine/views/needsYou.ts` (an unacknowledged toast receipt is a Waiting row). Earlier: 2026-10-18 by Claude Code (THR-1894 — the god rail's view model). **Read sites only, no new
contract:** `src/engine/views/godRail.ts` now reads `essencePool` (the essence block and the hand's
payable check, row `essence-spend-moves-the-bar`) and `unlockedActionIds` through `isActionRevealed`
(the hand, row `offering-take-up-unlocks-card`) — reads the drawer and the ascendant bar already
made. No cross-system write is added.

2026-10-14 by Claude Code (THR-1811 — god cards carry their progression as data). **Added** four
🟢 LIVE rows: `offering-take-up-unlocks-card` and `rung-gift-unlocks-key` (Ascendant Beats &
Progression → Essence & Divine Economy: the offering and the rung gifts write the one
`unlockedActionIds` list the drawer reads), `rung-reads-attunement-marks` (Spheres & Quintessence
→ Ascendant Beats & Progression: the rung sums `getAttunementMarksCrossed`; spending writes
`offeringSpentBySphere`, never the earned counter) and `offering-respects-reach-gate` (one
`isWithinGodReaches` predicate, read by the drawer and the offering). **Retired** the grant-bearing
pool beats (ten investment, two selection, `beat.pool.invest.reach_signature`) from the cadence
draw; they stay resolvable by id as `RETIRED_POOL_BEATS`. Ascendant Beats leaves the
unaudited list for the card ladder; the rest stays audit-on-touch.
Earlier: 2026-10-12 by Claude Code (THR-1815 — say it before it happens). **Added**
`tier-cross-reaches-the-info-card` (Encounters & Dilemmas → Attention, Chronicle & Narrative:
both growth sites — `unifiedActionResolution.ts` and the legacy `encounter.ts` road — call
`recordTierCross` inside their `tierCrossed` branch, writing the agent property
`lastTierCross = { domain, tick }`; `getAgentInfoCard` reads it through `readRecentTierCross` and
appends that domain, marked "new tier", while it is within `RECENT_TIER_CROSS_WINDOW_TICKS`).
Audit-on-touch: `applyEncounterGrowth` signature unchanged; the `growth_applied` balance event
gains `tierCrossRecorded`.
Earlier: 2026-10-09 by Claude Code (THR-1754 — threading rite S2: the rite on screen). **Added**
`pending-rite-opens-surface` (Encounters & Dilemmas → Attention, Chronicle & Narrative: the
drain's `pendingThreadingRite` is the `ThreadingRite` surface's input, `planThreadingRite` picks its
tests, `closeThreadingRite` lands the hand through `applyThreadingRite` and writes one chronicle
line) and `rite-history-feeds-sheet` (`applyThreadingRite` appends the node's `riteHistory`;
`getRiteSheetLine` reads its newest entry for the sheet). Audit-on-touch: `rite-applies-outcomes`
unchanged in shape — the surface is a third caller of the same writer.
Earlier: 2026-10-09 by Claude Code (THR-1755 — threading rite S3: The First's mark). **Added**
`first-mark-raises-reach` (Encounters & Dilemmas → Personality & Emergent Traits:
`applyThreadingRite` step 5 calls `grantFirstMark` at a `the_first` bond, the dev-seeded First
takes the same mark in `devSeedTheFirst`, and `getAgentInfoCard` reads it for the sheet chip via
`getFirstMarkDisplay`). Audit-on-touch: `computeRawScore` reads the mark through the existing
`has_trait` walk, unchanged.
Earlier: 2026-10-09 by Claude Code (THR-1644 S1 — the threading rite: one writer, The First is the first).
**Extended** `meeting-bond-writes-the-first`: the card route (`bind_thread_agent` /
`_strong`) now writes `the_first` too when the god holds no First, through
`resolveThreadWrite` in `src/engine/threadingRite.ts` called from `graphOpExecutor`'s thread
write. **Added** `thread-write-resolves-first` (Encounters & Dilemmas → Attention, Chronicle &
Narrative: the thread write resolves its court position by D3 and every `the_first` reader
carries a card-route First with no per-perk change) and `rite-applies-outcomes` (Encounters &
Dilemmas → Personality & Emergent Traits: `applyThreadingRite` is the one writer of a rite's
value-pole shift, reach investment, scar and bond reception, for the meeting and the card).
Audit-on-touch: `isMeetTheFirstAvailable` and `isFirstBonded` read sites unchanged.
Earlier: 2026-10-06 by Claude Code (THR-1740 — forecast window re-plan). **Extended** 🟢 LIVE
`engagement-forecast-gates-choice`: a branching quest keeps the too-easy exemption only for a
mortal threaded to the ascendant (`BRANCHING_QUEST_WINDOW_EXEMPT_SCOPE = 'threaded'`); every
other quest faces the window like other work. A free choice's value per tick is scaled by
`ENGAGE_VALUE_ODDS_PIVOT / F` above the window midpoint (`oddsNeutralScale` on the candidate),
and the candidate carries the window edges it was judged against, which the commit stamp
records so the gauge judges each mortal's own window (`ownWindowShare` vs `KPI_IN_WINDOW_MIN`
0.50). Branching reachability (outgrowth exemption, cap reserve, curator lift) preserved.
Earlier: 2026-10-05 by Claude Code (THR-1730 — a minimised moment waits). **Added** `minimised-step-hold`
(Attention, Chronicle & Narrative → Encounters & Dilemmas: the player's minimise writes
`UnifiedAction.playerHold`; Phase 1 of `phaseUnifiedActionProgress` skips a live hold via
`progressActionsWithPlayerHolds`, and the thread badge reads it as *waiting for you*).
Audit-on-touch for the unaudited Encounters core; the THR-1608 auto-pause contract is preserved
unchanged (a hold is about the step, not the clock).
Earlier: 2026-10-05 by Claude Code (THR-1728 — stakes on every encounter). **Changed** 🟢 LIVE
`encounter-stakes-line-reaches-veil-ledger-badge-row`: every template in the encounter predicate
now authors `stakes` (write site: each encounter data file), the Composition Contract's new
`stakes` block requires it (`content-eval/encounterStakesRules.ts`, shared with the validator),
and **retired** the `template.description` → veil subtitle fallback: a template without usable
stakes shows its opening prose. `description` stays for the Codex and story beats (THR-1739).
Earlier: 2026-10-04 by Claude Code (THR-1715 — The First asks). **Added** two rows, UNVERIFIED-OK:
`routine-flag-keeps-daily-life-off-notifications-and-ledger` (Encounters & Dilemmas →
Attention, Chronicle & Narrative: authored `trivial` carried as `routine`, read by the
visibility phase, the filter pipeline's story breath and the Chapter Ledger) and
`story-breath-anchor-paces-pause-mode-chapters` (the thread edge's
`lastStoryChapterEndTick`, written at the chapter-archive transition, read by
`filterByStoryBreath`). Audit-on-touch: the attention-mode contract
(`attentionMode` → `autoResolveTick`) is preserved in shape; The First's value changes.
Earlier: 2026-10-04 by Claude Code (THR-1727 — the encounter stakes line). **Added** 🟢 LIVE
`encounter-stakes-line-reaches-veil-ledger-badge-row` (Encounters & Dilemmas → Attention,
Chronicle & Narrative: a template's authored `stakes` and the `stakesContext` the tick path
freezes at encounter start build one opening line and one result line, read by the veil's
subtitle slot, the Chapter Ledger row, the encounter badge tooltip and the agent thread row).
**Retired** the THR-972 motive intro read (`MOTIVE_INTRO_VARIANTS` → `NudgeMotiveIntro`):
the motive classification now feeds the stakes line's lead clause. `template.description`
stays as the veil's fallback for a template with no `stakes`.
Earlier: 2026-09-27 by Claude Code (THR-1650 — Witness plays the delivery beat). **Added** 🟢 LIVE
`delivery-beat-plays-its-encounter` (Ascendant Beats & Progression → Encounters & Dilemmas:
Witness mints the source encounter on The First and opens the veil; the Director withholds a
vision that cannot bind The First). **Retired** the silent `runBeatTemplateAftermath` run for
`delivery` beats, which wrote a mortal scene's fallback reactions against the god; no test
asserted that path, and the new suite pins its absence.
Earlier: 2026-09-26 by Claude Code (THR-1581 — forecast window S3 + S4, the dice re-fit and the window).
**Added** 🟢 LIVE `engagement-forecast-gates-choice` (Encounters & Dilemmas → Encounters &
Dilemmas: the engagement forecast scales every free-choice candidate by its fit to the
50–65% window, on both the encounter and the undertaking line). **Retired**
`outgrowth-filters-easy-content` by switch (`OUTGROWTH_FILTER_ENABLED = false`): it was
never registered as a row, and the fit's too-easy side replaces it. Its tests were repointed at
the explicit override rather than deleted, because the filter code stays callable. The additive
scoring-term tests (`appointments`, `intelligenceConsumption`, `locationTraitBonus`,
`mark-reveal-liveness`, the relocation and type-bias arms) now assert `term × engagementFit`,
so they fail if the fit stops reaching `finalScore`. `planner-forecast-equals-roll`
**preserved**: the planner and the roll share the re-fitted formula through the same
`scaledForecast` path, and the difficulty cap it names is switched off on both sides
(`SCALE_FLOOR_DIFFICULTY_CAP_ENABLED = false`). Earlier: 2026-09-25 by Claude Code (THR-1560 — Hunts H2). **Added** three 🔵 UNVERIFIED-OK rows:
`hunt-payoff-plants-confront` (a finished hunt plants the confront at the den, aimed at the beast,
with a missed branch and no placeless fallback — the four optional appointment-payoff flags),
`grievance-opens-hunt-door` (a scar, a grievance or a den near home admits a hunt, recorded as
`gate_exempt:<reason>`) and `hunt-completion-defers-grievance` (a hunt's completion writes no
outcome and closes no grievance; a beast's grievance closes only on its death). Evidence:
`hunts.test.ts` and the census in `Docs/status/2026-09-25-thr-1560.md`; not flipped LIVE because
the confront was kept on one seed of four in 300 ticks — a seeded run shows it happens, not that it
is common. `appointment-pulls-agent-movement` **extended** (preserved): an appointment may now
carry `pricedByHex`, so an off-graph place is priced by hex distance instead of reading unreachable.
Earlier: 2026-09-24 by Claude Code (THR-1564 — war news from state). **Added** `war-news-reaches-chronicle`,
🟢 LIVE: each war writer reports its line through `reportWar` into `state.tickEvents`, and
`phaseNarrative` promotes it; the trace-reading `phaseArmyNotifications` is retired. Verified
by `warNews.test.ts` with tracing off and a 150-tick seed-42 headless run (11 endings in the
chronicle with tracing off, identical with it on). `trace-ring-to-incident-bundle` **preserved**:
traces stay off by default and stay the debug layer.
Earlier: 2026-09-24 by Claude Code (THR-1526 — seed-only sequels). **Added** `seed-only-sequels-never-drawn`,
🟢 LIVE: a template marked `drawable: false` is skipped by the encounter cache build (`isDrawable`)
and the delivery beats (`isDeliverableBranchingEncounter`), and only its planter starts it. Verified by
`npm run census:firings` (seeds 42/99 × 200 ticks: 0 board firings for the four sequels). `missed-appointment-breaks-agreement`
**preserved** — the missed branch still resolves by query, and is now the only way the Reckoning fires.
Earlier: 2026-09-24 by Claude Code (THR-1523 — unwatched builders step back).
`strategic-ambition-pulls-holder-into-spotlight` **extended**, stays 🟢 LIVE: when no mortal
without a strategic want can make room, an unwatched builder (no witnessed scene and no
undertaking progress for `SPOTLIGHT_UNWATCHED_BUILDER_TICKS`, never travelling, followed or
threaded, one per day) steps back; symbols gain `spotlightUnwatchedDemotedTick` and
`rankedDemotionCandidates`; the retained dead hold no slot and a mortal is pulled once per
batch. Re-verified by the census (150 ticks PASS both seeds; the class fires at 300 ticks,
1 of 14 / 1 of 17 protagonists stepped back) and `spotlightPullUnwatched.test.ts`. Earlier:
2026-09-22 by Claude Code (THR-1524 — appointment reachability). The two THR-1479 contracts
`appointment-pulls-agent-movement` and `missed-appointment-breaks-agreement` **flip 🟢 LIVE on a
census HIT**, the only evidence the row accepts: `check:content-model-census -- --ticks 200 --seed 42
--map medium` prints `Reachability: HIT` (parents fired 3, 2 planted), seed 99 plants 7 in 200
ticks and keeps one. The Crossroads never reached a mortal who would plant one for two content
reasons, both fixed on the parent alone: `wayside` is 8 of 974 locations and 5.5% of mortal-ticks
on a medium world (none of the four wayside-only slice encounters fired in 200 ticks), so the
bargain now registers at rural + ruin + wayside; and `motivations` named the fork axis while
`computeDesireScore` sums the *signed* value, so the board drew the pole that refuses and floored
the pole that plants — selection moved to the scene's own Eye axis, the fork stays on tradition.
`vertical-slice.test.ts` pins both (a negative-pole planting arm may not select on its fork axis;
falsified by restoring the old axis). Earlier:
2026-09-22 by Claude Code (THR-1518 — the appointment harness, slice 2). The two THR-1479
contracts below **stay 🔴 LEAKED-with-ticket**, now pointing at THR-1524, and that is the row
doing its job: the harness landed (`check:encounter-live` claims `appointment_kept` /
`appointment_missed` and proves both on a seeded world — present → kept at tick 136 with the
Full Moon Collection spawning at the place; a twin world absent → missed at tick 149, the
promise `broken`, the reckoning following), and `check:content-model-census` measured the
reachability row for the first time: **UNREACHED** on seeds 42 / 99 / 7 at 200 ticks and on
42 / 99 at 1000 — the Crossroads bargain fired once in 1000 ticks on the live board and the
mortal refused. Exactly the THR-1497 shape (wired, gated, green, unreached), surfaced by the
census rather than hidden by a flip. Die B's `appointment` floor is the remedy already in
place: the next batch must author a second appointment-bearing encounter. Earlier:
2026-09-22 by Claude Code (THR-1348 — attention follows ambition). One contract added
**🟢 LIVE on landing**, `strategic-ambition-pulls-holder-into-spotlight` (Ambitions &
Undertakings → Agent Lifecycle: a strategic-profiled ambition assigned below the spotlight
pulls its holder into the deciding tier through `pullHolderIntoSpotlight` and swaps out the
least-recently-witnessed spotlight mortal with no strategic ambition; consumers are the
decision loop's tier predicate, `hexMapAgentVisibility`, the place page (`LocationView` until THR-1912) and both census
scripts), verified by the landing census — `merchant-expansion` reachable on 2 of 3 seeds
against a baseline of 1 — and by `spotlightPull.test.ts`. `ambition-acquisition` **extended**:
its symbols gain `assignAmbitionToActor` and `pullHolderIntoSpotlight`, its read sites the
aftermath card and the binder, and its evidence is re-verified now that every individual
`pursues` writer (worldSeed, gameInit, births, the two `ambitionTick` writers, the binder,
the card) routes through the one helper, byte-identical by `JSON.stringify`. The
`attachment-trait-grant-effects` evidence is **repointed** from the `requiredTraits` gate on
`ambition_forge_legend` to its `boostingTraits` pairing — the gate could never be satisfied
on any seed, so the test asserting it was green on a dead contract; `grantedTraitConsumers.test.ts`
now asserts the boosting side. Earlier: 2026-09-21 by Claude Code (THR-1479 — the appointment primitive, slice 1). Two contracts
registered **🔴 LEAKED-with-ticket at filing**, deliberately: `appointment-pulls-agent-movement`
(Encounters & Dilemmas → Movement & Colocation: the seed's `appointment` block leans and
departs a mortal through the decision phase) and `missed-appointment-breaks-agreement`
(Encounters & Dilemmas → Secrets & Favors: a missed window marks the `owes_favor` promise
`broken`, and the sheet reads it). Both ship with unit, evaluator and generated-world tests and
one authored user (the Crossroads bargain); they flip 🟢 on a **census hit** from a seeded run
(slice 2, THR-1518) — never on a gate that reads the code, the THR-1497 lesson that a wired,
gated, contract-green capability can still be structurally unreachable. Earlier:
2026-08-06 by Claude Code (THR-723 implementation). Rows regenerate mechanically; this page's
protocol is reviewed monthly. Implementation correction to the original audit, carried from
2026-07-23 (THR-717): the `attachment-tier-advancement` row was badged 🟠 PARTIAL on the
assumption advancement runs — Tier 1 shows `attachmentTierAdvancement.ts` has **zero
production importers**, so it never runs at all.

THR-723 (2026-08-06) repointed the resolver's output onto the live `stat_contribution`
substrate and corrected the row's `readSites`, which had claimed `orchestrator.ts` — a
transcribed intention that was never a real import, and the kind of unverified read site this
registry exists to catch. The row stays LEAKED: making a resolver correct-if-called does not
make it called. Wiring is THR-996; the surviving reach-keyed seed writes behind
`attachment-edge-modifiers` are THR-997.
