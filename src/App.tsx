import { useState, useCallback, useMemo, lazy, Suspense } from 'react';
import type { CosmologyProfile, HexCoord, HexTile } from './types';
import type { AscendantArchetype } from './types/influence';
import type { AscendantIdentity } from './types/remembrance';
import { createBalancedCosmology } from './engine/cosmology';
import { generateWorld } from './engine/hexGrid';
import { generateArchetypes } from './engine/ascendant';
import { MAP_SIZE_PRESETS, DEFAULT_MAP_SIZE, DEV_ASCENDANT_IDENTITY } from './engine/gameInit';
import type { MapSizePreset } from './engine/gameInit';
import { deriveCosmologyFromIdentity, deriveMapSize } from './engine/remembrance';
import HexMapV2 from './components/HexMapV2/HexMapV2';
import { CosmologyPanel } from './components/Cosmology/CosmologyPanel';
import { InfoPanel } from './components/UI/InfoPanel';
import { AscendantSelection } from './components/Ascendant/AscendantSelection';
import { GameView } from './components/Game/GameView';
import { MagicGlowTiles } from './components/UI/MagicGlowTiles';
import { HexV2View } from './components/HexMapV2/HexV2View';
import { TerrainTextureLab } from './components/HexMapV2/lab/TerrainTextureLab';
import { StartPage } from './components/StartPage/StartPage';
import { RemembranceFlow } from './components/Remembrance/RemembranceFlow';
import { ColdOpenFlow } from './components/ColdOpen/ColdOpenFlow';
import type { NarrativeCandidate } from './types/meetingEncounter';
import { parseWarmStartTicks, seedsDevTestPackage } from './components/Game/hooks/useWarmStart';
import { parseDoomArchetypeParam, DEV_SHOWCASE_DOOM_ARCHETYPE } from './engine/doomArchetypeSelection';
import type { AccountRecord, LoadedAccount } from './types/account';
import { loadAccount, saveAccount } from './engine/accountStore';
import { ACCOUNT_WORDS } from './data/account-content';

const ContentBrowser = lazy(() => import('./components/CMS/ContentBrowser'));
const Codex = lazy(() => import('./components/Codex/Codex'));
const StyleGuide = lazy(() => import('./components/StyleGuide/StyleGuide'));
// THR-1876 — the Inspector lab: every page kind at every Inspector size, from the seeded world.
const InspectorLab = lazy(() => import('./components/Game/inspector/lab/InspectorLab'));
const UbiquitousLanguageDashboard = lazy(() => import('./components/UL/UbiquitousLanguageDashboard'));

// V2 renderer grid dimensions: 80×120 = 9.6K hexes (dev scale — fast load)
// Production: 200×300 = 60K hexes (full world scale)
const HEXV2_COLS = 80;
const HEXV2_ROWS = 120;

type GamePhase =
  | { phase: 'start' }
  | { phase: 'worldgen' }
  | { phase: 'selection' }
  | { phase: 'remembrance' }
  | { phase: 'playing'; archetype: AscendantArchetype; avatarName: string }
  | { phase: 'playing-remembrance'; identity: AscendantIdentity; coldOpenCandidate?: NarrativeCandidate };

/** `?opening=long` plays the earlier Remembrance, every question before the world. */
function wantsLongOpening(): boolean {
  return new URLSearchParams(window.location.search).get('opening') === 'long';
}

/** Parse ?size= URL param into a valid MapSizePreset, falling back to default. */
function parseMapSizeParam(): MapSizePreset {
  const param = new URLSearchParams(window.location.search).get('size');
  if (param && param in MAP_SIZE_PRESETS) return param as MapSizePreset;
  return DEFAULT_MAP_SIZE;
}

/**
 * Dev quick-start flags parsed from the URL (THR-874).
 *
 * `seeded` and `firstunmet` both take the identity path; they differ only in
 * whether The First is pre-bonded. Pre-bonding makes `isMeetTheFirstAvailable`
 * false, which is why `?view=game&seeded` can never reach the Meet-The-First
 * beat and `?view=game&firstunmet` exists.
 */
function parseDevSeedFlags(): { seeded: boolean; firstUnmet: boolean; wantsIdentity: boolean } {
  const params = new URLSearchParams(window.location.search);
  const seeded = params.has('seeded');
  const firstUnmet = params.has('firstunmet');
  return { seeded, firstUnmet, wantsIdentity: seeded || firstUnmet };
}

