/**
 * Prose Layer Content — pre-authored prose fragments for entity description.
 *
 * Each resolver in the prose generator framework picks from these tables.
 * Templates use {placeholder} syntax resolved at generation time.
 * All prose follows the Threadbare aesthetic: dark world, hidden magic, threads that break through.
 *
 * Design doc: Docs/plans/2026-03-09-prose-generator-framework-design.md
 */

// ─── Biome Prose ────────────────────────────────────────────────────────────
// Each terrain type has multiple descriptive fragments for establishing location mood.
// These are short cinematic descriptions suitable for prose layer composition.

export const BIOME_PROSE: Record<string, string[]> = {
  grassland: [
    'The grasslands stretch empty and honest beneath a low sky, each blade worn grey by wind. No shelter here, only the rhythm of seasons turning to dust.',
    'Grasses sway in patterns that suggest meaning — a language the wind speaks and the earth forgets. The horizon bleeds into overcast without border or mercy.',
    'Open country where the eye finds no rest. The grass is pale and brittle, marked by hoofprints that fill with shadow.',
    'The grassland is a page on which nothing has been written long enough to last. Fire and grazing erase all signatures, leaving only the land\'s own hand.',
    'Distance here is not measured in leagues but in the time it takes to stop feeling watched. The grassland offers nowhere to hide and makes no apologies for it.',
  ],
  farmland: [
    'Tilled earth in neat desperation — rows where survivors once fought the soil for bread. The fields lie half-fallow now, memory of labor soaked into furrowed ground.',
    'Scattered stone walls divide the farmland into claims and counter-claims. What grows here grows despite the world\'s indifference.',
    'The soil is worked but worn thin. Fences lean at angles that suggest they have forgotten what they were meant to keep in or out.',
    'The farmland is a negotiation between people and dirt, neither side winning. Irrigation ditches carry water to fields that drink it without gratitude.',
    'Crows patrol the furrows like tax collectors. The scarecrows have given up pretending — they lean into the wind, resigned to being decorative.',
  ],
  savanna: [
    'The golden grass rolls shallow like a living thing, sparse enough to show the scored red earth beneath. Heat seems to press down from above rather than rise from the ground.',
    'Low trees stand like survivors of a long siege, their shapes tortured into wind-pattern testimony. The savanna forgets quickly what it witnesses.',
    'Scattered acacia reach skyward with the desperation of prayer. The grass between them speaks in whispers only the dust understands.',
    'The savanna is a theatre where predators and prey perform their ancient choreography in golden light. Beauty and violence share the same stage without contradiction.',
    'Heat shimmers turn the middle distance into hallucination. The savanna is most dangerous when it looks most peaceful.',
  ],
  steppe: [
    'A vast monotony of low scrub and stone beneath a sky that offers no mercy. The wind carries the same song across a hundred leagues without change.',
    'Wind-carved earth where nothing stands tall. The steppe teaches that survival means becoming small, becoming patient, becoming indifferent to suffering.',
    'Sparse grass clings to stony ground as if through sheer stubbornness. The horizon vanishes into wind-driven haze at the distance where sky and earth forget they are separate.',
    'The steppe is old enough to have worn down its own features. What remains is elemental — stone, wind, the low scrub that has learned to grow sideways.',
    'Travelers cross the steppe and emerge changed by the silence. There is nothing to distract from one\'s own thoughts, and the steppe is merciless about that.',
  ],
  temperate_forest: [
    'A forest of leafless grey boughs standing in November light — limbs skeletal against dark sky. The forest floor is ankle-deep in rot that smells of time.',
    'Birches and oaks lean together as if sharing secrets the world need not hear. Light falls in rays through the canopy, illuminating nothing but the emptiness between.',
    'The forest stands in permanent dusk, its understory thick with shadow and fallen wood. Here, growth and decay pulse in the same breath.',
    'Mushrooms colonize the fallen trunks in rings that suggest ritual. The deciduous forest is a place of constant renewal — the death of each leaf feeds the next season\'s gamble.',
    'In autumn the forest burns without fire, gold and copper and rust cascading to a floor that softens footsteps and muffles intention.',
  ],
  dense_forest: [
    'The forest closes in with the weight of a tomb, ancient trees pressed shoulder to shoulder. Sunlight struggles to reach the floor where ferns uncoil in perpetual twilight.',
    'Darkness pools between the trunks like water. The air tastes of mold and deep time, of cycles that continue with or without witness.',
    'In the dense green maze, the trees become less individual and more a single breathing organism. A stranger here is swallowed very gently.',
    'The canopy is so thick that rain arrives late, filtered through leaves into a secondary drizzle that smells of chlorophyll and patience.',
    'Sound behaves differently in the deep forest — voices carry strangely, footfalls vanish, and the silence between bird calls is thick enough to lean against.',
  ],
  boreal_forest: [
    'Conifers stand in grey-green ranks under a low sky that has forgotten how to brighten. The earth beneath is half-frozen, neither truly solid nor entirely yielding.',
    'Sparse spruce and larch cling to granite, their branches laden with ice even in mild seasons. The silence here is profound and intentional.',
    'The boreal forest is patient and unforgiving. Moss and lichen cover all wounds, slowly erasing the scars of any intrusion.',
    'The taiga smells of resin and cold stone. The trees grow slowly and remember everything — a cut in the bark will still be visible in a century.',
    'Snow lingers between the dark trunks well into warmer months, refusing to acknowledge the season. The taiga operates on its own calendar.',
  ],
  jungle: [
    'The jungle is violent in its indifference — life strangling life in the dripping green darkness. Every leaf hides teeth, every shadow contains moisture and hunger.',
    'Vines hang like nooses from canopy to canopy. The air is thick enough to drink. Life here consumes itself in endless green fury.',
    'Ancient trees rise from tangle and shadow, their roots seeking purchase in mud that remembers nothing. The jungle teaches that survival requires becoming part of the rot.',
    'The canopy filters sunlight into a green twilight where butterflies the size of hands navigate paths invisible to anything walking below.',
    'Everything in the jungle is either growing or being consumed by something that is. The distinction between the two is less clear than outsiders assume.',
  ],
  swamp: [
    'Water and earth cannot decide which is dominant, so the swamp exists in neither state. Mist rises in coils as if the ground itself is breathing in shallow gasps.',
    'The swamp is patient. It absorbs what falls into it without judgment or mercy, slowly converting all things into the dark water and darker earth.',
    'Cypress and mangrove stand knee-deep in water that reflects no sky. The air is thick with spore and decay, with the exhalation of a thousand slow deaths.',
    'The swamp moves when you\'re not watching. Channels shift, islands drift, and what was solid ground yesterday is brown water today.',
    'Insects own the swamp in numbers that make human settlement feel like a polite request. The buzzing is constant — a hymn to moisture and decay.',
  ],
  marsh: [
    'The bog is a place of slow surrender. Sphagnum moss covers everything in a pale shroud, soft and deceptive as a liar\'s promise.',
    'Water dark as peat stains everything that touches it. The bog preserves the dead for centuries, keeping them fresh for a remembering that will never come.',
    'Stunted plants cling to the acidic soil in shapes twisted by hopelessness. Nothing thrives here — only endures in diminished form.',
    'The bog makes no distinction between path and pit. Each step is a negotiation with ground that may or may not exist beneath the moss.',
    'Ancient things surface in the bog after centuries of submersion, tanned and preserved — leather, wood, occasionally a face with an expression of surprise.',
  ],
  hills: [
    'The hills roll in patient waves of stone and grass, old enough to have forgotten they were mountains. Each ridge holds shadow like a secret.',
    'Slopes fold back on themselves in ridges that suggest intention long forgotten. The hilltops offer no triumph, only the hollow certainty of coming down.',
    'Worn and weathered to stumps of their former grandeur, the hills persist in quiet degradation. Each season steals something small they cannot miss.',
    'The hills create their own weather — fog pooling in the valleys, wind singing along the ridgelines, rain arriving from directions the lowlands never suspect.',
    'Paths wind along contour lines carved by generations of feet and hooves. The hills are a landscape of revealed choices — each ridge offers a different view of the same problem.',
  ],
  mountains: [
    'The mountains tower in stone indifference, their peaks hidden in clouds that never fully break. They have stood longer than kingdoms rise and fall like breath.',
    'Rock faces scarred by avalanche and ice. The mountains are ancient and patient, grinding down all ambition into fine sediment.',
    'Peaks cloaked in perpetual shadow, their slopes a labyrinth of crag and scree. The mountains ask nothing and care for nothing.',
    'The air thins with altitude until breathing becomes a conscious act. The mountains do not accommodate — they simply exist, and smaller things adjust or don\'t.',
    'Echoes travel for miles in the mountain passes, turning a single shout into a conversation with stone. The mountains remember every sound and return them at odd moments.',
  ],
  plateau: [
    'The flat-topped expanse rises abruptly from lower lands, a table set for gods who never come to dine. The edges drop into shadow so complete it seems to contain sound.',
    'Wind screams across the open plateau, unbroken and relentless. The land here is honest — no pretense, no shelter, only exposure.',
    'The plateau surface is scarred stone and sparse scrub, with horizons that extend beyond the eye\'s ability to track. Here the sky dominates.',
    'The plateau\'s edges are decisive — the land simply ends, and the drop below belongs to a different country. Everything up here exists in bright, wind-scoured clarity.',
    'At night the plateau is closer to the stars than any other land. The constellations feel personal here, as if the sky had contracted to fit the flat horizon.',
  ],
  badlands: [
    'The earth has been tortured into fantastic shapes — ridges and gorges carved by water that has long since fled. The stone is painted in layers of rust and ash.',
    'A maze of canyons where the earth reveals its secret strata, each layer telling of older worlds. The badlands are broken country that teaches its own lessons.',
    'Color without life — rust and orange and purple shadows in formations that suggest anguish given form. The badlands are beautiful and utterly hostile.',
    'The badlands are a museum of geological violence, each spire and hoodoo a monument to forces that shaped the land and left. Nothing here was built; everything was carved away.',
    'Shadow pools in the canyons like dark water. The badlands change character with the angle of the sun — dawn is gentle, noon is blinding, dusk is theatrical.',
  ],
  desert: [
    'Sand stretches without mercy or marker, the horizon a suggestion that may be illusion. Heat and silence are the only constants.',
    'The desert is honest — it offers nothing, demands everything, and forgets both giver and taker with equal indifference.',
    'Dunes shift like living things under a merciless sun that seems closer here. The desert teaches that survival requires becoming empty inside.',
    'At night the desert surrenders its heat and the stars arrive in numbers that mock the emptiness below. The cold comes as sharply as the heat departed.',
    'Wind sculpts the sand into ripples that mimic water — the desert\'s cruelest joke, offering the shape of relief without the substance.',
  ],
  tundra: [
    'Permafrost underlies a thin skin of struggling moss and sedge. The tundra is vast and empty, a place where the earth and sky have made peace through mutual abandonment.',
    'Wind hammers across flat, treeless country where nothing stands tall enough to cast shadow. The cold is not just temperature — it is the absence of warmth translated into physical force.',
    'The tundra is patient and eternal, waiting for the brief season of chaos before returning to perfect, empty silence.',
    'In the brief summer, wildflowers erupt across the tundra in defiant color — a few weeks of furious beauty before the white returns and erases everything.',
    'The permafrost holds bones and seeds and the compressed memory of warmer ages. The tundra is a palimpsest of climates, each written over the last.',
  ],
  glacier: [
    'Ice fields stretch toward horizons that exist in perpetual white. The glacier is time made visible — compressed snow and trapped air from eons past.',
    'Crevasses split the smooth ice in patterns that change with the grinding seasons. The glacier moves with the patience of geology.',
    'Here in the depths of ice, the world is simplified to cold, silence, and the slow crush of accumulated time.',
    'The glacier groans in the night — deep, structural sounds that could be the earth protesting or the ice settling into more comfortable positions.',
    'Light refracts through the ice in blues so deep they seem to contain their own darkness. The glacier is beautiful in the way that things which can kill you slowly tend to be.',
  ],
  volcano: [
    'The volcanic plain is studded with cones both fresh and ancient, their slopes dark with basalt and ash. Steam rises from cracks in the earth like the world\'s breath.',
    'The ground here remembers violence and promises it may repeat. Lava formations twist into shapes that suggest rage given physical form.',
    'The volcanic land is bare and mineral — stone in its rawest states, colored by ancient fire. Life struggles to find purchase on ground so recently unmade.',
    'Hot springs pool in the craters of spent cones, their mineral colors garish against the black basalt. The water smells of sulphur and deep earth.',
    'The volcanic soil, where it has cooled long enough, is remarkably fertile. Gardens grow in the footprints of destruction — the land\'s way of apologizing.',
  ],
  broken_lands: [
    'The landscape is shattered as if by cosmic violence — stone torn into jagged formations, earth split into chasms that hold their own weather.',
    'Reality seems fractured here, ground and sky not quite trusting each other. The broken lands are where the world went wrong and never quite healed.',
    'Terrain folds in impossible angles, creating labyrinths of stone and shadow. Navigation is less about direction and more about survival.',
    'The broken lands shift. Not quickly enough to watch, but camps left overnight are found at different elevations come morning. The ground here has not finished settling.',
    'Gravity behaves strangely near the deepest fractures, as if the earth\'s own confidence has been shaken. Water runs uphill in places, and compasses spin.',
  ],
  great_home_trees: [
    'Titanic trees rise beyond the scope of mortal comprehension, their trunks wider than towers, their canopy lost in eternal cloud. The world beneath is always twilight.',
    'The ancient trees are their own forests, each trunk a landscape unto itself. Soil and moss accumulate on branches thicker than any normal tree.',
    'In the shadow of the great home trees, scale becomes meaningless. Individual lives are less than insects on the bark of infinitely old wood.',
    'The roots of the great trees have created their own terrain — ridges and valleys of wood and earth intertwined, where streams flow through tunnels of living bark.',
    'Communities build entire settlements on the lower branches, never touching the ground. The trees tolerate this the way cathedrals tolerate mice.',
  ],
  forested_hills: [
    'The forest rolls in hills that rise and fall like waves, dark against grey sky. The canopy is thick enough to turn afternoon into dusk.',
    'Trees climb the slopes in dense ranks, their darkness suggesting depth that swallows light. The forest floor is soft with decay.',
    'The forested hills stand in permanent twilight, where growth and rot happen simultaneously in the deep shade.',
    'Streams cut through the forested hills in silver threads, their courses marked by the greener growth along their banks. The water knows the way; everything else follows.',
    'The forest-covered slopes suggest shelter that the deeper you venture, proves illusory. Within the trees, the horizon closes in quickly.',
  ],
  deep_ocean: [
    'The deep ocean is a darkness with weight — pressure and cold conspiring against anything that breathes. Light dies within the first hundred fathoms, leaving only what thrives on absence.',
    'Nothing returns unchanged from the deep ocean. The pressure remakes flesh and memory alike, pressing both into shapes the surface world would not recognize.',
  ],
  tropical_ocean: [
    'The tropical ocean is warm enough to feel alive, its currents carrying the illusion of benevolence. Beneath the sun-bright surface, predators patrol in patient silence.',
    'Coral and colour deceive the eye into thinking beauty means safety. The tropical ocean is as indifferent as any other — it simply wears a prettier mask.',
  ],
  coast: [
    'The coast is where certainty ends. Land frays into rock and sand, battered by a sea that never stops arguing. Nothing permanent is built here without being tested.',
    'Salt wind and spray have bleached everything along the coast to a uniform grey-white. What stands has survived not by strength but by knowing when to bend.',
  ],
  reef: [
    'The reef is a city built by creatures too small to see, a labyrinth of living stone beneath shallow water. Navigation here is a negotiation between hull and coral.',
    'Sharp coral ridges lie in wait just below the surface, patient as any predator. The reef does not hunt — it simply occupies the space where accidents happen.',
  ],
  // THR-2021: the four water terrains that fell through to the "unremarkable stretch of land" fallback.
  ocean: [
    'Open sea in every direction, grey water heaving under a grey sky. Nothing marks a place here except what sinks.',
    'The ocean keeps no roads and honours no borders. Ships cross it on borrowed time and the swell forgets them as soon as they pass.',
    'Waves roll in long ranks from somewhere no one has charted. Whatever lies beneath has been waiting longer than any kingdom has stood.',
  ],
  coastal_shallows: [
    'Pale water over sand and weed, shallow enough to wade in places and deep enough to drown in the next. The bottom shifts with every tide.',
    'Fishers work the shallows at dawn, nets dragging over sandbars that were not there last season. The sea gives here, and takes back without warning.',
    'Sunlight reaches the bottom here, picking out old hulls and older stones under the green water. The shallows hide nothing well.',
  ],
  lake: [
    'Still water fills the basin, dark at its centre and reed-choked at its edges. The surface holds the sky so well that it is hard to say which one is deeper.',
    'The lake is quiet in a way that feels deliberate. Mist sits on it at dawn, and the far shore comes and goes like a rumour.',
    'Cold, deep water, fed by streams no one has traced to their source. Fishers say the lake keeps what falls into it and gives back only bones.',
    'Rings spread across the lake where something surfaces and is gone. The shoreline is soft mud and old pilings, the marks of people who came for the water and stayed.',
  ],
  river: [
    'The river runs brown and steady, carrying silt, timber and the occasional body toward a sea it has never seen. Every ford here has been fought over.',
    'Water cuts the land in two and binds it together at the same time. Villages crowd the banks, and every one of them claims the river as its own.',
    'The current is stronger than it looks. Old mooring posts lean out over the water, and the banks are scored with the high marks of past floods.',
    'The river does not stop for anyone. Ferrymen, millers and smugglers all live by its moods, and all of them have lost something to it.',
  ],
  floodplain: [
    'The floodplain remembers every drowning. Rich silt marks the high-water line like a scar, and the soil beneath is fat with the deposits of seasonal violence.',
    'Settlers build here because the soil is generous, then curse the generosity when the river returns to collect. The floodplain is a loan, not a gift.',
  ],
  tropical_forest: [
    'The tropical forest is a green machinery of growth and decay operating at a pace that mocks temperate patience. Everything rots and regenerates in the same breath.',
    'Canopy so thick it creates its own weather — rain above, rain below, and between them a humidity that dissolves will and intention.',
  ],
  evergreen_forest: [
    'The evergreen forest holds its needles through every season, a stubbornness the deciduous cannot match. The floor is a carpet of brown needles that muffles all sound.',
    'Pine resin scents the air with something between sweetness and medicine. The evergreen forest is a pharmacy and a cathedral — both equally indifferent to visitors.',
  ],
  light_forest: [
    'The light forest is almost generous — trees spaced wide enough for sun to reach the understory, wildflowers claiming the gaps between trunks.',
    'Open woodland where the canopy politely declines to block the sky entirely. Pleasant, almost inviting — which makes the rare darkness between the trees more unsettling.',
  ],
  dead_forest: [
    'The dead forest stands as testimony to what was. Grey trunks stripped of bark point skyward like accusations, and nothing grows in their shadow.',
    'Whatever killed this forest left it standing — a cruelty beyond simple destruction. The dead wood creaks in wind that carries no seeds, no pollen, no promise.',
  ],
  moor_bog: [
    'The moor stretches in waterlogged desolation, heather and peat offering nothing to the eye but endurance. Pools of dark water reflect a sky that never fully commits to clearing.',
    'Bog ground gives way without warning — solid-seeming turf that opens onto black water and the slow pull of ancient peat. The moor keeps what it takes.',
  ],
  high_mountains: [
    'The high mountains exist above the treeline, above mercy, above the altitude where breath comes easily. Stone and ice are the only residents that do not struggle.',
    'Thin air and killing exposure rule the high peaks. Those who climb here do so knowing the mountains offer nothing in return — not shelter, not wisdom, not safe passage.',
  ],
  mountain_pass: [
    'The pass is a compromise the mountains make reluctantly — a gap narrow enough to funnel wind into a weapon, but wide enough for the desperate to attempt crossing.',
    'Carved by water and widened by travellers over centuries, the mountain pass is a scar in the rock that both sides of the range share without acknowledgment.',
  ],
  oasis: [
    'The oasis is a green wound in the desert\'s monotony — water and shade where neither has any right to exist. Those who find it drink first and ask questions after.',
    'Palm shade and still water, surrounded by a waste that watches and waits. The oasis is not generous — it simply marks where the water table breaches the surface.',
  ],
  rocky_desert: [
    'The rocky desert is stone baked beyond mercy — a pavement of fractured rock where nothing grows except in the cracks between. Shade is a rumour here.',
    'Heat radiates upward from stone that has been cooking since before memory. The rocky desert does not kill quickly — it prefers erosion, the slow grinding of resolve.',
  ],
  sand_dunes: [
    'The dunes shift with a patience that outlasts every footprint. Sand moves in slow waves driven by wind, erasing paths, burying landmarks, rewriting the landscape overnight.',
    'Sand dunes are the desert in motion — a terrain that refuses to be mapped because it cannot hold still. What was a valley yesterday is a ridge by morning.',
  ],
  arctic: [
    'The arctic is darkness and ice sharing dominion over a world that has forgotten warmth exists. Survival here is measured in hours, not days.',
    'Frozen waste stretching to horizons that offer nothing but more of the same. The arctic is not hostile — hostility implies interest. It is simply, thoroughly, indifferent.',
  ],
  snow_fields: [
    'Unbroken snow reflects a sky that cannot decide between grey and white. The snow fields muffle everything — sound, movement, the distinction between ground and air.',
    'The snow is deep enough to bury standing. What lies beneath it is anyone\'s guess, and guessing wrong means disappearing without witness.',
  ],
};

