/**
 * CrossroadsMapPanel — a held mortal's next roads, beside the map.
 *
 * The Crossroads is the god's one way to steer a mortal: lean them toward (or away from)
 * a road they already weigh. It lived at the bottom of the mortal's page. This panel puts
 * the same reading in the map's bottom-left corner: each road numbered as it is on the
 * map, where it leads and how far, and the same arm-then-fire controls the page uses
 * (`CardActStrip`), so the price, the forecast and the refusal can never disagree with
 * the page (Law 18).
 *
 * Whose roads: the held mortal whose page is open, else the First.
 *
 * NFP #1: sizes are in `CROSSROADS_PANEL`.
 */
import { useEffect, useMemo, useState } from 'react';
import type { MapCrossroadsVM } from '../../../engine/views/map/crossroadsRoads';
import { roadDistanceWords } from '../../../engine/views/map/crossroadsRoads';
import { CROSSROADS_MAP_PANEL } from '../../../data/crossroads-content';
import {
  CardActContext,
  CardActStripHead,
  CardActTileControls,
  liveOfferKeys,
  offerKey,
  useCardActArming,
  type CardActHandlers,
} from '../../shared/CardActStrip';
import { Icon } from '../../shared/Icon';
import { Tooltip } from '../../shared/Tooltip';
import { GODS_CIRCLE_MARK, GODS_CIRCLE_NAME } from '../../../engine/godsCircle';
import { HELD_GROUND_MARK, HELD_GROUND_NAME } from '../../../engine/heldGround';
import { Z_BAND } from '../../shared/zBands';

export const CROSSROADS_PANEL = {
  WIDTH_PX: 400,
  /** Distance from the map's left and bottom edges. */
  INSET_PX: 16,
  /** The panel never grows past this share of the map's height; its roads scroll inside. */
  MAX_HEIGHT: '62%',
  /** The numbered disc beside a road's name: the same number stands on the map. */
  DISC_PX: 22,
} as const;

export interface CrossroadsMapPanelProps {
  vm: MapCrossroadsVM;
  handlers: CardActHandlers | null;
  /** The road the pointer is on (in the panel or on the map), by rank. */
  hoveredRank: number | null;
  onHoverRank: (rank: number | null) => void;
  /** A road's mark was pressed on the map: arm its "Lean toward". `seq` re-asks for the same road. */
  armRequest: { rank: number; seq: number } | null;
}

/** The numbered disc a road carries in the panel and on the map. */
export function RoadDisc({ rank, lit, marked }: { rank: number; lit: boolean; marked: boolean }) {
  return (
    <span
      aria-hidden
      style={{
        flex: 'none',
        width: CROSSROADS_PANEL.DISC_PX,
        height: CROSSROADS_PANEL.DISC_PX,
        borderRadius: '50%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-body)',
        fontWeight: 700,
        fontSize: 'var(--text-xs)',
        lineHeight: 1,
        color: lit || marked ? 'var(--bg-abyss)' : 'var(--text-primary)',
        background: lit || marked ? 'var(--text-primary)' : 'var(--bg-abyss)',
        border: '1.5px solid var(--text-primary)',
        boxSizing: 'border-box',
      }}
    >
      {rank + 1}
    </span>
  );
}

