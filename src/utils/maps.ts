import type * as Leaflet from 'leaflet';

/**
 * Maps use OpenStreetMap through Leaflet: no API key, no billing, no daily quota.
 * Leaflet is loaded on demand so it stays out of the main bundle.
 */
let leafletPromise: Promise<typeof Leaflet> | null = null;

export function loadLeaflet(): Promise<typeof Leaflet> {
  if (!leafletPromise) {
    leafletPromise = Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')])
      .then(([m]) => ((m as unknown as { default?: typeof Leaflet }).default ?? (m as unknown as typeof Leaflet)))
      .catch((e) => {
        leafletPromise = null; // allow a retry on the next mount
        throw e;
      });
  }
  return leafletPromise;
}

export const TILE_LAYERS = {
  roadmap: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
} as const;

export type MapKind = keyof typeof TILE_LAYERS;

export function makeTileLayer(L: typeof Leaflet, kind: MapKind, onFail?: () => void): Leaflet.TileLayer {
  const cfg = TILE_LAYERS[kind];
  const layer = L.tileLayer(cfg.url, { attribution: cfg.attribution, maxZoom: cfg.maxZoom });
  if (onFail) {
    let loaded = false;
    let errors = 0;
    layer.on('tileload', () => { loaded = true; });
    layer.on('tileerror', () => { if (!loaded && ++errors >= 4) onFail(); });
  }
  return layer;
}

const PIN_PATH =
  'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z';

/** A coloured map pin (inline SVG, so there are no marker image files to bundle). */
export function pinIcon(L: typeof Leaflet, color: string, size = 36): Leaflet.DivIcon {
  return L.divIcon({
    className: 'ston-pin',
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PIN_PATH}" fill="${color}" stroke="#fff" stroke-width="1.4" fill-rule="evenodd"/></svg>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 3],
    popupAnchor: [0, -size + 6],
  });
}