// ─── Culture Location Prose ──────────────────────────────────────────────────
// How foundation pairs shape the character of a settlement or region.

export const CULTURE_LOCATION_PROSE: Record<string, string[]> = {
  order_light: [
    'The location bears the marks of Order-and-Light cosmology — straight-lined architecture, deliberate organization, and careful planning made visible in stone and geometry. Light sources are placed to illuminate purpose, not hide shadow.',
    'Here, chaos is organized into systems. The Light tempers Order\'s rigidity — there is beauty in the geometry, warmth in the golden hour illumination on careful angles.',
    'Every structure speaks of intention and forward planning. Laws are written in the arrangement of buildings. The Light brings safety but also exposure — nothing is hidden.',
    'Lampposts line the streets at measured intervals, each flame tended by appointed hands. The settlement runs on schedules posted in public squares — even grief has its allotted hours.',
    'Glass windows face outward in every dwelling, a custom enforced by tradition rather than law. In an Order-Light settlement, privacy is a luxury permitted only to the dead.',
  ],
  order_darkness: [
    'The settlement speaks of Order in service to Darkness — structures are deliberate and contained, designed to hide as much as reveal. Beauty exists in hidden symmetries.',
    'Darkness is imposed through careful architecture. Gates and walls frame and compartmentalize space. Order provides stability but the Darkness ensures that order hides rather than reveals.',
    'The streets follow rational patterns but lead toward shadows rather than light. Hierarchy is made architectural — the higher and inner one goes, the deeper the shadows pool.',
    'Locked doors outnumber open ones. The settlement is organized with precision — not for convenience, but to ensure that what is hidden stays hidden and what is revealed is only what serves the hierarchy.',
    'The architecture here is beautiful in the way a lockbox is beautiful — every surface polished, every joint tight, every interior forbidden to casual inspection.',
  ],
  chaos_light: [
    'Chaos channeled through Light creates a settlement that is organic and sprawling, yet suffused with vitality and sudden illumination. The architecture seems to grow rather than be built.',
    'The Light breaks through Chaos into moments of brilliant clarity. The settlement has no fixed form — it changes, adapts, and grows in unexpected directions.',
    'Here, rules are suggestions. The Light reveals the constant flux beneath, the endless rearrangement of pieces into new patterns. It is vibrant, exhausting, and dangerous.',
    'Murals appear overnight on blank walls, replaced by newer murals before the paint dries. The settlement remakes itself in daylight, loudly and without apology.',
    'Festivals erupt without planning, dissolve without conclusion. The Light here is generous — it shows everything, even the exhaustion of people who have forgotten how to be still.',
  ],
  chaos_darkness: [
    'The settlement is pure chaos given form through Darkness — structures are unstable, purposes shift like shadows, and the Darkness hides the consequences of disorder.',
    'Nothing is fixed here except the understanding that nothing will be fixed. The Darkness provides cover for the chaos to operate without judgment.',
    'The location is volatile and unpredictable. Safety means staying near what you know, because the Darkness and Chaos together make the next street a foreign country.',
    'Sounds carry strangely through the settlement — laughter from a direction that held only empty buildings an hour ago. The Darkness and the Chaos conspire to make maps meaningless.',
    'Residents navigate by instinct and relationship rather than landmark. Streets rearrange themselves not literally but functionally — what a passage connects today it may not connect tomorrow.',
  ],
};

// ─── Sphere Location Prose ───────────────────────────────────────────────────
// How each Creation Sphere\'s dominant influence manifests at a location.

