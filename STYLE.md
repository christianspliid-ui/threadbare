# Threadbearer — Visual Style Guide

## Core Principle

**Dark world. Hidden magic. Threads that break through.**

The world of Threadbearer is dark, weathered, and ancient — charcoal stone, deep shadow, twilight skies. Behind everything runs a vast invisible web of magic — but it is hidden, "behind the veil." You only see magic where it *breaks through*: at concentrated nodes, fracture points, thread-intersections, and moments of power. It appears as thin luminous threads, bright points, and networked filaments — never as diffuse ambient glow or splashed color.

Think of bioluminescent mycelium glimpsed through cracks in dark soil. Or a dark circuit board where only the solder points glow. The magic is everywhere but mostly invisible — what we see are the points where it pierces the surface.

**If the magic looks like ambient lighting or color wash, the image has failed. It must be threadlike, concentrated, and networked.**

Think: Diablo 3's concentrated spell effects against dungeon darkness. Elden Ring's golden Erdtree roots threading through dark ruins. Path of Exile's skill effects — bright points and arcs on black. Endless Legend's painterly warmth against cool environments.

---

## The World (Dark, Desaturated)

The world itself should feel old, heavy, and dim. Not grey — *dark*. Deep charcoals, burnt umbers, cold slate blues, near-black greens. The world absorbs light; only magic emits it.

| Element | Color Range | Feel |
|---------|-------------|------|
| Stone & ruins | `#2a2a2e` to `#4a4540` | Charcoal, cold, ancient |
| Terrain & soil | `#3d3025` to `#5a4a38` | Burnt umber, dark earth |
| Vegetation | `#1a2a1a` to `#3a4a30` | Deep olive, near-black forest |
| Sky | `#0d0d1a` to `#2a2a4a` | Twilight, pre-storm, deep blue |
| Water | See Obsidian vault `raw/references/mark-known-world-region-8-v2.png` | Reference image (moved to Obsidian) is canonical color source for all water tones. Extracted palette: deep ocean `#3A7AB8`, mid ocean `#5098D0`, shallows `#78BCE0`, lake `#4A8FC0`, river `#68B0D8`. |
| Architecture | `#3a3535` to `#5a5550` | Weathered dark stone, aged |

**Key principle:** The world's value range is 10–40% brightness. Nothing in the environment should be bright. Overcast, twilight, or torchlit — never midday sun.

**The game map follows this (Christian, 2026-12-02: "lets go with dark").** The in-game hex map is part of the dark painted world, not a bright atlas: its ground is one painted, lit surface in the **Dusk** look he picked from three rendered candidates the same day — warm umber land under a low evening light (THR-2282). The ground colours are the `dusk` theme in `src/components/HexMapV2/palette/paletteTheme.ts`; they sit inside the ranges above, with cold wastes (tundra, snow, glacier) the deliberate exception so terrain stays readable, and the map's water is dark (`#0d1722` deep to `#1f3d4a` shallows) rather than the bright reference water in the table, which stays the source for illustration. The earlier warm "Golden Hour" map remains as a fallback theme only.

---

## Magic Colors (Concentrated, Threadlike, Networked)

Magic is the ONLY source of strong color — but it is NOT diffuse. It is **concentrated AND alive**.

**Where it appears:**
- **Thin luminous threads** running through stone, earth, and air like veins or roots
- **Bright nodes/points** where threads intersect or power concentrates
- **Networked filaments** connecting points of power, visible only at fractures and breakthroughs

**How it behaves (organic, never static):**
- **Swirling like luminous dust** — particles drifting along invisible currents
- **Moving like ink in dark water** — tendrils spreading, curling, alive
- **Flickering like flame** — pulsing, brightening, dimming, restless
- **Flowing like glowing clouds in wind** — wisps and eddies of colored light

Each sphere's magic has its own **color** AND its own **form language** — a distinct geometric/organic shape vocabulary that makes it identifiable by silhouette alone, even without color. The threads are alive and moving, but their *shapes* are sphere-specific.