export function CrossroadsMapPanel({ vm, handlers, hoveredRank, onHoverRank, armRequest }: CrossroadsMapPanelProps) {
  const [folded, setFolded] = useState(false);
  // One road open at a time: its line and its lean. Closed, a road is one line.
  const [openRank, setOpenRank] = useState<number | null>(null);
  const tiles = useMemo(() => vm.roads.map(r => r.tile), [vm.roads]);
  const liveKeys = useMemo(() => liveOfferKeys(vm.act, tiles), [vm.act, tiles]);
  const { armed, setArmed, disarm } = useCardActArming(liveKeys);

  // A mark pressed on the map opens that road and arms its "Lean toward".
  const requestSeq = armRequest?.seq ?? null;
  useEffect(() => {
    if (!armRequest) return;
    const offer = vm.roads[armRequest.rank]?.tile.offers?.find(o => o.direction === 'toward');
    setFolded(false);
    setOpenRank(armRequest.rank);
    if (offer) setArmed(offerKey(offer));
    // Only a new press re-arms; a reading rewritten under it is handled by the arming hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestSeq]);

  return (
    <CardActContext.Provider value={handlers}>
      <section
        data-testid="crossroads-map-panel"
        aria-label={vm.heading}
        style={{
          position: 'absolute',
          left: CROSSROADS_PANEL.INSET_PX,
          bottom: CROSSROADS_PANEL.INSET_PX,
          width: CROSSROADS_PANEL.WIDTH_PX,
          maxWidth: `calc(100% - ${2 * CROSSROADS_PANEL.INSET_PX}px)`,
          maxHeight: CROSSROADS_PANEL.MAX_HEIGHT,
          zIndex: Z_BAND.mapOverlay,
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-panel)',
          boxShadow: '0 4px 18px var(--bg-abyss)',
          fontFamily: 'var(--font-body)',
          color: 'var(--text-primary)',
        }}
      >
        <button
          type="button"
          data-testid="crossroads-map-panel-fold"
          aria-expanded={!folded}
          title={folded ? CROSSROADS_MAP_PANEL.unfold : CROSSROADS_MAP_PANEL.fold}
          onClick={() => setFolded(f => !f)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            background: 'none',
            border: 'none',
            color: 'inherit',
            font: 'inherit',
            textAlign: 'left',
            cursor: 'pointer',
          }}
        >
          <Icon name="road" size="floor" decorative />
          <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 'var(--text-xs)' }}>{vm.heading}</span>
          <span aria-hidden style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-xs)' }}>{folded ? '▸' : '▾'}</span>
        </button>
        {!folded && (
          <div style={{ padding: '0 12px 12px', overflowY: 'auto', minHeight: 0 }}>
            <CardActStripHead strip={vm.act} />
            {!vm.act.held && openRank === null && (
              <div data-testid="crossroads-map-panel-hint" style={{ marginBottom: 8, fontSize: 'var(--text-xs)', fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                {CROSSROADS_MAP_PANEL.hint}
              </div>
            )}
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {vm.roads.map(road => {
                const lit = hoveredRank === road.rank;
                const open = openRank === road.rank;
                const distance = roadDistanceWords(road.hexesAway);
                const where = road.placeName
                  ? `${CROSSROADS_MAP_PANEL.at} ${road.placeName}${distance ? ` · ${distance}` : ''}`
                  : distance ?? CROSSROADS_MAP_PANEL.unplaced;
                return (
                  <li
                    key={`${road.rank}:${road.tile.title}`}
                    data-crossroads-road={road.rank}
                    data-crossroads-road-open={open ? '' : undefined}
                    onMouseEnter={() => onHoverRank(road.rank)}
                    onMouseLeave={() => onHoverRank(null)}
                    style={{
                      borderRadius: 'var(--radius-control)',
                      border: `1px solid ${lit || open ? 'var(--text-primary)' : 'var(--border-subtle)'}`,
                      background: 'var(--bg-deep)',
                    }}
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      data-crossroads-road-toggle={road.rank}
                      onClick={() => {
                        if (open) disarm();
                        setOpenRank(open ? null : road.rank);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        width: '100%',
                        padding: '6px 8px',
                        background: 'none',
                        border: 'none',
                        color: 'inherit',
                        font: 'inherit',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <RoadDisc rank={road.rank} lit={lit} marked={!!road.tile.marked} />
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ display: 'block', fontWeight: 700, fontSize: 'var(--text-xs)', overflowWrap: 'anywhere' }}>{road.tile.title}</span>
                        <span data-crossroads-road-where style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                          {where}{road.tile.marked ? ` · ${CROSSROADS_MAP_PANEL.marked}` : ''}
                          {/* Where the god's hand will count on this road: the circle's ringed dot (gold inside,
                              dim outside) and the keep when it ends on held ground. Words are in the hovers. */}
                          {road.circle && (
                            <Tooltip label={GODS_CIRCLE_NAME} desc={road.circle.tooltip}>
                              <span
                                data-crossroads-road-circle={road.circle.inside ? 'inside' : 'outside'}
                                aria-label={`${GODS_CIRCLE_NAME}. ${road.circle.tooltip}`}
                                style={{ marginLeft: 6, color: road.circle.inside ? 'var(--veil-gold)' : 'inherit', opacity: road.circle.inside ? 1 : 0.6, cursor: 'help' }}
                              >
                                {GODS_CIRCLE_MARK}
                              </span>
                            </Tooltip>
                          )}
                          {road.heldGround && (
                            <Tooltip label={HELD_GROUND_NAME} desc={road.heldGround.tooltip}>
                              <span
                                data-crossroads-road-held-ground
                                aria-label={`${HELD_GROUND_NAME}. ${road.heldGround.tooltip}`}
                                style={{ marginLeft: 6, color: 'var(--veil-gold)', cursor: 'help' }}
                              >
                                {HELD_GROUND_MARK}
                              </span>
                            </Tooltip>
                          )}
                        </span>
                      </span>
                      <span aria-hidden style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-xs)' }}>{open ? '▾' : '▸'}</span>
                    </button>
                    {open && (
                      <div style={{ padding: '0 10px 10px 38px' }}>
                        {road.tile.lines?.[0] && (
                          <div style={{ fontSize: 'var(--text-xs)', fontStyle: 'italic', color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>
                            {road.tile.lines[0]}
                          </div>
                        )}
                        <CardActTileControls strip={vm.act} tile={road.tile} armed={armed} onArm={setArmed} onDisarm={disarm} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </section>
    </CardActContext.Provider>
  );
}