export const SPHERE_LOCATION_PROSE: Record<string, string[]> = {
  force: [
    'You sense the mark of Force here — impact and collision written into shattered stone, violence made architecture. The land itself remembers every blow.',
    'Your awareness meets a wall of pressure. Scars of impact and explosion radiate outward, and you feel the terrible clarity that follows when things break beyond mending.',
    'You feel the tension before you see it — a settlement wound tight as a drawn bowstring. Every surface bears the memory of collision, dents and cracks that speak of blows absorbed and answered.',
    'A tremor of aggression runs through your perception. The air here is charged with the promise of impact, and the people move with the coiled readiness of those who expect the next blow at any moment.',
  ],
  matter: [
    'You feel the weight of the earth here pressing upward — stone more solid, mineral wealth dense beneath your awareness. The ground itself demands acknowledgement.',
    'Your senses meet resistance. The settlement is built deep into bedrock, walls impossibly thick, and the earth yields its riches only to those who earn them.',
    'Everything you touch with your awareness has substance. The buildings press into the ground with the authority of permanence, and the mortals walk heavy-footed, shaped by a life of stone and ore.',
    'Rich mineral veins pulse beneath your perception, surfacing in glittering seams along cliff faces. The settlement exists because the earth offered something worth digging for, and the people have not yet exhausted its patience.',
  ],
  energy: [
    'Your awareness thrums the moment it reaches this place — patterns of activity, brightness, and ceaseless motion. Even the quiet moments feel to you like a held breath before ignition.',
    'You sense cycles and rhythms pulsing through the settlement like a heartbeat. Exhaustion and renewal chase each other in visible waves. Nothing here holds still long enough to study.',
    'You feel heat radiating upward in faint shimmers. Fires catch easily here, tempers run hot, and your awareness tells you this settlement burns through resources and patience at equal speed.',
    'The air crackles against your perception — static building on metal surfaces, sparks leaping between iron fittings. You sense a hum just below mortal hearing that sets the whole place vibrating.',
  ],
  life: [
    'You sense Life pressing in from every direction — growth visible in the slow conquest of stone by vine and moss. The boundary between tended and wild has blurred beyond recovery.',
    'Your awareness cannot separate the settlement from the ecosystem that threads through it. Life flows through walls and foundations alike, and death feeds new growth in cycles you can feel turning.',
    'Green things push through every crack, and you feel the insistence behind them — a force that treats masonry as temporary inconvenience. The buildings are not abandoned but colonized, repurposed by root and tendril.',
    'Birth and rot arrive in the same breath of your awareness. Mushrooms crown fallen timbers, songbirds nest in skulls, and the smell of blossom and compost reaches you as a single, complicated truth.',
  ],
  mind: [
    'You sense patterns of thought made manifest — libraries, schools, spaces where contemplation has left an impression on the very stone. The architecture reflects a mind that values order in knowledge.',
    'Your awareness meets structured intention. The settlement is built around centres of learning and memory, and every wall carries the residue of ideas debated and preserved.',
    'Inscriptions cover the walls — equations, theorems, fragments of argument carved into doorframes. You sense that knowledge here is not hoarded but displayed, as if thinking were a public act.',
    'The silence here is not emptiness but concentration, and you feel it pressing against your awareness like a held thought. The mortals speak in measured phrases, their pauses carrying as much weight as their words.',
  ],
  spirit: [
    'You sense the boundary thinning here — the settlement reaches toward something beyond the physical, its architecture oriented skyward in imitation of realms your awareness knows well.',
    'Your perception slides between planes. The location is thin, the veil permeable, and the settlement\'s builders have acknowledged realities that most mortals only suspect.',
    'You feel the pull of candle flames burning in windows at all hours, tended by those who believe the light anchors something they cannot see. The settlement exists in two planes — the physical merely the visible half.',
    'A faint resonance reaches your awareness, as if a bell struck long ago is still fading through the fabric of the world. The mortals here speak of what they feel more than what they see, and you sense they are closer to the truth for it.',
  ],
  time: [
    'You sense layers here — construction upon construction, the ghosts of older settlements visible beneath the present one. The past is not buried but merely standing behind the now.',
    'Your awareness flickers between temporal states. Echoes of older cities and prophecies of future ones exist simultaneously, all legible in how this place is endlessly built and rebuilt.',
    'You feel time behaving strangely here — seasons arriving late, days stretching, nights compressing. The mortals measure time obsessively with clocks and sundials, but none of them agree, and you understand why.',
    'Old and new sit side by side without transition, and your awareness cannot find the seam. A wall of mortared brick meets rough-hewn stone from a century earlier, joined so tightly that the join seems intentional.',
  ],
  entropy: [
    'You sense dissolution working patiently through every structure. Decay is not an intruder here but a resident, and the slow unravelling of all things is the only certainty your awareness can find.',
    'Your perception meets a settlement crumbling with steady grace. Nothing is permanent, and the entropy that claims each wall and beam does so with an inevitability that feels almost gentle.',
    'Rust blooms on every iron surface like an orange flower beneath your gaze. Wood softens, stone powders, and you sense that the mortals here build with the expectation of loss rather than against it.',
    'You feel no resistance to dissolution here. Roofs sag, foundations shift, and the inhabitants patch what they can with the calm resignation of people who understand that mending is always temporary.',
  ],
  chaos: [
    'Your awareness reels the moment it touches this place. Nothing stays where it was — streets shift, buildings lean at improbable angles, and the mortals have stopped trying to impose order on a settlement that refuses it.',
    'You sense restless, unpredictable energy surging through every corner. Markets erupt and vanish overnight, alliances shift with the wind, and the only constant your awareness can fix on is constant change.',
    'You feel disorder here not as failure but as philosophy. The mortals have learned to thrive in turbulence, reading opportunity in confusion the way farmers read weather.',
    'Wild magic saturates the air against your perception — doors open onto different rooms each morning, and the townspeople navigate by instinct rather than habit. You sense that even the land has forgotten its own layout.',
  ],
  order: [
    'You sense a grid beneath everything — each structure in its place, each schedule kept, each regulation observed. The settlement runs with mechanical precision, and your awareness detects how deviation draws sharp attention.',
    'Perfect symmetry governs the layout beneath your gaze — streets at right angles, buildings of uniform height, gardens trimmed to geometric exactness. The order is beautiful and you sense it is slightly feared.',
    'You feel law woven into the fabric of daily life here, not merely enforced but assumed. Even the market stalls follow an ancient protocol that no mortal questions, and your awareness finds no thread out of place.',
    'The settlement operates like a single organism beneath your perception. Each person knows their role, each structure serves its purpose, and the whole hums with the quiet efficiency of a mechanism that has never needed repair.',
  ],
  light: [
    'You sense Light lingering here longer than it should — dawn arriving early, dusk arriving late. Even on moonless nights a faint luminance rises from the earth, and your awareness drinks it in.',
    'Your perception meets warmth. The settlement glows from within — kindness is currency, honesty is reflex, and you sense that strangers are greeted with a trust that borders on recklessness.',
    'You feel truth pressing outward from every surface. Lies wither on the tongue here, shadows refuse to shelter what they contain, and your awareness tells you that every secret in this place eventually finds its way into the open.',
    'Radiance suffuses the architecture beneath your gaze — pale stone that catches and holds sunlight, windows that flood every room with clarity. You sense no dark corners, no places where things might hide.',
  ],
  darkness: [
    'Shadow clings to your awareness the moment it reaches this place. Even at midday the light feels muted, filtered through something that turns warmth to coolness and brightness to grey.',
    'You sense secrets layered thick as sediment. Everyone here carries them, everyone trades in them, and the settlement thrives on what remains unspoken — your awareness can feel the weight of all that is deliberately unseen.',
    'The darkness here is not hostile, and you sense the distinction. It shelters those who need sheltering, obscures what should not be seen, and offers a velvet silence that strikes you as more honest than light.',
    'Night is the natural state, and your awareness adjusts. The inhabitants see clearly in dimness, speak softly, and understand that some truths are better discovered by touch than by sight — a wisdom you find yourself respecting.',
  ],
};

// ─── Subtype Establishing Prose ──────────────────────────────────────────────
// Location type establishing prose, can include {name} placeholder.

/**
 * 2026-12-17 (Spliid: "Just cut it, the dictionary line until further notice"): a place's
 * prose no longer opens on what its kind of place is ("The shrine marks a location made
 * holy…"). True brings the line back.
 */
export const PLACE_PROSE_OPENS_ON_KIND = false;