Magic occupies maybe 5–15% of the image area. The rest is dark world. The threads are intensely bright and saturated but *thin and concentrated*. They cast a narrow glow on immediately adjacent dark surfaces — not broad ambient light.

### Foundation Spheres (Cosmic Forces)

| Sphere | Hex | Form Language | Visual Description |
|--------|-----|---------------|-------------------|
| **Chaos** | `#8a8a8e` | **Fractals and turbulent swirls** | Neutral grey energy that branches unpredictably — every tendril goes a different direction, no repeating pattern, like fractal lightning or turbulent fluid |
| **Order** | `#d4af37` | **Geometric grids and tessellations** | Golden light in clean straight lines, repeating symmetrical patterns, sacred geometry, crystalline lattice structures |
| **Light** | `#ffeb99` | **Expanding aureoles and radiant beams** | Warm radiance spreading outward from bright center points in concentric circles of illumination, dawn-like reveal |
| **Darkness** | `#4a3a8a` | **Absorbing voids with rim-glow** | Inverse of Light — deep indigo holes that *pull* light in, void-like depths edged with faint luminous rims, darkness that consumes |

### Creation Spheres (Domains of Existence)

Each sphere has a unique color AND a unique thread form. When describing magic in prompts, always specify both.

| Sphere | Hex | Bright Hex | Form Language | Thread Description |
|--------|-----|------------|---------------|-------------------|
| **Force** | `#ff4444` | `#ff6b6b` | **Sharp directional streaks, impact radiants** | Crimson threads that look like they're *going somewhere fast* — lightning-bolt angles, shockwave arcs, arrow-like directional lines, explosive radiants from impact points |
| **Matter** | `#8b6b4a` | `#a8886a` | **Crystalline lattices, hexagonal facets** | Deep umber-brown threads that grow into mineral-like structures — faceted, hard-edged, tessellating crystal formations, angular geometric nodes |
| **Energy** | `#ffd700` | `#ffe44d` | **Radiating spikes, star-burst coronas** | Brilliant gold threads that pulse outward from bright centers like tiny suns — flickering flame tongues, electric arcs, solar flare shapes, corona spikes |
| **Life** | `#00cc55` | `#33ff77` | **Organic branching — veins, roots, mycelium** | Vivid emerald threads that branch like living things — Fibonacci spirals, tendril curls, capillary networks, cell-like nodes, the most natural-looking of all spheres |
| **Mind** | `#2288ff` | `#44aaff` | **Neural dendrites, concentric rings** | Electric blue threads that branch like neurons — dendrite networks, eye-like nodes, mandala patterns at intersections, clean and precise but complexly branching |
| **Spirit** | `#aa44dd` | `#cc66ff` | **Ascending wisps, ethereal ribbons** | Violet threads that always drift *upward* — smoke-like trails rising, ghostly flame shapes, dissolving transparent edges, ethereal ribbons that partially fade into nothing |
| **Time** | `#ff9933` | `#ffb355` | **Concentric ripples, overlapping echoes** | Radiant orange threads that show temporal distortion — clock-arc shapes, time-wave rings expanding from nodes, overlapping afterimages of the same thread visible in multiple moments at once |
| **Entropy** | `#5a8a7a` | `#7aaa9a` | **Fracturing patterns, scattering particles** | Ghostly sea-green threads that are visibly *breaking apart* — cracking and fragmenting at their edges, dissolving into scattered motes, erosion lines, the inverse of Matter's crystalline order |

**Key principle:** Magic colors operate at 70–100% brightness but are concentrated into thin threads and bright points. They cast a narrow glow on immediately adjacent surfaces only — never broad ambient light. The total area of visible magic in any image should be small (5–15%) but intensely bright against the dominant darkness (85–95%). **Always specify both color AND form language** when describing sphere magic in prompts.

---

## Art Style

### Medium & Technique
- **Painterly oil painting** — visible brushstrokes, textural, not smooth digital
- **Dark chiaroscuro** — magic IS the light source; most illumination comes from magical elements
- **Atmospheric depth** — figures and structures emerge from shadow and haze
- **NOT photorealistic** — stylized, evocative, dreamlike-dark

