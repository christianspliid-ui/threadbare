import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import type { HexCoord, HexTile } from '../../types';
import type { RiverPath } from '../../engine/worldGenData';
import type { AreaProjection } from '../../engine/areaProjection';
import type { RealmProjection } from '../../engine/realmProjection';
import type { VisibilityMap } from '../../types/visibility';
import { hexKey } from '../../lib/hexKey';
import { hexToWorld, worldToHex } from '../../lib/worldPosition';
import { AMBIENT_CONTEXT_DEBOUNCE_MS } from '../../audio/audioConstants';
import { createHexScene, resizeHexScene } from './scene/HexSceneSetup';
import { createHexFillMesh, HEX_CONSTANTS } from './scene/HexFillMesh';
import type { HexFillMeshResult } from './scene/HexFillMesh';
import { createHexGridLines } from './scene/HexGridLines';
import { createCoastlineMesh } from './scene/CoastlineMesh';
import { createRiverMesh, createRiverFieldMesh } from './scene/RiverMesh';
import { createElevationTicks } from './scene/ElevationTicks';
import { createBorderMesh } from './scene/BorderMesh';
import { createGeoBorderMesh } from './scene/GeoBorderMesh';
import { createCapitalMarkers } from './scene/CapitalMarkers';
import { createSignifierMesh } from './scene/SignifierMesh';
import { createPaintedGroundMesh, bakePaintedGround, type PaintedGroundPicture } from './scene/PaintedGroundMesh';
import { createLocationIconMesh, scaleFarLandmarks, LOCATION_ICON_THRESHOLD } from './scene/LocationIconMesh';
import { createLandmarkCanvasCache, farLandmarkBoost } from './scene/LandmarkMarks';
import { useStableByContent } from '../../lib/stableByContent';
import { createSettlementModelMesh, disposeSettlementModelMesh } from './scene/SettlementModelMesh';
import type { LocationNode } from './scene/LocationIconMesh';
import { createAgentSpriteMesh, loadAgentPortraits, tickAvatarPulse, updateZoomVisibility } from './scene/AgentSpriteMesh';
import type { AgentSpriteGroup } from './scene/AgentSpriteMesh';
import type { AgentRenderData } from './agents/agentSpriteTypes';
import { createArmyLayer, preloadCoatOfArmsTextures, ARMY_TEXTURE_SIZE } from './scene/ArmyLayer';
import type { ArmyLayerGroup } from './scene/ArmyLayer';
import type { ArmyRenderData } from './scene/ArmySpriteMesh';
import { createBattleIndicatorLayer, tickBattleIndicators, rebuildBattleIndicatorLayer, battleIndicatorSignature, countRenderedBattleIndicators } from './scene/BattleIndicatorLayer';
import type { BattleIndicatorLayerGroup } from './scene/BattleIndicatorLayer';
import type { BattleIndicatorData } from './scene/BattleIndicatorLayer';
import { battleHexLines } from './interaction/battleHexLine';
import { createThreadLineMesh } from './scene/ThreadLineMesh';
import type { ThreadLineData, ThreadLineLayer } from './scene/ThreadLineMesh';
import { createCompanyClusterMesh } from './scene/CompanyClusterMesh';
import type { CompanyRenderData, CompanyClusterLayer } from './scene/CompanyClusterMesh';
import { createActivityIconLayer } from './scene/ActivityIconMesh';
import type { ActivityIconData, ActivityIconLayer } from './scene/ActivityIconMesh';
import { createStrategicMarkerLayer } from './scene/StrategicMarkerMesh';
import type { StrategicMarkerLayer } from './scene/StrategicMarkerMesh';
import type { HexStrategicOverlay } from '../../engine/strategicPresentation';
import { ACTIVITY_ICON_ZOOM_HIDE_THRESHOLD } from '../../data/attention-constants';
import { createAnomalyShimmerLayer, getAnomalySphereColor, tickAnomalyShimmers, triggerAnomalyRevealFlash } from './scene/AnomalyShimmerMesh';
import type { AnomalyShimmerLayerGroup } from './scene/AnomalyShimmerMesh';
import {
  createLocationRaritySignifierLayer,
  tickLocationRaritySignifiers,
} from './scene/LocationRaritySignifierMesh';
import type { LocationRaritySignifierLayerGroup } from './scene/LocationRaritySignifierMesh';
import {
  createReachSignatureSignifierLayer,
  tickReachSignatureSignifiers,
} from './scene/ReachSignatureSignifierMesh';
import type { ReachSignatureSignifierLayerGroup } from './scene/ReachSignatureSignifierMesh';
import type { ReachSignatureMarker } from '../../engine/reachSignatureMarkers';
import { createDominionLensLayer, DOMINION_LENS_LAYER_NAME } from './scene/DominionLensLayer';
import type { DominionLensLayer } from './scene/DominionLensLayer';
import { createHexLensLayer, updateHexLensZoom, HEX_LENS_LAYER_PREFIX, type HexLensLayer, type LensTile } from './scene/HexLensLayer';
import { createArmedTargetsLayer, ARMED_TARGETS_LAYER_NAME, type ArmedTargetsLayer } from './scene/ArmedTargetsLayer';
import type { MapHighlightVM } from '../../engine/views/armedTargets';
import type { HexLensVM, LensLine } from '../../engine/views/lenses/lensTypes';
import { plainLine } from '../../engine/views/lenses/lensTypes';
import type { MapLensLayerKind } from '../../data/map-lenses';
import { isWaterTerrain } from '../../engine/coastline';
import { LensNameTags } from './overlay/LensNameTags';
import { StoryMarksOverlay, type StoryFirstMark } from './overlay/StoryMarksOverlay';
import { MortalRoadsOverlay } from './overlay/MortalRoadsOverlay';
import { createGodsCircleLayer, type GodsCircleLayer, type GodsCircleMapVM } from './scene/GodsCircleLayer';
import { createHeldGroundLayer, type HeldGroundLayer, type HeldGroundMapVM } from './scene/HeldGroundLayer';
import { CrossroadsMarksOverlay, type CrossroadsMapMarks } from './overlay/CrossroadsMarksOverlay';
import { GodMovesOverlay } from './overlay/GodMovesOverlay';
import type { GodMoveVM } from '../../engine/views/godMoves';
import type { MapHeldMortalVM } from '../../engine/views/map/heldMortals';
import type { MapStorySceneVM } from '../../engine/views/map/storyMarkers';
import { createDominionDropLayer, DOMINION_DROP_LAYER_NAME } from './scene/DominionDropBadge';
import type { DominionDropLayer } from './scene/DominionDropBadge';
import type { DominionLensVM } from '../../engine/dominionViewModels';
import { createStageFocusLayer, STAGE_FOCUS_LAYER_NAME, type StageFocusLayer, type StageMapFocus } from './scene/StageFocusLayer';
import { centreForWorldAt, centroid } from './camera/stageCamera';
import { tickAgentAnimations } from './agents/agentAnimationState';
import type { AgentAnimState } from './agents/agentAnimationState';
import { createMovementTrailMesh, updateTrails } from './scene/MovementTrailMesh';
import { spawnParticleBurst, tickParticleBursts } from './scene/ParticleBurstMesh';
import type { ActiveBurst } from './scene/ParticleBurstMesh';
import { useAgentAnimations } from './hooks/useAgentAnimations';
import type { AgentPrevPosition } from './hooks/useAgentAnimations';
import { useFogCulling } from './hooks/useFogCulling';
import { createFogOverlayMesh, updateFogOverlayTexture, setFogOverlayAlpha, flushFogOverlay, getFogOverlayStatus } from './scene/FogOverlayMesh';
import type { FogOverlayResult } from './scene/FogOverlayMesh';
import { useZoomLayerVisibility } from './hooks/useZoomLayerVisibility';
import { RENDER_ORDER } from './scene/RenderLayers';
import * as d3 from 'd3';
import { setupD3Zoom, syncCameraToZoom, CAMERA_CONSTANTS } from './camera/D3ZoomCamera';
import { animateCameraTo } from './camera/CameraAnimator';
import { createMapCamera, onZoomK, type MapCamera, type MapCameraState } from './camera/mapCamera';
import { zoomLimits } from './camera/cameraFraming';
import { mapControlStates } from '../../data/map-commands';
import type { MapCameraJumpReason } from '../../types/traces/ui-traces';
import { createRoadMesh } from './scene/RoadMesh';
import {
  getZoomTier,
  ZOOM_VISIBILITY_MATRIX,
} from './scene/ZoomVisibilityMatrix';
import type { ZoomTier } from './scene/ZoomVisibilityMatrix';
import {
  buildOriginalColorCache,
  isLayerVisibleForHex,
} from './scene/FogCulling';
import { getActivePalette, resolveTerrainSymbolStyle } from './palette/activePalette';
import { capitalInk } from './scene/borderInk';
import { createFollowMode, updateFollowTarget } from './camera/FollowMode';
import { WebGLDiagnostics } from './diagnostics/WebGLDiagnostics';
import type { WebGLDiagnosticsSnapshot } from './diagnostics/WebGLDiagnostics';
import type { FollowModeState } from './camera/FollowMode';
import { screenToHex, worldToScreen, pickAgentAtScreen, pickArmyAtScreen, INTERACTION_CONSTANTS } from './interaction/HexRaycaster';
import { RegionLabelOverlay } from './overlay/RegionLabelOverlay';
import {
  LocationLabelOverlay,
  emptyLabelPassStats,
  type LabelPassStats,
  type LocationLabelData,
} from './overlay/LocationLabelOverlay';
import { computeMarkerObstacleBoxes } from './overlay/markerObstacles';
import { ZOOM_BAND_OF_TIER } from './scene/AgentSpriteMesh';
import { MAP_MARKER_KINDS, markerSizePx, type MapMarkerKind } from '../../data/map-markers';
import { AgentPulseOverlay } from './overlay/AgentPulseOverlay';
import type { ScreenBBox } from './overlay/labelCollision';
import { HexTooltip } from './interaction/HexTooltip';
import { useHexTooltipDelay } from './interaction/useHexTooltipDelay';
import { avatarHoverLine } from '../../data/avatar-framing';
import { anomalyHoverLine } from '../../data/ui-content';
import type { LocationActivitySummary } from '../../types/locationActivity';
import { LOCATION_IMPORTANCE_MAP, LOCATION_ICON_REGISTRY, CENTERED_SIZE_CLASSES } from './locations/locationIconRegistry';
import { getPlaceIconStatus } from './locations/locationIconTextures';
import { getMinimapStatus } from './chrome/minimapState';
import { getFixedSlotOffset } from '../../lib/movementPath';
import {
  SLOT_RING_RADIUS,
  VERTEX_ANGLES_DEG,
} from '../../data/agent-visual-content';
import { generateRealmLabels, generateAreaLabels, generateRiverLabels } from '../../engine/regionLabels';

// ─── Location offset for trail endpoints ──────────────────────────────────────

/**
 * Builds a lookup from hex key ("col,row") to the world-space offset (dx, dy)
 * of the primary (most important) location in that hex.
 *
 * Trail endpoints use this so lines converge on the location icon
 * instead of the raw hex center.
 *
 * Uses the same centering/ring logic as LocationIconMesh:
 *  - full/medium size → offset (0, 0)
 *  - small/tiny → first ring slot
 *
 * NFP #4: Returns empty map if locations is undefined.
 */
function buildLocationOffsetLookup(
  locations: LocationNode[] | undefined,
): Map<string, { dx: number; dy: number }> {
  const lookup = new Map<string, { dx: number; dy: number }>();
  if (!locations || locations.length === 0) return lookup;

  // Group by hex, picking the most important location per hex
  const best = new Map<string, LocationNode>();
  for (const loc of locations) {
    const key = hexKey(loc.hexCol, loc.hexRow);
    const existing = best.get(key);
    if (!existing) {
      best.set(key, loc);
      continue;
    }
    // Prefer centered (larger) locations — they're more visually prominent
    const existingDef = LOCATION_ICON_REGISTRY[existing.locationType as keyof typeof LOCATION_ICON_REGISTRY];
    const locDef = LOCATION_ICON_REGISTRY[loc.locationType as keyof typeof LOCATION_ICON_REGISTRY];
    if (locDef && (!existingDef || CENTERED_SIZE_CLASSES.has(locDef.sizeClass))) {
      best.set(key, loc);
    }
  }

  for (const [key, loc] of best) {
    const iconDef = LOCATION_ICON_REGISTRY[loc.locationType as keyof typeof LOCATION_ICON_REGISTRY];
    if (!iconDef) continue;

    if (CENTERED_SIZE_CLASSES.has(iconDef.sizeClass)) {
      // Large location — centered on hex, no offset
      lookup.set(key, { dx: 0, dy: 0 });
    } else {
      // Small location — first ring slot position
      const offset = getFixedSlotOffset(0, 1, VERTEX_ANGLES_DEG, SLOT_RING_RADIUS);
      // Y-flip: ring offset Y matches LocationIconMesh convention
      lookup.set(key, { dx: offset.x, dy: -offset.y });
    }
  }

  return lookup;
}

// ─── Destination marker (ascendant move order target) ────────────────────────

const DESTINATION_MARKER_CONSTANTS = {
  /** Pulse speed in radians per second */
  PULSE_SPEED: 2.8,
  /** Minimum opacity during pulse */
  PULSE_MIN: 0.3,
  /** Maximum opacity during pulse */
  PULSE_MAX: 1.0,
  /** Arm reach as a fraction of HEX_SIZE — controls cross + ring sizing */
  ARM_RATIO: 0.40,
  /** Thick stroke width as a fraction of arm length (calligraphy downstroke) */
  THICK_WIDTH_RATIO: 0.50,
  /** Thin stroke width as a fraction of arm length (calligraphy upstroke) */
  THIN_WIDTH_RATIO: 0.14,
  /** Ring color — white to contrast with the gold selection ring */
  RING_COLOR: 0xffffff,
  /** Cross color — black ink, calligraphy style */
  CROSS_COLOR: 0x000000,
} as const;

/**
 * Diamond-shaped (lozenge) mesh — sharp tips, widest in the middle.
 * Used for calligraphy strokes: thick for the downstroke, thin for the upstroke.
 */
function createLozengeMesh(length: number, width: number, color: number): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    0,          length / 2, 0,   // top tip
   -width / 2,  0,          0,   // left widest
    width / 2,  0,          0,   // right widest
    0,         -length / 2, 0,   // bottom tip
  ], 3));
  geo.setIndex([0, 1, 2,  1, 3, 2]);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: DESTINATION_MARKER_CONSTANTS.PULSE_MAX,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
}

/**
 * Builds the destination marker for the ascendant's move order target:
 * white hex outline ring + black calligraphy X (thick downstroke, thin upstroke).
 * The whole group pulses in opacity each frame.
 */
function createDestinationMarkerGroup(size: number): THREE.Group {
  const group = new THREE.Group();
  const arm = size * DESTINATION_MARKER_CONSTANTS.ARM_RATIO;

  // White hex outline ring
  const ringPoints: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i);
    ringPoints.push(new THREE.Vector3(size * Math.cos(angle), size * Math.sin(angle), 0));
  }
  const ring = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(ringPoints),
    new THREE.LineBasicMaterial({
      color: DESTINATION_MARKER_CONSTANTS.RING_COLOR,
      transparent: true,
      opacity: DESTINATION_MARKER_CONSTANTS.PULSE_MAX,
    }),
  );
  ring.renderOrder = RENDER_ORDER.GRID + 1;
  group.add(ring);

  // Thick calligraphy stroke — the \ diagonal (downstroke, broadest face of the pen)
  const thick = createLozengeMesh(
    arm * 1.85,
    arm * DESTINATION_MARKER_CONSTANTS.THICK_WIDTH_RATIO,
    DESTINATION_MARKER_CONSTANTS.CROSS_COLOR,
  );
  thick.rotation.z = Math.PI / 4;   // 45° → \ diagonal in y-up space
  thick.renderOrder = RENDER_ORDER.GRID + 1;
  group.add(thick);

  // Thin calligraphy stroke — the / diagonal (upstroke, narrow edge of the pen)
  const thin = createLozengeMesh(
    arm * 1.85,
    arm * DESTINATION_MARKER_CONSTANTS.THIN_WIDTH_RATIO,
    DESTINATION_MARKER_CONSTANTS.CROSS_COLOR,
  );
  thin.rotation.z = -Math.PI / 4;  // -45° → / diagonal in y-up space
  thin.renderOrder = RENDER_ORDER.GRID + 1;
  group.add(thin);

  group.visible = false;
  return group;
}

// ─── Props & Handle ───────────────────────────────────────────────────────────

