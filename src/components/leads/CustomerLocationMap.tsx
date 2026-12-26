import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, ExternalLink, Edit3 } from 'lucide-react';
import type * as Leaflet from 'leaflet';
import { geocodeAddress } from '../../utils/geocode';
import { loadLeaflet, makeTileLayer, pinIcon } from '../../utils/maps';

interface LocationMapProps {
  latitude?: number;
  longitude?: number;
  companyName: string;
  fullAddress: string;
  city: string;
  state: string;
  country: string;
  postalCode?: string;
  height?: string;
  onEditLocation?: () => void;
  onCoordinatesResolved?: (coords: { lat: number; lng: number; formattedAddress?: string }) => void;
}

export const CustomerLocationMap: React.FC<LocationMapProps> = ({
  latitude,
  longitude,
  companyName,
  fullAddress,
  city,
  state,
  country,
  postalCode,
  height = '320px',
  onEditLocation,
  onCoordinatesResolved,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapObj = useRef<Leaflet.Map | null>(null);
  const markerObj = useRef<Leaflet.Marker | null>(null);
  const leafletObj = useRef<typeof Leaflet | null>(null);
  const [ready, setReady] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number }>({
    lat: latitude || 19.076,
    lng: longitude || 72.8777,
  });

  // Track coordinates when props change
  useEffect(() => {
    if (latitude && longitude) {
      setCurrentCoords({ lat: latitude, lng: longitude });
    }
  }, [latitude, longitude]);

  // Attempt auto-geocoding ONLY if latitude or longitude is strictly missing/undefined/0
  useEffect(() => {
    const hasValidCoords = typeof latitude === 'number' && typeof longitude === 'number' && latitude !== 0 && longitude !== 0;
    if (!hasValidCoords && (fullAddress || city)) {
      const query = [fullAddress, city, state, postalCode, country].filter(Boolean).join(', ');
      geocodeAddress(query).then((res) => {
        if (res && res.lat && res.lng) {
          setCurrentCoords({ lat: res.lat, lng: res.lng });
          if (onCoordinatesResolved) {
            onCoordinatesResolved({ lat: res.lat, lng: res.lng, formattedAddress: res.formattedAddress });
          }
        }
      }).catch(() => {
        // Silent fallback without throwing to UI
      });
    }
  }, [latitude, longitude, fullAddress, city, state, postalCode, country, onCoordinatesResolved]);

  const hasPin = typeof latitude === 'number' && typeof longitude === 'number' && latitude !== 0 && longitude !== 0;

  // Create the map once (OpenStreetMap via Leaflet: no API key, no quota)
  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !mapRef.current || mapObj.current) return;
        const map = L.map(mapRef.current, { center: [currentCoords.lat, currentCoords.lng], zoom: hasPin ? 16 : 13, scrollWheelZoom: false, dragging: !L.Browser.mobile });
        const road = makeTileLayer(L, 'roadmap', () => setTilesFailed(true)).addTo(map);
        const sat = makeTileLayer(L, 'satellite');
        L.control.layers({ Map: road, Satellite: sat }, undefined, { position: 'topright' }).addTo(map);
        map.on('click', () => map.scrollWheelZoom.enable());
        map.on('mouseout', () => map.scrollWheelZoom.disable());
        leafletObj.current = L;
        mapObj.current = map;
        setReady((n) => n + 1);
      })
      .catch(() => { if (!cancelled) setLoadError(true); });
    return () => {
      cancelled = true;
      mapObj.current?.remove();
      mapObj.current = null;
      markerObj.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the pin, popup and view in step with the lead's location
  useEffect(() => {
    const map = mapObj.current;
    const L = leafletObj.current;
    if (!map || !L) return;
    const pos: [number, number] = [currentCoords.lat, currentCoords.lng];

    const card = document.createElement('div');
    card.style.cssText = 'max-width:230px;color:#0B1730';
    const title = document.createElement('div');
    title.style.cssText = 'font-weight:700;font-size:13px;margin-bottom:2px';
    title.textContent = companyName;
    const addr = document.createElement('div');
    addr.style.cssText = 'font-size:12px;color:#475569';
    addr.textContent = fullAddress || [city, state, postalCode].filter(Boolean).join(', ');
    card.append(title, addr);

    if (!markerObj.current) {
      markerObj.current = L.marker(pos, { icon: pinIcon(L, '#0878F9', 40), title: companyName, alt: companyName, keyboard: true }).addTo(map);
    } else {
      markerObj.current.setLatLng(pos);
    }
    markerObj.current.unbindPopup().bindPopup(card);
    map.setView(pos, hasPin ? 16 : 13, { animate: false });
    if (hasPin) markerObj.current.openPopup();
  }, [ready, currentCoords.lat, currentCoords.lng, companyName, fullAddress, city, state, postalCode, hasPin]);

  const mapsQuery = encodeURIComponent(
    latitude && longitude
      ? `${latitude},${longitude}`
      : `${companyName}, ${fullAddress}, ${city}`
  );
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}`;

  const hasGps = typeof latitude === 'number' && typeof longitude === 'number' && latitude !== 0 && longitude !== 0;
  const gps = hasGps
    ? `${Math.abs(latitude!).toFixed(4)}° ${latitude! >= 0 ? 'N' : 'S'}, ${Math.abs(longitude!).toFixed(4)}° ${longitude! >= 0 ? 'E' : 'W'}`
    : null;
  const iconLink = 'w-8 h-8 inline-flex items-center justify-center rounded-lg border border-line bg-white text-slate-600 hover:text-ink hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

  return (
    <div className="card overflow-hidden">
      {/* Header: what it is on the left, actions on the right, never competing for width */}
      <div className="px-4 py-3 border-b border-line flex flex-wrap items-start gap-x-3 gap-y-2.5">
        <div className="w-9 h-9 rounded-lg bg-brand-light text-brand flex items-center justify-center shrink-0" aria-hidden="true">
          <MapPin className="w-[18px] h-[18px]" />
        </div>
        <div className="min-w-0 flex-1 basis-32">
          <h3 className="text-sm font-semibold text-ink leading-tight">Location</h3>
          <p className="text-xs text-slate-600 truncate" title={fullAddress || city}>
            {fullAddress || [city, state, country].filter(Boolean).join(', ') || 'No address on file'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 w-full min-[420px]:w-auto">
          <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            Directions
          </a>
          {onEditLocation && (
            <button type="button" onClick={onEditLocation} className={iconLink} title="Pinpoint exact location" aria-label="Pinpoint exact location">
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className={iconLink} title="Open in Google Maps" aria-label="Open in Google Maps (new tab)">
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Map (OpenStreetMap). isolate keeps Leaflet's layers below the page's menus and dialogs */}
      <div className="relative w-full isolate" style={{ height }}>
        {loadError ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
            <MapPin className="w-8 h-8 text-brand mb-2" aria-hidden="true" />
            <span className="text-sm font-semibold text-ink">{companyName}</span>
            <p className="text-xs text-slate-600 max-w-sm mt-1">{fullAddress}</p>
            <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
              View location in Google Maps <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        ) : (
          <>
            <div ref={mapRef} className="w-full h-full" role="application" aria-label={`Map showing ${companyName}`} />
            {tilesFailed && (
              <div role="status" className="absolute bottom-3 left-3 right-3 z-[500] bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg px-3 py-2">
                Map tiles are not loading. Check your connection.
              </div>
            )}
          </>
        )}
      </div>

      {/* Place details */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-3.5 border-t border-line text-sm">
        {[
          { label: 'City', value: city },
          { label: 'State', value: state },
          { label: 'Postal code', value: postalCode, tabular: true },
          { label: 'Country', value: country },
        ].map((f) => (
          <div key={f.label} className="min-w-0">
            <dt className="text-xs font-medium text-slate-600">{f.label}</dt>
            <dd className={`font-semibold truncate ${f.value ? 'text-ink' : 'text-slate-500 font-normal'} ${f.tabular ? 'tabular-nums' : ''}`} title={f.value || undefined}>
              {f.value || '—'}
            </dd>
          </div>
        ))}
        {gps && (
          <div className="col-span-2 pt-2.5 border-t border-line flex items-center justify-between gap-2">
            <dt className="text-xs font-medium text-slate-600">GPS</dt>
            <dd className="text-xs tabular-nums text-slate-700">{gps}</dd>
          </div>
        )}
      </dl>
    </div>
  );
};