export const SUBTYPE_ESTABLISHING_PROSE: Record<string, string[]> = {
  hamlet: [
    '{name} is barely a place — a handful of structures that claim the land more through habit than permanence. It exists because leaving is harder than staying.',
    'A scatter of buildings around a well or crossing, {name} is the sort of place travelers barely notice they\'ve passed through.',
    'Smoke rises from three or four chimneys at {name}, and on clear days that is enough to mark it on the horizon. The people here know each other\'s silences better than their words.',
    'The hamlet of {name} clings to the land like lichen — slowly, stubbornly, without ambition beyond the next season. Its history is counted in harvests, not years.',
  ],
  town: [
    '{name} has accumulated enough structure to claim a market and a watch, though its stone looks perpetually temporary, as if it might scatter back to component parts without notice.',
    'The town sprawls in practical grids and circles, buildings close-packed in the way of places where safety is found in proximity rather than walls.',
    '{name} is large enough to have strangers and small enough to notice them. The market draws people in; the walls suggest they should think twice about when they leave.',
    'At {name}, the buildings lean toward each other across narrow streets like conspirators. There is a rhythm here — market days, watch bells, the particular silence that falls after dark.',
  ],
  city: [
    '{name} is a sprawl of districts and hierarchies, walls that claim more than they contain, and the kind of chaos that comes from many people making their own decisions simultaneously.',
    'The city is so complex it seems to operate despite rather than because of the people within it. Scale makes individuals irrelevant and paradoxically gives them freedom.',
    'Layers of construction at {name} sit one atop another like geological strata — each era leaving its mark in stone and the grudges of displaced residents.',
    '{name} breathes with the heat of ten thousand cooking fires and the noise of a hundred competing interests. The city does not sleep so much as rotate which parts of it are dreaming.',
  ],
  capital: [
    '{name} is the location where the weight of political will becomes visible in stone and ceremony. It is built to last, to impress, and to remind everyone of its own importance.',
    'The capital dominates its region not just through strength but through the symbolic weight of all the nation has been and claims to be.',
    'At {name}, every avenue is a statement and every monument a argument. The capital is a city that has been told it matters so often it has come to believe it.',
    'The grandeur of {name} sits uneasily on a foundation of taxed labor and requisitioned stone. Capitals are built by the hands of people who will never walk their finest halls.',
  ],
  camp: [
    '{name} is temporary by design — structures that can be struck and rebuilt elsewhere, organized for rapid movement and reorganization.',
    'The camp is sparse and functional, lacking the permanence of even the humblest village. It exists only for the duration of necessity.',
    'At {name}, nothing is nailed down that wasn\'t meant to be carried. The fires burn hot and brief, the tents face the wind like a question asked and not yet answered.',
    'The ground at {name} is churned by boots and hooves into a map of purpose — supply lines, patrol routes, the worn paths between command tents.',
  ],
  farmland: [
    '{name} is primarily productive — fields dominate, structures are secondary. This is a location that defines itself through what it grows.',
    'The land here is organized for yield, with buildings placed to minimize interference with cultivation. The rhythm is set by seasons rather than schedules.',
    'At {name}, the earth is the architecture. Furrow rows extend to the horizon, punctuated by scarecrows that watch the fields with more patience than any living guard.',
    'The farmland at {name} feeds people it will never meet. The laborers here measure wealth in soil depth and rainfall, currencies more honest than gold.',
  ],
  castle: [
    '{name} is domination made stone — a fortress designed to project power down on the lands around it, imposing hierarchy visible in its vertical arrangement.',
    'The castle rises to claim the highest point and the right to watch all approaches. Its walls speak of violence and the determination to maintain control.',
    'The walls of {name} are thick enough to absorb screams and old enough to have absorbed many. The castle is a machine for converting fear into obedience.',
    '{name} stands as the kind of place that makes you understand why people invented siege weapons — the arrogance of its permanence invites challenge.',
  ],
  fort: [
    '{name} is built for conflict — walls first, comfort much later. Every design choice serves the singular purpose of making the location defensible.',
    'The fort is built to survive siege, made compact and angular for maximum defensive advantage. Its architecture is aggressive in its anticipation of attack.',
    'At {name}, the garrison sleeps in shifts and the walls are worn smooth by the hands of sentries. The fort\'s entire vocabulary consists of a single word: hold.',
    '{name} has the grim utility of a clenched fist. There is nothing here that doesn\'t serve the purpose of making attack expensive.',
  ],
  tower: [
    '{name} rises in vertical challenge to the sky, its height suggesting significance or desperation or both. A location defines itself by vertical reach.',
    'The tower claims space not through area but through height, making it visible from great distances. What purpose it served, it served primarily through presence.',
    'From the base of {name}, the stairs spiral upward into a dimness that smells of stone dust and ambition. Whoever built it wanted to see further than ground-dwellers.',
    '{name} is a finger pointed at the sky — an accusation, a prayer, or simply the insistence that something here mattered enough to build upward instead of outward.',
  ],
  shrine: [
    '{name} is small and focused, built around a single thing — a relic, a natural feature, a believed-in power. The space is designed for contemplation rather than trade.',
    'The shrine marks a location made holy or significant through belief and repetition of visits. Its smallness paradoxically makes it sacred.',
    'At {name}, the offerings accumulate in layers — coins, cloth strips, carved tokens. Each one represents a prayer the shrine cannot answer but faithfully collects.',
    'The shrine of {name} is the kind of place where even skeptics lower their voices. Something in the arrangement of stone and silence demands it.',
  ],
  temple: [
    '{name} is built to impress — a structure that dedicates significant resources to housing divine presence (or its claimed opposite). Scale and beauty are the primary arguments.',
    'The temple is community made visible in architecture — the structure demonstrates collective commitment to something beyond immediate survival.',
    'At {name}, the incense-thickened air carries prayers upward into vaulted ceilings designed to make the faithful feel small. The architecture is the first sermon.',
    'The temple of {name} holds its secrets in the spaces between the public rituals — the locked rooms, the restricted archives, the whispered conversations between priests at dawn.',
  ],
  mining: [
    '{name} exists because the earth beneath contains something valuable enough to justify the violation. Buildings cluster around holes in the ground.',
    'The mining location is a scar in the landscape, dug deep and reorganized for extraction. Tailing heaps and worked-over earth are the defining features.',
    'At {name}, the ground has been opened like a wound and the people who live here are the ones keeping it from healing. Dust coats everything — lungs, dreams, the water.',
    '{name} smells of crushed rock and lamp oil. The miners descend before dawn and surface after dark, pale as the ore they carry.',
  ],
  ruins: [
    '{name} is evidence that this location was once claimed and then abandoned. The ruins sit like broken teeth, speaking of failure and time.',
    'The ruins are a monument to impermanence — structures that tried to last and found lasting impossible. The decay is the primary point.',
    'At {name}, walls end mid-sentence and doorways open onto sky. The ruins preserve the shape of intention while erasing its substance.',
    'The ruins of {name} are most eloquent at dusk, when the light falls at angles the builders once calculated for and the shadows remember rooms that no longer exist.',
  ],
  ruined_tower: [
    '{name} stands half-collapsed, still reaching upward in stubborn defiance despite structural failure. Its height is now primarily its vulnerability.',
    'The ruined tower is a statement in decline — it still asserts itself vertically even as it crumbles, a monument to ambition and entropy.',
    'Birds nest in the upper floors of {name} where wizards or watchers once kept vigil. The stairs end abruptly where the wall gave way, opening onto a view the builder never intended.',
    '{name} leans at an angle that suggests it has been falling for a very long time and intends to take its time about finishing.',
  ],
  ruined_city: [
    '{name} sprawls in vast broken patterns — whole districts now wilderness, streets where trees grow through stone, buildings tumbled into each other like bones.',
    'The ruined city is a labyrinth of what-was — streets still map old boundaries, the organization still speaks of planning now overruled by decay.',
    'At {name}, you can walk through a market square where weeds sell silence to the wind. The scale of the ruin makes the original ambition feel both impressive and absurd.',
    'The plazas of {name} are amphitheaters for birds now. Somewhere under the rubble, tile floors preserve mosaics that depicted a future this city never reached.',
  ],
  ruined_village: [
    '{name} is abandonment crystallized into architecture — a handful of structures collapsing back into their component landscape, claiming less space with each season.',
    'The ruined village is intimate in its decay — you can read the specific failures of specific places, understand why they were given up.',
    'At {name}, a child\'s toy sits in the ash of a hearth that last burned years ago. The village is small enough that each ruin was someone\'s particular home.',
    'Roof beams at {name} sag into rooms where rain has been the only visitor for seasons. The village is returning to the earth with the quiet dignity of the genuinely forgotten.',
  ],
  battleground: [
    '{name} is marked by violence — broken ground, the scattered remnants of conflict, and the specific aridity that comes from ground heavily bloodied.',
    'The battleground is a location that has been contested, claimed, and reclaimed. Its topography speaks of suffering rendered into physical form.',
    'At {name}, the earth is scored and compressed in ways that suggest many feet and heavy equipment. Rusted metal surfaces after rain, like the ground is trying to return what was forced into it.',
    'Nothing grows well at {name}. The soil has been poisoned by what soaked into it, and the grass that manages to return comes back pale and thin, as if afraid.',
  ],
  oasis: [
    '{name} is an interruption of plenty in desolate country — water that draws survivors, greenery that shouldn\'t exist, and the intense crowding that abundance paradoxically creates.',
    'The oasis is where scarcity ends temporarily and the crowd that gathers around that fact creates its own pressures and economies.',
    'At {name}, palm shade and clear water create a small world that denies the desert\'s authority. The relief is so profound it feels like a lie.',
    'The oasis of {name} is jealously guarded not because water is precious — everyone knows that — but because the memory of thirst makes sharing feel like self-destruction.',
  ],
  unexplored_poi: [
    '{name} is unmapped and unknown — a location that appears on no reliable charts, inhabited by guesses and rumors rather than knowledge.',
    'The unexplored place draws those who seek what cannot be found in known lands. Its significance exists primarily in possibility.',
    '{name} exists at the edge of reliable description. Those who claim to have been there disagree on fundamental details — the terrain, the sky, the direction home.',
    'The stories about {name} multiply in the telling. Some say it is empty; others say it is full of something that resists naming.',
  ],
  wilderness: [
    '{name} is unmarked by human intention — land that has been passed through but not claimed, made into a location only by temporary presence.',
    'The wilderness is indifferent to categorization. It exists prior to and beyond human naming.',
    '{name} has the quiet hostility of a place that does not require visitors. The land is sufficient unto itself, and the silence says so.',
    'At {name}, the only paths are those worn by creatures that were here before and will be here after. The wilderness tolerates passage but does not encourage it.',
  ],
  // ── Sphere-resonant wonder locations (THR-612) ──
  healing_spring: [
    'The water at {name} runs clear and a little too warm. People come here carrying wounds and leave lighter, though no one has ever found the source, and the ones who dig for it stop coming back.',
    '{name} is a spring that mends. A cut held under it closes by morning. The locals leave offerings they cannot afford and ask no questions, which is the only sensible way to treat a thing that gives without explaining itself.',
    'Steam drifts off the pool at {name} in the cold. The moss around it grows thick and green year-round. Sick animals find their way here on their own; that is how the place was first found.',
  ],
  master_forge: [
    'The forge at {name} has not gone cold in living memory. Metal worked here holds an edge longer than it should. Smiths travel a season\'s road to strike a single blade on its anvil, and count the trip cheap.',
    '{name} is a workshop the way a temple is a room. The heat off its hearth carries the smell of iron and something older. What comes out of it is a little too good, and everyone who owns such a piece guards where they got it.',
    'There is a mark that appears on tools finished at {name} — faint, in the grain of the metal, put there by nothing anyone can name. Buyers pay double for it. Sellers do not explain it.',
  ],
  living_archive: [
    'The shelves at {name} rearrange themselves. Leave a book in the wrong place and it is filed correctly by the time you turn around. The keepers, if there are keepers, are never seen doing the work.',
    '{name} holds more than it should be able to. Rooms open off rooms that were not there the day before. Scholars who stay too long start finding books addressed to them, in their own hand, that they do not remember writing.',
    'Dust does not gather at {name}. The records here keep themselves — corrected, cross-referenced, and complete, including entries about events that have not happened yet.',
  ],
  fey_crossing: [
    'The air at {name} tastes of a season that isn\'t the one outside. Paths here lead somewhere and then somewhere else. Travelers who cut through come out a day older, or a year, and cannot agree on which.',
    '{name} is a place the world forgot to finish closing. Light bends wrong at its edges. The locals mark the boundary with stones and do not step past them after dark, and they are right not to.',
    'At {name} the veil between here and elsewhere wore through. Things cross both ways. What comes in from the other side is beautiful and does not belong, and knows it, and does not care.',
  ],
  sacrifice_site: [
    'The ground at {name} is dark in a way rain does not wash out. Old stone, older stains. Power pools here for anyone willing to pay its price, and the price is always the same.',
    '{name} was built to feed something. The altar still stands. The grooves cut into it still run downhill to a channel, and the channel still remembers what it was for.',
    'Nothing grows within a stone\'s throw of {name}. The silence has weight. Whatever was bargained for here was granted, and the debt was never fully settled.',
  ],
  convergence: [
    '{name} is where power gathers on its own, the way water finds the low ground. What accumulates here draws those who want it, and they rarely arrive peacefully.',
    'The lines of force in the land all bend toward {name}. Standing at its center, the air feels thick, expectant. Every faction within reach has a claim, and none of them will say so out loud.',
    'At {name} something has pooled that was meant to stay dispersed. It hums under the feet. It has started fights that outlived the people who began them, and it will start more.',
  ],
  time_scar: [
    'Time does not run true at {name}. A candle burns down in an afternoon or a week. Old men remember the place from a childhood that could not have fit inside their years.',
    '{name} is a wound in the hours. Echoes bleed through it — footsteps with no walker, a bell for a tower that fell long ago. The locals have learned not to answer them.',
    'Stand still at {name} and you may see the same moment twice, slightly changed. The land here caught on something and tore, and it has been snagging on the same instant ever since.',
  ],
  standing_stones: [
    'The stones at {name} were set by hands no one remembers, in a pattern no one has explained. They lean the way old teeth lean. On certain nights they hum, low enough to feel more than hear.',
    '{name} is a ring of raised stone older than the oldest name for the land. Frost never quite settles on them. People come to ask questions of the stones, and sometimes leave believing they were answered.',
    'No two accounts of {name} agree on how many stones there are. They have stood through every collapse the region has suffered and outlasted every hand that tried to move them.',
  ],
  shadow_hollow: [
    '{name} is where magic went wrong and stayed wrong. The light falls short here, as if the air were thicker than it looks. Nothing that crawls out of the hollow is quite what it was when it went in.',
    'The hollow at {name} swallows sound. Torches gutter at its lip for no wind. Whatever spell broke here left a hole, and the hole has been widening, patiently, ever since.',
    'At {name} the dark has body. It pools in the low ground and does not lift at dawn. The animals go around it. The people who did not learn to went the way of the light.',
  ],
  ley_nexus: [
    '{name} is where the deep currents surface. The hair stands on your arms within a hundred paces. Mages feel it like a struck bell; those without the sight only feel uneasy and do not know why.',
    'Raw power runs close to the ground at {name}. Metal sings faintly here. Iron left overnight comes back magnetized, or warm, or subtly changed in ways that take a while to notice.',
    'The land\'s hidden veins cross at {name} and the crossing shows — in the way flame leans toward it, in the way a compass gives up. Those who can draw on it call it a gift. The land seems to consider it a leak.',
  ],
  // ── Wilderness interest locations (THR-612) ──
  cavern: [
    'The mouth of {name} breathes — cool air out in the heat, warmer air in the cold. It runs back further than anyone has bothered to map. What torchlight reaches is worn smooth by water and time.',
    '{name} goes down into the dark by stages. Every passage forks. Careful people mark their way and still come out somewhere they did not expect, or do not come out.',
    'Water drips somewhere deep in {name}, steady as a clock. The stone holds old handprints and older bones. People shelter in the first chamber and leave the rest alone, which is wisdom.',
  ],
  grove: [
    'The trees at {name} stand older and thicker than the wood around them, in a ring too neat to be accident. It is quiet under them in a way that feels watched. People lower their voices without deciding to.',
    '{name} was sacred to someone once, and the trees have kept the shape of that devotion. Nothing rots on its floor. Cut a branch here and the whole grove seems to take note.',
    'At the heart of {name} stands a tree that was old when the oldest names were young. The light comes green and slow. Those who sleep beneath it wake with dreams they did not ask for.',
  ],
  hot_spring: [
    'The pools at {name} steam year-round, fed from somewhere hot and deep. The water smells faintly of the underworld and soothes an aching back all the same. Travelers detour for it and pay the toll gladly.',
    '{name} bubbles up warm from cracked stone, ringed with pale mineral crust. Animals gather at its edges in the frost. The heat comes from below, from a fire the land keeps and does not share.',
    'Bathers at {name} come out red and loose-limbed and a little dazed. The spring gives up its warmth freely. What it takes, if it takes anything, is too slow to notice.',
  ],
  shipwreck: [
    'The hull at {name} lies where the sea spat it out, ribs to the sky, going grey. Gulls nest in it. The tide picks through the wreck twice a day and leaves what it does not want.',
    '{name} was a ship once, and a good one, before the water had its say. Its cargo is long scattered, but people still comb the sand around it, and now and then the sand gives something back.',
    'Salt has eaten most of {name} down to the frame. What names it carried are gone off the boards. Beachcombers work it at low tide and do not linger, because the wreck creaks like it remembers sinking.',
  ],
  ancient_road: [
    '{name} is a road from before — laid stone straight through country that has forgotten roads, going from nowhere anyone knows to nowhere anyone can reach. It is still the fastest way across, for those who trust it.',
    'The paving at {name} outlasted the empire that laid it. Grass grows in the joints. It runs level and true where the newer tracks wander, a promise kept by a hand long dead.',
    '{name} was built to carry armies and still could. Milestones stand at intervals, worn blank. Where the old road goes, the land is easier; where it stops, it stops for a reason nobody remembers.',
  ],
  monument: [
    '{name} was raised to keep a name that the raising outlived. The stone leans, the carving has softened to suggestion, and no one now can say whose grave it marks. Travelers leave a small stone at its base out of habit older than the reason.',
    'The mound at {name} holds someone the land thought worth remembering. Grass covers it now, neat as a made bed. People do not dig here. The few who tried are a cautionary story told at the right kind of fire.',
    '{name} is a marker for the dead, or for something the living wanted watched. It has stood through every season the region can throw at it. Birds will not perch on it, and the locals have stopped finding that strange.',
  ],
  // ── Natural anomalies / economy locations (THR-612) ──
  gem_deposit: [
    'The rock at {name} glints where it\'s broken — hard bright color threaded through dull stone. Word of it draws prospectors and, close behind them, the men who tax prospectors.',
    '{name} holds stones worth more than the ground they sit in. The seam runs shallow enough to work and rich enough to kill over, which it has, more than once.',
    'Someone chipped color out of the cliff at {name} and did not clean up after themselves. The glitter in the tailings is enough to keep a steady traffic of hopeful, hungry people coming.',
  ],
  golden_grove: [
    'The trees at {name} weep a slow amber sap that hardens gold in the sun. It is worth carrying and hard to gather, and the grove yields it grudgingly, a bead at a time.',
    '{name} is a stand of trees that bleed treasure. The sap catches the light like honey and sells like silver. The trees are few, they do not spread, and everyone who works them knows it.',
    'Cut bark at {name} and it runs gold — sticky, fragrant, precious. The grove has been tapped for generations and gives no sign of tiring, which is either luck or something watching over it.',
  ],
  crystal_cavern: [
    'The walls of {name} are grown through with crystal that rings when struck, each vein a different note. Mages prize the shards. Getting them out without shattering the tone is the trick, and few have the patience.',
    '{name} is lit by its own stone — pale crystal that holds a glow after the torches leave. The formations resonate with a struck note and hold it far too long. Harvesters work in silence, so as not to wake the whole cavern at once.',
    'Deep in {name} the crystal grows in sheets and spears, cold and faintly humming. It is a reagent worth the descent. The cavern seems to grow it back, slowly, in patterns that were not there before.',
  ],
  ancient_vault: [
    '{name} is a door in the rock that was sealed on purpose, by people who had reason. The seal has held through the fall of everything that made it. What is behind it is either a fortune or a warning, and possibly both.',
    'The vault at {name} was built to outlast its owners and did. Its mechanisms are still set, still waiting. Those who force it find wealth from before the collapse — and the traps the wealthy of that age thought worth the expense.',
    '{name} sits sealed and patient in the ruin, a strongbox the size of a hall. The lock is a puzzle in a dead language. More than one clever crew has gone in after it and not come back to explain what they found.',
  ],
  sunken_treasury: [
    'The water at {name} is dark and deeper than it looks, and somewhere under it lies the wealth of a drowned people. Divers go down on a held breath and come up with a little, or not at all.',
    '{name} swallowed a fortune when it swallowed the town. On still days you can see shapes below — walls, a roof, the glint of something that was gold. The lake keeps most of it and gives up the rest one careless coin at a time.',
    'Something rich sank at {name} and the water closed over it. The locals fish the shallows and speak of the deep part in low voices. What the flood took, it has not been in a hurry to return.',
  ],
  herb_garden: [
    '{name} grows the plants that healers cross countries for — wild, untended, thick in a way that looks almost deliberate. Those who know the leaves come quietly and take only what they need, because the ones who stripped it bare found it did not grow back the same.',
    'The ground at {name} favors the useful weeds: fever-root, bloodstem, the pale flower that dulls pain. No one planted them. They simply thrive here, and the wise treat that as a courtesy worth returning.',
    '{name} is a physician\'s larder gone wild. The air smells green and sharp with medicine. Herb-women work it by an old etiquette — a cutting for a cutting, nothing greedy — and the garden keeps giving.',
  ],
  fossil_bed: [
    'The stone at {name} is full of bones that were old before there were men to find them. Some still hold a faint charge, a warmth, a wrongness. Diggers sell them to mages and do not ask what they\'re for.',
    '{name} lays the deep past bare — great ribs and jaws locked in rock, too big for anything living now. The oldest of them hum faintly to those with the sight. The land here dreams of what it used to carry.',
    'Wind and time have peeled {name} back to a graveyard of monsters. The bones come out of the shale whole, and a few of them are not entirely dead in the way bones should be.',
  ],
  iron_seep: [
    '{name} bleeds metal — a rust-red seep where the ground gives up iron without the trouble of a mine. It is not pure and it is not much, but it is at the surface, and in the wrong season that makes it worth fighting for.',
    'The rock at {name} sweats ore. Red crust rings the seep, and the stream below it runs the color of old blood. Smiths in a hurry work it for what it is: iron for the taking, if you can hold the ground.',
    '{name} is a scab of raw metal on open stone. Strategic, everyone calls it, which is another way of saying men have died over less. The seep does not care who holds it and keeps bleeding either way.',
  ],
  pearl_shoal: [
    'The shallows at {name} hide beds of shell that hold pearls, and the divers who work them hold their breath a long time for the chance. The good ones grow rich. The unlucky ones stay down.',
    '{name} is a stretch of water that pays in pearls for anyone with the lungs to earn them. The beds lie just deep enough to be dangerous. Coastal folk work them in season and guard the location like a secret, badly.',
    'Under the calm at {name} the shell-beds spread thick, each one a maybe. Pearls come up small and perfect and worth a season\'s wage. The sea sets the price in held breath and does not haggle.',
  ],
  glowcap_hollow: [
    'The hollow at {name} glows faintly after dark, lit from below by fungus that shouldn\'t give light and does. Alchemists pay for the caps. Gathering them means going into the glow, and the glow does strange things to the sense of time.',
    '{name} is dim and damp and lit by mushrooms — pale blue, cold, growing thick on the rot. The caps are a reagent worth the descent. Those who breathe the spores too long come out humming and do not remember the tune.',
    'Down in {name} the light comes from the fungus, soft and greenish and wrong. It is beautiful in the way deep places sometimes are. Harvesters work it fast and leave faster, before the quiet starts to feel like company.',
  ],
  // ── Monster / danger locations (THR-612) ──
  nest: [
    '{name} is a hive grown to the size of a hall — chambers of chewed earth and spittle, humming with whatever built it. The land around it is stripped bare and picked clean. Nothing sensible walks in willingly.',
    'Something bred at {name} and kept breeding. The nest sprawls now, layered and reeking, alive with movement in its depths. Herders lose stock to it and the count goes up each season.',
    'The creatures that made {name} did not make it small. It rises in ridges and tunnels, warm to the touch, loud with a sound between a purr and a swarm. Whatever rules it has not been seen, only the work of its children.',
  ],
  haunted_ground: [
    '{name} does not rest. The dead here are restless, and they make it known — cold that finds the bone, a weeping with no mouth, footsteps that stop when you stop. People cross it by day and never by choice at night.',
    'Something died badly at {name}, or a great many things did, and none of them left. The air holds a grief that is not yours. Livestock will not graze it. The grass grows tall and grey and no one cuts it.',
    'At {name} the veil to the other side hangs thin and torn. Shapes move at the edge of the eye. The locals leave the ground to its tenants and warn strangers off, and the strangers who don\'t listen tend to stop being strangers and start being stories.',
  ],
  corruption_zone: [
    '{name} is spreading, and what it spreads is wrongness. The plants grow in shapes that hurt to look at; the water runs a color with no name. Each season the dead ring around it widens by another few paces.',
    'Something rotted at {name} that was not meant to rot, and the rot has ambition. It creeps outward, patient and sure. Animals that stray in come out changed, if they come out. The locals burn the edge back and lose ground anyway.',
    'The land at {name} has soured to the root. Blight has body here — a haze, a smell, a wrongness in the shapes things take. It is still small enough to fence and too stubborn to stop, and everyone downwind knows which way it grows.',
  ],
  // ── Lairs (THR-612) ──
  lair: [
    '{name} is a den, and something has claimed it. Bones ring the entrance, cracked for their marrow. The reek carries on the wind. Whatever lives here has learned the country hunts it, and hunts back.',
    'Something dangerous keeps {name}, and keeps it well. The approach is littered with the remains of the last things to misjudge it. The locals know the location the way they know a bad stretch of road — by who failed to come back from it.',
    '{name} is the home of a predator that outgrew the wild. The ground is packed hard by its passing, strewn with what it did not finish. It hunts a wide circle and returns here to sleep, which is the only time it can be found.',
  ],
  cleared_lair: [
    '{name} was a den once, and something worse lived in it, until a company with steel and grudge went in and did not stop until it was quiet. The bones at the mouth are old now. The reek has faded to memory.',
    'The thing that held {name} is dead. A faction saw to it, and left their mark on the entrance so the country would know who to thank. The den stands empty, aired out, waiting — dens rarely stay empty for long.',
    '{name} was cleared at cost. You can read the fight in the scoring on the stone, the rusted arrowheads, the single grave dug apart from the rest. For now the location is safe. For now.',
  ],
  // ── Ruins layer (THR-612) ──
  elder_ruin: [
    '{name} is older than ruin — a work of the deep past that the world has half-swallowed and never fully digested. Its stones fit without mortar. Those who delve it come back rich, or changed, or not at all.',
    'The ruin at {name} was raised by hands that knew things since forgotten, and it remembers them still. The dark inside is patient. What waits down there was left on purpose, and it has had a very long time to wait.',
    '{name} predates the names for the country around it. The delvers who work it speak of chambers that go too deep and doors that were locked from the inside. It gives up its secrets grudgingly, one crew at a time, and keeps some for itself.',
  ],
  place_of_power: [
    '{name} was a ruin once and is now a wellspring — a place where power rises from the deep work beneath it, steady and cold and free to anyone who can hold the ground. Gods notice such places. So do their rivals.',
    'Something was woken at {name}, or unsealed, and now the old ruin pours out a stream that does not run dry. Essence pools here for the taking. Holding it is the hard part, and the part that draws the wrong kind of attention.',
    '{name} hums with a power that used to sleep. The ruin\'s deep machinery turns again, feeding a source that renews itself faster than it can be spent. It is a prize worth a war, and in time it usually becomes one.',
  ],
};