export interface HexMapV2Props {
  tiles: HexTile[];
  cols: number;
  rows: number;
  seed?: number;
  hoveredHex: HexCoord | null;
  selectedHex: HexCoord | null;
  onHexClick: (coord: HexCoord) => void;
  onHexHover: (coord: HexCoord | null) => void;
  onAgentClick?: (agentId: string) => void;
  onArmyClick?: (armyId: string) => void;
  /** THR-1911 (Inspector plan § D10): a click on a place label opens that place. */
  onPlaceLabelClick?: (locationId: string) => void;
  /** River paths from worldgen — stored in ref for use by river rendering (Plan 03-02+) */
  riverPaths?: RiverPath[];
  /** Lake hex IDs from worldgen — stored in ref for use by lake coloring (Plan 03-01+) */
  lakeIds?: Int16Array;
  /** The political partition, projected from the `controls` edges Realms hold (THR-1155).
   *  Drives the red border, the seat markers and the realm label tier — all three of which
   *  used to read per-hex political stamps written once at worldgen, so the map could not
   *  move when a nation did. */
  realmProjection?: RealmProjection;
  /** THR-1902: Realm node id → its holder's heraldic index (`map.realmInk`). Borders, seat
   *  dots and capital rings take the holder's ink; a Realm missing here draws unheld ink. */
  realmHolderIndex?: ReadonlyMap<string, number>;
  /** The Area partition, projected from the graph (THR-1155). Drives the dotted geographic
   *  borders and the geographic label tier — both of which used to read a second region
   *  partition detected inside this component and joined to the graph by list position. */
  areaProjection?: AreaProjection;
  /** Location nodes to render as icons and labels (Plan 06-01+) */
  locations?: LocationNode[];
  /** Anomaly shimmer/halo data — all anomalies including undiscovered */
  anomalies?: import('./scene/AnomalyShimmerMesh').AnomalyShimmerData[];
  /** Pre-computed road paths from world graph for rendering */
  roadPaths?: import('./scene/RoadMesh').RoadPath[];
  /** Agent render data for Three.js sprite rendering (Plan 06-04+) */
  agents?: AgentRenderData[];
  /** Army render data for army indicator sprites (Plan 12-07+) */
  armies?: ArmyRenderData[];
  /** Ascendant reach-signature footprints (warhost/rift/wonder) — THR-554. */
  reachSignatureMarkers?: ReachSignatureMarker[];
  // THR-1898: trade roads, the unrest pulse and rival rings left the plain map; they
  // draw in the Trade and Trouble lenses (`hexLens`), and their words ride its hover.
  /** Battle/siege indicator data for combat overlays (Plan 12-07+) */
  battles?: BattleIndicatorData[];
  /** Thread line data — avatar-to-agent relationship lines (Attention UI) */
  threadLines?: ThreadLineData[];
  /** Company cluster data — enclosing ring + bond glyph per active company (THR-74) */
  companies?: CompanyRenderData[];
  /** Activity icon data — reach micro-icons for active encounters (Attention UI) */
  activityIcons?: ActivityIconData[];
  /** Strategic hex overlays — project dots and control pips per hex. */
  strategicOverlays?: Map<string, HexStrategicOverlay>;
  /**
   * Attention pool fill ratio 0.0-1.0 (pool / capacity).
   * Scales thread line opacity: depleted pool = dimmer lines.
   * Defaults to 1.0 (fully focused) when not provided.
   */
  attentionRatio?: number;
  /** Fog-of-war visibility map — keyed by "col,row". undefined = fog disabled (Plan 07-03+) */
  visibilityMap?: VisibilityMap;
  /** Whether the fog-of-war system is active. Default false. (Plan 07-03+) */
  fogEnabled?: boolean;
  /** Whether to render the organic shore (coastline) mesh. Default true. */
  showOrganicShore?: boolean;
  /** When true, suppresses label overlays (region/location). Use when a full-screen overlay covers the map. */
  overlayOpen?: boolean;
  /** CSS color string for the selected-hex tinted overlay (ascendant sphere color). Falls back to accent gold. */
  selectionColor?: string;
  /** Target hex for the ascendant's active move order. Shows a pulsing X destination marker. */
  moveDestinationHex?: HexCoord | null;
  /** Called (debounced) when the camera center hex changes — used by ambient audio context. */
  onCameraCenterHex?: (hex: HexCoord) => void;
  /**
   * The hex tooltip's place, keyed by hex ("col,row") — the hex's own place with everyone on
   * it and its kind word (`buildHexPlaceHovers`); drives the murmur tooltip (THR-22).
   */
  locationActivityMap?: Map<string, LocationActivitySummary & { kindWord?: string | null }>;
  /** Spotlighted agent id — when set, AgentPulseOverlay renders a flare on that agent's hex (THR-340). */
  spotlightedAgentId?: string | null;
  /** Thread/sphere color hex for the spotlight flare. Falls back to gold when omitted. */
  spotlightThreadColor?: string;
  /**
   * Interaction gate for follow-mode camera centering (THR-463).
   * Called on every hex change for the followed agent. Returns true to pan,
   * false to hold the camera. When omitted, camera always pans (legacy behaviour).
   */
  shouldCenterOnAgent?: (agentId: string) => boolean;
  /**
   * THR-1750 — the Dominion lens, prepared by GameView. `on` builds the lens group
   * (dim, Sovereign glow, gold frontier); off disposes it. `drops` (band-drop
   * badges) draw whether or not the lens is on.
   */
  dominionLens?: DominionLensVM | null;
  /**
   * THR-1900 — the First's hex, for the opening view and Centre on my First. Null before
   * the bond (`?firstunmet`) or with no god.
   */
  /** Story marks — the First to ring and name on the map; null before the bond. */
  storyFirst?: StoryFirstMark | null;
  /** Story marks — the First's hex even when the map draws no portrait for them (inside a town). */
  storyFirstHex?: HexCoord | null;
  /** The mortals the god holds a thread to, each with the road ahead of them (`map.heldMortals`). */
  heldMortals?: readonly MapHeldMortalVM[];
  /** The god's circle of influence around its presence (`map.godsCircle`), or null. */
  godsCircle?: GodsCircleMapVM | null;
  /** Ground held for the god (`map.heldGround`), or null. */
  heldGround?: HeldGroundMapVM | null;
  /** The roads a held mortal weighs, numbered on their hexes (`map.crossroadsRoads`), or null. */
  crossroadsMarks?: CrossroadsMapMarks | null;
  crossroadsHoveredRank?: number | null;
  onCrossroadsHover?: (rank: number | null) => void;
  onCrossroadsPress?: (rank: number) => void;
  /** The moves open to the god, marked on their hexes (`map.godMoves`). */
  godMoves?: readonly GodMoveVM[];
  /** The move the clock is held for, or null. */
  godMoveAskedId?: string | null;
  onGodMovePress?: (move: GodMoveVM) => void;
  /** True while the next click on the map chooses a hex (the god's own move): the pointer becomes a crosshair. */
  pickingHex?: boolean;
  /** Story marks — open and just-resolved scenes, from `buildStoryScenes`. */
  storyScenes?: readonly MapStorySceneVM[];
  /** Opens an open scene from its map tag. */
  onStorySceneClick?: (notificationId: string) => void;
  firstHex?: HexCoord | null;
  /** THR-1900 — the god's seat hex: the fallback when there is no First. */
  seatHex?: HexCoord | null;
  /** THR-1900 — the game tick, stamped on `ui_map_camera_jump` traces. */
  tick?: number;
  /**
   * THR-1878 — every lens but Dominion, prepared on the seam and drawn by the one
   * generic hex layer (`createHexLensLayer`). Built when set, disposed when null —
   * never alpha-hidden. Its hover lines join the hex tooltip.
   */
  hexLens?: HexLensVM | null;
  /**
   * THR-1914 — a card armed from the hand: its lit and dim-lit hexes and their hover lines.
   * Built when set, disposed when null (the host suppresses the lens meanwhile).
   */
  armedHighlight?: MapHighlightVM | null;
  /** THR-1750 — the hex tooltip's Dominion lines for a hovered hex (band line while the lens is on; drop line). */
  dominionTooltip?: (col: number, row: number) => {
    line?: { prefix: string; placeName: string | null; word: string; color: string; pressure?: string | null };
    drop?: { lead: string; line: string };
  } | null;
}

export interface HexMapV2Handle {
  /**
   * Smoothly pan (and optionally zoom) the camera to a hex coordinate over 500ms.
   * Matches the HexMapHandle contract from Phase 8 drop-in swap.
   */
  centerOn: (x: number, y: number, scale?: number) => void;
  /**
   * THR-1900 (D7) — centre on a hex at `FOCUS_ZOOM`, eased. Every "show me" calls this:
   * Centre on my First, the seat button, the eye icons, the Stage's and the Inspector's
   * "Show on map". Emits `ui_map_camera_jump`.
   */
  focusOn: (hex: HexCoord, reason?: MapCameraJumpReason) => void;
  /** THR-1900 — zoom × factor around the canvas centre, eased; false at the limit. */
  zoomBy: (factor: number) => boolean;
  /** THR-1900 — fit all the land the god knows into view (the whole grid with fog off). */
  showKnownLand: () => void;
  /** THR-1900 — pan by a share of the canvas (+x right, +y up). */
  panBy: (dx: number, dy: number) => void;
  /** THR-1901 — centre on a world point (y-up) at the current zoom: eased, or at once for a drag. */
  lookAt: (point: { x: number; y: number }, animate: boolean) => void;
  /** THR-1900 — the zoom and its limits now. */
  getCameraState: () => MapCameraState;
  /** THR-1900 — called now and on every zoom event; returns the unsubscribe. */
  subscribeCamera: (listener: (state: MapCameraState) => void) => () => void;
  /** THR-1900 — a First or a seat exists to centre on. */
  hasFocusTarget: () => boolean;
  /**
   * Enable or disable camera follow mode for a specific agent.
   * Pass null to stop following and free the camera.
   *
   * DORMANT (THR-2141): nothing calls this, so follow mode never switches on and the
   * pan in `useAgentAnimations` never runs. The map does not move the camera while time
   * runs; what players read as "the camera moving" was the clock (an armed card now
   * holds it). Wire a caller, or delete this with `camera/FollowMode.ts`.
   */
  setFollowAgent: (agentId: string | null) => void;
  /**
   * Get a snapshot of WebGL diagnostics (render stats, context info, error log).
   * Returns null if the renderer isn't initialized yet.
   */
  getDiagnostics: () => WebGLDiagnosticsSnapshot | null;
  /**
   * Get the current d3-zoom scale (k value).
   * Returns the default zoom if not yet initialized.
   */
  getZoomLevel: () => number;
  /**
   * Structural scene snapshot for debug/playtest assertions.
   * Counts currently mounted/visible scene elements without using screenshots.
   */
  snapshotScene: () => {
    hexCount: number;
    agentsVisible: number;
    locationsVisible: number;
    armiesVisible: number;
    battlesVisible: number;
    siegesVisible: number;
    threadLines: number;
    companyClusters: number;
    activityIcons: number;
    fogEnabled: boolean;
    layersActive: string[];
  };
  /**
   * Project a hex coordinate to viewport pixel coordinates.
   * Returns null when the projected position is outside the canvas viewport.
   */
  getViewportForHex: (col: number, row: number) => { x: number; y: number; visible: boolean } | null;
  /**
   * Inverse projection from viewport pixel coordinates to a hex coordinate.
   * Returns null when the pixel does not map to a valid map hex.
   */
  getHexAtViewport: (x: number, y: number) => { col: number; row: number } | null;
  /**
   * Spawn a sphere-colored particle burst at the given hex coordinate.
   * Particles expand radially and fade over PARTICLE_CONSTANTS.LIFETIME_MS ms.
   * No-op if the scene is not yet initialized.
   *
   * @param hexCol      - Target hex column
   * @param hexRow      - Target hex row
   * @param sphereColor - CSS color string (use getSphereColor from sphereIcons.ts)
   */
  spawnParticleBurst: (hexCol: number, hexRow: number, sphereColor: string) => void;
  /**
   * Trigger the anomaly reveal flash animation at a hex (shimmer → halo crossfade).
   * Also fires a particle burst in the anomaly's sphere color.
   * Call when an anomaly discovery encounter completes successfully.
   */
  triggerAnomalyReveal: (hexCol: number, hexRow: number, sphereColor: string) => void;
  /**
   * THR-1892 (plan THR-1877 § D5) — the map under the Stage: dim every hex but the lit
   * ones and ring the lit hex. Built on a focus, disposed on null; fades in over
   * `fadeMs` (0 = at once, the reduced-motion cut).
   */
  setStageFocus: (focus: StageMapFocus | null, options?: { fadeMs?: number }) => void;
  /** THR-1892 — the Stage layer's counts now, or null when no Stage dims the map. */
  getStageFocusState: () => { strength: number; lit: number; dimmed: number; options: number; hoveredOption: string | null } | null;
  /** THR-1897 — show one premonition option's dashed ring (its `col,row`); null hides them. Kept across a rebuild. */
  setStageOptionHover: (hexKey: string | null) => void;
  /**
   * THR-1892 (§ D6) — move the camera so the centroid of `hexKeys` lands at a viewport
   * point, at `zoom`. Resolves when the camera lands: `'eased'` after the transition,
   * `'cut'` when `instant`, `'stayed'` when it was already there or there is no map.
   * Additive: `centerOn` and `focusOn` are unchanged.
   */
  /** THR-1892 — the canvas's viewport rectangle (the visible map), or null before mount. */
  /** THR-1892 — a hex's centre in viewport pixels, on the canvas or not; null before mount. */
  projectHex: (col: number, row: number) => { x: number; y: number } | null;
  getCanvasRect: () => { left: number; top: number; right: number; bottom: number } | null;
  centerHexesAt: (hexKeys: readonly string[], screenPoint: { x: number; y: number }, options: { zoom: number; instant: boolean; clamp?: boolean }) => Promise<'eased' | 'cut' | 'stayed'>;
  /**
   * THR-2260 — if the camera sits outside the pan bound (the grid covers less than
   * `PAN_MIN_GRID_COVER` of the canvas), move it back inside: eased, or a cut when
   * `instant`. `'stayed'` when already inside or there is no map.
   */
  settlePanClamp: (options: { instant: boolean }) => Promise<'eased' | 'cut' | 'stayed'>;
}

/** One empty list for every render with no story scenes, so the overlay's effect does not restart. */
const EMPTY_STORY_SCENES: readonly MapStorySceneVM[] = [];
const EMPTY_HELD_MORTALS: readonly MapHeldMortalVM[] = [];
const EMPTY_GOD_MOVES: readonly GodMoveVM[] = [];

// ─── Selected hex ring geometry ──────────────────────────────────────────────

/**
 * Builds a flat-top hex outline as a LineLoop.
 * Uses a RingGeometry approximation is too circular for hex; instead, manually
 * create a 6-vertex loop matching the hex shape.
 */
function createHexRingMesh(size: number): THREE.LineLoop {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i);
    points.push(new THREE.Vector3(size * Math.cos(angle), size * Math.sin(angle), 0));
  }
  // Close the loop explicitly (LineLoop closes automatically, but push first again for clarity)
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color: 0xd4a040,       // --accent-gold per UI-SPEC
    linewidth: INTERACTION_CONSTANTS.SELECTED_RING_WIDTH,
    // Note: linewidth > 1 only works in WebGL1 with the ANGLE extension on some platforms.
    // The visual will degrade to 1px on unsupported hardware — this is acceptable for Phase 1.
    // Phase 7 can switch to a mesh-based outline if needed.
  });
  const ring = new THREE.LineLoop(geo, mat);
  ring.renderOrder = RENDER_ORDER.GRID + 1; // Above grid lines
  ring.visible = false;
  return ring;
}

/**
 * Builds a single-instance overlay mesh for hover highlight.
 * Positioned over the hovered hex each frame.
 */
