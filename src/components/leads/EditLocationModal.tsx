import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, Loader2, MapPin, Navigation, X } from 'lucide-react';
import { geocodeAddress } from '../../utils/geocode';
import { citiesOf, hasPlaces, statesOf } from '../../data/places';
import { LocationPreviewMap } from './LocationPreviewMap';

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

const COUNTRIES = ['India', 'United States', 'United Kingdom', 'UAE', 'Singapore', 'Australia', 'Canada', 'Other'];
const COUNTRY_VIEW: Record<string, { c: [number, number]; z: number }> = {
  India: { c: [22.6, 79.0], z: 4 },
  'United States': { c: [39.5, -98.35], z: 3 },
  'United Kingdom': { c: [54.0, -2.5], z: 5 },
  UAE: { c: [24.5, 54.5], z: 6 },
  Singapore: { c: [1.35, 103.82], z: 11 },
  Australia: { c: [-25.3, 134.0], z: 3 },
  Canada: { c: [56.0, -96.0], z: 3 },
};

export const EditLocationModal: React.FC<EditLocationModalProps> = ({
  isOpen,
  onClose,
  leadId,
  companyName,
  currentAddress,
  onSaveLocation,
}) => {
  const [country, setCountry] = useState(currentAddress.country || 'India');
  const [state, setState] = useState(currentAddress.state || '');
  const [city, setCity] = useState(currentAddress.city || '');
  const [postalCode, setPostalCode] = useState(currentAddress.postalCode || '');
  const [fullAddress, setFullAddress] = useState(currentAddress.fullAddress || '');
  const [stateOther, setStateOther] = useState(false);
  const [cityOther, setCityOther] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    typeof currentAddress.latitude === 'number' && typeof currentAddress.longitude === 'number'
      ? { lat: currentAddress.latitude, lng: currentAddress.longitude }
      : null
  );
  const [pinZoom, setPinZoom] = useState(14);
  const [locating, setLocating] = useState(false);
  const [locateMsg, setLocateMsg] = useState('');

  // Reset fields only when opened or switched to another lead
  useEffect(() => {
    if (!isOpen) return;
    const c = currentAddress.country || 'India';
    const st = currentAddress.state || '';
    const ci = currentAddress.city || '';
    const listed = hasPlaces(c);
    const knownState = !st || statesOf(c).includes(st);
    const knownCity = !ci || citiesOf(c, st).some((x) => x.name === ci);

    setCountry(c);
    setState(st);
    setCity(ci);
    setPostalCode(currentAddress.postalCode || '');
    setFullAddress(currentAddress.fullAddress || '');
    setStateOther(listed && !knownState);
    setCityOther(listed && knownState && !knownCity);
    if (typeof currentAddress.latitude === 'number' && typeof currentAddress.longitude === 'number') {
      setCoords({ lat: currentAddress.latitude, lng: currentAddress.longitude });
      setPinZoom(15);
    } else {
      setCoords(null);
      setPinZoom(11);
    }
    setLocateMsg('');
    setLocating(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, leadId]);

  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const view = COUNTRY_VIEW[country] || { c: [20, 0] as [number, number], z: 2 };
  const listed = hasPlaces(country);
  const states = statesOf(country);
  const cities = citiesOf(country, state);

  const changeCountry = (c: string) => {
    setCountry(c);
    setState('');
    setCity('');
    setStateOther(false);
    setCityOther(false);
    setCoords(null);
    setLocateMsg('');
  };

  const changeState = (v: string) => {
    setCity('');
    setCityOther(false);
    setCoords(null);
    setLocateMsg('');
    if (v === '__other') {
      setStateOther(true);
      setState('');
    } else {
      setStateOther(false);
      setState(v);
    }
  };

  const changeCity = (v: string) => {
    setLocateMsg('');
    if (v === '__other') {
      setCityOther(true);
      setCity('');
      return;
    }
    setCityOther(false);
    setCity(v);
    const hit = cities.find((c) => c.name === v);
    if (hit) {
      setCoords({ lat: hit.lat, lng: hit.lng });
      setPinZoom(11);
    }
  };

  const movePin = (lat: number, lng: number) => {
    setCoords({ lat, lng });
    setPinZoom((z) => Math.max(z, 14));
    setLocateMsg('');
  };

  const locate = async () => {
    const q = [fullAddress.trim(), city, state, postalCode, country].filter(Boolean).join(', ');
    if (!fullAddress.trim() && !city.trim() && !postalCode.trim()) return;
    setLocating(true);
    setLocateMsg('');
    try {
      const geo = await geocodeAddress(q);
      if (geo) {
        setCoords({ lat: geo.lat, lng: geo.lng });
        setPinZoom(fullAddress.trim() ? 16 : 12);
        if (geo.pincode && !postalCode) setPostalCode(geo.pincode);
        if (geo.city && !city) {
          setCity(geo.city);
          setCityOther(true);
        }
        if (geo.state && !state) {
          setState(geo.state);
          setStateOther(true);
        }
        if (geo.approximate && fullAddress.trim()) {
          setLocateMsg('Exact address not found, so the pin is at the city centre. Drag it to adjust.');
        }
      } else {
        setLocateMsg(
          coords
            ? 'Could not find that exact address, so the pin stayed where it is. Drag it to adjust.'
            : 'Could not find that place. Check the spelling, or click the map to drop the pin yourself.'
        );
      }
    } catch {
      setLocateMsg('Could not look up that address right now. Click the map to place the pin manually.');
    } finally {
      setLocating(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAddr = fullAddress.trim();
    const cleanCity = city.trim();
    const cleanState = state.trim();
    const cleanZip = postalCode.trim();
    const mapsLocationUrl = coords
      ? `https://maps.google.com/?q=${coords.lat},${coords.lng}`
      : `https://maps.google.com/?q=${encodeURIComponent([companyName, cleanAddr, cleanCity, country].filter(Boolean).join(', '))}`;

    onSaveLocation({
      fullAddress: cleanAddr,
      city: cleanCity,
      state: cleanState,
      country,
      postalCode: cleanZip,
      latitude: coords?.lat,
      longitude: coords?.lng,
      mapsLocationUrl,
    });
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal max-w-2xl" role="dialog" aria-modal="true" aria-labelledby="eloc-title">
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <MapPin className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 id="eloc-title" className="text-base font-semibold text-ink">
                Edit location
              </h2>
              <p className="text-sm text-slate-600 truncate">{companyName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form id="eloc-form" onSubmit={handleSave} className="modal-body space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="eloc-country" className="label">
                Country
              </label>
              <select
                id="eloc-country"
                value={COUNTRIES.includes(country) ? country : 'Other'}
                onChange={(e) => changeCountry(e.target.value)}
                className="select"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="eloc-state" className="label">
                State
              </label>
              {listed && !stateOther ? (
                <select
                  id="eloc-state"
                  value={state}
                  onChange={(e) => changeState(e.target.value)}
                  className="select"
                >
                  <option value="">Choose…</option>
                  {states.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                  <option value="__other">Other (type it)</option>
                </select>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    id="eloc-state"
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="input"
                  />
                  {listed && (
                    <button
                      type="button"
                      onClick={() => {
                        setStateOther(false);
                        setState('');
                        setCity('');
                        setCityOther(false);
                      }}
                      className="btn btn-ghost btn-sm shrink-0"
                      aria-label="Back to the state list"
                    >
                      List
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="eloc-city" className="label">
                City
              </label>
              {listed && !stateOther && !cityOther ? (
                <select
                  id="eloc-city"
                  value={city}
                  onChange={(e) => changeCity(e.target.value)}
                  disabled={!state}
                  className="select disabled:bg-slate-100 disabled:cursor-not-allowed"
                >
                  <option value="">{state ? 'Choose…' : 'Pick a state first'}</option>
                  {cities.map((x) => (
                    <option key={x.name} value={x.name}>
                      {x.name}
                    </option>
                  ))}
                  {state && <option value="__other">Other (type it)</option>}
                </select>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    id="eloc-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="input"
                  />
                  {listed && !stateOther && (
                    <button
                      type="button"
                      onClick={() => {
                        setCityOther(false);
                        setCity('');
                      }}
                      className="btn btn-ghost btn-sm shrink-0"
                      aria-label="Back to the city list"
                    >
                      List
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="eloc-zip" className="label">
                Pincode
              </label>
              <input
                id="eloc-zip"
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="400021"
                className="input tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
            <div className="flex-1">
              <label htmlFor="eloc-addr" className="label">
                Street address
              </label>
              <input
                id="eloc-addr"
                type="text"
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="Floor, building, road, landmark"
                className="input"
              />
            </div>
            <button
              type="button"
              onClick={locate}
              disabled={locating || !(fullAddress.trim() || city.trim() || postalCode.trim())}
              className="btn btn-secondary btn-md disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Navigation className="w-4 h-4" aria-hidden="true" />
              )}
              {locating ? 'Locating…' : 'Find address'}
            </button>
          </div>

          <LocationPreviewMap
            coords={coords}
            zoom={pinZoom}
            fallbackCenter={view.c}
            fallbackZoom={view.z}
            onPick={movePin}
          />

          <div aria-live="polite" className="text-sm">
            {coords ? (
              <p className="text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>
                  Pin at{' '}
                  <span className="tabular-nums font-medium">
                    {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </span>
                  . Drag it or click the map to adjust.
                </span>
              </p>
            ) : (
              <p className="text-slate-600">
                Choose a city, press Find address, or click the map to place the pin.
              </p>
            )}
            {locateMsg && <p className="text-amber-700 mt-1">{locateMsg}</p>}
          </div>

          <details className="rounded-xl border border-line bg-slate-50 p-3 group">
            <summary className="text-xs font-semibold text-slate-700 cursor-pointer flex items-center justify-between list-none">
              <span>Enter coordinates manually</span>
              <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label htmlFor="eloc-lat" className="label-sm">
                  Latitude
                </label>
                <input
                  id="eloc-lat"
                  type="number"
                  step="any"
                  value={coords ? coords.lat : ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (!v) {
                      setCoords(null);
                      return;
                    }
                    const lat = parseFloat(v);
                    if (Number.isFinite(lat)) setCoords({ lat, lng: coords?.lng ?? 0 });
                  }}
                  placeholder="e.g. 18.9284"
                  className="input bg-white tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="eloc-lng" className="label-sm">
                  Longitude
                </label>
                <input
                  id="eloc-lng"
                  type="number"
                  step="any"
                  value={coords ? coords.lng : ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (!v) {
                      setCoords(null);
                      return;
                    }
                    const lng = parseFloat(v);
                    if (Number.isFinite(lng)) setCoords({ lat: coords?.lat ?? 0, lng });
                  }}
                  placeholder="e.g. 72.8223"
                  className="input bg-white tabular-nums"
                />
              </div>
            </div>
          </details>
        </form>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-ghost btn-md">
            Cancel
          </button>
          <button type="submit" form="eloc-form" className="btn btn-primary btn-md">
            Save location
          </button>
        </div>
      </div>
    </div>
  );
};