// ─── Faction Control Prose ───────────────────────────────────────────────────
// Generic templates for how a faction controls or shapes a location.

export const FACTION_CONTROL_PROSE: string[] = [
  '{faction} has pressed its mark into the location through repeated assertion of control — governors imposed, structures rebuilt in their image, economy organized to their benefit.',
  'The location bears {faction}\'s fingerprints not through single dramatic action but through years of accumulated adjustment and minor coercions.',
  '{faction} holds the location through force carefully applied in just sufficient amounts — the threat of greater violence keeping actual violence minimal.',
  'The location exists in {faction}\'s shadow, organized around the assumption that {faction}\'s authority is both inevitable and subject to change at arbitrary moment.',
  '{faction}\'s control is visible in the way resources move through the location — what stays, what flows elsewhere, what never arrives at all.',
  'The location is {faction}\'s now, the previous authority erased or sublimated into the new order, existing only as memory and resentment.',
  '{faction}\'s banners hang from the gateposts — not for celebration, but as a reminder. The location pays its taxes on time and keeps its complaints behind closed doors.',
  'The locals have adopted {faction}\'s customs with the surface compliance of people who know the difference between obedience and loyalty.',
  '{faction} does not garrison the location so much as inhabit it — their agents walk the markets, drink in the taverns, and listen with the patience of people who are paid to remember.',
  'Old symbols have been chiseled off the public buildings and replaced with {faction}\'s sigil. The stonework shows the scars where the old names were.',
  '{faction}\'s presence here is felt in what is absent — the missing traders, the closed guild hall, the silence where a bell tower used to ring.',
  'The location functions under {faction}\'s authority the way a river functions under a dam — efficiently, productively, and with the constant implicit threat of what happens if the structure breaks.',
];

// ─── Archetype Prose ─────────────────────────────────────────────────────────
// Core character description by archetype, can include {name} placeholder.

export const ARCHETYPE_PROSE: Record<string, string[]> = {
  tragic_hero: [
    '{name} carries the weight of fallen grandeur — a figure built for something larger than what they face, now diminished by time or choice into smaller suffering.',
    '{name} is defined by what they were and what they\'ve become — the distance between is their tragedy.',
  ],
  trickster: [
    '{name} operates in the gaps between rules, making their living in the contradiction between what\'s claimed and what\'s true.',
    '{name} is a master of useful lies and selective truths — whether it\'s wisdom or mere survival is the question hanging around them.',
  ],
  coming_of_age: [
    '{name} carries the awkwardness of being between states — not yet formed, but old enough to suspect they\'re forming into something they didn\'t choose.',
    '{name} is learning that the world is less fair than advertised and more complicated than the stories suggested.',
  ],
  brooding_warrior: [
    '{name} exists in a state of coiled violence — muscles tight with the knowledge of their own capacity to cause harm, burdened by the history of times they\'ve used it.',
    '{name} speaks in short sentences and long silences, as if words might trigger something they\'ve worked hard to keep restrained.',
  ],
  fallen_noble: [
    '{name} carries the specific resentment of someone dispossessed — the knowledge of higher stations lost cuts deeper than the knowledge of stations never held.',
    '{name} bears the contradictory marks of privilege and circumstance — refined in manner but rough in necessity.',
  ],
  true_believer: [
    '{name} possesses the certainty of absolute conviction — the kind that makes compromise appear as betrayal and doubt a kind of blasphemy.',
    '{name} is organized around a single principle, the way a blade is organized around its edge.',
  ],
  schemer: [
    '{name} thinks three moves ahead while appearing to think only of the immediate. Their patience is a weapon as real as any blade.',
    '{name} operates in layers — what they show is only the surface, calculated to guide attention away from deeper designs.',
  ],
  wanderer: [
    '{name} has been on the road long enough that staying still feels like injury. The landscape is more familiar than any fixed location.',
    '{name} travels for reasons they may or may not share — the motion itself is the point, whether it\'s running toward or away.',
  ],
  monster: [
    '{name} carries the specific isolation of being fundamentally other — shaped by circumstance or birth into something that refuses easy categories.',
    '{name} is both more and less than human — the excess and the deficit make them dangerous in opposite directions.',
  ],
  folk_hero: [
    '{name} is known to common people in the way heroes become legend — the specific details are less important than what they represent to those who tell the stories.',
    '{name} carries the burden of being larger than their actual self, existing partly in the imaginations of those who believe in them.',
  ],
  reluctant_king: [
    '{name} holds power as if it\'s a burden carried until they can hand it to someone more willing — but such someone never arrives.',
    '{name} is burdened by authority they didn\'t seek and can\'t quite refuse, leading with reluctance mistaken for wisdom.',
  ],
  oathkeeper: [
    '{name} is bound by words spoken and commitments made — the oath defines them more completely than any personal ambition could.',
    '{name} will pursue their given word into ruin rather than abandon it, making them both reliable and potentially tragic.',
  ],
  poisoned_court: [
    '{name} navigates intrigue as naturally as breathing — they know that every word is a move in a game that never ends.',
    '{name} is shaped by layers of deception and counter-deception, so practiced in lies that truth becomes merely another tool.',
  ],
  doomed_innocent: [
    '{name} is innocence colliding with reality, and the collision is not resolved — they remain innocent even as circumstances prove innocence is no defense.',
    '{name} suffers from their own goodness, and there\'s something tragic in their refusal to become hardened by it.',
  ],
  old_power: [
    '{name} carries the weight of long years — power accumulated through survival, wisdom, and the specific authority that comes from being older than the problems facing younger people.',
    '{name} speaks with the certainty of someone who has seen cycles repeat and knows the current moment to be temporary.',
  ],
  kingmaker: [
    '{name} shapes thrones and the people who sit in them, preferring power that doesn\'t require sitting still and bearing crown-weight.',
    '{name} is the voice that whispers in ears that wear crowns, and the distance gives them freedom those crowned ones don\'t possess.',
  ],
  seeker: [
    '{name} is driven by the search for something — knowledge, redemption, answer, or even the search itself. The destination is less important than the motion toward it.',
    '{name} questions everything and trusts only what they can verify themselves, making them both reliable and perpetually unsatisfied.',
  ],
  maker: [
    '{name} is defined by what they create — objects, art, organization, or even meaning. Creation is the expression of their authority over circumstance.',
    '{name} sees the world as material to be shaped, imposing intention and form on the raw stuff of reality.',
  ],
  noble_savage: [
    '{name} exists between civilization and wilderness, belonging fully to neither and drawing strength from both. They are neither noble nor savage, but both.',
    '{name} carries the knowledge of two worlds and the belonging that comes from being at home in either, which is almost like being at home in neither.',
  ],
};

// ─── Disposition Prose ───────────────────────────────────────────────────────
// CRITICAL: Cooperation strategies use HYPHENS, not underscores.

export const DISPOSITION_PROSE: Record<string, string[]> = {
  'tit-for-tat': [
    '{name} operates on clear reciprocity — what they receive, they return in kind. Kindness breeds cooperation, and betrayal breeds immediate retaliation.',
    '{name}\'s strategy is readable and fair: they trust until trust is broken, then match the breaking with precision.',
  ],
  grudger: [
    '{name} is slow to anger but impossible to forget — a single betrayal places someone permanently in the category of the untrustworthy.',
    '{name} operates on long memory. They cooperate with those who have proven reliability and exclude those who have not, permanently.',
  ],
  pavlov: [
    '{name} adapts based on whether previous interactions were rewarding or painful. They are flexible but reactive, shifting strategy based on what feels good in the moment.',
    '{name}\'s cooperation follows the pleasure principle — they\'ll work with those whose presence brings positive outcomes, flee those who bring pain.',
  ],
  'always-cooperate': [
    '{name} is fundamentally trusting, extending benefit of doubt and cooperation even when it might not be reciprocated. They believe good behavior breeds good outcomes.',
    '{name}\'s optimism is almost a form of naïveté, but it creates a kind of grace that more cynical people find difficult to exploit without feeling guilty.',
  ],
  'always-defect': [
    '{name} assumes defection in others and preempts it with their own. Trust is foreign to them — they expect betrayal and act accordingly.',
    '{name} operates on the principle that everyone is looking for advantage, so they take it first. Cooperation is impossible because cooperation would be vulnerability.',
  ],
};

// ─── Population Prose Templates ──────────────────────────────────────────────
// Describe notable inhabitants. Can use {agent} and {archetype} placeholders.

export const POPULATION_PROSE_TEMPLATES: string[] = [
  '{agent} is known to frequent the location regularly, their presence marking the place as significant in ways both visible and hidden.',
  'The people speak of {agent} with the mixture of respect and wariness reserved for those who are both necessary and dangerous.',
  '{agent} is {archetype} in the way {archetype} happens in small places — the archetype compressed and concentrated, lacking room to fully express itself.',
  'Among the inhabitants of the location, {agent} stands somewhat apart — not quite fitting the patterns, maintaining their own gravity.',
  '{agent} is the person everyone knows and no one fully understands, the kind of fixture that makes the location itself seem intentional.',
  'The local stories all include {agent} in some capacity — not always heroically, but always as the figure whose presence changed what happened.',
  '{agent} keeps their own counsel and their own hours. The neighbors have learned to read the smoke from their chimney the way sailors read clouds.',
  'Children point at {agent} in the street and are hushed by their parents — not from fear, exactly, but from the specific caution reserved for those who carry consequence.',
  '{agent} arrived seasons ago and has not left. The location has adjusted around them the way water adjusts around a stone — the flow changed but the river continuing.',
  'When {agent} is absent, the location feels lighter — not better, but thinner, as if a weight that gave the place its particular shape has been temporarily removed.',
  '{agent} trades in the market like anyone else, but the stall-keepers give them slightly better cuts and slightly quicker service. No one discusses why.',
  'The older residents remember when {agent} first came and how the location was different before. They speak of the change without judgment, the way one speaks of weather.',
];

