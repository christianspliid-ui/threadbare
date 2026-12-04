import { describe, it, expect } from 'vitest';
import { MAP_TEXT_BANDS, mapTextBand, isGreatLandmark } from '../mapTextBands';
import { isTierVisible } from '../RegionLabelOverlay';

describe('mapTextBand', () => {
  it('splits the zoom into world, realm and local', () => {
    expect(mapTextBand(1)).toBe('world');
    expect(mapTextBand(MAP_TEXT_BANDS.REALM_MIN_ZOOM)).toBe('realm');
    expect(mapTextBand(MAP_TEXT_BANDS.LOCAL_MIN_ZOOM - 0.01)).toBe('realm');
    expect(mapTextBand(MAP_TEXT_BANDS.LOCAL_MIN_ZOOM)).toBe('local');
    expect(mapTextBand(Number.NaN)).toBe('world');
  });

  it('knows the great landmarks', () => {
    expect(isGreatLandmark('temple')).toBe(true);
    expect(isGreatLandmark('ruined_city')).toBe(true);
    expect(isGreatLandmark('city')).toBe(false);
    expect(isGreatLandmark(undefined)).toBe(false);
  });
});

describe('region names by band', () => {
  it('the world band names the land, the realm band the kingdoms, the local band the rivers', () => {
    for (const [zoom, area, realm, river] of [[2, true, false, false], [4, false, true, false], [8, false, false, true], [16, false, false, false]] as const) {
      expect(isTierVisible('area', zoom), `area at ${zoom}`).toBe(area);
      expect(isTierVisible('realm', zoom), `realm at ${zoom}`).toBe(realm);
      expect(isTierVisible('river', zoom), `river at ${zoom}`).toBe(river);
    }
  });
});
