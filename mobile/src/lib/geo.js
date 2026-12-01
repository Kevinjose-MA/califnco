// Location helpers: device GPS (expo-location) + Geoapify geocoding.
// Geoapify is free (3,000 requests/day) and built on OpenStreetMap data,
// so no Google Maps billing account is needed.
import * as Location from 'expo-location';

const KEY = process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY || '';
export const hasGeoapify = Boolean(KEY);

/** Default map centre when we know nothing yet (Kochi). */
export const DEFAULT_CENTER = { lat: 9.9312, lng: 76.2673 };

/** Geoapify result -> our address shape { line, city, state, pincode, lat, lng }. */
function toAddress(r) {
  const line = [r.housenumber, r.street, r.suburb || r.district].filter(Boolean).join(', ') || r.address_line1 || '';
  return {
    line,
    city: r.city || r.county || r.state_district || '',
    state: r.state || '',
    pincode: (r.postcode || '').replace(/\s/g, '').slice(0, 6),
    lat: r.lat,
    lng: r.lon,
    label: r.formatted || [r.address_line1, r.address_line2].filter(Boolean).join(', '),
  };
}

async function geoapify(path, params) {
  if (!KEY) throw new Error('Address search needs EXPO_PUBLIC_GEOAPIFY_API_KEY in mobile/.env');
  const qs = new URLSearchParams({ ...params, format: 'json', apiKey: KEY }).toString();
  const res = await fetch(`https://api.geoapify.com/v1/geocode/${path}?${qs}`);
  if (!res.ok) throw new Error(`Geoapify error ${res.status}`);
  return (await res.json()).results || [];
}

/** Coordinates -> street address. */
export async function reverseGeocode(lat, lng) {
  const [first] = await geoapify('reverse', { lat: String(lat), lon: String(lng) });
  return first ? toAddress(first) : null;
}

/** Search-as-you-type suggestions, limited to India. */
export async function autocomplete(text, near) {
  if (text.trim().length < 3) return [];
  const params = { text, filter: 'countrycode:in', limit: '6' };
  if (near) params.bias = `proximity:${near.lng},${near.lat}`;
  return (await geoapify('autocomplete', params)).map(toAddress);
}

/**
 * Asks for location permission and returns the phone's current position.
 * Throws a friendly error if permission is denied or GPS is off.
 */
export async function getDeviceLocation() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error('Location permission was denied. You can still search or drag the pin.');
  if (!(await Location.hasServicesEnabledAsync())) throw new Error('Location is turned off. Turn on GPS and try again.');
  // A recent cached fix is instant; fall back to a fresh reading.
  const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
  const pos = last || (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

/** Map tiles: Geoapify's OSM style when we have a key, otherwise the public OSM tiles. */
export const TILE_URL = KEY
  ? `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${KEY}`
  : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
