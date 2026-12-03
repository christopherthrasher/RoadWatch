import { cacheLife } from "next/cache";

/**
 * Reverse geocoding (coordinates → street address). Server-side only.
 *
 * Uses OpenStreetMap Nominatim. Its usage policy requires: max 1 request/second, an
 * identifying User-Agent, and caching results. Lookups are cached with `use cache`
 * (addresses don't change), and requests are spaced at least 1.1 s apart.
 *
 * For production: set GEOCODER_USER_AGENT to "<app>/<version> (<contact email or URL>)",
 * and consider a self-hosted Nominatim or a keyed provider. Set NOMINATIM_URL to point elsewhere.
 * TODO(api): ideally the backend resolves and stores the address once, when a detection is
 * created. Then the frontend can read `road_name`/`locality` from the API and skip this.
 */

const NOMINATIM_URL = (process.env.NOMINATIM_URL ?? "https://nominatim.openstreetmap.org").replace(/\/+$/, "");
const USER_AGENT = process.env.GEOCODER_USER_AGENT ?? "RoadWatch/0.1 (development)";
const MIN_INTERVAL_MS = 1100;

export interface Address {
  /** e.g. "North Virginia Street" */
  road: string | null;
  houseNumber: string | null;
  /** e.g. "Reno" */
  city: string | null;
  /** e.g. "NV" (falls back to the full state name) */
  state: string | null;
  postcode: string | null;
  /** e.g. "Reno, NV" */
  locality: string | null;
  /** e.g. "North Virginia Street, Reno, NV 89505" */
  formatted: string;
}

interface NominatimResponse {
  error?: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
}

// Requests from this server instance are queued so they stay under the rate limit.
let queue: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;

function throttled<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequestAt = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

function toAddress(data: NominatimResponse): Address | null {
  const a = data.address;
  if (!a) return null;

  const road = a.road ?? a.pedestrian ?? a.footway ?? a.cycleway ?? a.path ?? a.highway ?? null;
  const city = a.city ?? a.town ?? a.village ?? a.hamlet ?? a.suburb ?? a.county ?? null;
  const stateCode = a["ISO3166-2-lvl4"]?.split("-")[1] ?? null;
  const state = stateCode ?? a.state ?? null;
  const postcode = a.postcode ?? null;
  const houseNumber = a.house_number ?? null;

  const locality = [city, state].filter(Boolean).join(", ") || null;
  const street = [houseNumber, road].filter(Boolean).join(" ") || null;
  const tail = [locality, postcode].filter(Boolean).join(" ") || null;
  const formatted = [street, tail].filter(Boolean).join(", ") || data.display_name || "";

  return { road, houseNumber, city, state, postcode, locality, formatted };
}

/**
 * Returns null when no address exists at that spot (e.g. open desert). Throws if the geocoder
 * can't be reached, so failures aren't cached.
 */
export async function reverseGeocode(latitude: number, longitude: number): Promise<Address | null> {
  "use cache";
  cacheLife("weeks");

  const params = new URLSearchParams({
    format: "jsonv2",
    lat: latitude.toFixed(5), // ~1 m precision. Callers should round too, so cache keys match.
    lon: longitude.toFixed(5),
    zoom: "18",
    addressdetails: "1",
    layer: "address",
    "accept-language": "en",
  });

  const response = await throttled(() =>
    fetch(`${NOMINATIM_URL}/reverse?${params}`, { headers: { "User-Agent": USER_AGENT } }),
  );
  if (!response.ok) throw new Error(`Reverse geocoding failed (${response.status})`);

  const data = (await response.json()) as NominatimResponse;
  if (data.error) return null; // "Unable to geocode": nothing nearby
  return toAddress(data);
}

/** Round to 5 decimals so nearby repeat lookups share one cache entry. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}