function createHoverOverlayMesh(size: number): THREE.Mesh {
  const positions: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a0 = (Math.PI / 180) * (60 * i);
    const a1 = (Math.PI / 180) * (60 * ((i + 1) % 6));
    positions.push(0, 0, 0);
    positions.push(size * Math.cos(a0), size * Math.sin(a0), 0);
    positions.push(size * Math.cos(a1), size * Math.sin(a1), 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: INTERACTION_CONSTANTS.HOVER_OVERLAY_OPACITY,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = RENDER_ORDER.GRID + 2; // Above grid lines and ring
  mesh.visible = false;
  return mesh;
}

// ─── Selected hex tinted overlay ────────────────────────────────────────────

/**
 * Builds a hex-shaped filled overlay for the selected hex, tinted with the
 * ascendant's sphere color. Sits between the selection ring and hover overlay.
 */
function createSelectionOverlayMesh(size: number, color: string): THREE.Mesh {
  const positions: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a0 = (Math.PI / 180) * (60 * i);
    const a1 = (Math.PI / 180) * (60 * ((i + 1) % 6));
    positions.push(0, 0, 0);
    positions.push(size * Math.cos(a0), size * Math.sin(a0), 0);
    positions.push(size * Math.cos(a1), size * Math.sin(a1), 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const c = new THREE.Color();
  c.setStyle(color, THREE.SRGBColorSpace);
  const mat = new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: INTERACTION_CONSTANTS.SELECTION_OVERLAY_OPACITY,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = RENDER_ORDER.GRID + 1.5; // Between selection ring (+1) and hover overlay (+2)
  mesh.visible = false;
  return mesh;
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Three.js hex map renderer — Phase 7, Plan 03: fog, zoom LOD, roads, follow mode.
 *
 * Features:
 * - d3-zoom drives OrthographicCamera for pan/zoom/pinch (continuous, no tier snapping)
 * - Double-click zoom disabled
 * - centerOn() smoothly flies to target hex over 500ms
 * - Hover shows HTML tooltip (terrain name + coordinates)
 * - Click selects hex with gold ring outline
 * - Hovered hex shows subtle white overlay
 * - Frustum culling enabled on InstancedMesh (Three.js default)
 * - Fog of war: unexplored=dark fill, explored=static layers, visible=all (Plan 07-01)
 * - Zoom LOD: 4-tier visibility matrix with smooth fade transitions (Plan 07-01)
 * - Road network: solid major roads + dashed trails + bridge sprites (Plan 07-02)
 * - Follow mode: camera tracks agent hex changes, breaks on manual pan (Plan 07-03)
 *
 * NFP #7 (Performance): Three.js handles per-instance frustum culling via GPU vertex shader.
 * At 60K hexes with an orthographic camera, the GPU efficiently discards off-screen vertices.
 * mesh.frustumCulled = true (default) applies bounding-sphere culling at the InstancedMesh level.
 * Per-instance culling is a Phase 7 concern if profiling reveals issues.
 */
/**
 * THR-1878 (plan § D1) — which code builds each lens layer family. Dominion is
 * THR-1750's own layer, unchanged; every other lens is the one generic hex layer.
 * Keyed on `MapLensLayerKind`, so a new family without a factory is a compile error.
 */
export const LENS_LAYER_FACTORIES = {
  dominion: createDominionLensLayer,
  hex: createHexLensLayer,
} satisfies Record<MapLensLayerKind, (...args: never[]) => { group: THREE.Group; dispose(): void }>;

const HexMapV2 = forwardRef<HexMapV2Handle, HexMapV2Props>(
  function HexMapV2(
    { tiles, cols, rows, seed = 42, hoveredHex, selectedHex, onHexClick, onHexHover, onAgentClick, onArmyClick, onPlaceLabelClick, riverPaths, lakeIds, realmProjection: realmProjectionProp, realmHolderIndex: realmHolderIndexProp, areaProjection: areaProjectionProp, locations: locationsProp, anomalies: anomaliesProp, roadPaths: roadPathsProp, agents, armies, reachSignatureMarkers, battles, threadLines, companies, activityIcons, strategicOverlays, attentionRatio = 1.0, visibilityMap, fogEnabled = false, showOrganicShore = true, overlayOpen = false, selectionColor, moveDestinationHex, onCameraCenterHex, locationActivityMap, spotlightedAgentId, spotlightThreadColor, shouldCenterOnAgent, dominionLens, dominionTooltip, hexLens = null, armedHighlight = null, firstHex = null, seatHex = null, storyFirst = null, storyFirstHex = null, storyScenes = EMPTY_STORY_SCENES, heldMortals = EMPTY_HELD_MORTALS, godsCircle = null, heldGround = null, pickingHex = false, crossroadsMarks = null, crossroadsHoveredRank = null, onCrossroadsHover, onCrossroadsPress, godMoves = EMPTY_GOD_MOVES, godMoveAskedId = null, onGodMovePress, onStorySceneClick, tick = 0 },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef    = useRef<HTMLCanvasElement>(null);

    // The inputs the whole scene is built from keep their identity while their content is
    // unchanged (`stableByContent.ts`): the host hands each back as a new object whenever the
    // world's structure counter moves, and every such object used to rebuild the scene.
    const realmProjection = useStableByContent(realmProjectionProp);
    const realmHolderIndex = useStableByContent(realmHolderIndexProp);
    const areaProjection = useStableByContent(areaProjectionProp);
    const locations = useStableByContent(locationsProp);
    const anomalies = useStableByContent(anomaliesProp);
    const roadPaths = useStableByContent(roadPathsProp);

    // Worldgen data refs — available for scene setup (Plan 03-02+ will use these for river/lake rendering)
    const riverPathsRef = useRef<RiverPath[]>(riverPaths ?? []);
    const lakeIdsRef    = useRef<Int16Array>(lakeIds ?? new Int16Array(0));

    // Keep refs in sync with latest props (stable reference, no re-render needed)
    riverPathsRef.current = riverPaths ?? [];
    lakeIdsRef.current    = lakeIds ?? new Int16Array(0);

    // Camera and zoom refs — stable across renders
    const cameraRef   = useRef<THREE.OrthographicCamera | null>(null);
    const zoomRef     = useRef<import('d3').ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
    const destroyZoomRef = useRef<(() => void) | null>(null);
    /** THR-2221 — the camera as the last scene build left it; a rebuild of the same grid restores it. */
    const keptCameraRef = useRef<{ transform: import('d3').ZoomTransform; cols: number; rows: number } | null>(null);
    const setZoomTargetRef   = useRef<((wx: number, wy: number) => void) | null>(null);
    const clearZoomTargetRef = useRef<(() => void) | null>(null);
    /** THR-2260 — the pan clamp's switch and its pure clamp, from setupD3Zoom. */
    const setPanClampRef = useRef<((enabled: boolean) => void) | null>(null);
    const clampTransformRef = useRef<((t: d3.ZoomTransform) => d3.ZoomTransform) | null>(null);
    const stageHoldsMapRef = useRef(false);

    // Army and battle layer refs
    const armyLayerRef = useRef<ArmyLayerGroup | null>(null);
    const battleIndicatorLayerRef = useRef<BattleIndicatorLayerGroup | null>(null);
    const battleIndicatorSignatureRef = useRef<string>('');
    const anomalyShimmerLayerRef = useRef<AnomalyShimmerLayerGroup | null>(null);
    const locationRaritySignifierLayerRef = useRef<LocationRaritySignifierLayerGroup | null>(null);
    const reachSignatureSignifierLayerRef = useRef<ReachSignatureSignifierLayerGroup | null>(null);
    // THR-1750 — the Dominion lens and its drop badges (built incrementally, below).
    const dominionLensLayerRef = useRef<DominionLensLayer | null>(null);
    // THR-1878 — the generic hex lens layer, and the agents it draws one step up.
    const hexLensLayerRef = useRef<HexLensLayer | null>(null);
    const armedTargetsLayerRef = useRef<ArmedTargetsLayer | null>(null);
    const godsCircleLayerRef = useRef<GodsCircleLayer | null>(null);
    const heldGroundLayerRef = useRef<HeldGroundLayer | null>(null);
    const lensStepIdsRef = useRef<ReadonlySet<string>>(new Set());
    // THR-1892 — the Stage's dim and ring, built on a focus and disposed on null.
    const stageFocusLayerRef = useRef<StageFocusLayer | null>(null);
    const [stageFocus, setStageFocusState] = useState<{ focus: StageMapFocus; fadeMs: number } | null>(null);
    // THR-1897 — the premonition option the player is hovering, re-applied when the layer rebuilds.
    const stageOptionHoverRef = useRef<string | null>(null);
    // THR-2221 — the pointer over the canvas (canvas-local px), so a programmatic pan under a
    // still pointer re-aims the hover; mouse moves alone never see the map slide under them.
    const pointerRef = useRef<{ x: number; y: number } | null>(null);
    const onHexHoverRef = useRef(onHexHover);
    onHexHoverRef.current = onHexHover;
    const dominionDropLayerRef = useRef<DominionDropLayer | null>(null);
    // Bumped after every scene build so incremental layers re-attach to the new scene.
    const [sceneEpoch, setSceneEpoch] = useState(0);
    /** Bumped when the place layers alone were rebuilt, so their zoom and cover effects re-apply. */
    const [locationsEpoch, setLocationsEpoch] = useState(0);
    /** Moves whenever the scene or its place layers were rebuilt. */
    const placeLayersEpoch = sceneEpoch + locationsEpoch;
    /** The latest place list, for the scene build and the place-layer rebuild. */
    const locationsRef = useRef(locations);
    locationsRef.current = locations;
    /** The list the place layers were last built from. */
    const locationsBuiltRef = useRef<typeof locations>(undefined);
    /** Set by the scene build: disposes and rebuilds the place layers in the live scene. */
    const rebuildLocationLayersRef = useRef<(() => void) | null>(null);

    // Thread line and activity icon layer refs (Attention UI)
    const threadLineLayerRef = useRef<ThreadLineLayer | null>(null);
    const companyClusterLayerRef = useRef<CompanyClusterLayer | null>(null);
    const activityIconLayerRef = useRef<ActivityIconLayer | null>(null);
    // Strategic marker layer ref — project dots and control pips
    const strategicMarkerLayerRef = useRef<StrategicMarkerLayer | null>(null);
    // Attention ratio ref — kept in sync with prop, read by the animation loop.
    const attentionRatioRef = useRef<number>(attentionRatio);
    attentionRatioRef.current = attentionRatio;

    // Ambient audio callback ref — kept in sync with prop so zoom handler always calls latest version
    const onCameraCenterHexRef = useRef<((hex: HexCoord) => void) | undefined>(undefined);
    onCameraCenterHexRef.current = onCameraCenterHex;
    // Debounce timer for camera-center ambient updates
    const cameraCenterDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Particle burst ref — active bursts ticked each frame, consumed by tickParticleBursts
    const activeBurstsRef = useRef<ActiveBurst[]>([]);
    // Clock ref — exposed for imperative handle (anomaly reveal flash timing)
    const clockRef = useRef<THREE.Clock | null>(null);

    // Selection overlay ref — tinted hex fill for selected hex (ascendant sphere color)
    const selectionOverlayRef = useRef<THREE.Mesh | null>(null);

    // Destination marker ref — ascendant move order target, pulsed each frame
    const destinationMarkerRef = useRef<THREE.Group | null>(null);

    // Agent animation state refs — stable across renders, mutated by render loop
    const agentSpriteGroupRef = useRef<AgentSpriteGroup | null>(null);
    const animStatesRef = useRef<Map<string, AgentAnimState>>(new Map());
    const trailGroupRef = useRef<THREE.Group | null>(null);
    // Previous agent positions for movement detection (hex change diff + ring slot world position)
    const prevAgentPositionsRef = useRef<Map<string, AgentPrevPosition>>(new Map());
    // Location offset lookup for trail endpoints — rebuilt when locations change
    const locationOffsetRef = useRef<Map<string, { dx: number; dy: number }>>(new Map());
    locationOffsetRef.current = buildLocationOffsetLookup(locations);
    // Shared bbox ref: RegionLabelOverlay writes placed bboxes; LocationLabelOverlay reads to avoid overlaps
    const regionPlacedBBoxesRef = useRef<ScreenBBox[]>([]);
    // THR-1899: what the last place-name pass did (getMapChrome().labels)
    const labelPassStatsRef = useRef<LabelPassStats>(emptyLabelPassStats());

    // Fog culling refs — populated in scene init, read in fog update effect
    const fillResultRef        = useRef<HexFillMeshResult | null>(null);
    const landMeshRef          = useRef<THREE.InstancedMesh | null>(null);
    const waterMeshRef         = useRef<THREE.InstancedMesh | null>(null);
    /** Maps global tile index → { mesh, instanceIdx } for fast fog routing */
    const globalToMeshMapRef   = useRef<Map<number, { mesh: THREE.InstancedMesh; instanceIdx: number }> | null>(null);
    const originalColorsRef    = useRef<Float32Array | null>(null);
    const tileIndexByKeyRef    = useRef<Map<string, number> | null>(null);
    const parchmentTextureRef  = useRef<THREE.Texture | null>(null);
    const fogOverlayRef        = useRef<FogOverlayResult | null>(null);
    // Visibility map ref — kept in sync with prop for use without closure staleness
    const visibilityMapRef     = useRef<VisibilityMap | undefined>(visibilityMap);
    const fogEnabledRef        = useRef<boolean>(fogEnabled);

    // Keep fog refs in sync with latest props
    visibilityMapRef.current = visibilityMap;
    fogEnabledRef.current    = fogEnabled;

    // THR-1900 — the camera commands (focusOn, zoomBy, known land, pan, the opening view).
    const firstHexRef = useRef<HexCoord | null>(firstHex);
    const seatHexRef  = useRef<HexCoord | null>(seatHex);
    const tickRef     = useRef<number>(tick);
    const gridRef     = useRef({ cols, rows });
    firstHexRef.current = firstHex;
    seatHexRef.current  = seatHex;
    tickRef.current     = tick;
    gridRef.current     = { cols, rows };
    const mapCameraRef = useRef<MapCamera | null>(null);
    if (!mapCameraRef.current) {
      mapCameraRef.current = createMapCamera({
        canvas: () => canvasRef.current,
        zoom: () => zoomRef.current,
        visibilityMap: () => visibilityMapRef.current,
        fogEnabled: () => fogEnabledRef.current,
        tick: () => tickRef.current,
        grid: () => gridRef.current,
      });
    }
    const mapCamera = mapCameraRef.current;

    // ── Load parchment texture for fog-of-war overlay ──
    // THR-1902: the path is the palette's `fogUnexploredFill.texture`; a palette with a
    // flat tint loads nothing and the overlay draws the tint.
    useEffect(() => {
      const texturePath = getActivePalette().fogUnexploredFill.texture;
      if (!texturePath) return;
      const loader = new THREE.TextureLoader();
      loader.load(
        texturePath,
        (tex) => {
          // THR-1902: the overlay samples in world space, so the paper repeats across the
          // map; mirrored repeats meet edge to edge and hide the texture's own dark rim.
          tex.wrapS = THREE.MirroredRepeatWrapping;
          tex.wrapT = THREE.MirroredRepeatWrapping;
          tex.colorSpace = THREE.SRGBColorSpace;
          parchmentTextureRef.current = tex;
          // Update fog overlay texture if already created
          if (fogOverlayRef.current) {
            updateFogOverlayTexture(fogOverlayRef.current, tex);
          }
        },
        undefined,
        () => {
          console.warn('[FoW] Parchment texture failed to load, using solid fallback color');
        },
      );
    }, []);

    // Scene group refs for fog layer culling and zoom matrix
    const signifierGroupRef  = useRef<THREE.Group | null>(null);
    const locationGroupRef   = useRef<THREE.Group | null>(null);
    const settlementModelGroupRef  = useRef<THREE.Group | null>(null);
    /** The painted landmarks drawn from far away (capitals, cities, keeps, wonders). */
    const farLandmarkGroupRef = useRef<THREE.Group | null>(null);
    /** Painted landmark canvases, kept across scene rebuilds so each is painted once. */
    const landmarkCacheRef = useRef(createLandmarkCanvasCache());
    const roadGroupRef       = useRef<THREE.Group | null>(null);
    const riverGroupRef      = useRef<THREE.Group | null>(null);
    const gridLinesRef       = useRef<THREE.Mesh | null>(null);
    const elevTicksRef       = useRef<THREE.Mesh | null>(null);
    const borderRealmRef     = useRef<THREE.Mesh | null>(null);
    const geoBorderRef       = useRef<THREE.LineSegments | null>(null);
    const coastlineRef       = useRef<THREE.Group | null>(null);
    /** True while the painted ground (THR-2282) draws in place of the flat fill. */
    const paintedGroundActiveRef = useRef(false);
    const paintedGroundBakedRef = useRef(false);
    /** The painted picture, kept across scene rebuilds so the painter runs once per land, not per rebuild. */
    const paintedPictureRef = useRef<{ current: PaintedGroundPicture | null }>({ current: null });

    // Follow mode ref — mutable state, does not trigger re-renders
    const followModeRef = useRef<FollowModeState>(createFollowMode());

    // Camera interaction gate — stable ref updated each render so the animation hook
    // always sees the current predicate without being in its dependency array.
    const shouldCenterOnAgentRef = useRef<((agentId: string) => boolean) | null>(null);
    shouldCenterOnAgentRef.current = shouldCenterOnAgent ?? null;

    // WebGL diagnostics — captures render stats, context events, error log
    const diagnosticsRef = useRef<WebGLDiagnostics>(new WebGLDiagnostics());
    // Scene refs for diagnostics snapshot (renderer + scene needed at snapshot time)
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef    = useRef<THREE.Scene | null>(null);

    // Region label overlay state
    const [regionLabels, setRegionLabels] = useState<import('../../engine/regionTypes').RegionLabel[]>([]);
    // Location label overlay state — derived from locations prop
    const [locationLabels, setLocationLabels] = useState<LocationLabelData[]>([]);
    // Current d3-zoom scale level — tracked to drive label tier filtering
    const [zoomLevel, setZoomLevel] = useState<number>(CAMERA_CONSTANTS.DEFAULT_ZOOM);
    // Zoom tier state — drives useZoomLayerVisibility hook
    const [zoomTier, setZoomTier] = useState<ZoomTier>(getZoomTier(CAMERA_CONSTANTS.DEFAULT_ZOOM));
    const [zoomK, setZoomK] = useState<number>(CAMERA_CONSTANTS.DEFAULT_ZOOM);

    // Canvas dimensions for label overlays
    const [canvasDimensions, setCanvasDimensions] = useState({ w: 800, h: 600 });

    // Tooltip is delayed by TOOLTIP_HOVER_DELAY_MS — tooltipHex trails hoveredHex with a debounce.
    // hoveredHex updates instantly (for highlights); tooltipHex controls when the HTML overlay shows.
    // A map click hides it until the pointer reaches another hex (THR-1818).
    const { tooltipHex, suppressTooltip } = useHexTooltipDelay(hoveredHex);

    // Build a fast tile lookup map: "col,row" -> HexTile
    const tileLookup = useRef<Map<string, HexTile>>(new Map());
    useEffect(() => {
      const map = new Map<string, HexTile>();
      for (const tile of tiles) {
        map.set(hexKey(tile.coord.col, tile.coord.row), tile);
      }
      tileLookup.current = map;
    }, [tiles]);

    // ── Imperative handle ─────────────────────────────────────────
    useImperativeHandle(ref, () => ({
      centerOn(x: number, y: number, scale?: number) {
        const canvas = canvasRef.current;
        const zoom   = zoomRef.current;
        if (!canvas || !zoom) return;
        animateCameraTo(canvas, zoom, x, y, scale ?? CAMERA_CONSTANTS.DEFAULT_ZOOM);
      },
      focusOn(hex: HexCoord, reason?: MapCameraJumpReason) {
        mapCamera.focusOn(hex, reason);
      },
      zoomBy(factor: number) {
        return mapCamera.zoomBy(factor);
      },
      showKnownLand() {
        mapCamera.showKnownLand();
      },
      panBy(dx: number, dy: number) {
        mapCamera.panBy(dx, dy);
      },
      lookAt(point: { x: number; y: number }, animate: boolean) {
        mapCamera.lookAt(point, animate);
      },
      getCameraState() {
        return mapCamera.getState();
      },
      subscribeCamera(listener: (state: MapCameraState) => void) {
        return mapCamera.subscribe(listener);
      },
      hasFocusTarget() {
        return firstHexRef.current != null || seatHexRef.current != null;
      },
      setFollowAgent(agentId: string | null) {
        updateFollowTarget(followModeRef.current, agentId);
      },
      getDiagnostics(): WebGLDiagnosticsSnapshot | null {
        const renderer = rendererRef.current;
        const scene    = sceneRef.current;
        if (!renderer || !scene) return null;
        return diagnosticsRef.current.snapshot(renderer, scene);
      },
      getZoomLevel(): number {
        return zoomLevel;
      },
      snapshotScene() {
        const visibleChildrenCount = (group: THREE.Group | null): number =>
          group ? group.children.filter(child => child.visible).length : 0;

        const agentSpriteGroup = agentSpriteGroupRef.current;
        const agentVisibleCount = agentSpriteGroup
          ? [...agentSpriteGroup.spriteMap.values()].filter(entry => entry.sprite.visible).length
          : 0;

        // THR-1846: count the sprites the layer is drawing, not the prop — a prop
        // the layer never rebuilt from would otherwise read as visible.
        const { battles: battleCount, sieges: siegeCount } =
          countRenderedBattleIndicators(battleIndicatorLayerRef.current?.group ?? null);

        const layersActive: string[] = [];
        if (signifierGroupRef.current?.visible) layersActive.push('signifiers');
        if (locationGroupRef.current?.visible) layersActive.push('locations');
        if (agentSpriteGroup?.group.visible) layersActive.push('agents');
        if (armyLayerRef.current?.group.visible) layersActive.push('armies');
        if (battleIndicatorLayerRef.current?.group.visible) layersActive.push('battles');
        if (threadLineLayerRef.current?.group.visible) layersActive.push('threads');
        if (companyClusterLayerRef.current?.group.visible) layersActive.push('companyClusters');
        if (activityIconLayerRef.current?.group.visible) layersActive.push('activityIcons');
        if (fogEnabledRef.current) layersActive.push('fog');
        if (dominionLensLayerRef.current) layersActive.push(DOMINION_LENS_LAYER_NAME, `${HEX_LENS_LAYER_PREFIX}dominion`);
        if (hexLensLayerRef.current) layersActive.push(hexLensLayerRef.current.group.name);
        if ((dominionDropLayerRef.current?.count ?? 0) > 0) layersActive.push(DOMINION_DROP_LAYER_NAME);
        if (stageFocusLayerRef.current) layersActive.push(STAGE_FOCUS_LAYER_NAME);
        if (armedTargetsLayerRef.current) layersActive.push(ARMED_TARGETS_LAYER_NAME);

        return {
          hexCount: fillResultRef.current?.landMesh.count ?? tiles.length,
          agentsVisible: agentVisibleCount,
          locationsVisible: visibleChildrenCount(locationGroupRef.current),
          armiesVisible: visibleChildrenCount(armyLayerRef.current?.group ?? null),
          battlesVisible: battleCount,
          siegesVisible: siegeCount,
          threadLines: visibleChildrenCount(threadLineLayerRef.current?.group ?? null),
          companyClusters: visibleChildrenCount(companyClusterLayerRef.current?.group ?? null),
          activityIcons: visibleChildrenCount(activityIconLayerRef.current?.group ?? null),
          fogEnabled: fogEnabledRef.current,
          layersActive,
        };
      },
      getViewportForHex(col: number, row: number) {
        const camera = cameraRef.current;
        const canvas = canvasRef.current;
        if (!camera || !canvas) return null;

        const world = hexToWorld({ col, row }, HEX_CONSTANTS.HEX_SIZE);
        const local = worldToScreen(new THREE.Vector3(world.x, world.y, 0), camera, canvas);
        const rect = canvas.getBoundingClientRect();
        const viewportPoint = {
          x: rect.left + local.x,
          y: rect.top + local.y,
          visible: true,
        };

        const inViewport =
          viewportPoint.x >= rect.left &&
          viewportPoint.x <= rect.right &&
          viewportPoint.y >= rect.top &&
          viewportPoint.y <= rect.bottom;

        return inViewport ? viewportPoint : null;
      },
      getHexAtViewport(x: number, y: number) {
        const camera = cameraRef.current;
        const canvas = canvasRef.current;
        if (!camera || !canvas) return null;

        const rect = canvas.getBoundingClientRect();
        const localX = x - rect.left;
        const localY = y - rect.top;

        if (localX < 0 || localX > rect.width || localY < 0 || localY > rect.height) {
          return null;
        }

        return screenToHex(localX, localY, camera, canvas);
      },
      spawnParticleBurst(hexCol: number, hexRow: number, sphereColor: string): void {
        const scene = sceneRef.current;
        if (!scene) return;
        const burst = spawnParticleBurst(
          scene,
          hexCol,
          hexRow,
          HEX_CONSTANTS.HEX_SIZE,
          sphereColor,
          performance.now(),
        );
        activeBurstsRef.current.push(burst);
      },
      setStageFocus(focus: StageMapFocus | null, options?: { fadeMs?: number }) {
        setStageFocusState(focus ? { focus, fadeMs: Math.max(0, options?.fadeMs ?? 0) } : null);
        // THR-2260 — the Stage may frame an edge place in its right-hand window: no clamp while it holds the map.
        stageHoldsMapRef.current = focus !== null;
        setPanClampRef.current?.(focus === null);
      },
      getStageFocusState() {
        const layer = stageFocusLayerRef.current;
        return layer
          ? { strength: layer.strength, lit: layer.counts.lit, dimmed: layer.counts.dimmed, options: layer.counts.options, hoveredOption: layer.getHoveredOption() }
          : null;
      },
      setStageOptionHover(hexKey: string | null) {
        stageOptionHoverRef.current = hexKey;
        stageFocusLayerRef.current?.setHoveredOption(hexKey);
      },
      projectHex(col: number, row: number) {
        const camera = cameraRef.current;
        const canvas = canvasRef.current;
        if (!camera || !canvas) return null;
        const world = hexToWorld({ col, row }, HEX_CONSTANTS.HEX_SIZE);
        const local = worldToScreen(new THREE.Vector3(world.x, world.y, 0), camera, canvas);
        const rect = canvas.getBoundingClientRect();
        return { x: rect.left + local.x, y: rect.top + local.y };
      },
      getCanvasRect() {
        const r = canvasRef.current?.getBoundingClientRect();
        return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
      },
      settlePanClamp(options: { instant: boolean }) {
        const canvas = canvasRef.current;
        const zoom = zoomRef.current;
        const clamp = clampTransformRef.current;
        if (!canvas || !zoom || !clamp) return Promise.resolve('stayed' as const);
        const now = d3.zoomTransform(canvas);
        const next = clamp(now);
        if (next === now) return Promise.resolve('stayed' as const);
        if (options.instant) {
          d3.select(canvas).interrupt().call(zoom.transform, next);
          return Promise.resolve('cut' as const);
        }
        return new Promise<'eased'>(resolve => {
          d3.select(canvas)
            .transition()
            .duration(CAMERA_CONSTANTS.JUMP_TO_DURATION_MS)
            .call(zoom.transform, next)
            .on('end', () => resolve('eased'))
            .on('interrupt', () => resolve('eased'));
        });
      },
      centerHexesAt(hexKeys: readonly string[], screenPoint: { x: number; y: number }, options: { zoom: number; instant: boolean; clamp?: boolean }) {
        const canvas = canvasRef.current;
        const zoom = zoomRef.current;
        const worlds = hexKeys
          .map(key => key.split(',').map(Number))
          .filter(([c, r]) => Number.isFinite(c) && Number.isFinite(r))
          .map(([col, row]) => hexToWorld({ col, row }, HEX_CONSTANTS.HEX_SIZE));
        const target = centroid(worlds);
        if (!canvas || !zoom || !target) return Promise.resolve('stayed' as const);
        const rect = canvas.getBoundingClientRect();
        const [minK, maxK] = zoom.scaleExtent();
        const k = Math.max(minK, Math.min(maxK, options.zoom));
        const centre = centreForWorldAt(target, { x: screenPoint.x - rect.left, y: screenPoint.y - rect.top }, { w: rect.width, h: rect.height }, k);
        const unclamped = d3.zoomIdentity.translate(-centre.x * k, centre.y * k).scale(k);
        // THR-2260 — the Stage's close re-centre stays inside the pan bound.
        const next = options.clamp && clampTransformRef.current ? clampTransformRef.current(unclamped) : unclamped;
        const now = d3.zoomTransform(canvas);
        if (Math.abs(now.k - next.k) < 1e-6 && Math.abs(now.x - next.x) < 0.5 && Math.abs(now.y - next.y) < 0.5) {
          return Promise.resolve('stayed' as const);
        }
        // THR-2221 — the map moved under a still pointer: re-aim the hover at what is under it now.
        const reaimHover = () => {
          const p = pointerRef.current;
          const camera = cameraRef.current;
          if (!p || !camera) return;
          onHexHoverRef.current(screenToHex(p.x, p.y, camera, canvas) ?? null);
        };
        if (options.instant) {
          d3.select(canvas).interrupt().call(zoom.transform, next);
          reaimHover();
          return Promise.resolve('cut' as const);
        }
        return new Promise<'eased'>(resolve => {
          d3.select(canvas)
            .transition()
            .duration(CAMERA_CONSTANTS.JUMP_TO_DURATION_MS)
            .call(zoom.transform, next)
            .on('end', () => { reaimHover(); resolve('eased'); })
            .on('interrupt', () => { reaimHover(); resolve('eased'); });
        });
      },
      triggerAnomalyReveal(hexCol: number, hexRow: number, sphereColor: string): void {
        // Fire particle burst
        const scene = sceneRef.current;
        if (scene) {
          const burst = spawnParticleBurst(
            scene, hexCol, hexRow, HEX_CONSTANTS.HEX_SIZE, sphereColor, performance.now(),
          );
          activeBurstsRef.current.push(burst);
        }
        // Trigger shimmer → halo crossfade
        const anomalyLayer = anomalyShimmerLayerRef.current;
        if (anomalyLayer) {
          const clock = clockRef.current;
          triggerAnomalyRevealFlash(anomalyLayer, hexCol, hexRow, clock?.getElapsedTime() ?? 0);
        }
      },
    }));

    // ── Three.js lifecycle ─────────────────────────────────────────
    useEffect(() => {
      const container = containerRef.current;
      const canvas    = canvasRef.current;
      if (!container || !canvas) return;
      if (tiles.length === 0) return;

      let hexScene: ReturnType<typeof createHexScene> | null = null;
      let rafId = 0;

      try {
        const { width, height } = container.getBoundingClientRect();
        const w = width  || 800;
        const h = height || 600;
        hexScene = createHexScene(canvas, w, h);
        // How many times the whole map scene has been built this session. A rebuild blanks
        // every town and road for a moment, so it should happen only when the map itself changes.
        container.dataset.sceneBuilds = String(Number(container.dataset.sceneBuilds ?? '0') + 1);
        const { renderer, scene, camera } = hexScene;

        cameraRef.current = camera;
        rendererRef.current = renderer;
        sceneRef.current = scene;
        setSceneEpoch(e => e + 1);
        diagnosticsRef.current.attach(canvas, renderer);
        setCanvasDimensions({ w, h });

        // Build fill mesh — split into land (stencil-tested) + water (normal) InstancedMeshes.
        // Land mesh only renders where stencil = 1 (set by CoastlineMesh stencil write pass).
        // Water mesh renders as full hexagonal shapes with no stencil constraints.
        // Pass lakeIds so lake hexes (lakeId >= 0) are classified as water (Plan 03-01).
        const lakeIdsArg = lakeIdsRef.current.length > 0 ? lakeIdsRef.current : undefined;
        const fillResult = createHexFillMesh(tiles, seed, lakeIdsArg);
        fillResult.landMesh.frustumCulled = true;
        fillResult.waterMesh.frustumCulled = true;
        scene.add(fillResult.landMesh);
        scene.add(fillResult.waterMesh);
        fillResultRef.current = fillResult;
        landMeshRef.current = fillResult.landMesh;
        waterMeshRef.current = fillResult.waterMesh;


        // Build fog overlay mesh — parchment layer floating above all scene content
        const fogOverlay = createFogOverlayMesh(tiles, cols, rows, parchmentTextureRef.current);
        scene.add(fogOverlay.mesh);
        scene.add(fogOverlay.backgroundPlane);
        fogOverlayRef.current = fogOverlay;

        // Apply current visibility state to the new overlay immediately.
        // useFogCulling only re-runs on visibilityMap/fogEnabled changes —
        // if the scene rebuilds without those changing, the overlay would
        // stay fully opaque (all hexes unexplored) without this.
        if (fogEnabledRef.current && visibilityMapRef.current) {
          for (const [key, hexVis] of visibilityMapRef.current) {
            setFogOverlayAlpha(fogOverlay, key, hexVis.state === 'unexplored' ? 1.0 : 0.0);
          }
          flushFogOverlay(fogOverlay);
        } else if (!fogEnabledRef.current) {
          fogOverlay.mesh.visible = false;
          fogOverlay.backgroundPlane.visible = false;
        }

        // Build global-to-mesh routing map for fog update (avoids re-scanning index arrays each fog update)
        const globalToMeshMap = new Map<number, { mesh: THREE.InstancedMesh; instanceIdx: number }>();
        for (let i = 0; i < fillResult.landTileIndices.length; i++) {
          globalToMeshMap.set(fillResult.landTileIndices[i], { mesh: fillResult.landMesh, instanceIdx: i });
        }
        for (let i = 0; i < fillResult.waterTileIndices.length; i++) {
          globalToMeshMap.set(fillResult.waterTileIndices[i], { mesh: fillResult.waterMesh, instanceIdx: i });
        }
        globalToMeshMapRef.current = globalToMeshMap;

        // Build original color cache for fog culling (Plan 07-01)
        // Stored in refs — fog update useEffect reads these without re-running scene init
        const { colors, indexByKey } = buildOriginalColorCache(
          tiles,
          seed,
          lakeIdsArg,
        );
        originalColorsRef.current = colors;
        tileIndexByKeyRef.current = indexByKey;

        // Build grid lines (skip entirely when opacity is 0 for seamless look)
        let gridLines: THREE.Mesh | null = null;
        if (HEX_CONSTANTS.GRID_LINE_OPACITY > 0) {
          gridLines = createHexGridLines(tiles);
          scene.add(gridLines);
        }
        gridLinesRef.current = gridLines;

        // Build coastline overlay — organic stencil boundary + ocean blue overlay (Phase 07.1)
        const coastlineMesh = createCoastlineMesh(tiles, cols, rows, seed, lakeIdsRef.current.length > 0 ? lakeIdsRef.current : undefined);
        coastlineRef.current = coastlineMesh;
        scene.add(coastlineMesh);

        // The painted ground (THR-2282) — a theme that carries a `paintedGround` look draws
        // the ground as one painted, lit surface. It takes the fill's slot, so the flat fill
        // and the coastline overlay are hidden and the coastline ref released (no later
        // effect can re-show it). The fill meshes stay built: fog routing reads them.
        const paintedLook = getActivePalette().paintedGround;
        const paintedGround = paintedLook
          ? createPaintedGroundMesh(tiles, cols, rows, seed, paintedLook, lakeIdsArg)
          : null;
        paintedGroundActiveRef.current = paintedGround !== null;
        if (paintedGround && paintedLook) {
          // Paint it once into a picture; the frame loop then draws one textured quad.
          // Rivers are painted into the ground, so they share the sea's shore and colour.
          const riverField = riverPathsRef.current.length > 0
            ? createRiverFieldMesh(riverPathsRef.current, tiles, seed, lakeIdsArg)
            : null;
          bakePaintedGround(paintedGround, renderer, paintedPictureRef.current, riverField);
          if (riverField) {
            riverField.geometry.dispose();
            (riverField.material as THREE.Material).dispose();
          }
          paintedGroundBakedRef.current = paintedGround.baked;
          scene.add(paintedGround.mesh);
          fillResult.landMesh.visible = false;
          fillResult.waterMesh.visible = false;
          coastlineMesh.visible = false;
          coastlineRef.current = null;
          if (gridLines) {
            (gridLines.material as THREE.MeshBasicMaterial).opacity = paintedLook.gridOpacity;
            if (paintedLook.gridOpacity <= 0) {
              gridLines.visible = false;
              gridLinesRef.current = null;
            }
          }
        }

        // Build elevation tick marks — caterpillar-style marks on steep hex edges (Plan 03-03)
        // Renders at RENDER_ORDER.ELEVATION_TICKS (3), above grid lines, below rivers
        const elevTicks = createElevationTicks(tiles);
        scene.add(elevTicks);
        elevTicksRef.current = elevTicks;
        if (paintedGround) {
          // Relief light replaces the tick marks on the painted ground.
          elevTicks.visible = false;
          elevTicksRef.current = null;
        }

        // Build river overlay — curved blue quad strips above terrain (Plan 03-02)
        // Renders at RENDER_ORDER.RIVERS (4), above grid lines, overlaying terrain without changing hex color
        let riverMesh: THREE.Group | null = null;
        // On the painted ground the rivers are already in the picture; the overlay is the fallback.
        if (riverPathsRef.current.length > 0 && !paintedGround?.riversPainted) {
          riverMesh = createRiverMesh(riverPathsRef.current, tiles, seed, lakeIdsArg);
          scene.add(riverMesh);
        }
        riverGroupRef.current = riverMesh;

        // Build geographic region borders — dim, ephemeral borders between geographic regions
        // Renders at RENDER_ORDER.GEO_BORDERS, below political borders
        let geoBorderMesh: THREE.Mesh | null = null;
        if (areaProjection && areaProjection.hexAreaId.size > 0) {
          geoBorderMesh = createGeoBorderMesh(areaProjection, realmProjection?.hexRealmId ?? new Map(), tiles);
          scene.add(geoBorderMesh);
        }
        geoBorderRef.current = geoBorderMesh;

        // Build the realm border — one red quad-strip tier around the ground each Realm
        // holds (THR-1155). Renders at RENDER_ORDER.BORDERS, above geographic borders.
        // The province tier is gone: *draw only what is held*.
        let borderRealmMesh: THREE.Mesh | null = null;
        let capitalMarkers: THREE.Group | null = null;
        if (realmProjection && realmProjection.hexRealmId.size > 0) {
          borderRealmMesh = createBorderMesh(realmProjection, tiles, { holderIndexByRealm: realmHolderIndex, seed }).realmMesh;
          scene.add(borderRealmMesh);

          capitalMarkers = createCapitalMarkers(realmProjection, realmHolderIndex);
          scene.add(capitalMarkers);
        }
        borderRealmRef.current = borderRealmMesh;

        // Build road network — solid major roads + dashed trails (Plan 07-02)
        // Renders at RENDER_ORDER.ROADS, initially hidden (zoom matrix controls visibility)
        const roadGroup = createRoadMesh(
          roadPaths ?? [],
          tiles,
        );
        scene.add(roadGroup);
        roadGroupRef.current = roadGroup;

        // Build set of hex keys that have centered (full/medium) location icons.
        // Signifiers on these hexes are hidden to avoid overlapping with the location art.
        const centeredLocationHexes = new Set<string>();
        if (locationsRef.current) {
          for (const loc of locationsRef.current) {
            const iconDef = LOCATION_ICON_REGISTRY[loc.locationType as keyof typeof LOCATION_ICON_REGISTRY];
            if (iconDef && CENTERED_SIZE_CLASSES.has(iconDef.sizeClass)) {
              centeredLocationHexes.add(hexKey(loc.hexCol, loc.hexRow));
            }
          }
        }

        // Build signifier sprites — landscape icons for each land hex (Plan 05-02)
        // Renders at RENDER_ORDER.SIGNIFIERS (7), above borders, below location overlays.
        // Hidden by default; visible only at regional+ zoom (k >= SIGNIFIER_ZOOM_THRESHOLD).
        const signifierGroup = createSignifierMesh(tiles, seed, centeredLocationHexes);
        scene.add(signifierGroup);
        signifierGroup.visible = false; // Hidden until zoom reaches regional tier
        // A theme (or the `?symbols=` review switch) may draw no symbols at all: on the
        // painted ground the paint carries the terrain. The group then stays hidden and
        // its ref released, so no zoom or fog effect re-shows it.
        signifierGroupRef.current = resolveTerrainSymbolStyle() === null ? null : signifierGroup;

        // Build location icon sprites — settlement and landmark icons (Plan 06-01)
        // Renders at RENDER_ORDER.LOCATIONS (8), above signifiers.
        // Hidden by default; visible only at regional+ zoom (k >= LOCATION_ICON_THRESHOLD).
        // The place layers (icons, painted landmarks, rarity marks, names, city models) are
        // built by a function of their own: the world's places change about once a game day
        // (a waypoint comes and goes, a lair is cleared, a hamlet is founded), and a change
        // there now rebuilds these layers alone instead of the whole scene.
        const disposeLocationLayers = () => {
          for (const group of [locationGroupRef.current, farLandmarkGroupRef.current]) {
            if (!group) continue;
            scene.remove(group);
            for (const child of group.children) {
              if (child instanceof THREE.Sprite) {
                (child.material as THREE.SpriteMaterial).map?.dispose();
                child.material.dispose();
              }
            }
          }
          locationGroupRef.current = null;
          farLandmarkGroupRef.current = null;
          if (locationRaritySignifierLayerRef.current) {
            scene.remove(locationRaritySignifierLayerRef.current.signifierGroup);
            locationRaritySignifierLayerRef.current.dispose();
            locationRaritySignifierLayerRef.current = null;
          }
          if (settlementModelGroupRef.current) {
            scene.remove(settlementModelGroupRef.current);
            disposeSettlementModelMesh(settlementModelGroupRef.current);
            settlementModelGroupRef.current = null;
          }
        };
        const buildLocationLayers = () => {
          const locations = locationsRef.current;
          let locationGroup: THREE.Group | null = null;
          if (locations && locations.length > 0) {
            // THR-1902: a capital's ring takes the ink of the Realm claiming its hex.
            const unheldInk = getActivePalette().borderInkUnheld;
            const capitalInkAt = realmProjection
              ? (col: number, row: number): string | null => {
                  const realmId = realmProjection.hexRealmId.get(`${col},${row}`);
                  return realmId ? capitalInk(realmHolderIndex?.get(realmId) ?? -1, unheldInk) : null;
                }
              : undefined;
            // On the painted map the named places are painted landmarks; the big ones go
            // into their own group so they can be drawn from far away too.
            const farLandmarks = getActivePalette().paintedGround ? new THREE.Group() : null;
            locationGroup = createLocationIconMesh(
              locations,
              capitalInkAt,
              farLandmarks ? { cache: landmarkCacheRef.current, farGroup: farLandmarks } : undefined,
            );
            scene.add(locationGroup);
            locationGroup.visible = false; // Hidden until zoom reaches regional tier
            if (farLandmarks) {
              scene.add(farLandmarks);
              farLandmarks.visible = false; // Shown by the zoom effect below
            }
            farLandmarkGroupRef.current = farLandmarks;

            // A place under the uncharted cover is not drawn. `useFogCulling` re-runs only
            // when the cover changes, so new sprites take the cover as it stands now.
            if (fogEnabledRef.current && visibilityMapRef.current) {
              for (const child of locationGroup.children) {
                const key = (child.userData as { hexKey?: string }).hexKey;
                if (!key) continue;
                child.visible = isLayerVisibleForHex(visibilityMapRef.current.get(key)?.state ?? 'unexplored', 'location');
              }
            }

            const rarityLayer = createLocationRaritySignifierLayer(locations);
            scene.add(rarityLayer.signifierGroup);
            rarityLayer.signifierGroup.visible = false;
            locationRaritySignifierLayerRef.current = rarityLayer;

            // Derive location label data from location nodes
            const labelData: LocationLabelData[] = locations.map(loc => ({
              id: `loc-${loc.hexCol}-${loc.hexRow}-${loc.name}`,
              ...(loc.id ? { nodeId: loc.id } : {}),
              name: loc.name,
              hexCol: loc.hexCol,
              hexRow: loc.hexRow,
              importance: LOCATION_IMPORTANCE_MAP[loc.locationType as keyof typeof LOCATION_IMPORTANCE_MAP] ?? 'small',
              locationType: loc.locationType,
              // THR-1960: the icon pass draws no undiscovered anomaly, so neither does its name
              ...(loc.isAnomalyLocation && !loc.discoveredByExploration ? { hidden: true } : {}),
            }));
            setLocationLabels(labelData);
          } else {
            locationRaritySignifierLayerRef.current = null;
            setLocationLabels([]);
          }
          locationGroupRef.current = locationGroup;

          // Build 3D city models — for city/capital locations (asynchronous, fail-soft)
          // Renders at same zoom tier as location icons (regional+).
          // Group is added to scene immediately; GLTF instances appear once loaded.
          // The painted map draws settlements as landmarks instead (see above).
          if (locations && locations.length > 0 && !farLandmarkGroupRef.current) {
            const settlementModelGroup = createSettlementModelMesh(locations, scene);
            settlementModelGroup.visible = false; // Hidden until zoom reaches regional tier
            settlementModelGroupRef.current = settlementModelGroup;
          }
          locationsBuiltRef.current = locations;
        };
        buildLocationLayers();
        rebuildLocationLayersRef.current = () => {
          // The new layers take the old ones' zoom state at once, so no frame draws
          // without them; the zoom and cover effects then re-apply on `placeLayersEpoch`.
          const shown = {
            icons: locationGroupRef.current?.visible,
            far: farLandmarkGroupRef.current?.visible,
            rarity: locationRaritySignifierLayerRef.current?.signifierGroup.visible,
            models: settlementModelGroupRef.current?.visible,
          };
          disposeLocationLayers();
          buildLocationLayers();
          if (locationGroupRef.current && shown.icons !== undefined) locationGroupRef.current.visible = shown.icons;
          if (farLandmarkGroupRef.current && shown.far !== undefined) farLandmarkGroupRef.current.visible = shown.far;
          if (locationRaritySignifierLayerRef.current && shown.rarity !== undefined) {
            locationRaritySignifierLayerRef.current.signifierGroup.visible = shown.rarity;
          }
          if (settlementModelGroupRef.current && shown.models !== undefined) settlementModelGroupRef.current.visible = shown.models;
        };

        // Build agent sprites — single sprite per agent with material swap (Plan 06-04)
        // Renders at RENDER_ORDER.AGENTS (9), above location icons.
        const agentSpriteGroup = createAgentSpriteMesh(agents ?? []);
        scene.add(agentSpriteGroup.group);
        agentSpriteGroupRef.current = agentSpriteGroup;
        agentSpriteGroup.lensStepIds = lensStepIdsRef.current;

        // Kick off portrait loading (fire-and-forget — fail-soft)
        if ((agents ?? []).length > 0) {
          void loadAgentPortraits(agentSpriteGroup, agents ?? []);
        }

        // Army layer is built incrementally via useEffect on `armies` prop
        // (see "Incremental army layer rebuild" effect below).
        // Pre-warm the coat of arms texture cache so first army render is fast.
        void preloadCoatOfArmsTextures(ARMY_TEXTURE_SIZE);

        // Build battle indicator layer — battle/siege overlays at combat hexes (Plan 12-07)
        // Renders at RENDER_ORDER.BATTLE_INDICATORS (10.8), above armies, below events.
        // Refilled in place by the "Incremental battle indicator rebuild" effect below.
        const battleIndicatorGroup = createBattleIndicatorLayer(battles ?? []);
        scene.add(battleIndicatorGroup.group);
        battleIndicatorLayerRef.current = battleIndicatorGroup;
        battleIndicatorSignatureRef.current = battleIndicatorSignature(battles ?? []);

        // Build thread line layer — avatar-to-agent relationship lines (Attention UI)
        // Renders at RENDER_ORDER.THREADS (9.5), below agent sprites.
        const threadLineLayer = createThreadLineMesh();
        scene.add(threadLineLayer.group);
        threadLineLayerRef.current = threadLineLayer;

        // Build company cluster layer — enclosing ring + bond glyph per active company (THR-74).
        // Renders at RENDER_ORDER.COMPANY_CLUSTER (9.6), below agent dots.
        const companyClusterLayer = createCompanyClusterMesh();
        scene.add(companyClusterLayer.group);
        companyClusterLayerRef.current = companyClusterLayer;
        companyClusterLayer.rebuild(companies ?? []);

        // Build activity icon layer — reach micro-icons for active encounters (Attention UI)
        // Renders at RENDER_ORDER.ACTIVITY_ICONS (10.9), above battle indicators, below events.
        const activityIconLayer = createActivityIconLayer();
        scene.add(activityIconLayer.group);
        activityIconLayerRef.current = activityIconLayer;

        // Build strategic marker layer — project dots + control pips on hex map.
        // Renders between locations (9) and agents (10).
        const strategicMarkerLayer = createStrategicMarkerLayer();
        scene.add(strategicMarkerLayer.group);
        strategicMarkerLayerRef.current = strategicMarkerLayer;

        // Build anomaly shimmer/halo layer — undiscovered glow + discovered ring
        if (anomalies && anomalies.length > 0) {
          const anomalyLayer = createAnomalyShimmerLayer(anomalies);
          scene.add(anomalyLayer.shimmerGroup);
          scene.add(anomalyLayer.haloGroup);
          anomalyLayer.shimmerGroup.visible = false; // Hidden until regional+ zoom
          anomalyLayer.haloGroup.visible = false;
          anomalyShimmerLayerRef.current = anomalyLayer;
        }

        // Create movement trail group — Line segments that fade over TRAIL_FADE_DURATION
        const trailGroup = createMovementTrailMesh();
        scene.add(trailGroup);
        trailGroupRef.current = trailGroup;

        // Initialize animation state map (shared ref — mutated by render loop)
        const animStates = animStatesRef.current;
        animStates.clear();

        // Generate HTML region labels (Plan 04-03; THR-1155).
        // Both tiers now read a projection of the graph: the realm name sits over the
        // ground its Realm holds, the area name over that Area's own hexes.
        if (
          (realmProjection && realmProjection.realms.length > 0)
          || (areaProjection && areaProjection.areas.length > 0)
        ) {
          const allLabels = [
            ...(realmProjection ? generateRealmLabels(realmProjection) : []),
            ...(areaProjection ? generateAreaLabels(areaProjection) : []),
            ...generateRiverLabels(riverPathsRef.current, seed),
          ];
          setRegionLabels(allLabels);
        } else {
          setRegionLabels([]);
        }

        // Selected hex ring (initially hidden)
        const selectionRing = createHexRingMesh(HEX_CONSTANTS.HEX_SIZE);
        scene.add(selectionRing);

        // Selected hex tinted overlay — ascendant sphere color (initially hidden)
        const selOverlay = createSelectionOverlayMesh(
          HEX_CONSTANTS.HEX_SIZE,
          selectionColor ?? '#d4a040',
        );
        scene.add(selOverlay);
        selectionOverlayRef.current = selOverlay;

        // Destination marker: pulsing white ring + X cross for active move order target
        const destinationMarker = createDestinationMarkerGroup(HEX_CONSTANTS.HEX_SIZE);
        scene.add(destinationMarker);
        destinationMarkerRef.current = destinationMarker;

        const updateDestinationMarker = (hex: HexCoord | null) => {
          if (hex) {
            const world = hexToWorld(hex, HEX_CONSTANTS.HEX_SIZE);
            destinationMarker.position.set(world.x, world.y, 0.1);
            destinationMarker.visible = true;
          } else {
            destinationMarker.visible = false;
          }
        };
        (canvas as HTMLCanvasElement & { _updateDestinationMarker?: (h: HexCoord | null) => void })
          ._updateDestinationMarker = updateDestinationMarker;
        updateDestinationMarker(moveDestinationHex ?? null);

        // Hover overlay mesh (initially hidden)
        const hoverOverlay = createHoverOverlayMesh(HEX_CONSTANTS.HEX_SIZE);
        scene.add(hoverOverlay);

        // Set up d3-zoom — attaches to canvas, drives OrthographicCamera
        const { zoom, setZoomTarget, clearZoomTarget, setPanClamp, clampTransform, destroy } = setupD3Zoom(canvas, camera, cols, rows);
        zoomRef.current = zoom;
        setPanClampRef.current = setPanClamp;
        clampTransformRef.current = clampTransform;
        // A rebuild under an open Stage keeps the clamp off.
        setPanClamp(!stageHoldsMapRef.current);
        destroyZoomRef.current = destroy;
        setZoomTargetRef.current = setZoomTarget;
        clearZoomTargetRef.current = clearZoomTarget;

        // Track zoom level for label tier filtering and layer visibility (Plan 07-01)
        // Visibility toggling is handled by useZoomLayerVisibility hook — zoom handler just updates state.
        // THR-1900 (D8): seeded from the transform actually applied, never from DEFAULT_ZOOM,
        // so the opening frame draws the tier it is at. Also tells the control cluster.
        onZoomK(zoom, canvas, 'labels', (k) => {
          setZoomLevel(k);
          setZoomTier(getZoomTier(k));
          setZoomK(k);
          mapCamera.notify();
        });

        // Break follow mode on manual pan (user-initiated zoom events have sourceEvent)
        zoom.on('zoom.follow', (event: d3.D3ZoomEvent<HTMLCanvasElement, unknown>) => {
          if (event.sourceEvent && (
            event.sourceEvent.type === 'mousemove' ||
            event.sourceEvent.type === 'pointermove' ||
            event.sourceEvent.type === 'touchmove'
          )) {
            followModeRef.current.active = false;
          }
        });

        // Notify ambient audio system when camera center hex changes (debounced)
        zoom.on('zoom.ambient', (event: d3.D3ZoomEvent<HTMLCanvasElement, unknown>) => {
          if (!onCameraCenterHexRef.current) return;
          const transform = event.transform;
          const canvas = canvasRef.current;
          if (!canvas) return;
          const centerX = (canvas.width / 2 - transform.x) / transform.k;
          const centerY = (canvas.height / 2 - transform.y) / transform.k;
          const hex = worldToHex(centerX, centerY, HEX_CONSTANTS.HEX_SIZE);
          if (cameraCenterDebounceRef.current !== null) {
            clearTimeout(cameraCenterDebounceRef.current);
          }
          cameraCenterDebounceRef.current = setTimeout(() => {
            onCameraCenterHexRef.current?.(hex);
            cameraCenterDebounceRef.current = null;
          }, AMBIENT_CONTEXT_DEBOUNCE_MS);
        });

        // Update selection ring + tinted overlay when selectedHex prop changes
        // This runs inside the effect on mount; prop changes are handled separately below.
        const updateSelectionRing = (hex: HexCoord | null) => {
          if (hex) {
            const world = hexToWorld(hex, HEX_CONSTANTS.HEX_SIZE);
            selectionRing.position.set(world.x, world.y, 0.1); // slight Z offset above fill mesh
            selectionRing.visible = true;
            selOverlay.position.set(world.x, world.y, 0.05);
            selOverlay.visible = true;
          } else {
            selectionRing.visible = false;
            selOverlay.visible = false;
          }
        };

        // Store update function for prop-change effect
        (canvas as HTMLCanvasElement & { _updateSelectionRing?: (h: HexCoord | null) => void })
          ._updateSelectionRing = updateSelectionRing;

        updateSelectionRing(selectedHex);

        // THR-1900 (D8) — the opening view. ZOOM-05's hero-local close-up on the retinue is
        // retired: the run opens centred on the First with all known land in view
        // (k = clamp(fitKnownLand, 6, 10)), applied with no animation; falls back to the seat,
        // the known land's centre, or (fog off) the whole-grid fit.
        // THR-2221 — but only on the first build. The scene rebuilds when its inputs change
        // (locations, anomalies, the realm projection…), which a running clock does often;
        // re-applying the opening each time snapped the camera back to the First on every
        // rebuild — the "camera that follows Kael" of warm playtest round 4. A rebuild of the
        // same grid keeps the camera where the player (or the Stage) left it.
        const kept = keptCameraRef.current;
        keptCameraRef.current = null;
        if (kept && kept.cols === cols && kept.rows === rows) {
          d3.select(canvas).call(zoom.transform, kept.transform);
        } else {
          mapCamera.applyOpening(firstHexRef.current, seatHexRef.current);
        }

        // Render loop
        const clock = new THREE.Clock();
        clockRef.current = clock;
        function animate() {
          rafId = requestAnimationFrame(animate);
          diagnosticsRef.current.recordFrame();
          // Advance agent bezier hop animations (no-op if no active animations)
          const spriteGroup = agentSpriteGroupRef.current;
          if (spriteGroup) {
            tickAgentAnimations(animStates, spriteGroup.animationTargets);
            tickAvatarPulse(spriteGroup, clock.getElapsedTime());
          }
          // Fade and dispose expired movement trail segments
          const tGroup = trailGroupRef.current;
          if (tGroup) updateTrails(tGroup);
          // Pulse destination marker (ascendant move order X)
          const destMarker = destinationMarkerRef.current;
          if (destMarker?.visible) {
            const t = clock.getElapsedTime();
            const pulse = DESTINATION_MARKER_CONSTANTS.PULSE_MIN
              + (DESTINATION_MARKER_CONSTANTS.PULSE_MAX - DESTINATION_MARKER_CONSTANTS.PULSE_MIN)
              * (0.5 + 0.5 * Math.sin(t * DESTINATION_MARKER_CONSTANTS.PULSE_SPEED));
            for (const child of destMarker.children) {
              // Works for both LineBasicMaterial (ring) and MeshBasicMaterial (lozenges)
              ((child as THREE.LineLoop | THREE.Mesh).material as THREE.Material & { opacity: number }).opacity = pulse;
            }
          }
          // Pulse battle/siege indicators
          const battleLayer = battleIndicatorLayerRef.current;
          if (battleLayer && battleLayer.materials.length > 0) {
            tickBattleIndicators(battleLayer, clock.getElapsedTime());
          }
          // Pulse anomaly shimmer/halo effects
          const anomalyLayer = anomalyShimmerLayerRef.current;
          if (anomalyLayer) {
            tickAnomalyShimmers(anomalyLayer, clock.getElapsedTime());
          }
          const rarityLayer = locationRaritySignifierLayerRef.current;
          if (rarityLayer) {
            tickLocationRaritySignifiers(rarityLayer, clock.getElapsedTime());
          }
          // Pulse the rift signature glyph (warhost/wonder are static) — THR-554
          const reachSigLayer = reachSignatureSignifierLayerRef.current;
          if (reachSigLayer) {
            tickReachSignatureSignifiers(reachSigLayer, clock.getElapsedTime());
          }
          // Tick thread lines, activity icons, and strategic markers (Attention UI)
          const threadLineLayer = threadLineLayerRef.current;
          const activityIconLayer = activityIconLayerRef.current;
          const strategicMarkerLayer = strategicMarkerLayerRef.current;
          if (threadLineLayer || activityIconLayer || strategicMarkerLayer) {
            const elapsedS = clock.getElapsedTime();
            if (threadLineLayer) {
              threadLineLayer.tick(elapsedS, attentionRatioRef.current);
            }
            if (activityIconLayer) {
              activityIconLayer.tick(elapsedS);
            }
            if (strategicMarkerLayer) {
              strategicMarkerLayer.tick(elapsedS);
            }
          }
          // Tick sphere-colored particle bursts (action activation feedback)
          if (activeBurstsRef.current.length > 0) {
            activeBurstsRef.current = tickParticleBursts(
              scene,
              activeBurstsRef.current,
              performance.now(),
            );
          }
          renderer.render(scene, camera);
        }
        animate();

        // Resize observer
        const resizeObserver = new ResizeObserver(entries => {
          for (const entry of entries) {
            const { width: rw, height: rh } = entry.contentRect;
            if (rw > 0 && rh > 0 && hexScene) {
              resizeHexScene(hexScene, rw, rh);
              // Re-sync camera frustum from current d3-zoom transform
              // (resizeHexScene only updates renderer size, not camera)
              if (zoomRef.current && cameraRef.current) {
                const currentTransform = d3.zoomTransform(canvas);
                syncCameraToZoom(cameraRef.current, currentTransform, rw, rh);
              }
              setCanvasDimensions({ w: rw, h: rh });
              // THR-1901 — the view changed size without a zoom event: the minimap's
              // view rectangle (a camera subscriber) must follow the new canvas.
              mapCameraRef.current?.notify();
            }
          }
        });
        resizeObserver.observe(container);

        // Cleanup
        return () => {
          cancelAnimationFrame(rafId);
          resizeObserver.disconnect();
          // Remove zoom listeners (Plan 04-03, Plan 07-03)
          zoom.on('zoom.labels', null);
          zoom.on('zoom.follow', null);
          zoom.on('zoom.ambient', null);
          if (cameraCenterDebounceRef.current !== null) {
            clearTimeout(cameraCenterDebounceRef.current);
            cameraCenterDebounceRef.current = null;
          }
          // THR-2221 — keep the camera for the next scene build of the same grid.
          keptCameraRef.current = { transform: d3.zoomTransform(canvas), cols, rows };
          paintedGround?.dispose();
          destroy();
          zoomRef.current = null;
          destroyZoomRef.current = null;
          setZoomTargetRef.current = null;
          clearZoomTargetRef.current = null;
          setPanClampRef.current = null;
          clampTransformRef.current = null;
          cameraRef.current = null;
          // Clear scene-bound refs
          fillResultRef.current = null;
          landMeshRef.current = null;
          waterMeshRef.current = null;
          globalToMeshMapRef.current = null;
          originalColorsRef.current = null;
          tileIndexByKeyRef.current = null;
          signifierGroupRef.current = null;
          locationGroupRef.current = null;
          farLandmarkGroupRef.current = null;
          if (settlementModelGroupRef.current) {
            disposeSettlementModelMesh(settlementModelGroupRef.current);
            settlementModelGroupRef.current = null;
          }
          roadGroupRef.current = null;
          riverGroupRef.current = null;
          coastlineRef.current = null;
          gridLinesRef.current = null;
          elevTicksRef.current = null;
          borderRealmRef.current = null;
          geoBorderRef.current = null;
          // Dispose remaining particle bursts on unmount
          for (const burst of activeBurstsRef.current) {
            scene.remove(burst.points);
            burst.points.geometry.dispose();
            (burst.points.material as THREE.PointsMaterial).dispose();
          }
          activeBurstsRef.current = [];
          scene.clear();
          fillResult.landMesh.geometry.dispose();
          fillResult.landMesh.material instanceof THREE.Material && fillResult.landMesh.material.dispose();
          fillResult.waterMesh.geometry.dispose();
          fillResult.waterMesh.material instanceof THREE.Material && fillResult.waterMesh.material.dispose();
          gridLines?.geometry.dispose();
          // Dispose coastline mesh children geometries and materials
          for (const child of coastlineMesh.children) {
            if (child instanceof THREE.Mesh) {
              child.geometry.dispose();
              if (Array.isArray(child.material)) {
                for (const mat of child.material) mat.dispose();
              } else {
                child.material.dispose();
              }
            }
          }
          // Dispose elevation tick geometry and material
          elevTicks.geometry.dispose();
          if (Array.isArray(elevTicks.material)) {
            for (const mat of elevTicks.material) mat.dispose();
          } else {
            (elevTicks.material as THREE.Material).dispose();
          }
          // Dispose river mesh children geometries and materials
          if (riverMesh) {
            for (const child of riverMesh.children) {
              if (child instanceof THREE.Mesh) {
                child.geometry.dispose();
                if (Array.isArray(child.material)) {
                  for (const mat of child.material) mat.dispose();
                } else {
                  child.material.dispose();
                }
              }
            }
          }
          // Dispose road group geometries and materials (Plan 07-02)
          for (const child of roadGroup.children) {
            if (child instanceof THREE.Mesh) {
              child.geometry.dispose();
              if (Array.isArray(child.material)) {
                for (const mat of child.material) mat.dispose();
              } else {
                (child.material as THREE.Material).dispose();
              }
            } else if (child instanceof THREE.Sprite) {
              (child.material as THREE.SpriteMaterial).map?.dispose();
              child.material.dispose();
            }
          }
          // Dispose border meshes
          if (borderRealmMesh) {
            borderRealmMesh.geometry.dispose();
            (borderRealmMesh.material as THREE.Material).dispose();
            // THR-1932 — the crown outline is the border's child.
            for (const child of borderRealmMesh.children) {
              if (child instanceof THREE.Mesh) {
                child.geometry.dispose();
                (child.material as THREE.Material).dispose();
              }
            }
          }
          // Dispose capital markers
          if (capitalMarkers) {
            for (const child of capitalMarkers.children) {
              if (child instanceof THREE.Points) {
                child.geometry.dispose();
                (child.material as THREE.Material).dispose();
              }
            }
          }
          // Dispose signifier sprite materials and textures
          for (const child of signifierGroup.children) {
            if (child instanceof THREE.Sprite) {
              (child.material as THREE.SpriteMaterial).map?.dispose();
              child.material.dispose();
            }
          }
          // Dispose the place layers (icons, landmarks, rarity marks, city models)
          rebuildLocationLayersRef.current = null;
          disposeLocationLayers();
          // Dispose army and battle indicator layers
          if (armyLayerRef.current) {
            armyLayerRef.current.dispose();
            armyLayerRef.current = null;
          }
          if (battleIndicatorLayerRef.current) {
            battleIndicatorLayerRef.current.dispose();
            battleIndicatorLayerRef.current = null;
          }
          if (anomalyShimmerLayerRef.current) {
            anomalyShimmerLayerRef.current.dispose();
            anomalyShimmerLayerRef.current = null;
          }
          if (locationRaritySignifierLayerRef.current) {
            locationRaritySignifierLayerRef.current.dispose();
            locationRaritySignifierLayerRef.current = null;
          }
          if (reachSignatureSignifierLayerRef.current) {
            reachSignatureSignifierLayerRef.current.dispose();
            reachSignatureSignifierLayerRef.current = null;
          }
          if (threadLineLayerRef.current) {
            threadLineLayerRef.current.dispose();
            threadLineLayerRef.current = null;
          }
          if (companyClusterLayerRef.current) {
            companyClusterLayerRef.current.dispose();
            companyClusterLayerRef.current = null;
          }
          if (activityIconLayerRef.current) {
            activityIconLayerRef.current.dispose();
            activityIconLayerRef.current = null;
          }
          if (strategicMarkerLayerRef.current) {
            strategicMarkerLayerRef.current.dispose();
            strategicMarkerLayerRef.current = null;
          }
          // Dispose agent sprite groups
          agentSpriteGroup.dispose();
          agentSpriteGroupRef.current = null;
          // Dispose movement trail segments
          const finalTrailGroup = trailGroupRef.current;
          if (finalTrailGroup) {
            for (const child of finalTrailGroup.children) {
              if (child instanceof THREE.Line) {
                child.geometry.dispose();
                (child.material as THREE.Material).dispose();
              }
            }
          }
          trailGroupRef.current = null;
          selectionRing.geometry.dispose();
          selOverlay.geometry.dispose();
          (selOverlay.material as THREE.Material).dispose();
          selectionOverlayRef.current = null;
          hoverOverlay.geometry.dispose();
          diagnosticsRef.current.dispose();
          rendererRef.current = null;
          sceneRef.current = null;
          hexScene?.dispose();
        };
      } catch (err) {
        console.error('[HexMapV2] Three.js initialization failed:', err);
        diagnosticsRef.current.addLog('error', 'init', `Init failed: ${err instanceof Error ? err.message : String(err)}`);
        if (canvas) canvas.dataset.failed = 'true';
        return () => {
          diagnosticsRef.current.dispose();
          rendererRef.current = null;
          sceneRef.current = null;
          if (hexScene) hexScene.dispose();
        };
      }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // NOTE: `agents` is intentionally excluded — agent position updates are handled
    // incrementally by the animation useEffect below (line ~950). Including agents here
    // would tear down and recreate the entire Three.js scene every tick, destroying
    // animation state (prevPositions, animStates, trailGroup) and preventing movement
    // animations from ever triggering.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // `locations` is left out too: the place layers follow it by themselves (the effect below).
    }, [tiles, cols, rows, seed, riverPaths, realmProjection, realmHolderIndex, areaProjection, anomalies, roadPaths]);

    // ── Places changed: rebuild their layers alone ──
    // Declared after the scene effect, so a commit that rebuilds the scene has already
    // drawn the new list and this one finds nothing to do.
    useEffect(() => {
      if (!rebuildLocationLayersRef.current || locationsBuiltRef.current === locations) return;
      rebuildLocationLayersRef.current();
      setLocationsEpoch(epoch => epoch + 1);
    }, [locations]);

    // The zoom as last applied, for readers outside React's render (THR-1899).
    const zoomStateRef = useRef({ k: zoomK, tier: zoomTier });
    zoomStateRef.current = { k: zoomK, tier: zoomTier };

    // THR-1899: markers that place names step aside for, as screen boxes, per label pass.
    const getMarkerObstacles = useCallback(
      () => computeMarkerObstacleBoxes(
        agentSpriteGroupRef.current,
        cameraRef.current,
        canvasDimensions.w,
        canvasDimensions.h,
        ZOOM_BAND_OF_TIER[zoomStateRef.current.tier],
      ),
      [canvasDimensions.w, canvasDimensions.h],
    );

    // ── Debug bridge: getMapChrome() — THR-1902 registers `fog`, THR-1899 the zoom band, markers and labels ──
    useEffect(() => {
      if (!import.meta.env.DEV || !window.__DEBUG) return;
      window.__DEBUG._registerMapChromeBridge({
        get: () => {
          const { k, tier } = zoomStateRef.current;
          const band = ZOOM_BAND_OF_TIER[tier];
          const byKind: Partial<Record<MapMarkerKind, number>> = {};
          const visibleByKind: Partial<Record<MapMarkerKind, number>> = {};
          const drawnPx: Partial<Record<MapMarkerKind, number>> = {};
          for (const entry of agentSpriteGroupRef.current?.spriteMap.values() ?? []) {
            byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
            if (entry.sprite.visible) {
              visibleByKind[entry.kind] = (visibleByKind[entry.kind] ?? 0) + 1;
              drawnPx[entry.kind] = Math.round(entry.sprite.scale.x * k * 100) / 100;
            }
          }
          const sizePx: Partial<Record<MapMarkerKind, number | null>> = {};
          for (const kind of MAP_MARKER_KINDS) sizePx[kind] = markerSizePx(kind, band);
          return {
            fog: getFogOverlayStatus(fogOverlayRef.current),
            ground: {
              mode: paintedGroundActiveRef.current ? 'painted' : 'flat',
              palette: getActivePalette().id,
              baked: paintedGroundActiveRef.current && paintedGroundBakedRef.current,
            },
            k,
            tier,
            band,
            markers: { byKind, visibleByKind, sizePx, drawnPx },
            labels: { ...labelPassStatsRef.current },
            // THR-1900 — the control cluster's buttons and the opening view.
            controls: (() => {
              const cam = mapCamera.getState();
              return mapControlStates({
                ...zoomLimits(cam.k, cam.minK, cam.maxK),
                hasFocusTarget: firstHexRef.current != null || seatHexRef.current != null,
              });
            })(),
            opening: mapCamera.getOpening(),
            // THR-1903 — place types that drew the fallback mark (Law 58).
            placeIcons: getPlaceIconStatus(),
            // THR-1901 — open or folded, who chose, and the view rectangle in minimap px.
            minimap: getMinimapStatus(),
          };
        },
      });
    }, []);

    // ── Fog update — delegated to useFogCulling hook ──
    useFogCulling({
      visibilityMap,
      fogEnabled,
      landMesh: landMeshRef,
      waterMesh: waterMeshRef,
      globalToMeshMap: globalToMeshMapRef,
      originalColors: originalColorsRef,
      tileIndexByKey: tileIndexByKeyRef,
      signifierGroup: signifierGroupRef,
      locationGroup: locationGroupRef,
      fogOverlay: fogOverlayRef,
    });

    // ── Zoom layer visibility — delegated to useZoomLayerVisibility hook ──
    useZoomLayerVisibility({
      zoomTier,
      zoomK,
      sceneEpoch: placeLayersEpoch,
      groups: {
        signifiers: signifierGroupRef,
        locations: locationGroupRef,
        cityModels: settlementModelGroupRef,
        roads: roadGroupRef,
        rivers: riverGroupRef,
        gridLines: gridLinesRef,
        elevTicks: elevTicksRef,
        geoBorder: geoBorderRef,
        borderRealm: borderRealmRef,
        coastline: coastlineRef,
      },
      agentSpriteGroup: agentSpriteGroupRef,
      trailGroup: trailGroupRef,
    });

    // ── Far landmarks: shown at every zoom, grown a little when zoomed out ──
    useEffect(() => {
      const far = farLandmarkGroupRef.current;
      if (!far) return;
      far.visible = ZOOM_VISIBILITY_MATRIX.landmarks[zoomTier];
      scaleFarLandmarks(far, farLandmarkBoost(zoomK));
    }, [zoomTier, zoomK, placeLayersEpoch]);

    // ── Far landmarks under the uncharted cover: a place nobody has seen is not drawn ──
    useEffect(() => {
      const far = farLandmarkGroupRef.current;
      if (!far) return;
      for (const child of far.children) {
        const hexKey = (child.userData as { hexKey?: string }).hexKey;
        if (!hexKey) continue;
        child.visible = !fogEnabled || !visibilityMap
          || (visibilityMap.get(hexKey)?.state ?? 'unexplored') !== 'unexplored';
      }
    }, [visibilityMap, fogEnabled, placeLayersEpoch]);

    // ── Anomaly shimmer/halo zoom sync — same visibility tier as locations ──
    useEffect(() => {
      const anomalyLayer = anomalyShimmerLayerRef.current;
      const locGroup = locationGroupRef.current;
      if (!anomalyLayer) return;
      const visible = locGroup?.visible ?? false;
      anomalyLayer.shimmerGroup.visible = visible;
      anomalyLayer.haloGroup.visible = visible;
    }, [zoomTier, placeLayersEpoch]);

    useEffect(() => {
      const rarityLayer = locationRaritySignifierLayerRef.current;
      const locGroup = locationGroupRef.current;
      if (!rarityLayer) return;
      rarityLayer.signifierGroup.visible = locGroup?.visible ?? false;
    }, [zoomTier, placeLayersEpoch]);

    // Reach-signature signifier zoom sync — same visibility tier as locations (THR-554)
    useEffect(() => {
      const layer = reachSignatureSignifierLayerRef.current;
      const locGroup = locationGroupRef.current;
      if (!layer) return;
      layer.signifierGroup.visible = locGroup?.visible ?? false;
    }, [zoomTier, placeLayersEpoch]);

    // Toggle organic shore (coastline) mesh visibility
    useEffect(() => {
      if (coastlineRef.current) {
        coastlineRef.current.visible = showOrganicShore;
      }
    }, [showOrganicShore]);

    // ── Incremental battle indicator rebuild (THR-1846) ──
    // Battles and sieges start and end mid-run without touching any prop the scene
    // build keys on, so the layer is refilled here. The list is recomputed every
    // tick; the signature skips the rebuild when the drawn set is unchanged.
    useEffect(() => {
      const layer = battleIndicatorLayerRef.current;
      if (!layer) return;
      const next = battles ?? [];
      const signature = battleIndicatorSignature(next);
      if (signature === battleIndicatorSignatureRef.current) return;
      rebuildBattleIndicatorLayer(layer, next);
      battleIndicatorSignatureRef.current = signature;
    }, [battles]);

    // ── Incremental army layer rebuild when armies prop changes ──
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      // Dispose old army layer
      if (armyLayerRef.current) {
        scene.remove(armyLayerRef.current.group);
        armyLayerRef.current.dispose();
        armyLayerRef.current = null;
      }

      if (!armies || armies.length === 0) return;

      // Preload coat of arms textures (instant if already cached), then build layer
      void preloadCoatOfArmsTextures(ARMY_TEXTURE_SIZE).then(() => {
        if (!sceneRef.current) return;
        console.debug('[ArmyLayer] Building army layer for', armies.length, 'armies after texture preload');
        const armyLayerGroup = createArmyLayer(armies);
        sceneRef.current.add(armyLayerGroup.group);
        armyLayerRef.current = armyLayerGroup;
      });
    }, [armies]);

    // ── Incremental reach-signature signifier rebuild (THR-554) ──
    // Keyed on markers (not the scene build) so warhost/rift footprints appear
    // as their effects resolve mid-run — a rift/warhost never touches the
    // `locations` prop, so the main scene effect would not rebuild for them.
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (reachSignatureSignifierLayerRef.current) {
        scene.remove(reachSignatureSignifierLayerRef.current.signifierGroup);
        reachSignatureSignifierLayerRef.current.dispose();
        reachSignatureSignifierLayerRef.current = null;
      }

      const markers = reachSignatureMarkers ?? [];
      if (markers.length === 0) return;

      const layer = createReachSignatureSignifierLayer(markers);
      // Every marker implies a location exists (rift/warhost anchor on one,
      // wonder is one), so the location group's visibility is the correct gate.
      layer.signifierGroup.visible = locationGroupRef.current?.visible ?? false;
      scene.add(layer.signifierGroup);
      reachSignatureSignifierLayerRef.current = layer;
    }, [reachSignatureMarkers]);


    // ── Dominion lens (THR-1750): built on toggle, never alpha-hidden ──
    useEffect(() => {
      const scene = sceneRef.current;
      if (dominionLensLayerRef.current) {
        dominionLensLayerRef.current.group.parent?.remove(dominionLensLayerRef.current.group);
        dominionLensLayerRef.current.dispose();
        dominionLensLayerRef.current = null;
      }
      if (!scene || !dominionLens?.on) return;
      try {
        const layer = LENS_LAYER_FACTORIES.dominion(dominionLens);
        scene.add(layer.group);
        dominionLensLayerRef.current = layer;
      } catch (err) {
        console.warn('[HexMapV2] Dominion lens build failed; lens left off', err);
      }
      // Keyed on the lens parts, not the VM object: a new drops list must not rebuild the lens.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dominionLens?.on, dominionLens?.hexes, dominionLens?.edges, sceneEpoch]);

    // ── Hex lenses (THR-1878 § D3): one generic layer, built on toggle, never alpha-hidden ──
    const lensTiles = useMemo<LensTile[]>(
      () => tiles.map(t => ({ col: t.coord.col, row: t.coord.row, isWater: isWaterTerrain(t.terrain) })),
      [tiles],
    );
    useEffect(() => {
      const scene = sceneRef.current;
      if (hexLensLayerRef.current) {
        hexLensLayerRef.current.group.parent?.remove(hexLensLayerRef.current.group);
        hexLensLayerRef.current.dispose();
        hexLensLayerRef.current = null;
      }
      let stepIds: ReadonlySet<string> = new Set();
      if (scene && hexLens) {
        try {
          const layer = LENS_LAYER_FACTORIES.hex(hexLens, lensTiles);
          // A rebuild (new VM or a scene epoch) sizes and bands its marks at once, so badges
          // never wait for the next zoom change (THR-1898 review gate).
          updateHexLensZoom(layer, ZOOM_BAND_OF_TIER[zoomStateRef.current.tier], zoomStateRef.current.k);
          scene.add(layer.group);
          hexLensLayerRef.current = layer;
          stepIds = layer.agentStepIds;
        } catch (err) {
          console.warn('[HexMapV2] hex lens build failed; lens left off', err);
        }
      }
      // The agent layer draws the lens's mortals one step up (Threads' medallions).
      lensStepIdsRef.current = stepIds;
      const agentGroup = agentSpriteGroupRef.current;
      if (agentGroup) {
        agentGroup.lensStepIds = stepIds;
        updateZoomVisibility(agentGroup, zoomStateRef.current.tier, zoomStateRef.current.k);
      }
    }, [hexLens, lensTiles, sceneEpoch]);

    // Lens marks follow MAP_MARKERS' bands (a heading arrow is hidden at full-world zoom);
    // badges keep LENS_BADGE_PX on screen at every zoom inside their bands (THR-1898).
    useEffect(() => {
      const layer = hexLensLayerRef.current;
      if (!layer) return;
      updateHexLensZoom(layer, ZOOM_BAND_OF_TIER[zoomTier], zoomK);
    }, [zoomTier, zoomK, hexLens]);

    // ── The god's circle of influence: rebuilt when the presence moves or the circle grows ──
    // Held ground: rebuilt when the set of held places changes (a key of their hexes).
    const heldGroundKey = heldGround ? `${heldGround.reach}|${heldGround.places.map(p => `${p.col},${p.row}`).join(';')}` : '';
    useEffect(() => {
      const scene = sceneRef.current;
      if (heldGroundLayerRef.current) {
        heldGroundLayerRef.current.group.parent?.remove(heldGroundLayerRef.current.group);
        heldGroundLayerRef.current.dispose();
        heldGroundLayerRef.current = null;
      }
      if (!scene || !heldGround || heldGround.places.length === 0) return;
      try {
        const layer = createHeldGroundLayer(heldGround, cols, rows);
        scene.add(layer.group);
        heldGroundLayerRef.current = layer;
      } catch {
        // NFP #4 — a map without the held-ground line is still a map.
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [heldGroundKey, cols, rows, sceneEpoch]);

    const godsCircleCol = godsCircle?.centre.col;
    const godsCircleRow = godsCircle?.centre.row;
    const godsCircleRadius = godsCircle?.radius;
    useEffect(() => {
      const scene = sceneRef.current;
      if (godsCircleLayerRef.current) {
        godsCircleLayerRef.current.group.parent?.remove(godsCircleLayerRef.current.group);
        godsCircleLayerRef.current.dispose();
        godsCircleLayerRef.current = null;
      }
      if (!scene || godsCircleCol == null || godsCircleRow == null || godsCircleRadius == null) return;
      try {
        const layer = createGodsCircleLayer({ centre: { col: godsCircleCol, row: godsCircleRow }, radius: godsCircleRadius }, cols, rows);
        scene.add(layer.group);
        godsCircleLayerRef.current = layer;
      } catch (err) {
        console.warn('[HexMapV2] gods-circle build failed; the map is left without it', err);
      }
    }, [godsCircleCol, godsCircleRow, godsCircleRadius, cols, rows, sceneEpoch]);

    // ── An armed card (THR-1914, Inspector plan § D9 way 3): built while armed, never alpha-hidden ──
    useEffect(() => {
      const scene = sceneRef.current;
      if (armedTargetsLayerRef.current) {
        armedTargetsLayerRef.current.group.parent?.remove(armedTargetsLayerRef.current.group);
        armedTargetsLayerRef.current.dispose();
        armedTargetsLayerRef.current = null;
      }
      if (!scene || !armedHighlight) return;
      try {
        const layer = createArmedTargetsLayer(armedHighlight, lensTiles);
        scene.add(layer.group);
        armedTargetsLayerRef.current = layer;
      } catch (err) {
        console.warn('[HexMapV2] armed-targets build failed; the map is left unlit', err);
      }
    }, [armedHighlight, lensTiles, sceneEpoch]);

    // ── The Stage (THR-1892, plan THR-1877 § D5): built on a focus, never alpha-hidden ──
    useEffect(() => {
      const scene = sceneRef.current;
      if (stageFocusLayerRef.current) {
        stageFocusLayerRef.current.group.parent?.remove(stageFocusLayerRef.current.group);
        stageFocusLayerRef.current.dispose();
        stageFocusLayerRef.current = null;
      }
      if (!scene || !stageFocus) return;
      let layer: StageFocusLayer;
      try {
        layer = createStageFocusLayer(stageFocus.focus, lensTiles);
      } catch (err) {
        console.warn('[HexMapV2] Stage focus build failed; the map is left undimmed', err);
        return;
      }
      scene.add(layer.group);
      stageFocusLayerRef.current = layer;
      layer.setHoveredOption(stageOptionHoverRef.current);
      // The dim fades in with the camera ease; reduced motion (fadeMs 0) shows it at once.
      if (stageFocus.fadeMs <= 0) {
        layer.setProgress(1);
        return;
      }
      layer.setProgress(0);
      const start = performance.now();
      let frame = requestAnimationFrame(function step(now) {
        const t = (now - start) / stageFocus.fadeMs;
        layer.setProgress(t);
        if (t < 1) frame = requestAnimationFrame(step);
      });
      return () => cancelAnimationFrame(frame);
    }, [stageFocus, lensTiles, sceneEpoch]);

    // ── Dominion band-drop badges (THR-1750 § U4): lens on or off ──
    const dominionDrops = dominionLens?.drops;
    useEffect(() => {
      const scene = sceneRef.current;
      if (dominionDropLayerRef.current) {
        dominionDropLayerRef.current.group.parent?.remove(dominionDropLayerRef.current.group);
        dominionDropLayerRef.current.dispose();
        dominionDropLayerRef.current = null;
      }
      if (!scene || !dominionDrops || dominionDrops.length === 0) return;
      const layer = createDominionDropLayer(dominionDrops);
      scene.add(layer.group);
      dominionDropLayerRef.current = layer;
    }, [dominionDrops, sceneEpoch]);


    // Update selection ring + zoom target when selectedHex prop changes
    useEffect(() => {
      const canvas = canvasRef.current as (HTMLCanvasElement & {
        _updateSelectionRing?: (h: HexCoord | null) => void;
      }) | null;
      canvas?._updateSelectionRing?.(selectedHex);

      // Set zoom target so scroll-zoom converges on the selected hex
      if (selectedHex) {
        const selWorld = hexToWorld(selectedHex, HEX_CONSTANTS.HEX_SIZE);
        setZoomTargetRef.current?.(selWorld.x, selWorld.y);
      } else {
        clearZoomTargetRef.current?.();
      }
    }, [selectedHex]);

    // Update selection overlay color when selectionColor prop changes
    useEffect(() => {
      const overlay = selectionOverlayRef.current;
      if (!overlay) return;
      const mat = overlay.material as THREE.MeshBasicMaterial;
      mat.color.setStyle(selectionColor ?? '#d4a040', THREE.SRGBColorSpace);
    }, [selectionColor]);

    // Update destination marker when moveDestinationHex prop changes
    useEffect(() => {
      const canvas = canvasRef.current as (HTMLCanvasElement & {
        _updateDestinationMarker?: (h: HexCoord | null) => void;
      }) | null;
      canvas?._updateDestinationMarker?.(moveDestinationHex ?? null);
    }, [moveDestinationHex]);

    // ── Agent animation — delegated to useAgentAnimations hook ──
    useAgentAnimations({
      agents,
      seed,
      agentSpriteGroup: agentSpriteGroupRef,
      trailGroup: trailGroupRef,
      animStates: animStatesRef,
      prevAgentPositions: prevAgentPositionsRef,
      locationOffsets: locationOffsetRef,
      followMode: followModeRef,
      zoomRef,
      canvasRef,
      cameraRef,
      shouldCenterOnAgent: shouldCenterOnAgentRef,
    });

    // ── Thread line layer rebuild when threadLines prop changes ──
    useEffect(() => {
      threadLineLayerRef.current?.rebuild(threadLines ?? []);
    }, [threadLines, sceneEpoch]);

    // ── Thread strands keep a readable width on screen as the zoom changes ──
    useEffect(() => {
      threadLineLayerRef.current?.setZoom(zoomK);
    }, [zoomK, sceneEpoch]);

    // ── Company cluster layer rebuild when companies prop changes (THR-74) ──
    useEffect(() => {
      companyClusterLayerRef.current?.rebuild(companies ?? []);
    }, [companies]);

    // ── Activity icon layer rebuild when activityIcons prop changes ──
    useEffect(() => {
      activityIconLayerRef.current?.rebuild(activityIcons ?? []);
    }, [activityIcons]);

    // ── Activity icon zoom visibility ──
    useEffect(() => {
      activityIconLayerRef.current?.setVisible(zoomK >= ACTIVITY_ICON_ZOOM_HIDE_THRESHOLD);
    }, [zoomK]);

    // ── Strategic marker layer rebuild when strategicOverlays prop changes ──
    useEffect(() => {
      strategicMarkerLayerRef.current?.rebuild(strategicOverlays ?? new Map());
    }, [strategicOverlays]);

    // ── Strategic marker zoom visibility (same threshold as activity icons) ──
    useEffect(() => {
      strategicMarkerLayerRef.current?.setVisible(zoomK >= ACTIVITY_ICON_ZOOM_HIDE_THRESHOLD);
    }, [zoomK]);

    // ── Mouse event handlers ───────────────────────────────────────

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      const camera = cameraRef.current;
      if (!canvas || !camera) return;

      pointerRef.current = { x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY };
      const hex = screenToHex(e.nativeEvent.offsetX, e.nativeEvent.offsetY, camera, canvas);
      onHexHover(hex ?? null);
    };

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      const camera = cameraRef.current;
      if (!canvas || !camera) return;

      // Whatever the click opens, the hover tooltip must not sit on top of it (THR-1818).
      suppressTooltip();

      // Agent sprites are small — try to pick them before falling back to hex.
      const spriteMap = agentSpriteGroupRef.current?.spriteMap ?? new Map();

      // DEBUG: log click and sprite positions to diagnose agent click detection
      if (import.meta.env.DEV) {
        console.log('[AgentClick] click at', e.nativeEvent.offsetX.toFixed(1), e.nativeEvent.offsetY.toFixed(1),
          '| spriteMap size:', spriteMap.size);
        for (const [id, entry] of spriteMap) {
          const sc = worldToScreen(entry.sprite.position, camera, canvas);
          const dx = e.nativeEvent.offsetX - sc.x;
          const dy = e.nativeEvent.offsetY - sc.y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          console.log(`  agent ${id}: world(${entry.sprite.position.x.toFixed(1)},${entry.sprite.position.y.toFixed(1)}) → screen(${sc.x.toFixed(1)},${sc.y.toFixed(1)}) dist=${dist.toFixed(1)} visible=${entry.sprite.visible}`);
        }
      }

      // While a hex is being chosen (the god's own move), whoever stands on it is not
      // the target: the click means the hex. Before, it opened their sheet and the move never happened.
      const agentId = pickingHex ? null : pickAgentAtScreen(e.nativeEvent.offsetX, e.nativeEvent.offsetY, camera, canvas, spriteMap, zoomK);
      if (agentId) {
        onAgentClick?.(agentId);
        return;
      }

      const armyId = pickingHex ? null : pickArmyAtScreen(e.nativeEvent.offsetX, e.nativeEvent.offsetY, camera, canvas, armyLayerRef.current?.group ?? null);
      if (armyId) {
        onArmyClick?.(armyId);
        return;
      }

      const hex = screenToHex(e.nativeEvent.offsetX, e.nativeEvent.offsetY, camera, canvas);
      if (hex) {
        // Block clicks on unexplored hexes (fog of war).
        // !hexVis catches hexes absent from the map (never seen) — same as 'unexplored'.
        if (fogEnabledRef.current && visibilityMapRef.current) {
          const hexVis = visibilityMapRef.current.get(`${hex.col},${hex.row}`);
          if (!hexVis || hexVis.state === 'unexplored') return;
        }
        onHexClick(hex);
      }
    };

    const handleMouseLeave = () => {
      pointerRef.current = null;
      onHexHover(null);
    };

    // ── Filter labels by fog state — hide labels on unexplored hexes ──
    // Declared above the empty-state return: a hook after an early return
    // changes the hook count when tiles go from empty to non-empty (THR-1817).
    const visibleRegionLabels = useMemo(() => {
      if (!fogEnabled || !visibilityMap) return regionLabels;
      return regionLabels.filter(label => {
        const hex = worldToHex(label.worldX, label.worldY, HEX_CONSTANTS.HEX_SIZE);
        const hexVis = visibilityMap.get(`${hex.col},${hex.row}`);
        return hexVis?.state !== 'unexplored';
      });
    }, [regionLabels, visibilityMap, fogEnabled]);

    const visibleLocationLabels = useMemo(() => {
      if (!fogEnabled || !visibilityMap) return locationLabels;
      return locationLabels.filter(loc => {
        const hexVis = visibilityMap.get(`${loc.hexCol},${loc.hexRow}`);
        return hexVis?.state !== 'unexplored';
      });
    }, [locationLabels, visibilityMap, fogEnabled]);

    // ── Empty state ───────────────────────────────────────────────
    if (tiles.length === 0) {
      return (
        <div
          ref={containerRef}
          style={{
            position: 'relative',
            width:    '100%',
            height:   '100%',
            overflow: 'hidden',
            display:  'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <p
            className="animate-breathe"
            style={{
              fontStyle: 'italic',
              color:     'var(--text-tertiary)',
              fontSize:  'var(--text-xs)',
            }}
          >
            The world has not yet been shaped.
          </p>
        </div>
      );
    }

    // ── Normal render ─────────────────────────────────────────────
    return (
      <div
        ref={containerRef}
        // The ground a floating first-use caption may sit over (THR-2078).
        data-first-use-caption-ground=""
        style={{
          position: 'relative',
          width:    '100%',
          height:   '100%',
          overflow: 'hidden',
          // Own stacking context: the MAP_OVERLAY_Z bands order the overlays
          // among themselves and never outrank the HUD (THR-1665, Law 35).
          isolation: 'isolate',
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ display: 'block', width: '100%', height: '100%', cursor: pickingHex ? 'crosshair' : undefined }}
          onMouseMove={handleMouseMove}
          onClick={handleClick}
          onMouseLeave={handleMouseLeave}
        />
        {!overlayOpen && visibleRegionLabels.length > 0 && (
          <RegionLabelOverlay
            labels={visibleRegionLabels}
            cameraRef={cameraRef}
            canvasWidth={canvasDimensions.w}
            canvasHeight={canvasDimensions.h}
            zoomLevel={zoomLevel}
            placedBBoxesRef={regionPlacedBBoxesRef}
          />
        )}
        {!overlayOpen && visibleLocationLabels.length > 0 && (
          <LocationLabelOverlay
            locations={visibleLocationLabels}
            cameraRef={cameraRef}
            canvasWidth={canvasDimensions.w}
            canvasHeight={canvasDimensions.h}
            zoomLevel={zoomLevel}
            prePlacedBBoxesRef={regionPlacedBBoxesRef}
            getMarkerObstacles={getMarkerObstacles}
            labelPassStatsRef={labelPassStatsRef}
            onLabelClick={onPlaceLabelClick}
            landmarks={!!getActivePalette().paintedGround}
          />
        )}
        {/* THR-1878 — Threads lens name tags under each threaded medallion */}
        {!overlayOpen && hexLens && (
          <LensNameTags
            marks={hexLens.marks}
            agentSpriteGroupRef={agentSpriteGroupRef}
            cameraRef={cameraRef}
            canvasWidth={canvasDimensions.w}
            canvasHeight={canvasDimensions.h}
            zoomTier={zoomTier}
            zoomK={zoomK}
          />
        )}
        {/* Story marks — the First's ring and name, open and just-resolved scenes */}
        {!overlayOpen && !stageFocus && (storyFirst || storyScenes.length > 0) && (
          <StoryMarksOverlay
            first={hexLens ? null : storyFirst}
            firstHex={storyFirstHex ?? firstHex}
            scenes={storyScenes}
            onSceneClick={onStorySceneClick}
            agentSpriteGroupRef={agentSpriteGroupRef}
            cameraRef={cameraRef}
            canvasWidth={canvasDimensions.w}
            canvasHeight={canvasDimensions.h}
            zoomK={zoomK}
          />
        )}
        {/* Held mortals — every one named, and the road ahead of each */}
        {!overlayOpen && !stageFocus && heldMortals.length > 0 && (
          <MortalRoadsOverlay
            mortals={heldMortals}
            showNames={!hexLens}
            agentSpriteGroupRef={agentSpriteGroupRef}
            cameraRef={cameraRef}
            canvasWidth={canvasDimensions.w}
            canvasHeight={canvasDimensions.h}
            zoomK={zoomK}
          />
        )}
        {/* The Crossroads — the roads a held mortal weighs, numbered where they lead */}
        {!overlayOpen && !stageFocus && !pickingHex && crossroadsMarks && crossroadsMarks.roads.length > 0 && (
          <CrossroadsMarksOverlay
            marks={crossroadsMarks}
            hoveredRank={crossroadsHoveredRank}
            onHoverRank={onCrossroadsHover}
            onPressRank={onCrossroadsPress}
            agentSpriteGroupRef={agentSpriteGroupRef}
            cameraRef={cameraRef}
            canvasWidth={canvasDimensions.w}
            canvasHeight={canvasDimensions.h}
            zoomK={zoomK}
          />
        )}
        {/* The god's open moves: a small card on each hex a card can be played on now */}
        {!overlayOpen && !stageFocus && !pickingHex && godMoves.length > 0 && (
          <GodMovesOverlay
            moves={godMoves}
            askedId={godMoveAskedId}
            onPress={onGodMovePress}
            cameraRef={cameraRef}
            canvasWidth={canvasDimensions.w}
            canvasHeight={canvasDimensions.h}
            zoomK={zoomK}
          />
        )}
        {/* Agent spotlight pulse — world view → encounter handoff (THR-340) */}
        {!overlayOpen && spotlightedAgentId && (
          <AgentPulseOverlay
            spotlightedAgentId={spotlightedAgentId}
            agents={agents}
            threadColor={spotlightThreadColor}
            cameraRef={cameraRef}
            canvasWidth={canvasDimensions.w}
            canvasHeight={canvasDimensions.h}
          />
        )}
        {/* Location murmur tooltip — shown after TOOLTIP_HOVER_DELAY_MS of hovering (THR-388) */}
        {tooltipHex && cameraRef.current && canvasRef.current && (() => {
          const camera = cameraRef.current!;
          const canvas = canvasRef.current!;
          const worldPos = hexToWorld(tooltipHex, HEX_CONSTANTS.HEX_SIZE);
          const screen = worldToScreen(
            new THREE.Vector3(worldPos.x, worldPos.y, 0),
            camera,
            canvas,
          );
          // Look up location activity summary by hex key ("col,row")
          const locationActivity = locationActivityMap?.get(
            `${tooltipHex.col},${tooltipHex.row}`,
          );
          // Fall back to tile terrain name
          const hoveredTile = tiles.find(
            t => t.coord.col === tooltipHex.col && t.coord.row === tooltipHex.row,
          );
          // THR-1818: the engine key goes in as terrainKey; HexTooltip resolves the
          // player-facing name through terrainDisplayName, as the detail panel does.
          const terrainKey = String(hoveredTile?.terrain ?? '');
          // THR-1609: name the player's own shape when the avatar stands here.
          const avatarHere = agents?.find(
            a => a.isAvatar && a.hexCol === tooltipHex.col && a.hexRow === tooltipHex.row,
          );
          // THR-2198: the shimmer / halo ring drawn on this hex, named in words.
          const anomalyHere = anomalies?.find(
            a => a.hexCol === tooltipHex.col && a.hexRow === tooltipHex.row,
          );
          // How far the hex reaches on screen, so the box sits beside it, never on it.
          const edge = worldToScreen(
            new THREE.Vector3(worldPos.x + HEX_CONSTANTS.HEX_SIZE, worldPos.y, 0),
            camera,
            canvas,
          );
          const hexRadiusPx = Math.abs(edge.x - screen.x);
          return (
            <HexTooltip
              hexRadiusPx={hexRadiusPx}
              placeKind={locationActivity?.kindWord ?? undefined}
              terrainName={terrainKey}
              terrainKey={terrainKey}
              hasRiver={hoveredTile?.hasRiver}
              coord={tooltipHex}
              screenX={screen.x}
              screenY={screen.y}
              canvasWidth={canvasDimensions.w}
              canvasHeight={canvasDimensions.h}
              locationActivity={locationActivity}
              avatarLine={avatarHere ? avatarHoverLine(avatarHere.name ?? '') : undefined}
              avatarColor={avatarHere?.avatarSphereColor}
              anomalyLine={anomalyHere ? {
                text: anomalyHoverLine(anomalyHere.discovered, anomalyHere.name),
                color: getAnomalySphereColor(anomalyHere.locationType),
              } : undefined}
              battleLines={battleHexLines(battles, tooltipHex.col, tooltipHex.row)}
              {...(() => {
                const d = dominionTooltip?.(tooltipHex.col, tooltipHex.row);
                return { dominionLine: d?.line, dominionDrop: d?.drop };
              })()}
              lensLines={(() => {
                const key = `${tooltipHex.col},${tooltipHex.row}`;
                // THR-1914: an armed card's hover line names what it can land on here, or why not.
                const armedLine = armedHighlight?.hover[key];
                if (armedLine) return [plainLine(armedLine)];
                return hexLens?.hover[key] as LensLine[] | undefined;
              })()}
            />
          );
        })()}
      </div>
    );
  },
);

export default HexMapV2;