### References (in priority order)
1. **Diablo 3 / Path of Exile** — radiant spell effects against dungeon darkness, vivid magic-on-black
2. **Elden Ring / Dark Souls** — dark ancient landscapes with golden/amber divine light, gothic scale
3. **Malazan Book of the Fallen covers (Marc Simonetti)** — epic oil-painted dark fantasy, atmospheric depth, warm-cool contrast
4. **Endless Legend concept art** — painterly faction art, warm/cool temperature contrast, strategic scale
5. **World of Warcraft raid environments** — neon magical saturation against dark caverns, theatrical lighting

### Perspective
- **God's-eye view** (high angle or top-down) for world/landscape scenes — this is a god-game
- **Epic wide shot** for cosmic/divine scenes — scale matters
- **Mid-distance** for character/faction scenes — enough to see environment context

### Lighting Rules
- Primary light = magic threads and nodes (concentrated, not diffuse)
- Magic light is narrow — it illuminates only surfaces immediately adjacent to threads/nodes
- Secondary light = fire, torches, distant celestial bodies (also concentrated sources)
- Ambient = very low, deep twilight or underground gloom
- **No bright daylight scenes** — even daytime is overcast, dim, pre-storm
- Rim lighting from magic sources to silhouette figures against dark backgrounds
- **Never use magic as ambient fill light** — it's always threadlike, directional, concentrated

---

## Text Rules

- The ONLY text ever allowed is the game title **"Threadbearer"**
- When included: warm gold serif font, glowing, matching the magic thread aesthetic
- **Most images should have NO text at all**
- Never include labels, captions, UI text, or descriptive text in images

---

## Target Resolution & Layout

**Primary target: 1920×1080 (1080p, 16:9)**

All UI layout decisions — panel widths, font sizes, top bar density, sidebar proportions — are designed and QA'd at 1920×1080. This is the most common PC gaming resolution and matches the Stellaris-style reference game.

| Context | Resolution | Notes |
|---------|-----------|-------|
| **Primary target** | 1920×1080 | All layout QA done here |
| Acceptable minimum | 1280×720 | Must not break, may scroll |
| Preview tool QA | `preview_resize(1920, 1080)` | Always set before taking screenshots |

**Layout constants (from `src/index.css`):**

| Variable | Value | Notes |
|----------|-------|-------|
| `--sidebar-width` | 280px | Right panel — appropriate at 1080p |
| Top bar height | 44px | Fixed chrome; scales with font only |
| Map area | fills remaining width | ~1360px at 1080p with sidebar open |

**Design principle:** At 1080p the map is the dominant element. Panels are chrome — they should feel narrow relative to the map, not compete with it. If a layout choice feels cramped at 1280px, optimize for 1920px first and treat 1280px as graceful degradation.

---

## Aspect Ratios

| Use case | Ratio |
|----------|-------|
| Title screen | 16:9 |
| Loading screens | 16:9 |
| Character/creation screens | 16:9 |
| UI icons (non-hex) | 1:1 |
| Hex terrain tiles | 1:1 |
| Hex magic overlays | 1:1 |
| Portraits | 3:4 |

---

## Hex Tile System

Hex map tiles use a **three-component compositable system**. Magic is never baked into terrain tiles — it is a separate overlay layer.

> **Master Asset Registry:** `src/data/hex-tile-assets.ts` is the authoritative registry of every hex terrain tile, clear hex fill, and location overlay icon the game ships — if an asset isn't mapped there, it doesn't exist in the game. Shared UI components render with sample data at `?view=styleguide` (the living contract, UI Law 29). *(The rendered style tile `Design/style-tile.html` was retired 2026-08-29, THR-1354 — it lived untracked outside git and was lost; the code registry was already the ground truth.)*

### Pipeline

Generated images are 1:1 squares with features centered. A Python pipeline (`scripts/generate-hex-tile.py`) applies a flat-top hexagonal alpha mask with feathered edges, then saves the result as a transparent PNG ready for the hex grid renderer.

`npm run generate-hex -- --biome "dense forest" --color "#2a3a20"`

