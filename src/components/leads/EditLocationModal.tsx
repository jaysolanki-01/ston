import React, { useState } from 'react';
import { X, MapPin, Search, Check, AlertCircle, Compass } from 'lucide-react';
import { geocodeAddress } from '../../utils/geocode';

interface EditLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
  companyName: string;
  currentAddress: {
    fullAddress: string;
    city: string;
    state: string;
    country: string;
    postalCode: string;
    latitude?: number;
    longitude?: number;
  };
  onSaveLocation: (updatedLocation: {
    fullAddress: string;
    city: string;
    state: string;
    country: string;
    postalCode: string;
    latitude?: number;
    longitude?: number;
    mapsLocationUrl?: string;
  }) => void;
}

export const EditLocationModal: React.FC<EditLocationModalProps> = ({
  isOpen,
  onClose,
  leadId,
  companyName,
  currentAddress,
  onSaveLocation,
}) => {
  const [fullAddress, setFullAddress] = useState(currentAddress.fullAddress || '');
  const [city, setCity] = useState(currentAddress.city || '');
  const [state, setState] = useState(currentAddress.state || '');
  const [country, setCountry] = useState(currentAddress.country || 'India');
  const [postalCode, setPostalCode] = useState(currentAddress.postalCode || '');
  const [latitude, setLatitude] = useState<number | undefined>(currentAddress.latitude);
  const [longitude, setLongitude] = useState<number | undefined>(currentAddress.longitude);
  const [isSearching, setIsSearching] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGeocodeSearch = async () => {
    const query = [fullAddress, city, state, postalCode, country].filter(Boolean).join(', ');
    if (!query.trim()) {
      setFeedback('Please enter an address, city, or pincode.');
      return;
    }

    setIsSearching(true);
    setFeedback(null);
    try {
      const geo = await geocodeAddress(query);
      if (geo) {
        setLatitude(geo.lat);
        setLongitude(geo.lng);
        if (geo.city && !city) setCity(geo.city);
        if (geo.state && !state) setState(geo.state);
        if (geo.pincode && !postalCode) setPostalCode(geo.pincode);
        if (geo.country && !country) setCountry(geo.country);
        setFeedback(`Exact location found: ${geo.formattedAddress}`);
      } else {
        setFeedback('Could not resolve exact coordinates. You can enter Latitude/Longitude manually.');
      }
    } catch {
      setFeedback('Error connecting to Google Geocoder service.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const mapsLocationUrl =
      latitude && longitude
        ? `https://maps.google.com/?q=${latitude},${longitude}`
        : `https://maps.google.com/?q=${encodeURIComponent(`${companyName}, ${fullAddress}, ${city}`)}`;

    onSaveLocation({
      fullAddress,
      city,
      state,
      country,
      postalCode,
      latitude,
      longitude,
      mapsLocationUrl,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-red-50 text-brand flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Pinpoint Exact Google Map Location</h3>
              <p className="text-xs text-slate-500">{companyName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Office / Premise Address
            </label>
            <input
              type="text"
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              placeholder="e.g. Level 12, Express Towers, Nariman Point"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">City / Metro</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">State / Province</label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="Maharashtra"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Pincode / Postal</label>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="400021"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Auto Find Coordinates Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleGeocodeSearch}
              disabled={isSearching}
              className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Search className="w-3.5 h-3.5 text-brand" />
              <span>{isSearching ? 'Resolving Satellite GPS...' : 'Lookup Coordinates via Google Maps'}</span>
            </button>
            {feedback && (
              <p className="mt-1.5 text-xs text-slate-600 bg-slate-50 p-2 rounded border border-slate-200 flex items-start gap-1.5">
                <Compass className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
                <span>{feedback}</span>
              </p>
            )}
          </div>

          {/* Exact GPS Coordinates */}
          <div className="p-3 bg-slate-50/80 border border-slate-200 rounded-xl space-y-2">
            <div className="text-xs font-bold text-slate-500">
              Precise Satellite GPS Coordinates
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-0.5">Latitude (°N)</label>
                <input
                  type="number"
                  step="any"
                  value={latitude !== undefined ? latitude : ''}
                  onChange={(e) => setLatitude(e.target.value ? parseFloat(e.target.value) : undefined)}
                  placeholder="e.g. 18.9284"
                  className="w-full px-2.5 py-1 text-xs border border-slate-300 rounded bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-0.5">Longitude (°E)</label>
                <input
                  type="number"
                  step="any"
                  value={longitude !== undefined ? longitude : ''}
                  onChange={(e) => setLongitude(e.target.value ? parseFloat(e.target.value) : undefined)}
                  placeholder="e.g. 72.8223"
                  className="w-full px-2.5 py-1 text-xs border border-slate-300 rounded bg-white tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-brand hover:bg-brand-dark text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <Check className="w-3.5 h-3.5 text-white" />
              <span>Update Map Location</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