/** THR-1813 — `?account=fresh` / `?account=sample`: a session-only record that is never saved. */
function isAccountOverride(source: LoadedAccount['source']): boolean {
  return source === 'fresh_param' || source === 'sample_param';
}

/** Pick a random archetype and avatar name for dev quick-start. */
function quickStartPhase(seed: number): GamePhase {
  if (parseDevSeedFlags().wantsIdentity) {
    // Full identity path — ascendant seeded; The First bonded unless ?firstunmet
    return { phase: 'playing-remembrance', identity: DEV_ASCENDANT_IDENTITY };
  }
  const archetypes = generateArchetypes(4, seed);
  const archetype = archetypes[seed % archetypes.length];
  const avatarName = 'The Dev Oracle';
  return { phase: 'playing', archetype, avatarName };
}

function App() {
  // Dev views via URL param: ?view=glow | ?view=cms | ?view=game | ?view=terrain-lab | ?view=codex | ?view=styleguide
  const viewParam = new URLSearchParams(window.location.search).get('view');
  if (viewParam === 'glow') return <MagicGlowTiles />;
  if (viewParam === 'cms') return <Suspense fallback={<div className="h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-abyss)', color: 'var(--text-muted)' }}>Loading Content Browser...</div>}><ContentBrowser /></Suspense>;
  if (viewParam === 'codex') return <Suspense fallback={<div className="h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-abyss)', color: 'var(--text-muted)' }}>Loading Codex...</div>}><Codex /></Suspense>;
  if (viewParam === 'styleguide') return <Suspense fallback={<div className="h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-abyss)', color: 'var(--text-muted)' }}>Loading Style Guide...</div>}><StyleGuide /></Suspense>;
  if (viewParam === 'inspector-lab') return <Suspense fallback={<div className="h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-abyss)', color: 'var(--text-muted)' }}>Loading Inspector lab...</div>}><InspectorLab /></Suspense>;
  if (viewParam === 'ul') return <Suspense fallback={<div className="h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-abyss)', color: 'var(--text-muted)' }}>Loading Ubiquitous Language...</div>}><UbiquitousLanguageDashboard /></Suspense>;
  if (viewParam === 'terrain-lab') return <TerrainTextureLab />;
  // Three.js renderer V2 — 60K hex grid at full world scale
  if (viewParam === 'hexv2') {
    const hexv2Result = generateWorld(createBalancedCosmology(), HEXV2_COLS, HEXV2_ROWS, 42);
    return (
      <HexV2View
        tiles={hexv2Result.tiles}
        cols={HEXV2_COLS}
        rows={HEXV2_ROWS}
        seed={42}
        riverPaths={hexv2Result.riverPaths}
        lakeIds={hexv2Result.lakeIds}
      />
    );
  }

  const [gamePhase, setGamePhase] = useState<GamePhase>(() =>
    viewParam === 'game' ? quickStartPhase(42) : { phase: 'start' }
  );
  const [cosmology, setCosmology] = useState<CosmologyProfile>(createBalancedCosmology());
  // THR-1813 — the account record: read once per page, replaced when a run wakes a new world.
  const [loadedAccount, setLoadedAccount] = useState<LoadedAccount>(() => loadAccount(window.location.search, 42));
  // Whether this page's runs may write the stored record. Every dev route (`?view=game…`,
  // with or without `seeded`) and every `?account=` override concludes in memory only, and
  // stays so across *Wake in a new world* — the URL is gone by then, the session is not.
  // A failed run-end save also stops writes, so a later run in this tab cannot overwrite
  // the earlier record that is still on disk (review-gate cycle 2).
  const [accountPersists, setAccountPersists] = useState(() =>
    viewParam !== 'game' && !isAccountOverride(loadedAccount.source));
  // Writes stopped by a failed save are not an override: every later run in this tab is
  // reported unkept too, so the harvest screen never claims a record it did not write.
  const [accountSaveFailed, setAccountSaveFailed] = useState(false);
  // A remembered run wakes the next world on the seed it left, after a reload too;
  // the dev quick-start routes keep 42 so their evidence stays comparable.
  const [seed, setSeed] = useState(() =>
    viewParam !== 'game' && loadedAccount.account.cycleCount > 0 ? loadedAccount.account.nextWorldSeed : 42);
  const [mapSize, setMapSize] = useState<MapSizePreset>(parseMapSizeParam);
  const previewSize = MAP_SIZE_PRESETS[mapSize];
  const [tiles, setTiles] = useState<HexTile[]>(() =>
    generateWorld(createBalancedCosmology(), previewSize.cols, previewSize.rows, 42).tiles
  );
  const [hoveredHex, setHoveredHex] = useState<HexCoord | null>(null);
  const [selectedHex, setSelectedHex] = useState<HexCoord | null>(null);

  const handleGenerate = useCallback(() => {
    const sz = MAP_SIZE_PRESETS[mapSize];
    setTiles(generateWorld(cosmology, sz.cols, sz.rows, seed).tiles);
    setSelectedHex(null);
    setHoveredHex(null);
  }, [cosmology, seed, mapSize]);

  const handleProceedToSelection = useCallback(() => {
    const sz = MAP_SIZE_PRESETS[mapSize];
    setTiles(generateWorld(cosmology, sz.cols, sz.rows, seed).tiles);
    setGamePhase({ phase: 'selection' });
  }, [cosmology, seed, mapSize]);

  const handleSelectArchetype = useCallback((archetype: AscendantArchetype, avatarName: string) => {
    setGamePhase({ phase: 'playing', archetype, avatarName });
  }, []);

  // THR-1604 — the way back to the title screen. The URL's dev flags
  // (`?view=game&seeded&spawn=…`) are dropped too, or the next "New world"
  // would be re-seeded by the quick-start path instead of starting fresh.
  const handleExitToTitle = useCallback(() => {
    if (window.location.search) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
    setGamePhase({ phase: 'start' });
  }, []);

  // THR-1813 E6 — *Wake in a new world*: the run is concluded and saved; the next
  // world wakes on the derived seed, through Remembrance. The dev seeding flags go
  // with the old world (only `size` stays), or the quick-start path would re-seed it.
  const handleWakeNewWorld = useCallback((account: AccountRecord, saved = true) => {
    const size = new URLSearchParams(window.location.search).get('size');
    const query = size ? `?size=${encodeURIComponent(size)}` : '';
    window.history.replaceState(null, '', window.location.pathname + query + window.location.hash);
    if (!saved) {
      setAccountPersists(false);
      setAccountSaveFailed(true);
    }
    // A `?account=fresh` / `?account=sample` session stays a session: it never writes storage.
    setLoadedAccount(prev => ({ account, source: isAccountOverride(prev.source) ? prev.source : 'stored' }));
    setSeed(account.nextWorldSeed);
    setGamePhase({ phase: 'remembrance' });
  }, []);

  // The Advanced new world path (worldgen → selection → `playing`) builds its world
  // without the account, so its run must not fold into the record: carried echoes would
  // age for a run they never appeared in (review-gate cycle 3). It concludes in memory
  // only, and its wake carries the record unchanged — on the record's own next seed when
  // there is one, so a remembered player wakes where the record left them.
  const handleWakeFromUnshapedWorld = useCallback((concluded: AccountRecord) => {
    const size = new URLSearchParams(window.location.search).get('size');
    const query = size ? `?size=${encodeURIComponent(size)}` : '';
    window.history.replaceState(null, '', window.location.pathname + query + window.location.hash);
    const kept = loadedAccount.account;
    setSeed(kept.cycleCount > 0 ? kept.nextWorldSeed : concluded.nextWorldSeed);
    setGamePhase({ phase: 'remembrance' });
  }, [loadedAccount]);

  const hoveredTile = useMemo(() => {
    if (!hoveredHex) return null;
    return tiles.find(t => t.coord.col === hoveredHex.col && t.coord.row === hoveredHex.row) ?? null;
  }, [tiles, hoveredHex]);

  const selectedTile = useMemo(() => {
    if (!selectedHex) return null;
    return tiles.find(t => t.coord.col === selectedHex.col && t.coord.row === selectedHex.row) ?? null;
  }, [tiles, selectedHex]);

  // ── Start screen (default entry point) ──
  if (gamePhase.phase === 'start') {
    return (
      <StartPage
        onNewWorld={() => setGamePhase({ phase: 'remembrance' })}
        onAdvancedNewWorld={() => setGamePhase({ phase: 'worldgen' })}
      />
    );
  }

  // ── The cold open (new world creation, 2026-12-11) ──
  // The game opens on three mortals; the god's past is remembered in play. `?opening=long`
  // keeps the earlier Remembrance (every question first) reachable for comparison.
  if (gamePhase.phase === 'remembrance' && !wantsLongOpening()) {
    return (
      <ColdOpenFlow
        seed={seed}
        account={loadedAccount.account}
        onComplete={(identity, account, candidate) => {
          if (account !== loadedAccount.account) {
            setLoadedAccount(prev => ({ account, source: prev.source }));
            if (accountPersists) saveAccount(account);
          }
          setGamePhase({ phase: 'playing-remembrance', identity, coldOpenCandidate: candidate });
        }}
      />
    );
  }

  // ── Remembrance flow (the long opening, `?opening=long`) ──
  if (gamePhase.phase === 'remembrance') {
    return (
      <RemembranceFlow
        seed={seed}
        account={loadedAccount.account}
        {...(loadedAccount.source === 'unreadable' ? { accountNotice: ACCOUNT_WORDS.remembranceUnreadable } : {})}
        onComplete={(identity, account) => {
          // THR-1844: a hunger woken on *The world remembers* is kept at once, so a reload
          // before the harvest does not put it back to sleep. Overrides and dev routes stay
          // in memory (`accountPersists`).
          if (account !== loadedAccount.account) {
            setLoadedAccount(prev => ({ account, source: prev.source }));
            if (accountPersists) saveAccount(account);
          }
          setGamePhase({ phase: 'playing-remembrance', identity });
        }}
      />
    );
  }

  // ── Ascendant selection screen ──
  if (gamePhase.phase === 'selection') {
    return <AscendantSelection seed={seed} onSelect={handleSelectArchetype} />;
  }

  // ── Game view (playing) ──
  if (gamePhase.phase === 'playing') {
    return (
      <GameView
        archetype={gamePhase.archetype}
        avatarName={gamePhase.avatarName}
        cosmology={cosmology}
        seed={seed}
        mapSize={mapSize}
        doomArchetype={parseDoomArchetypeParam(window.location.search)}
        onExitToTitle={handleExitToTitle}
        account={loadedAccount.account}
        persistAccount={false}
        carriesRun={false}
        onWakeNewWorld={handleWakeFromUnshapedWorld}
      />
    );
  }

  // ── Game view (playing via remembrance flow) ──
  if (gamePhase.phase === 'playing-remembrance') {
    const compat: AscendantArchetype = {
      id: gamePhase.identity.hungerId,
      name: gamePhase.identity.divineName,
      title: gamePhase.identity.divineName,
      description: gamePhase.identity.mandateDirection,
      sphereAlignment: gamePhase.identity.sphereAlignment,
      spherePoints: gamePhase.identity.spherePoints,
      startingDomainAffinities: gamePhase.identity.domainAffinities,
      personalitySeed: gamePhase.identity.personalitySeed,
      flavorText: gamePhase.identity.mandateDirection,
    };

    const derivedCosmology = deriveCosmologyFromIdentity({
      sphereAlignment: gamePhase.identity.sphereAlignment,
      mortalTags: gamePhase.identity.mortalTags,
      hungerId: gamePhase.identity.hungerId,
    });

    // THR-874: the two dev seeding actions are switched independently. `?firstunmet`
    // seeds the ascendant test package but leaves The First unbonded, which is the
    // only way any dev URL can reach the Meet-The-First beat.
    const devFlags = parseDevSeedFlags();
    const isDevQuickStart = viewParam === 'game' && devFlags.wantsIdentity;
    const devSeedFirst = isDevQuickStart && !devFlags.firstUnmet;
    const shapedByAccount = !isDevQuickStart || loadedAccount.source === 'sample_param';
    // THR-1744: `?warm=<ticks>` — honoured only with `?view=game&seeded` (the parser
    // checks and warns); works on the deployed build, which is where warm playtesters play.
    const warmTicks = devFlags.firstUnmet ? 0 : parseWarmStartTicks(window.location.search);
    // THR-1774: every world draws its doom; the showcase routes pin Breach so their
    // evidence stays comparable, and a valid `?doom=` overrides on any route.
    const doomArchetype = parseDoomArchetypeParam(window.location.search)
      ?? (isDevQuickStart ? DEV_SHOWCASE_DOOM_ARCHETYPE : undefined);

    // Allow ?size= URL param to override the hunger-derived map size.
    // Useful for dev testing: ?view=game&seeded&size=medium avoids the large-map stall (THR-162).
    const urlSizeOverride = parseMapSizeParam();
    const urlHasExplicitSize = new URLSearchParams(window.location.search).has('size');
    const resolvedMapSize = urlHasExplicitSize ? urlSizeOverride : deriveMapSize(gamePhase.identity.hungerId);

    return (
      <GameView
        archetype={compat}
        avatarName={gamePhase.identity.mortalName}
        cosmology={derivedCosmology}
        seed={seed}
        mapSize={resolvedMapSize}
        ascendantIdentity={gamePhase.identity}
        coldOpenCandidate={gamePhase.coldOpenCandidate}
        seedFirst={devSeedFirst}
        // THR-2230: a warm start arrives in a real world — no dev fixture package.
        seedTestPackage={seedsDevTestPackage(isDevQuickStart, warmTicks)}
        placeAvatarForMeeting={isDevQuickStart && devFlags.firstUnmet}
        warmTicks={warmTicks}
        doomArchetype={doomArchetype}
        onExitToTitle={handleExitToTitle}
        account={loadedAccount.account}
        // THR-1813: the dev routes stay deterministic — only `?account=sample` shapes them.
        shapeWorldFromAccount={shapedByAccount}
        persistAccount={accountPersists}
        accountSaveFailed={accountSaveFailed}
        // A world not built from the record does not fold into it: its wake carries the
        // record unchanged, as on the Advanced path (review-gate cycle 4).
        carriesRun={shapedByAccount}
        onWakeNewWorld={shapedByAccount ? handleWakeNewWorld : handleWakeFromUnshapedWorld}
      />
    );
  }

  // ── World generation screen (default) ──
  return (
    <div className="h-screen flex overflow-hidden grain" style={{ backgroundColor: 'var(--bg-abyss)', color: 'var(--text-primary)' }}>
      <div
        className="w-80 flex-shrink-0 overflow-y-auto"
        style={{
          padding: 'var(--panel-padding)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-4)',
          background: 'linear-gradient(180deg, var(--bg-deep), var(--bg-abyss))',
          borderRight: '1px solid var(--border-subtle)',
        }}
      >
        <h1
          className="text-center"
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'var(--text-xl)',
            color: 'var(--text-primary)',
          }}
        >
          Threadbearer
        </h1>
        <CosmologyPanel
          cosmology={cosmology}
          seed={seed}
          onCosmologyChange={setCosmology}
          onSeedChange={setSeed}
          onGenerate={handleGenerate}
        />

        {/* Map size preset selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <label
            style={{
              fontFamily: 'var(--font-body)',
              fontWeight: 700,
              fontSize: 'var(--text-xs)',
              color: 'var(--text-tertiary)',
            }}
          >
            Realm size
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
            {(Object.keys(MAP_SIZE_PRESETS) as MapSizePreset[]).map((key) => {
              const preset = MAP_SIZE_PRESETS[key];
              const isActive = key === mapSize;
              return (
                <button
                  key={key}
                  onClick={() => {
                    setMapSize(key);
                    const sz = MAP_SIZE_PRESETS[key];
                    setTiles(generateWorld(cosmology, sz.cols, sz.rows, seed).tiles);
                    setSelectedHex(null);
                    setHoveredHex(null);
                  }}
                  style={{
                    padding: 'var(--space-2) var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    border: isActive ? '1px solid var(--accent-gold)' : '1px solid var(--border-subtle)',
                    background: isActive ? 'rgba(212, 160, 64, 0.12)' : 'transparent',
                    color: isActive ? 'var(--accent-gold)' : 'var(--text-secondary)',
                    fontFamily: 'var(--font-body)',
                    fontSize: 'var(--text-xs)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{preset.label}</div>
                  <div style={{ fontSize: 'var(--text-xs)', opacity: 0.7, marginTop: '2px' }}>
                    {preset.cols}&times;{preset.rows} &mdash; {preset.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <InfoPanel tile={selectedTile ?? hoveredTile} />

        {/* Proceed to ascendant selection */}
        <button
          onClick={handleProceedToSelection}
          className="w-full py-3 rounded-lg font-semibold transition-all duration-300"
          style={{
            fontFamily: 'var(--font-body)',
            fontWeight: 700,
            fontSize: 'var(--text-sm)',
            background: 'linear-gradient(135deg, var(--accent-gold) 0%, #8b6914 100%)',
            color: 'var(--bg-abyss)',
            boxShadow: '0 4px 15px rgba(212, 160, 64, 0.25)',
          }}
        >
          Shape Your Divinity
        </button>
      </div>
      <div className="flex-1 flex items-center justify-center overflow-hidden" style={{ backgroundColor: 'var(--bg-abyss)' }}>
        <HexMapV2
          tiles={tiles}
          cols={previewSize.cols}
          rows={previewSize.rows}
          hoveredHex={hoveredHex}
          selectedHex={selectedHex}
          onHexClick={setSelectedHex}
          onHexHover={setHoveredHex}
        />
      </div>
    </div>
  );
}

export default App;