### Component A — Terrain Tile (Base)
A painterly landscape miniature from a slightly elevated angle. **No magic.** Background color carries biome identity. Naturalistic terrain features cluster in the center of the image, growing sparser outward. The terrain fades to flat, featureless biome-colored ground before reaching the edges. **Nothing touches the edges** — the hex mask clips the final shape, but keeping features centered ensures clean tiling with no artifacts at hex boundaries.

**Rules:**
- Background color = biome identity (dark olive for forest, burnt umber for desert, blue-black for glacier)
- Terrain features cluster in the center — tree clusters with visible trunks, ridgelines, scattered outcrops
- Features grow sparser toward edges; bare ground surrounds all features
- Slightly elevated three-quarter view — painterly depth with visible terrain texture
- **No rivers, streams, paths, or roads** — nothing that implies continuity across hex boundaries
- Dark moody atmosphere, dim overcast lighting
- **No magic threads, no sphere colors, no luminous effects**
- Rich dimensional brushwork, thick impasto oil paint, muted desaturated palette

### Component B — Terrain Variant Tile (Transformed)
Same format as Component A, but depicts terrain physically transformed by decades of sphere saturation. Has its own name (e.g. "Blightweald"), color palette, and features. Transformation persists even if magic leaves. Same centering rules apply.

### Component C — Magic Overlay (Effect Layer)
Semi-transparent compositable image showing active sphere magic. One per sphere (12 total). Composites on top of any terrain tile.

- Semi-transparent PNG, 1:1 aspect ratio
- Sphere form language as concentrated thread patterns
- 10-20% coverage; rest transparent
- Any overlay can go on any terrain — sphere-generic
- Hex-masked by the same pipeline as terrain tiles

### Hex Prompt Template (Canonical)

This is the single source of truth for hex terrain prompts. The same template is used by `scripts/generate-hex-tile.py` and the `image-generation` skill. Do not deviate from this structure when generating hex tiles.

**Key rules:**
- **No "hexagonal" in the prompt.** The hex shape is applied programmatically by the pipeline's alpha mask. Saying "hexagonal" makes the AI draw hex-shaped patterns → "hex within hex" artifact.
- **No sky, no horizon.** The hex represents ground seen from above. Sky creates awkward crops.
- **Terrain fills the entire image edge to edge.** No bare ground borders, no circular islands. The hex mask cuts through the terrain wherever it falls.
- **Steep overhead angle (~80°).** Camera is very far above, looking almost straight down. Individual elements (trees, rocks, dunes) appear small.
- **Variants** can add extra flourishes at the end of the prompt, but the angle, edges, and scale must stay the same.

```
Aerial view looking almost straight down at [biome description] that fills the entire image.
[2-3 sentences: biome-specific detail — what you see from far above, textures, features.
Must end with: "The [terrain] extends to all edges of the image — no bare ground, no clearings,
just continuous [terrain type] from edge to edge."]

Camera very far above, nearly directly overhead, about 80 degrees from horizontal.
Wide shot — individual [elements] are small.
Dark fantasy oil painting style. Rich impasto brushwork.
Dark moody atmosphere, dim overcast lighting. Muted desaturated palette.

No sky. No horizon. No bare ground.
No magic, no glowing elements.
No text, no UI, no hexagonal shapes.
No rivers, no streams. No paths.
[Optional: extra variant flourishes here]
```

### Magic Overlay Prompt Template
```
Semi-transparent [sphere] magic on black/transparent background.
[Color hex] threads in [form language]. 10-20% coverage.
Intensely bright, concentrated. No terrain, no scenery.
```

---

## Thematic Subjects

### The Unmaking
World ending and reborn. Terrain fractures and crumbles into void-black chasms. Magic threads — all Creation Sphere colors — tear free from the dying world, rising like luminous nerves pulled from dark flesh. Ghostly silhouettes ascend toward the World-Soul. The sky splits. Colors: all sphere colors against near-black destruction.

### The World-Soul
A luminous cosmic sphere pulsing with interwoven threads of all eight Creation Sphere colors. Orbits in darkness. Surrounded by faint echoes of past worlds. Scale: planetary or larger. The brightest object in any scene it appears in.