// ─── Historical Culture Prose ───────────────────────────────────────────────
// Describes ruins and remnants of civilizations that preceded current inhabitants.
// Uses foundation bias to modulate tone: order = precision, chaos = ambition, etc.

export const HISTORICAL_CULTURE_PROSE: Record<string, string[]> = {
  order: [
    'You sense older foundations beneath this place — the precise geometry of {histCulture}, whose {ruinDescriptor} still stand in silent testimony to an age of meticulous craft. Their reign ended, but their stonework did not.',
    'Your awareness traces patterns of vanished discipline. {histCulture} shaped this territory with ordered devotion, and their {ruinDescriptor} endure as remnants too well-made to crumble entirely.',
  ],
  chaos: [
    'Your awareness catches the residue of restless ambition. {histCulture} once claimed this territory — brilliant and unsustainable — and their {ruinDescriptor} remain as monuments to genius that burned itself out.',
    'You sense old wildness here. {histCulture} built with chaotic inspiration, and their {ruinDescriptor} survive in ruin, still defying expectation even in collapse.',
  ],
  light: [
    'You sense a faded radiance beneath the surface. {histCulture} once illuminated this territory, and their {ruinDescriptor} remain — built to be seen, to welcome, to endure as testament long after the welcomers departed.',
    'Your awareness meets a warmth that predates the current inhabitants. {histCulture} devoted themselves to revelation here, and their {ruinDescriptor} still seem to wait for congregations that will never return.',
  ],
  darkness: [
    'You sense concealment woven into the foundations. {histCulture} once held this territory in secret, and their {ruinDescriptor} lie half-buried — places designed to hide as much as they sheltered.',
    'Your awareness probes shadowed hollows that predate the current settlement. {histCulture} built here to keep mysteries, and their {ruinDescriptor} endure in the dark places, still guarding what was never meant to be found.',
  ],
  unknown: [
    'You sense the faintest impression of a vanished people beneath this place. Their {ruinDescriptor} endure — monuments to a civilization whose name has been lost even to your awareness.',
  ],
};

// ─── Prosperity Prose ────────────────────────────────────────────────────────
// Prose fragments keyed by prosperity tier label.
// Used by prosperityResolver to inject economic flavor into settlement descriptions.

export const PROSPERITY_PROSE: Record<string, string[]> = {
  Flourishing: [
    'The streets overflow with merchants hawking silks no one needs, and the coins change hands so fast they never cool.',
    'Wealth here is an ambient pressure — it presses in through every door, perfumes the air with spice and ambition.',
    'The markets never fully close. Someone is always selling, always buying, always arguing the price into the small hours.',
    'A place gorged on its own success. The granaries are full, the warehouses creak, and the guilds have started arguing over precedence.',
  ],
  Prosperous: [
    'Honest trade keeps the granaries full and the taverns loud. People here have enough, which is rarer than it sounds.',
    'The market square hums with the low-level argument of commerce — not urgent, not desperate, just the daily negotiation of getting and giving.',
    'Carts come and carts go. The tolls are paid without too much complaint. Life here runs on the reliable machinery of exchange.',
    'A settlement that knows what it has and trades it shrewdly. No one is getting rich overnight, but no one is going hungry either.',
  ],
  Modest: [
    'People get by. The market has what you need, rarely what you want, and the prices have been the same since before anyone can remember.',
    'There is enough commerce to keep things moving, and not enough to cause trouble. The stalls are plain, the goods are basic, the deals are small.',
    'A careful place that watches its stores and haggles over every coin. Prosperity is possible here, with patience.',
    'The economy breathes — shallow but steady. The market square is thin but functional, the trade routes infrequent but reliable.',
  ],
  Struggling: [
    'Half the stalls stand empty. Children eye travelers\' packs with the flat assessment of hunger.',
    'The market has contracted to a core of necessities. Luxury goods left with the merchants who sold them; what remains is survival commerce.',
    'There is a smell of abandonment here — not yet ruin, but the precursor. Shops that were not shuttered have been stripped down to essentials.',
    'Debts are owed everywhere, to everyone. The currency of the struggling settlement is not coin but obligation.',
  ],
  Destitute: [
    'The settlement is a husk. Those who can leave, have. What remains is need wearing the shape of a community.',
    'Trade collapsed here and left a silence. The market square is an empty gesture — the stalls gone, the merchants long since moved on.',
    'People scavenge what the departure left behind. The economy is not in recession; it has ceased to exist.',
    'Even hope is rationed here. The settlement endures because enduring is what people do when they have nowhere else to go.',
  ],
};

// ─── Terrain-Specific Prosperity Prose ──────────────────────────────────────
// Terrain-keyed variants for prosperity descriptions. The prosperityResolver
// prefers these when the settlement's terrain matches a known category,
// falling back to generic PROSPERITY_PROSE for unknown or unmapped terrains.
// Outer key: terrain category. Inner key: prosperity tier.

/** Maps individual TerrainType values to broad terrain categories for prose lookup. */
export const TERRAIN_PROSPERITY_CATEGORY: Record<string, string> = {
  // Coastal
  coast: 'coastal',
  coastal_shallows: 'coastal',
  reef: 'coastal',
  // Mountain
  mountains: 'mountain',
  high_mountains: 'mountain',
  mountain_pass: 'mountain',
  hills: 'mountain',
  plateau: 'mountain',
  badlands: 'mountain',
  // Farmland
  farmland: 'farmland',
  grassland: 'farmland',
  floodplain: 'farmland',
  savanna: 'farmland',
  steppe: 'farmland',
  // Forest
  temperate_forest: 'forest',
  dense_forest: 'forest',
  boreal_forest: 'forest',
  jungle: 'forest',
  tropical_forest: 'forest',
  evergreen_forest: 'forest',
  light_forest: 'forest',
  dead_forest: 'forest',
  forested_hills: 'forest',
  great_home_trees: 'forest',
};

export const PROSPERITY_TERRAIN_PROSE: Record<string, Record<string, string[]>> = {
  // ── Coastal ───────────────────────────────────────────────────────────────
  coastal: {
    Flourishing: [
      'Ships crowd the harbour three-deep, their flags from ports no one here can name. The dockworkers have stopped counting cargoes and started counting coins.',
      'The harbour never sleeps. Lanterns bob on the water all night, and the tide brings in wealth with the regularity of breathing.',
      'Salt air and money — the two scents that define this place. Warehouses line the quay like teeth, and every one is full.',
    ],
    Prosperous: [
      'The fishing fleet comes in heavy most mornings, and the chandlers do brisk trade in rope and tar. A harbour town that knows the sea is generous to those who respect it.',
      'Trade ships call here on the regular routes. The harbour master keeps a clean ledger, the pilots know the shoals, and the merchants complain about tariffs — which means the tariffs are working.',
      'Nets dry in the sun alongside bolts of traded cloth. The sea provides, and the harbour converts that provision into a comfortable living.',
    ],
    Modest: [
      'A few boats go out each morning and come back with enough. The harbour is too small for the big trading vessels, so what commerce exists is local and careful.',
      'The salt trade keeps things moving, barely. Fishermen mend nets with the patience of people who have learned not to expect windfalls from the water.',
      'The quay handles what it can. Smaller vessels dock here between the real ports, and the settlement skims what trade it can from their passing.',
    ],
    Struggling: [
      'The harbour silts up a little more each season. The boats that remain are patched beyond dignity, and the catch shrinks with the shoals.',
      'Half the moorings stand empty, ropes fraying in the salt wind. The fishermen who remain eye the horizon with the flat patience of people waiting for something that may not come.',
      'Trade ships pass this port now. The lighthouse still burns, but it marks a place merchants have learned to avoid.',
    ],
    Destitute: [
      'The fishing boats rot at their moorings. The sea gives, and the sea has stopped giving.',
      'The harbour is a graveyard of keels and ambition. What the storms did not take, the creditors did. The tide comes in over bare sand where warehouses stood.',
      'Salt crusts everything — the boats, the docks, the faces of the people who sit watching the water as though it owes them something. It does.',
    ],
  },

  // ── Mountain ──────────────────────────────────────────────────────────────
  mountain: {
    Flourishing: [
      'The mines run day and night; lantern light leaks from every shaft like veins of gold in the dark rock. The smelters have not cooled in living memory.',
      'Ore carts rattle down the switchbacks in an endless procession. The settlement has grown fat on what the mountain yields, and the mountain has not yet grown tired of yielding.',
      'Stone wealth built this place — carved it right into the cliff face, terrace upon terrace, each one richer than the last. The masons here work in marble the way lowlanders work in wood.',
    ],
    Prosperous: [
      'The mines produce steadily, and the smiths keep the forges lit. Mountain trade is slow but heavy — what comes down the pass is worth the climb.',
      'Goat herds and mineral veins sustain the place in equal measure. The passes are kept clear because the merchants pay to keep them clear, and that says enough.',
      'The settlement clings to the mountainside with the tenacity of something that has earned its purchase. The stone is good, the seams are deep, and the people are careful with both.',
    ],
    Modest: [
      'The mines still produce, but the easy seams are worked through. What comes out now requires more effort for less reward, and the settlement has adjusted its expectations accordingly.',
      'Thin soil, thin herds, thin trade. The mountain gives just enough to justify staying, and the people here have made an art of sufficiency.',
      'The pass brings through a trickle of trade — enough to supplement what the goats and the shallow mines provide. Life at altitude is a negotiation with scarcity.',
    ],
    Struggling: [
      'The best seams are exhausted. Miners probe deeper into stone that gives back dust and disappointment, and the settlement shrinks with each family that descends to the lowlands.',
      'Rockfalls have closed two of the three passes, and the merchants who used to come this way have found other routes. The mountain is keeping its wealth now.',
      'The terraces are crumbling. Repairs cost more than the settlement can spare, and each winter takes a little more of what the summers built.',
    ],
    Destitute: [
      'The mountain swallowed their fortune. Now it swallows their hope. Empty shafts gape like mouths that have said everything they had to say.',
      'Stone and silence. The settlement is a series of abandoned ledges, the forges cold, the passes unmaintained. Those who remain do so because the descent is harder than the enduring.',
      'The wind through the empty mine shafts makes a sound like breathing. The mountain is alive; the settlement on its face is not.',
    ],
  },

  // ── Farmland ──────────────────────────────────────────────────────────────
  farmland: {
    Flourishing: [
      'Granaries overflow and children grow fat on butter and idleness. The harvest came in so heavy this year that the carts broke under the weight of it.',
      'The fields stretch to the horizon in ordered abundance — wheat, barley, flax, each in its season, each in surplus. This soil has never betrayed the people who work it.',
      'Fat cattle, full barns, and the particular smugness of a community that knows it feeds the cities. The grain merchants come to them now, not the other way around.',
    ],
    Prosperous: [
      'The harvest is reliable and the rotation well-managed. Farmers here have the weathered contentment of people whose gamble with the seasons has paid off more often than not.',
      'Good soil, good water, good planning. The fields are not spectacular, but they produce with a consistency that the flashier settlements envy quietly.',
      'Market day brings in buyers from three directions. The surplus is modest but real, and the root cellars are deep enough to ride out a bad year.',
    ],
    Modest: [
      'The fields produce what they must. No surplus to speak of, but no famine either — a balance maintained through labour and the careful hoarding of seed.',
      'Subsistence with dignity. The farmers here know every inch of their soil and coax from it exactly what it can give, which is enough and no more.',
      'The irrigation ditches are maintained with religious discipline. In country like this, water is the difference between getting by and going under.',
    ],
    Struggling: [
      'The fields lie half-fallow — not by choice but by exhaustion. The soil gives diminishing returns, and the farmers\' faces mirror the land.',
      'Blight took the last good harvest, and the one before that was thin. The seed stores are low, and the conversations in the evening have turned to where else one might go.',
      'The scarecrows outnumber the crows now. The fields that still produce are tended with the desperate attention of people who know what happens when the last crop fails.',
    ],
    Destitute: [
      'The fields lie fallow. Even the crows have moved on.',
      'Cracked earth and dead furrows. The farmers who remain scratch at the ground out of habit, not hope. What the drought did not kill, the locusts finished.',
      'The granaries echo. Children pick through stubble for fallen grain, and the adults watch them with the particular stillness of people who have stopped making plans.',
    ],
  },

  // ── Forest ────────────────────────────────────────────────────────────────
  forest: {
    Flourishing: [
      'Timber wealth has built this place twice over; the sawmills never rest. The river runs brown with bark dust, and the lumber yards stretch wider than the settlement itself.',
      'The forest gives and gives — charcoal, timber, game, truffles, pelts. The settlement has learned to harvest without killing, and the canopy repays that patience with abundance.',
      'Woodsmoke and prosperity. The carpenters here build from green wood that sings under the adze, and the furniture trade alone could sustain a place twice this size.',
    ],
    Prosperous: [
      'The foresters manage their stands with care, and the timber comes down the log-roads in a steady, sustainable flow. The settlement smells of sawdust and contentment.',
      'Charcoal, game, and a modest timber trade keep the place comfortable. The forest is generous to those who take from it thoughtfully, and these people are thoughtful.',
      'Mushroom harvests, coppiced wood, and the occasional trapper bringing in pelts — the forest economy is diverse enough to weather a bad season in any one trade.',
    ],
    Modest: [
      'The forest provides, but grudgingly. Firewood is plentiful, game is thin, and the timber worth hauling out requires going deeper each year.',
      'A settlement that lives in the forest\'s margins — taking what the canopy allows, building from what falls, hunting what strays close enough. Enough to survive on, carefully.',
      'The charcoal burners work their clearings in rotation, and the smoke rises from the canopy in thin columns. The economy is measured in cords and carcasses.',
    ],
    Struggling: [
      'The good timber is gone — cut too fast, hauled out too greedily. What remains is scrub and second growth, and the sawmill stands idle more days than it runs.',
      'The game has thinned. Trappers come back empty-handed with increasing frequency, and the forest that once felt generous now feels indifferent.',
      'They cut deeper into the old growth each season, and each season the forest closes in behind them as though reclaiming what was taken. The settlement is losing a slow negotiation.',
    ],
    Destitute: [
      'They cut the last good tree a season ago. Now they burn green wood and cough.',
      'The stumps outnumber the standing trees. The settlement sits in a clearing it made by consuming its own future, and the mud where the canopy used to hold the rain is ankle-deep.',
      'The forest has withdrawn. Where there were game trails there is bracken; where there was timber there is rot. The settlement persists in a landscape that has finished with it.',
    ],
  },
};

