import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, ExternalLink, Layers, ZoomIn, ZoomOut, Edit3, Compass } from 'lucide-react';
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

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
      {/* Header bar */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-red-50 text-brand flex items-center justify-center">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900 tracking-tight">Verified Google Maps Location</h4>
            <p className="text-xs text-slate-500">Live satellite coordinates & client premise verification</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onEditLocation && (
            <button
              onClick={onEditLocation}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              title="Edit / Pinpoint Exact Location"
            >
              <Edit3 className="w-3 h-3 text-brand" />
              <span>Pinpoint Location</span>
            </button>
          )}
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F1115] hover:bg-black text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            <Navigation className="w-3 h-3 text-brand" />
            <span>Directions</span>
          </a>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-white transition-colors"
            title="Open in Google Maps"
          >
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

      {/* Segregated Geographical Breakdown Below Map */}
      <div className="p-4 bg-slate-50/60 border-t border-slate-100">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
          Territory & Geographical Segmentation
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Pincode */}
          <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs space-y-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              Pincode / Postal
            </span>
            <div className="tabular-nums font-bold text-sm text-slate-900">
              {postalCode || 'Not Specified'}
            </div>
            <span className="text-xs text-slate-500">Postal delivery code</span>
          </div>

          {/* City */}
          <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs space-y-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              City / Metro
            </span>
            <div className="font-bold text-sm text-slate-900 truncate">
              {city || 'Not Specified'}
            </div>
            <span className="text-xs text-slate-500">Operating municipal zone</span>
          </div>

          {/* State */}
          <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs space-y-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              State / Province
            </span>
            <div className="font-bold text-sm text-slate-900 truncate">
              {state || 'Not Specified'}
            </div>
            <span className="text-xs text-slate-500">Regional sales territory</span>
          </div>

          {/* Country */}
          <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs space-y-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              Country / Market
            </span>
            <div className="font-bold text-sm text-slate-900 truncate">
              {country || 'Not Specified'}
            </div>
            <span className="text-xs text-slate-500">Jurisdiction & currency</span>
          </div>
        </div>

        {/* Full address summary snippet */}
        <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex flex-wrap items-center justify-between text-xs text-slate-600 gap-2">
          <div className="flex items-center gap-1.5 truncate">
            <span className="font-semibold text-slate-700">Full Premise:</span>
            <span className="truncate text-slate-500">{fullAddress}</span>
          </div>

          {latitude && longitude && (
            <div className="tabular-nums text-xs text-slate-500">
              GPS: {latitude.toFixed(4)}° N, {longitude.toFixed(4)}° E
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
