/**
 * Address lookup without any API key.
 * 1) a built-in list of major cities and business districts (instant, offline)
 * 2) OpenStreetMap Nominatim (free; fine for the occasional lookup when a lead is saved)
 * 3) a coarse city/state guess
 */
// Offline high-precision geocoding lookup database for major cities and tech hubs
const KNOWN_COORDINATES: Record<string, { lat: number; lng: number; formattedAddress: string; pincode: string; city: string; state: string; country: string }> = {
  // Mumbai & Maharashtra
  'nariman point': { lat: 18.9284, lng: 72.8223, formattedAddress: 'Express Towers, Nariman Point, Mumbai, Maharashtra 400021', pincode: '400021', city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  'mumbai': { lat: 19.0760, lng: 72.8777, formattedAddress: 'Mumbai, Maharashtra, India', pincode: '400001', city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  'bandra': { lat: 19.0596, lng: 72.8295, formattedAddress: 'Bandra West, Mumbai, Maharashtra 400050', pincode: '400050', city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  'bkc': { lat: 19.0657, lng: 72.8687, formattedAddress: 'Bandra Kurla Complex, Mumbai, Maharashtra 400051', pincode: '400051', city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  'pune': { lat: 18.5204, lng: 73.8567, formattedAddress: 'Pune, Maharashtra, India', pincode: '411001', city: 'Pune', state: 'Maharashtra', country: 'India' },

  // Bengaluru & Karnataka
  'indiranagar': { lat: 12.9784, lng: 77.6408, formattedAddress: 'Indiranagar 100ft Road, Bengaluru, Karnataka 560038', pincode: '560038', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'bengaluru': { lat: 12.9716, lng: 77.5946, formattedAddress: 'Bengaluru, Karnataka, India', pincode: '560001', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'bangalore': { lat: 12.9716, lng: 77.5946, formattedAddress: 'Bengaluru, Karnataka, India', pincode: '560001', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'koramangala': { lat: 12.9352, lng: 77.6245, formattedAddress: 'Koramangala, Bengaluru, Karnataka 560034', pincode: '560034', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'whitefield': { lat: 12.9698, lng: 77.7499, formattedAddress: 'Whitefield, Bengaluru, Karnataka 560066', pincode: '560066', city: 'Bengaluru', state: 'Karnataka', country: 'India' },

  // Delhi NCR
  'connaught place': { lat: 28.6315, lng: 77.2249, formattedAddress: 'Connaught Place, New Delhi, Delhi 110001', pincode: '110001', city: 'New Delhi', state: 'Delhi', country: 'India' },
  'barakhamba': { lat: 28.6315, lng: 77.2249, formattedAddress: 'Barakhamba Road, Connaught Place, New Delhi, Delhi 110001', pincode: '110001', city: 'New Delhi', state: 'Delhi', country: 'India' },
  'delhi': { lat: 28.6139, lng: 77.2090, formattedAddress: 'New Delhi, Delhi, India', pincode: '110001', city: 'New Delhi', state: 'Delhi', country: 'India' },
  'gurgaon': { lat: 28.4595, lng: 77.0266, formattedAddress: 'Gurugram, Haryana, India', pincode: '122001', city: 'Gurgaon', state: 'Haryana', country: 'India' },
  'gurugram': { lat: 28.4595, lng: 77.0266, formattedAddress: 'Gurugram, Haryana, India', pincode: '122001', city: 'Gurgaon', state: 'Haryana', country: 'India' },
  'noida': { lat: 28.5355, lng: 77.3910, formattedAddress: 'Noida, Uttar Pradesh, India', pincode: '201301', city: 'Noida', state: 'Uttar Pradesh', country: 'India' },

  // Gujarat
  'cg road': { lat: 23.0305, lng: 72.5562, formattedAddress: 'CG Road, Ahmedabad, Gujarat 380009', pincode: '380009', city: 'Ahmedabad', state: 'Gujarat', country: 'India' },
  'ahmedabad': { lat: 23.0225, lng: 72.5714, formattedAddress: 'Ahmedabad, Gujarat, India', pincode: '380001', city: 'Ahmedabad', state: 'Gujarat', country: 'India' },
  'surat': { lat: 21.1702, lng: 72.8311, formattedAddress: 'Surat, Gujarat, India', pincode: '395003', city: 'Surat', state: 'Gujarat', country: 'India' },

  // Hyderabad & Telangana
  'hyderabad': { lat: 17.3850, lng: 78.4867, formattedAddress: 'Hyderabad, Telangana, India', pincode: '500001', city: 'Hyderabad', state: 'Telangana', country: 'India' },
  'hitec city': { lat: 17.4474, lng: 78.3762, formattedAddress: 'HITEC City, Hyderabad, Telangana 500081', pincode: '500081', city: 'Hyderabad', state: 'Telangana', country: 'India' },

  // Chennai & Tamil Nadu
  'chennai': { lat: 13.0827, lng: 80.2707, formattedAddress: 'Chennai, Tamil Nadu, India', pincode: '600001', city: 'Chennai', state: 'Tamil Nadu', country: 'India' },

  // Kolkata & West Bengal
  'kolkata': { lat: 22.5726, lng: 88.3639, formattedAddress: 'Kolkata, West Bengal, India', pincode: '700001', city: 'Kolkata', state: 'West Bengal', country: 'India' },

  // International Tech Hubs
  'san francisco': { lat: 37.7946, lng: -122.4031, formattedAddress: '550 Montgomery St, San Francisco, CA 94111, USA', pincode: '94111', city: 'San Francisco', state: 'California', country: 'United States' },
  'dubai': { lat: 25.1856, lng: 55.2755, formattedAddress: 'Business Bay, Dubai, UAE', pincode: '00000', city: 'Dubai', state: 'Dubai', country: 'UAE' },
  'london': { lat: 51.5074, lng: -0.1278, formattedAddress: 'London, UK', pincode: 'EC1A 1BB', city: 'London', state: 'England', country: 'United Kingdom' },
  'singapore': { lat: 1.3521, lng: 103.8198, formattedAddress: 'Singapore, Marina Bay', pincode: '018989', city: 'Singapore', state: 'Singapore', country: 'Singapore' },
  'new york': { lat: 40.7128, lng: -74.0060, formattedAddress: 'New York, NY, USA', pincode: '10001', city: 'New York', state: 'New York', country: 'United States' },
};

const CITY_ALIASES = new Set(['bangalore', 'gurugram', 'delhi']);

function matchKnownLocation(query: string) {
  const normalized = query.toLowerCase();
  // The most specific (longest) name wins, so "Koramangala, Bengaluru" finds Koramangala, not the city centre.
  let best: { key: string; val: (typeof KNOWN_COORDINATES)[string] } | null = null;
  for (const [key, val] of Object.entries(KNOWN_COORDINATES)) {
    if (normalized.includes(key) && (!best || key.length > best.key.length)) best = { key, val };
  }
  if (!best) return null;
  // A match on a whole city (not a district or landmark) is only a rough position.
  const cityLevel = best.key === best.val.city.toLowerCase() || CITY_ALIASES.has(best.key);
  return { ...best.val, approximate: cityLevel };
}

interface Geo {
  lat: number;
  lng: number;
  formattedAddress: string;
  pincode: string;
  city: string;
  state: string;
  country: string;
  /** True when this is only a rough guess (a city centre), not the address that was asked for. */
  approximate?: boolean;
}

async function nominatim(address: string): Promise<Geo | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&accept-language=en&q=${encodeURIComponent(address)}`,
      { signal: ctrl.signal, headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    const r = rows?.[0];
    if (!r) return null;
    const a = r.address || {};
    return {
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      formattedAddress: r.display_name || address,
      pincode: a.postcode || '',
      city: a.city || a.town || a.village || a.suburb || a.county || '',
      state: a.state || '',
      country: a.country || '',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function geocodeAddress(address: string): Promise<Geo | null> {
  if (!address || !address.trim()) return null;

  const localMatch = matchKnownLocation(address);
  // A specific place we know (a district or landmark) is exact enough: answer instantly, offline.
  if (localMatch && !localMatch.approximate) return localMatch;

  // Otherwise ask OpenStreetMap, so a street address inside a known city gets its real position.
  const online = await nominatim(address);
  if (online && Number.isFinite(online.lat) && Number.isFinite(online.lng)) return online;

  // Offline or not found: a known city centre is better than nothing, and is flagged as approximate.
  if (localMatch) return localMatch;

  // 3. Fallback: Parse query tokens for reasonable coordinates
  const tokens = address.toLowerCase();
  if (tokens.includes('mumbai') || tokens.includes('maharashtra')) {
    return { ...KNOWN_COORDINATES['mumbai'], approximate: true };
  }
  if (tokens.includes('bangalore') || tokens.includes('bengaluru') || tokens.includes('karnataka')) {
    return { ...KNOWN_COORDINATES['bengaluru'], approximate: true };
  }
  if (tokens.includes('delhi') || tokens.includes('ncr')) {
    return { ...KNOWN_COORDINATES['delhi'], approximate: true };
  }
  if (tokens.includes('ahmedabad') || tokens.includes('gujarat')) {
    return { ...KNOWN_COORDINATES['ahmedabad'], approximate: true };
  }

  return null;
}