// ─── Agent Wealth Prose ─────────────────────────────────────────────────────
// Economic standing descriptions keyed by WealthTier. Fires for any actor
// with a wealth property. Threadbare aesthetic: wealth is visible, poverty is felt.

export const WEALTH_PROSE: Record<string, string[]> = {
  Magnate: [
    '{name} wears wealth the way others wear skin — it is not decoration but architecture, load-bearing and impossible to remove.',
    'Gold follows {name} like a scent. The silk is obvious; the real currency is the silence that falls when they enter a room.',
    'There is a gravity to {name} that has nothing to do with mass. Merchants orbit, debts align, and even the local lord measures their words carefully.',
    'Every thread on {name} was chosen by someone paid to choose threads. The opulence is not vulgar — it is structural, woven into posture and expectation.',
  ],
  Wealthy: [
    '{name} eats well and sleeps warm, which in this age passes for triumph. The retinue is fed, the cloak is lined, and there is always a second horse.',
    'Comfort sits on {name} like good tailoring — not ostentatious, but unmistakable to anyone who has gone without.',
    '{name} has the particular ease of someone who does not count coins at the end of the day. Not rich enough to forget money exists, but rich enough not to think about it before breakfast.',
  ],
  Comfortable: [
    '{name} keeps clean hands and a clean ledger, which is more than most can manage. The merchant class recognizes its own.',
    'There is a careful solidity to {name} — bills paid, stores counted, one eye always on the margins. Comfort here is a verb, not a state.',
    '{name} is neither hungry nor sated. The cloak is serviceable, the boots are resoled but not worn through, and the purse has weight enough to negotiate.',
  ],
  'Getting by': [
    '{name} has the watchful look of someone who knows exactly how many coins are left and what each one must buy.',
    'The cloak is patched, the boots are thin, and {name} walks with the careful economy of a person one bad season from real trouble.',
    '{name} counts in copper. Every purchase is a negotiation with tomorrow — what can be deferred, what cannot, and what might not matter if the winter is hard enough.',
    'There is a thinness to {name} that is not quite hunger but remembers its shape. Meals are planned, luxuries are stories, and charity is received with the stiff dignity of the almost-poor.',
  ],
  Destitute: [
    '{name} is threadbare in the literal sense — the economy chewed them up and left the fibers. What remains is need wearing a name.',
    'Hollow-eyed and careful, {name} moves through the market like a ghost through a feast. Everything is for sale because nothing is left to keep.',
    'Poverty has stripped {name} to function. The gaze is flat, the hands are quick, and dignity is a luxury that was sold three seasons ago.',
    '{name} carries the particular desperation of someone who once had more. The fall is written in their posture — shoulders that remember standing straight.',
  ],
};

// ─── Guild Identity Prose ───────────────────────────────────────────────────
// Each guild type has distinct narrative fragments used when describing a location
// that contains a guild hall or when describing the guild faction itself.
// Key: GuildType ('miners' | 'artisans' | 'traders' | 'bankers' | 'merchants')

export const GUILD_IDENTITY_PROSE: Record<string, string[]> = {
  miners: [
    'The Miners\' Guild keeps its own counsel, emerging from the shafts with ore and silence.',
    'Their hall smells of stone dust and tallow. The floor is worn smooth by heavy boots that never quite lose the underground.',
    'They measure wealth in veins, not coins. The guild ledger records seams and depths, not prices.',
    'Miners speak in short sentences and trust the dark more than daylight. Their handshakes are crushing and brief.',
  ],
  artisans: [
    'Every surface in the Artisans\' Hall bears the mark of someone\'s best work — and the scratches where someone else tried to improve it.',
    'They argue about grain direction the way soldiers argue about sword technique. The stakes, to them, are identical.',
    'Apprentices sweep the floors for years before touching raw material. The guild believes patience is the first craft.',
    'The smell of lacquer and sawdust hangs permanent in the air. Tools are racked with a precision that borders on devotion.',
  ],
  traders: [
    'The Traders\' Guild hall is never quiet — someone is always arriving or departing, and half of them are lying about where they\'ve been.',
    'They speak three languages badly and haggle in all of them. Fluency, they say, is bad for business.',
    'Maps cover every wall, routes marked in red for profit and black for loss. The black lines outnumber the red.',
    'A trader\'s loyalty extends exactly as far as the current deal. The guild considers this a virtue.',
  ],
  bankers: [
    'The counting house is the quietest building in town, and somehow the most frightening.',
    'They lend with a smile that never reaches their eyes. Interest accrues in the silence between sentences.',
    'Debts are recorded in ink that doesn\'t fade. The ledgers are older than some of the buildings they finance.',
    'The bankers\' guild operates on the principle that money is patient. It can wait longer than pride, longer than hunger, longer than grief.',
  ],
  merchants: [
    'The Merchants\' Guild sits at the centre of town life, funding festivals and collecting favours in equal measure.',
    'They know everyone\'s name and everyone\'s price. The two are filed separately but cross-referenced.',
    'The guild master attends every council meeting uninvited and leaves having shaped every decision.',
    'Merchant influence is the water table of the settlement — invisible, pervasive, and the first thing you notice when it drops.',
  ],
  // THR-1937 — the callings a founded guild can take from its founder's Reach
  // (FOUNDED_GUILD_TYPE_BY_REACH); without a row they read as merchants.
  builders: [
    'The Builders\' hall is half scaffold itself. Something in it is always being raised, or propped, or argued over with a plumb line.',
    'They judge a town by its foundations and a person by whether their walls stand straight. Both judgements are slow and rarely kind.',
    'Stone dust and wet lime cling to every sleeve. The guild keeps its plans rolled tight, and its promises tighter.',
    'A builder will tell you what a wall will bear before you ask what it costs. The cost comes after, and it is always more.',
  ],
  thieves: [
    'Nobody admits the hall is there. Everybody in town knows which door not to knock on after dark.',
    'They keep their own count of every purse in the street, and they keep it better than the purses do.',
    'The guild has rules, and the rules are older than the watch. Break one and the watch is the least of it.',
    'What goes missing in this town goes missing through them, or not at all. They take a cut of both.',
  ],
  temples: [
    'The order keeps its doors open and its accounts closed. Pilgrims bring coin in, and very little of it walks out again.',
    'They tend the shrines, bury the dead and remember who gave what at every feast. Faith here has a ledger.',
    'Incense and candle smoke have darkened the hall\'s rafters. The keepers move through it quietly, counting.',
    'The temple feeds the hungry in a bad winter, and the hungry remember who fed them when they choose whom to follow.',
  ],
};

// ─── Region Etymology Prose ─────────────────────────────────────────────────
// Explains why a region has its current name, linking it to historical culture.

export const REGION_ETYMOLOGY_PROSE: string[] = [
  'The locals call this expanse {regionName} — a word that echoes their speech, though few remember the original tongue or the mouths that shaped it.',
  'The name {regionName} has outlived those who first spoke it, worn smooth by generations of mispronunciation until only the sound remains.',
  '{regionName} — the name itself is a fossil, a phrase from their language that survived the culture that coined it.',
  "The name {regionName} derives from their cartography — maps that outlasted the mapmakers, carrying a dead people's words into living mouths.",
];

// ─── Geographic Region Prose ─────────────────────────────────────────────────
// Displayed in HexChronicle "The Land" section when the hex belongs to a named
// geographic region. Two pools: claimed (historical culture present) and
// unclaimed (wilderness). Placeholders: {regionName}, {featureLabel}, {cultureName}, {sphereName}.

/** Prose for geographic regions claimed by a historical culture */
export const GEOGRAPHIC_REGION_CLAIMED_PROSE: string[] = [
  'This stretch of {featureLabel} is known as {regionName}. The name carries the mark of the {cultureName}, who drew power from {sphereName} and left their vocabulary pressed into the landscape like a seal in wax.',
  'The {cultureName} once held dominion here. They named this land {regionName}, and though their fires have long gone cold, the word persists — a ghost of {sphereName} woven into every traveller\'s directions.',
  '{regionName}. The name was old when the current settlers arrived. It belongs to the {cultureName}, who shaped their world through {sphereName} and branded the {featureLabel} with a word that refuses to be forgotten.',
  'You stand in {regionName}, {featureLabel} that still bear the linguistic fingerprints of the {cultureName}. Their affinity for {sphereName} coloured everything they touched — including what they called the ground beneath their feet.',
];

/** Prose for unclaimed wilderness regions */
export const GEOGRAPHIC_REGION_WILDERNESS_PROSE: string[] = [
  'The locals call this expanse {regionName}, though no one remembers who first gave the {featureLabel} that name. It belongs to the land itself now.',
  '{regionName} — a name that travellers use and cartographers record, though its origins have been worn away by wind and repetition.',
  'This stretch of {featureLabel} has come to be known as {regionName}. The name emerged from common usage, passed between travellers like a coin that lost its stamp.',
  'The {featureLabel} here are called {regionName}. No culture claims the naming — it simply is what the land calls itself when no one is arguing over titles.',
];

// ─── Trade Route Prose ──────────────────────────────────────────────────────
// Prose fragments for trade routes connected to a location.
// Composed by tradeRouteResolver: volume tier + goods type + status modifier.

/** Volume tier thresholds */
export const TRADE_ROUTE_HIGH_VOLUME_THRESHOLD = 7;
export const TRADE_ROUTE_MEDIUM_VOLUME_THRESHOLD = 4;
export const TRADE_ROUTE_CROSSROADS_THRESHOLD = 2;

/** Volume tier fragments — the core sentence describing trade activity */
export const TRADE_ROUTE_VOLUME_PROSE: Record<string, string[]> = {
  high: [
    'Caravans arrive before the last ones leave, the road a breathing thing of dust and commerce.',
    'The road is rutted deep by merchant wheels, worn into grooves that guide the next cart forward without need of a driver\'s eye.',
    'Trade here is not an activity but a weather pattern — constant, directional, and indifferent to the lives it shapes.',
  ],
  medium: [
    'A steady flow of trade goods changes hands each week, enough to keep the merchants fed and the prices honest.',
    'Carts arrive with a regularity that borders on ritual, their drivers knowing every rut and inn along the route.',
    'Commerce moves through here like a pulse — not urgent, but reliable enough that its absence would be noticed within days.',
  ],
  low: [
    'A thin trickle of commerce connects this place to the wider world, each arrival a small event.',
    'Trade comes seldom and is remembered when it does — the creak of a laden cart draws faces to windows.',
    'What commerce exists here moves slowly, carried by merchants who know their few customers by name.',
  ],
};

/** Goods type color fragments — noun phrases joined to volume with em-dash */
export const TRADE_ROUTE_GOODS_PROSE: Record<string, string[]> = {
  ore: [
    'ore carts heavy enough to crack the flagstones',
    'iron-heavy wagons that groan on every hill',
  ],
  timber: [
    'lumber trains trailing the scent of sap and sawdust',
    'the smell of fresh-cut pine on every passing cart',
  ],
  grain: [
    'grain barges riding low in the water',
    'flour-dusted merchants who leave white footprints on the cobbles',
  ],
  fish: [
    'salt-packed crates stacked head-high at every dock',
    'a harbour that reeks of prosperity and brine',
  ],
  stone: [
    'quarry blocks dragged on slow oxen that stop traffic for an hour',
    'stone wagons moving at the pace of geology',
  ],
};

/** Route status modifier fragments — trailing clauses appended with comma */
export const TRADE_ROUTE_STATUS_PROSE: Record<string, string[]> = {
  threatened: [
    'though bandits have grown bold along the road',
    'though armed escorts have become the cost of doing business',
  ],
  controlled: [
    'under the watchful eye of {controller}',
    'with {controller} taking their cut of every load',
  ],
  decaying: [
    'though fewer carts make the journey each season',
    'though the route grows quieter with each passing month',
  ],
};

/** Crossroads summary for locations with 2+ trade routes */
export const TRADE_ROUTE_CROSSROADS_PROSE: string[] = [
  'A crossroads of commerce where routes converge and coin changes hands in every direction.',
  'Trade flows in from {count} directions, making this a knot in the wider web of commerce.',
];

// ─── Encounter History Prose (TB-077) ───────────────────────────────

/** Location history prose — references past encounter events at a location */
export const LOCATION_ENCOUNTER_HISTORY_PROSE: Record<string, string[]> = {
  mixed: [
    'The ground here remembers {count} trials — not all ended well.',
    'This place has seen {count} confrontations; the dust still carries their echo.',
    'Travelers speak of {count} encounters here, each leaving its own mark.',
  ],
  success_heavy: [
    'This is a place of proven mettle — {count} challengers have tested themselves here and prevailed.',
    'The echoes of {count} triumphs linger here, drawing the ambitious.',
  ],
  failure_heavy: [
    'The entrance bears the marks of {count} failed expeditions.',
    '{count} have tried their luck here. Few speak of what they found.',
    'A place of hard lessons — {count} attempts, and the earth remembers each defeat.',
  ],
};

// ─── Settlement Archetype Prose ─────────────────────────────────

/**
 * Archetype-specific prose for settlements whose genome has matched an archetype.
 * Keyed by archetypeId from settlementGenome/archetypes.ts.
 * Complements (does not duplicate) the generic subtype establishing prose.
 * Placeholders: {name} = settlement name, {archetype} = archetype display name.
 */