### The Ascendant (Player's Divine Avatar)
A divine figure forming from converging magic threads. Not fully solid — partially translucent, luminous, woven from light. The specific sphere colors in the threads reflect the player's chosen spheres. Always emerging from or standing above the dark world.

### Echoes (Past-Cycle Remnants)
Ghostly remnants of previous worlds. Faded, semi-transparent, rendered in desaturated versions of their original sphere colors. Monuments, heroes, relics drifting through scenes like afterimages. They glow faintly but are distinctly less vivid than active magic.

### Rival Gods
Dark divine figures with their own sphere-colored emanations. More imposing, alien, threatening. Their magic is as vivid as the player's but with different color combinations. Often shown in opposition or looming over territory.

### Eight Reaches (Action Domains)
When a scene is set in a specific Reach, its domain color should subtly tint the magic in that scene:

| Reach | Domain | Tint Color | Scene Feel |
|-------|--------|------------|------------|
| Iron | Warfare | `#ff4444` | Crimson-tinged battlefields, burning dark |
| Gold | Trade | `#00cc55` | Verdant marketplaces, living abundance |
| Shadow | Stealth | `#5a8a7a` | Sea-green dusk, dissolving silhouettes |
| Veil | Magic | `#2288ff` | Electric blue arcane glow, ritual spaces |
| Heart | Social | `#aa44dd` | Violet-tinged gatherings, oath-lit hearthlight |
| Eye | Knowledge | `#ffd700` | Golden observatories, revelation-lit archives |
| Stone | Construction | `#8b6b4a` | Umber-lit forges, monumental dark stone |
| Star | Fate | `#ff9933` | Amber-copper celestial light, prophetic skies |

---

## Prompt Construction Guide

Build prompts as narrative descriptions, not keyword lists. Nano Banana 2 understands natural language — write as if describing a scene to an artist. Order elements by importance (earlier details have more influence on output).

### Prompt Structure (in order)

1. **Subject** — 2-3 narrative sentences describing what we see, weaving in material textures from the asset package's vocabulary tags (e.g., "rough basalt," "cold iron," "cracked mortar")
2. **Camera & composition** — shot type, angle, lens equivalent, depth of field (see Content-Type Art Direction for defaults)
3. **Lighting** — name an established pattern (Rembrandt, rim, three-point), specify direction, color temperature, and shadow behavior
4. **Magic** — sphere color, form language, behavior, coverage percentage. Only include if this content type allows baked magic (see Magic Spectrum below)
5. **Style & medium** — "dark fantasy oil painting in the style of [artist references]," visible brushstrokes, atmospheric depth. Use content-type-specific artist references
6. **World tone** — describe the desired atmosphere positively: "The world exists in perpetual deep twilight; all environmental colors sit in the 10-40% brightness range. Only magic breaks above 70% brightness."
7. **Critical exclusions** — 2-3 only, for known failure modes: "No text, no UI, no modern elements"

### Magic Spectrum by Content Type

Not all content types include magic in their base images. This spectrum defines how much magic is baked into each type's primary art asset:

| Content Type | Magic Level | What This Means |
|-------------|-------------|----------------|
| Hex terrain tiles | **None** | Pure landscape. Magic is a separate overlay layer (Component C) |
| Locations (establishing) | **None** | Pure architecture/environment. Magic applied as overlay in-engine |
| Factions (heraldry) | **None** | Stylized coat of arms / battle banner. No magic in base design |
| Actors (game asset) | **Signature thread** | One subtle sphere-colored thread woven into clothing/gear/skin — a hint, not a display |
| Artifacts (game asset) | **Primary sphere baked** | The artifact's primary sphere magic is part of the object's resting state (e.g., a sword with Force threads in the blade). Additional spheres applied as overlays |
| Events (general) | **None** | Base scene without magic. Sphere effects applied as overlays for flexibility |
| Events (doom) | **Full** | All magic baked in. These are fixed dramatic splash art — no need for compositing |

### Improved Prompt Pattern

