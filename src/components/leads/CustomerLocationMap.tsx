import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, ExternalLink, Edit3 } from 'lucide-react';
import { loadGoogleMapsSDK, GOOGLE_MAPS_API_KEY, geocodeAddress } from '../../utils/googleMaps';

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
  const [mapLoaded, setMapLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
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

  useEffect(() => {
    let isMounted = true;

    loadGoogleMapsSDK(GOOGLE_MAPS_API_KEY)
      .then(() => {
        if (!isMounted || !mapRef.current) return;
        const google = (window as any).google;
        if (!google?.maps) {
          setLoadError(true);
          return;
        }

        const center = currentCoords;

        const mapInstance = new google.maps.Map(mapRef.current, {
          center,
          zoom: latitude && longitude ? 16 : 14,
          mapTypeId: google.maps.MapTypeId.ROADMAP,
          disableDefaultUI: false,
          zoomControl: true,
          mapTypeControl: true,
          streetViewControl: true,
          fullscreenControl: true,
        });

        // Add prominent Pin Marker
        const marker = new google.maps.Marker({
          position: center,
          map: mapInstance,
          title: companyName,
          animation: google.maps.Animation.DROP,
        });

        // Info Window with styled Customer Address details
        const infoWindow = new google.maps.InfoWindow({
          content: `
            <div style="padding: 8px; font-family: 'Inter Variable', Inter, system-ui, sans-serif; max-width: 250px; color: #0F172A;">
              <div style="font-weight: 800; font-size: 13px; color: #0F172A; margin-bottom: 2px;">${companyName}</div>
              <div style="font-size: 11px; color: #475569; margin-bottom: 6px;">${fullAddress || city}</div>
              <div style="font-size: 10px; font-weight: 700; color: #0878F9; display: flex; gap: 4px;">
                <span>${city}</span> · <span>${state}</span> · <span>${postalCode || ''}</span>
              </div>
            </div>
          `,
        });

        marker.addListener('click', () => {
          infoWindow.open(mapInstance, marker);
        });

        // Open by default
        infoWindow.open(mapInstance, marker);

        setMapLoaded(true);
      })
      .catch((err) => {
        console.error('Failed to load Google Maps SDK:', err);
        if (isMounted) setLoadError(true);
      });

    return () => {
      isMounted = false;
    };
  }, [currentCoords, latitude, longitude, companyName, fullAddress, city, state, postalCode]);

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

      {/* Actual Google Map Canvas */}
      <div className="relative w-full" style={{ height }}>
        {loadError ? (
          // Fallback if network or API key restricts iframe
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
            <MapPin className="w-8 h-8 text-brand mb-2" />
            <span className="text-xs font-bold text-slate-800">{companyName}</span>
            <p className="text-xs text-slate-500 max-w-sm mt-1">{fullAddress}</p>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
            >
              <span>View Location in Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        ) : (
          <div ref={mapRef} className="w-full h-full" />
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