export const SETTLEMENT_ARCHETYPE_PROSE: Record<string, string[]> = {
  'garrison-town': [
    'Every second building in {name} serves the wall. Smiths forge for the garrison, not the market, and the sound of drilling carries from dawn until the watch changes.',
    '{name} is a {archetype} in all but name — its economy, its architecture, its very rhythm of life bent toward the single purpose of holding ground.',
    'The barracks at {name} outnumber the homes. Children here learn to count by tallying arrows, and the market sells more bandages than bread.',
    'Discipline runs through {name} like mortar between stones. Even the civilians walk in formation without knowing it.',
    'In {name}, the wall is not a boundary — it is the reason the town exists at all. Everything inside serves what stands on top.',
  ],
  'arcane-conclave': [
    'Knowledge is hoarded in {name} the way other settlements hoard grain. Libraries outnumber taverns, and the air smells of ink and chalk dust and something less identifiable.',
    '{name} has the hushed intensity of a place where thinking is the primary industry. Conversations here tend toward argument, and arguments tend toward proof.',
    'The scholars of {name} have turned the settlement into a living archive — every wall inscribed, every cellar a vault of catalogued curiosities.',
    'At {name}, secrets are the local currency, and the exchange rate favors those who can keep them longest.',
    'The towers of {name} lean inward, as if conspiring. Lights burn in upper windows at hours when sensible places are dark and dreaming.',
  ],
  'trade-nexus': [
    'Coin changes hands faster in {name} than anywhere within a week\'s ride. The merchant halls outnumber the temples, and the exchange rate is discussed with more passion than the weather.',
    '{name} is a crossroads made permanent — a place where enough traders stopped long enough that someone built walls around the market.',
    'The warehouses of {name} hold goods from every direction, stacked in a logistical order that the merchants understand and nobody else does.',
    'At {name}, every conversation is a negotiation and every handshake is a contract. The town\'s true walls are built of ledgers and favors.',
    'Commerce has given {name} a restless energy. The markets never truly close — they just change which goods are being argued over.',
  ],
  'holy-seat': [
    'Faith is the foundation of {name} — not metaphorically, but literally, with every major structure built atop or around a site of devotion.',
    'The bells of {name} mark the hours, and the hours belong to the faithful. Pilgrims arrive in a steady stream, each carrying a hope they cannot quite articulate.',
    '{name} is a place where stone has been made to pray. The architecture reaches upward with the single-mindedness of the devoted.',
    'At {name}, the sacred and the mundane have negotiated an uneasy truce. The market sells relics alongside turnips, and nobody finds this strange.',
    'The clergy of {name} outnumber the soldiers, and their influence extends further. Here, moral authority is the only kind that matters.',
  ],
  'thieves-haven': [
    '{name} runs on two economies — the one you see and the one you don\'t. The legitimate businesses are mostly fronts, and everyone knows it.',
    'At {name}, the law is a suggestion and the real rules are set by people whose names change more often than the weather.',
    'The alleys of {name} are more important than the streets. What moves through them after dark is the settlement\'s true commerce.',
    '{name} has the cheerful lawlessness of a place that has given up pretending. The guards are bribed, the fences are busy, and the honest folk keep their heads down.',
    'Trust in {name} is a commodity more valuable than gold — and considerably rarer. Everyone here is selling something, and half of it fell off a cart.',
  ],
  'frontier-bastion': [
    '{name} is the last familiar place before the map runs out. Beyond it, the land belongs to things that do not negotiate.',
    'The walls of {name} face outward with the grim determination of a place that knows what comes from the wild. Refugees arrive; few ask to leave.',
    '{name} has the hunched posture of a settlement bracing for impact. Every structure is built to be defended, every street designed with retreat in mind.',
    'At {name}, the frontier is not a concept — it is the view from the top of the wall. The wild presses against the gates like a held breath.',
    'The people of {name} are practical about danger in the way that only those who live beside it can be. Fear is not discussed. Preparation is.',
  ],
  'nature-sanctuary': [
    'The land speaks at {name}, and the people who live here have learned to listen. The settlement grows around ancient groves and sacred springs, never over them.',
    '{name} is a place where the boundary between settlement and wilderness has been deliberately blurred. Buildings wear moss like decoration.',
    'At {name}, the oldest structures are not buildings but trees, and the most respected residents are not human. The settlement exists by permission of the land.',
    'The paths in {name} curve around root and stone in deference to things that were here first. The settlement does not tame the wild — it negotiates with it.',
    '{name} smells of wet earth and growing things. The walls are low, the gardens are vast, and the healers are more trusted than the guards.',
  ],
  'seat-of-power': [
    'Power flows downhill from the walls of {name}, and the surrounding lands know it. The architecture is designed to impress before it is designed to shelter.',
    '{name} is where decisions are made that people three days\' ride away will live or die by. The weight of authority is visible in every stone.',
    'The courts of {name} are more dangerous than any battlefield — careers end here, alliances shatter, and the ambitious arrive daily to test their luck.',
    'At {name}, even the servants carry themselves with a borrowed dignity. Proximity to power is its own currency, and everyone is counting.',
    '{name} governs with the quiet confidence of a place that has held authority long enough to consider it natural. The throne room is the true center of the map.',
  ],
};

/**
 * Fallback settlement character prose for settlements that have genome data
 * but no matched archetype. Keyed by the dominant sublocation tag.
 * Gives flavor even when no archetype threshold was reached.
 */
export const SETTLEMENT_TAG_PROSE: Record<string, string[]> = {
  military: [
    'A martial edge runs through {name} — the walls are thick, the guard is visible, and the smiths stay busy.',
    'The garrison presence at {name} shapes daily life. Even the tavern talk turns to watches and weapons.',
  ],
  scholarly: [
    'There is a bookish quality to {name} that manifests in quiet corners and ink-stained fingers. Knowledge is valued here, if not always shared.',
    'The learned of {name} have left their mark — notice boards carry academic disputes, and the local speech borrows from older languages.',
  ],
  arcane: [
    'Something in {name} hums at a frequency most people cannot hear. The arcane presence is subtle but pervasive, like a scent you cannot quite place.',
    'The wards at {name} are old and well-maintained. Whatever the settlement was built to contain — or attract — still lingers.',
  ],
  commerce: [
    'Trade has shaped {name} more than any architect. The market is the true center, and everything else arranges itself around the flow of goods.',
    'The merchants of {name} have given the settlement its character — practical, opportunistic, and always calculating.',
  ],
  religious: [
    'Devotion is woven into the daily routine of {name}. The bells mark the hours, and the faithful mark everything else.',
    'A reverent quiet settles over {name} at prayer times. The sacred spaces here are well-kept and well-attended.',
  ],
  cultural: [
    'The traditions of {name} run deep — visible in the murals, the festivals, the way people greet strangers with old formal phrases.',
    '{name} carries its culture like an heirloom, polished by use and heavy with significance.',
  ],
  underworld: [
    'There is a shadow economy in {name} that everyone acknowledges and nobody discusses. The official trade is only part of the story.',
    'The back alleys of {name} are busier than the main streets after dark. Not everything here is legal, and not everything illegal is unwelcome.',
  ],
  nature: [
    'The natural world presses close at {name}. Greenery grows between the paving stones, and the air carries the scent of earth and leaf.',
    '{name} exists in careful balance with the land around it. The people here respect what grows, and what grows returns the favor.',
  ],
  authority: [
    'The weight of governance sits visibly on {name}. The administrative buildings are the largest, and the officials the most visible.',
    'Order at {name} is maintained with the practiced efficiency of long habit. The laws here are enforced, not suggested.',
  ],
  borderlands: [
    'The frontier proximity of {name} gives it a watchful quality. People here look outward as much as inward.',
    '{name} carries the edge of the borderlands in its posture — alert, resourceful, and never quite at ease.',
  ],
};

// ─── Location Trait Prose (THR-1522) ────────────────────────────

/**
 * Most trait lines one place's prose carries. A place can hold several minted
 * traits at once (a Haunted town is usually Blood-soaked too); two is enough to
 * say what the place is now without the page reading like a condition list.
 */
export const LOCATION_TRAIT_PROSE_MAX = 2;

/**
 * Composer priority for a trait line. 80 sits beside the culture layer and below
 * the settlement genome (85): what a place has *become* reads after what it *is*,
 * and ahead of sphere, resources and faction, so a minted trait is never cut by
 * the six-paragraph cap. Category `tension` — a trait is the place's live state,
 * and it must not take one of the two `character` slots from genome or culture.
 */
export const LOCATION_TRAIT_PROSE_PRIORITY = 80;

/**
 * One line per minted location trait (`phaseLocationTraits`), keyed by trait id
 * (`LOCATION_TRAIT_IDS`). Game-master narration: state what is true of the place
 * and what people do about it, and say the trait's word so the line and the
 * Conditions chip on the location page agree. Placeholder: {name}.
 * A trait with no row here contributes no prose (fail-soft).
 */
export const LOCATION_TRAIT_PROSE: Record<string, string[]> = {
  'trait.condition.location.welcoming': [
    '{name} is welcoming these days. Good years have made it generous, and strangers are fed before anyone asks their business.',
    'Times are good in {name}, and it shows. The town is welcoming: the market runs late and the inns rarely turn anyone away.',
    '{name} has grown welcoming on its prosperity. Travellers stop here when they could press on, and many stay longer than they meant to.',
  ],
  'trait.condition.location.restless': [
    '{name} is restless. People talk of leaving, and every few days another family does.',
    'The mood in {name} has turned restless. Tempers are short at the well, and the roads out are busier than the roads in.',
    '{name} has grown restless with its lot. Nobody riots yet, but nobody is content either.',
  ],
  'trait.condition.location.lawless': [
    '{name} is lawless now. Nobody enforces anything, and every deal is only as good as the person on the other side of it.',
    'The law has left {name}. The watch is gone, and the lawless streets belong to whoever is strongest tonight.',
    'Unrest has made {name} lawless. Quiet work is easy here, and honest folk keep their doors barred after dark.',
  ],
  'trait.condition.location.on_the_edge': [
    '{name} is on the edge. Its people have had enough of their lord, and they talk openly of who might serve them better.',
    'The people of {name} are on the edge. Men count the days since the last cart of grain, and nobody bows to the reeve.',
    '{name} is on the edge of turning. A better lord nearby would find its gates open; left like this, it may rise.',
  ],
  'trait.condition.location.veil_thin': [
    'The veil is thin at {name}. Rites take hold easily here, and stranger things than rites come looking for the gap.',
    'Magic has soaked into the ground at {name} and stayed. The veil is thin, and the locals no longer remark on what they see at dusk.',
    '{name} stands where the veil is thin. Spellcasters seek it out, and sensible people do not linger after nightfall.',
  ],
  'trait.condition.location.haunted': [
    '{name} is haunted. Many died here, and something of them stayed. Travellers hurry through and do not stop to talk.',
    'The dead do not rest at {name}. The place is haunted, and the living speak quietly and keep their own counsel.',
    'People call {name} haunted, and they are right. Doors close early, and nobody walks the old streets alone.',
  ],
  'trait.condition.location.blood_soaked': [
    '{name} is blood-soaked from recent fighting. Travellers take the long way around, and the talk is all of the battle.',
    'A battle was fought at {name}, and the ground is still blood-soaked. Graves are fresh, and the survivors watch the roads.',
    'Blood has been spilled at {name} again and again. The blood-soaked ground keeps traders away and draws the hungry.',
  ],
  // THR-1923 — the settlement economy's traits.
  'trait.condition.location.iron_town': [
    '{name} is an iron town. Ore comes down from the hills and leaves as tools and blades.',
    'The smithy fires never go out in {name}. It is an iron town, and its smiths are known across the region.',
  ],
  'trait.condition.location.gem_cutters': [
    '{name} is a town of gem-cutters. Rough stones come in from the deposit nearby and leave polished.',
    'The gem-cutters of {name} work by the window light, and their stones sell far away.',
  ],
  'trait.condition.location.herb_town': [
    '{name} is an herb town. The sick of the region come for its remedies.',
    'Bundles of drying herbs hang from every eave in {name}. It is an herb town, and its remedies are sought.',
  ],
  'trait.condition.location.spa_town': [
    '{name} is a spa town. People travel a long way to rest in its warm spring.',
    'The warm spring at {name} makes it a spa town. Visitors come tired and leave rested.',
  ],
  'trait.condition.location.crystal_seers': [
    '{name} is home to crystal seers. They read omens in stones from the caverns nearby.',
    'The crystal seers of {name} are consulted by people from across the region.',
  ],
  'trait.condition.location.amber_market': [
    '{name} keeps an amber market. Carvings from its grove are sold in towns far away.',
    'In the amber market of {name}, carvers sell charms cut from the grove nearby.',
  ],
  'trait.condition.location.curio_collectors': [
    '{name} is a town of curio collectors. It keeps and shows the strange old things dug up nearby.',
    'The curio collectors of {name} have a hall full of old bones and stones.',
  ],
  'trait.condition.location.timber_town': [
    '{name} is a timber town. It cuts more wood than it needs and sells the rest.',
    'Sawdust drifts through {name}, a timber town that sells its spare wood to its neighbours.',
  ],
  'trait.condition.location.quarry_town': [
    '{name} is a quarry town. It cuts more stone than it needs and sells it.',
    'Grey dust covers {name}, a quarry town whose stone builds walls in other towns.',
  ],
  'trait.condition.location.fishing_port': [
    '{name} is a fishing port. Its boats feed the town and sell the rest of the catch.',
    'The boats of {name} go out at dawn. It is a fishing port, and it smells like one.',
  ],
  'trait.condition.location.horse_country': [
    '{name} is horse country. Herds graze the grasslands all around it.',
    'Around {name} lies horse country, and the herds are its wealth.',
  ],
  'trait.condition.location.walled': [
    '{name} is walled in stone. An army would have to besiege it.',
    'Stone walls ring {name}. The walled town closes its gate at dusk.',
  ],
  'trait.condition.location.breadbasket': [
    '{name} is a breadbasket. Its fields grow more food than most towns its size.',
    'The fields of {name} are rich. It is a breadbasket, and its grain feeds its neighbours.',
  ],
  'trait.condition.location.market_town': [
    '{name} is a market town. Several trade roads meet here, and its market is busy.',
    'Carts from every direction come into {name}. It is a market town, and everything is for sale.',
  ],
};

/** Agent biography prose — references an agent's encounter history */
export const AGENT_ENCOUNTER_BIOGRAPHY_PROSE: Record<string, string[]> = {
  veteran: [
    '{name} has faced {count} trials and carries the weight of each.',
    'A survivor of {count} encounters, {name} moves with hard-won certainty.',
  ],
  triumphant: [
    '{name} has prevailed in {count} challenges — a record that precedes {them}.',
    'With {count} victories behind {them}, {name} is no stranger to success.',
  ],
  scarred: [
    '{name} has been broken {failCount} times, yet still walks forward.',
    'The scars of {failCount} defeats mark {name}, but have not yet stopped {them}.',
  ],
  untested: [
    '{name} has yet to be truly tested by the world.',
  ],
};