```
[Subject — 2-3 narrative sentences. Weave in material textures from the
asset package's vocabulary. Describe what we see as if telling a story
to a painter].

[Camera — shot type, angle, lens equivalent, depth of field.
See Content-Type Art Direction defaults].

[Lighting — named pattern, direction, color temperature, shadow behavior.
e.g., "Rembrandt lighting from upper-left, warm amber key light through
a cloud break, deep blue-grey shadow fill on the eastern face"].

[Magic — only if this content type allows baked magic.
Sphere color (hex), form language, thread behavior, coverage %].

Dark fantasy oil painting in the style of [content-type-specific artist
references] — visible brushstrokes, textural impasto, atmospheric depth.
The world exists in perpetual deep twilight; environmental colors sit at
10-40% brightness. Only magic breaks above 70% brightness.

No text, no UI, no modern elements.
```

### Example: Location — Ardenmor Keep (Establishing Shot)

```
A scarred fortress of rough basalt and cold iron broods on a barren
hilltop, its twelve-foot walls cracked and rebuilt across centuries of
siege. Multiple curtain walls descend the slope in concentric rings,
their crenellations broken and patched. A squat central tower rises
above, its arrow slits dark. Cracked mortar lines run between weathered
grey blocks — pure architecture against a stormy twilight sky.

Mid-distance establishing shot, 35mm wide angle equivalent. The fortress
fills the center frame with storm clouds massing behind. Shallow depth
of field softens the foreground terrain.

Rembrandt lighting from upper-left — a single break in the cloud cover
casts warm amber across the western wall while the eastern face falls
into deep blue-grey shadow. Torchlight flickers in two arrow slits,
casting narrow warm pools on stone.

Dark fantasy oil painting in the style of Marc Simonetti and Craig
Mullins — visible brushstrokes, textural impasto on stonework,
atmospheric depth through haze and distance. Environmental colors sit
at 10-40% brightness. No magic, no glowing elements.

No text, no UI, no modern elements.
```

### Example: Actor — Warlord (Game Asset)

```
A weathered commander in scarred plate armor stands at rest, one gauntlet
resting on the pommel of a heavy bastard sword. Deep lines cross a face
that has seen decades of campaign — cropped iron-grey hair, a jaw set in
permanent resolve. The armor is functional, dented, repaired — dark steel
with leather straps and iron rivets. A single thin crimson thread of
Force magic pulses faintly along the sword's fuller, barely visible.

Waist-up portrait, 85mm lens equivalent, f/2.8. Subject fills the frame
against a dark neutral background. Slight low angle conveys authority.

Cool rim light from behind silhouettes the figure. Warm fill from
below-left catches the armor's texture and the face. Deep shadows
under the brow and jaw.

Dark fantasy oil painting in the style of Adrian Smith and Brom —
visible brushstrokes, textural impasto on the armor surfaces. The
background is near-black with subtle smoky atmosphere.

No text, no UI, no modern elements.
```

### Example: Faction — Iron Covenant (Heraldry)

```
A battle-worn cloth banner bearing the heraldic device of a militant
order — a clenched iron gauntlet over crossed swords, rendered in dark
steel grey and deep crimson on a field of black. The banner cloth is
aged, frayed at the edges, stained with campaign dust. The heraldic
design is stylized and bold, meant to be recognized at battlefield
distance. No magic, no glowing elements — this is a physical object,
cloth and dye.

Flat orthographic view, straight-on, no perspective distortion. The
banner fills the frame.

Even soft lighting as if displayed in a dim hall. Subtle shadow gives
the cloth gentle folds and texture. Aged parchment warmth.

Dark fantasy oil painting — visible brushstrokes, textural impasto on
the cloth folds. The style recalls medieval heraldry crossed with Dark
Souls covenant iconography.

No text, no UI, no modern elements.
```

### Example: Event/Doom — The Breach (Splash Art)

