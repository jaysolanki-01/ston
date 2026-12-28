import React, { useEffect, useRef, useState } from 'react';
import type * as Leaflet from 'leaflet';
import { loadLeaflet, makeTileLayer, pinIcon } from '../../utils/maps';

interface Props {
  coords: { lat: number; lng: number } | null;
  /** Zoom to use when the pin moves (city = 11, street address = 16). */
  zoom: number;
  /** Where to look before there is a pin. */
  fallbackCenter: [number, number];
  fallbackZoom: number;
  onPick: (lat: number, lng: number) => void;
}

/** Small map for the Add lead form: shows the pin, lets the user drag it or click to move it. */
export const LocationPreviewMap: React.FC<Props> = ({ coords, zoom, fallbackCenter, fallbackZoom, onPick }) => {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const marker = useRef<Leaflet.Marker | null>(null);
  const lib = useRef<typeof Leaflet | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !el.current || map.current) return;
        lib.current = L;
        const m = L.map(el.current, { center: fallbackCenter, zoom: fallbackZoom, scrollWheelZoom: false });
        makeTileLayer(L, 'roadmap', () => setTilesFailed(true)).addTo(m);
        m.on('click', (e: Leaflet.LeafletMouseEvent) => pick.current(e.latlng.lat, e.latlng.lng));
        map.current = m;
        setReady(true);
        setTimeout(() => m.invalidateSize(), 250);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the pin and view in step with the coordinates
  useEffect(() => {
    const L = lib.current;
    const m = map.current;
    if (!ready || !L || !m) return;
    if (!coords) {
      marker.current?.remove();
      marker.current = null;
      m.setView(fallbackCenter, fallbackZoom);
      return;
    }
    const at: [number, number] = [coords.lat, coords.lng];
    if (!marker.current) {
      const mk = L.marker(at, { icon: pinIcon(L, '#0878F9'), draggable: true, keyboard: false }).addTo(m);
      mk.on('dragend', () => { const p = mk.getLatLng(); pick.current(p.lat, p.lng); });
      marker.current = mk;
    } else {
      marker.current.setLatLng(at);
    }
    m.setView(at, zoom, { animate: true });
  }, [ready, coords, zoom, fallbackCenter, fallbackZoom]);

  if (failed) {
    return <div className="h-48 rounded-lg border border-line bg-slate-50 flex items-center justify-center text-sm text-slate-600 px-4 text-center">The map could not load. The location is still saved from your city or address.</div>;
  }
  return (
    <div className="relative isolate">
      <div ref={el} role="application" aria-label="Map. Click to place the pin, or drag the pin to adjust the location." className="h-48 sm:h-56 rounded-lg border border-line overflow-hidden bg-slate-100" />
      {tilesFailed && <div className="absolute inset-x-2 bottom-2 z-[500] text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-md px-2 py-1">Map tiles are not loading, but the pin is still saved.</div>}
    </div>
  );
};