```
The sky tears open above a dying world. A jagged wound of blinding
crimson Force magic rips across the heavens, sharp directional streaks
and impact radiants radiating from the fracture point. Below, the land
buckles and splits — dark stone shatters upward, towers crumble in
silhouette against the red glow. Pale grey Chaos fractals spiral from
the wound's edges, branching unpredictably. Ghostly sea-green Entropy
threads fragment and scatter from everything they touch, dissolving
structures into drifting motes. The magic is overwhelming, violent,
beautiful — this is the end of a world.

Ultra-wide panoramic view, 16mm equivalent, cosmic scale. The tear
dominates the upper frame; the crumbling world fills the lower third.
Deep depth of field — everything in sharp focus.

The magic IS the light source — crimson Force radiance from above,
casting everything below in deep red shadow. Extreme contrast between
the blinding tear and the dark world beneath.

Dark fantasy oil painting in the style of Wayne Barlowe and Zdzisław
Beksiński — apocalyptic grandeur, textural impasto, atmospheric depth.
Every sphere color at full intensity. This is the most visually
dramatic content type in the game.

No text, no UI.
```

---

## Content-Type Art Direction

Default camera, lighting, and artist references for each content type. These are starting points — adjust based on specific asset needs.

### Dual-Image Content Types

Actors and artifacts each produce TWO images:

| Variant | Purpose | Background | Compositing |
|---------|---------|------------|-------------|
| **Game asset** | In-game display, UI, status panels | Dark neutral (near-black, no environment) | Must composite cleanly over any game UI |
| **Lore art** | Codex entries, loading screens, story moments | Evocative scene (environment, context, atmosphere) | Standalone illustration, not composited |

### Camera & Lighting Defaults

| Content Type | Camera | Lighting | Artist References |
|-------------|--------|----------|-------------------|
| **Hex terrain** | Directly above, satellite aerial, flat perspective, no DoF | Dim overcast, flat even lighting, subtle shadow | Atlas cartography, satellite imagery |
| **Location** | 35mm wide, mid-distance, slight low angle | Rembrandt or dramatic side-light, torchlight accents, deep shadow | Marc Simonetti, Craig Mullins |
| **Actor (game)** | 85mm portrait, f/2.8, isolated subject, waist-up | Rim light from behind, warm fill from below-left, dark background | Frank Frazetta, Brom, Adrian Smith |
| **Actor (lore)** | 50mm medium shot, environmental portrait | Scene-dependent chiaroscuro, magic as key light if sphere-aligned | Malazan covers, Simonetti figures |
| **Artifact (game)** | Macro close-up, slight overhead angle, isolated | Single directional light, soft shadow, dark background | Diablo 3 item art, D&D sourcebook objects |
| **Artifact (lore)** | 35mm medium, object in environment | Atmospheric, object as focal point with environmental context | Greg Rutkowski, Donato Giancola |
| **Attachment (catalog)** | 35mm wide, mid-distance, item-in-action scene | Atmospheric twilight, sphere-colored magic as accent light, deep haze | Remembrance style — clean digital painting, atmospheric depth |
| **Faction (heraldry)** | Flat orthographic, straight-on, no perspective distortion | Even soft lighting, aged cloth/parchment texture | Medieval heraldry, Dark Souls covenant icons |
| **Event (general)** | 28mm dramatic wide, dynamic angle | Scene-dependent, dramatic, high contrast | MTG card art, Diablo cinematics |
| **Event (doom)** | Ultra-wide panoramic (16mm), cosmic scale | Apocalyptic — magic IS the light source, extreme contrast | Wayne Barlowe, Beksiński, MTG Eldrazi art |

### Attachment Art: Items in Action

Attachment catalog art (possessions, conditions, mounts, relics — everything in the game codex library) uses the **Remembrance art style**, not the standard artifact style. The key differences:

**Content shift — items in action, not isolated objects:**
- Show the item being *used* in the Threadbearer world — a warrior gripping a weapon in battle, a rider on a mount crossing misty terrain, a scholar consulting a tome in a ruined library, a cursed relic pulsing in a dark temple
- The item is the focal point but exists in a scene with environment, atmosphere, and implied narrative
- The viewer should feel like they're glimpsing a moment from the world, not looking at a museum display

**Style shift — clean digital painting, not heavy oil impasto:**
- Atmospheric digital painting with refined rendering and subtle texture
- Dark fantasy palette from STYLE.md (10-30% brightness environments)
- Sphere-colored magic threads clinging to surfaces, not floating in void
- Deep atmospheric haze and dissolved edges where concrete meets darkness
- NOT heavy visible brushstrokes or thick impasto oil paint

**Prompt template for attachment catalog art:**

```
[Subject — a character or figure using/wearing/wielding the item in a specific
Threadbearer environment. 2-3 narrative sentences describing the scene: who is
using it, where, what moment are we seeing. Physical substance first, then the
magic transforming or emanating from the item.]

[Composition — 35mm wide shot, mid-distance. The item is the clear focal point
but the character and environment provide context. Atmospheric depth.]

[Magic — sphere colors from STYLE.md, form language from the item's reach tags.
Threads integrated into the item and clinging to nearby surfaces. 10-25% coverage.]

Atmospheric dark fantasy digital painting. Refined rendering with subtle texture.
Dark world — environmental colors at 10-30% brightness. Magic threads intensely
bright and concentrated but clinging to surfaces. Deep atmospheric haze.
Dissolved edges where the scene meets darkness at the frame boundaries.

No text, no UI. No heavy visible brushstrokes. No isolated object on black.
```

**Aspect ratio:** 16:9 landscape (matches codex/library display).

**DO NOT** use this style for in-game UI artifact slots (inventory, status panels). Those still use the isolated game-asset style with dark neutral backgrounds for clean compositing.

### Location Art: Terrain-Neutral Framing

Location concept art shows the structure against a dark atmospheric background with NO terrain visible. This is because locations can appear on any hex terrain type — the hex map already communicates terrain context. When a player clicks a hex and sees the location list, they already know they're in mountains/forest/desert.

Frame locations as: the structure + stormy twilight sky + atmospheric haze. No ground-level terrain, no trees, no specific biome indicators.

### Aspect Ratios by Content Type

| Content Type | Ratio | Reasoning |
|-------------|-------|-----------|
| Hex terrain tiles | 1:1 | Square for hex compositing |
| Hex magic overlays | 1:1 | Square, semi-transparent |
| Location (establishing) | 16:9 | Wide establishing shot |
| Actor (game asset) | 3:4 | Portrait orientation |
| Actor (lore art) | 16:9 | Landscape scene |
| Artifact (game asset) | 1:1 | Square for UI display |
| Artifact (lore art) | 16:9 | Landscape scene |
| Attachment (catalog) | 16:9 | Landscape, item-in-action scene for codex/library |
| Faction (heraldry) | 3:4 | Tall banner format |
| Event (general) | 16:9 | Wide dramatic scene |
| Event (doom) | 21:9 | Ultra-wide panoramic |

---

## Exclusions (always apply)

- No UI elements or HUD overlays
- No modern elements
- No cartoon or anime style
- No photorealistic rendering
- No bright daylight or sunny scenes
- No pastel colors anywhere — world is dark, magic is vivid
- No text labels, captions, or descriptive text (only "Threadbearer" title when requested)
- No excessive detail that flattens the painterly quality

---

## Changelog

*(updated 2026-03-05 — Entropy color #5a7a8a→#5a8a7a ghostly sea-green; Chaos color #8a2be2→#8a8a8e neutral grey; Matter color #c4956a→#8b6b4a deep umber-brown; added Hex Tile System section with three-component compositable rules)*

*(updated 2026-03-06 — Rewrote Prompt Construction Guide: narrative-first prompts, NB2-optimized element ordering, magic spectrum by content type, camera/lens/DoF defaults, specific lighting patterns, positive atmosphere descriptions replacing keyword exclusions. Added Content-Type Art Direction section: dual-image variants, camera & lighting defaults table, terrain-neutral location framing, aspect ratios by content type. Added four new prompt examples: location, actor, faction heraldry, doom splash art.)*

*(updated 2026-04-07 — Added "Attachment Art: Items in Action" section under Content-Type Art Direction. Attachment catalog images use Remembrance-style clean digital painting with items shown in action in the world, not isolated objects on black. Added attachment rows to Camera & Lighting Defaults and Aspect Ratios tables. Prompt template included.)*
