"use client";

import { useEffect, useState } from "react";
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from "@headlessui/react";
import { MapPin, Search } from "lucide-react";
import type { LatLng } from "@/lib/geo";

export interface Place extends LatLng {
  name: string;
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    county?: string;
    state?: string;
    countrycode?: string;
    osm_id: number;
  };
}

/**
 * Free OpenStreetMap geocoder (no key). Fine for development; for heavy production use,
 * TODO: self-host Photon or move to a keyed geocoder, ideally proxied through our API.
 */
const PHOTON_URL = "https://photon.komoot.io/api/";

function placeName(p: PhotonFeature["properties"]): string {
  const first = p.name ?? [p.housenumber, p.street].filter(Boolean).join(" ");
  return [first, p.city !== first ? p.city : null, p.state].filter(Boolean).join(", ");
}

interface LocationSearchProps {
  /** Biases results toward what the user is looking at. */
  bias: LatLng | null;
  onSelect: (place: Place) => void;
}

export function LocationSearch({ bias, onSelect }: LocationSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<(Place & { id: string })[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q, limit: "6", lang: "en" });
      if (bias) {
        params.set("lat", bias.latitude.toFixed(4));
        params.set("lon", bias.longitude.toFixed(4));
      }
      setLoading(true);
      fetch(`${PHOTON_URL}?${params}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Geocoder ${r.status}`))))
        .then((data: { features: PhotonFeature[] }) => {
          setResults(
            data.features.map((f, i) => ({
              id: `${f.properties.osm_id}-${i}`,
              name: placeName(f.properties),
              longitude: f.geometry.coordinates[0],
              latitude: f.geometry.coordinates[1],
            })),
          );
        })
        .catch((err: unknown) => {
          if (!controller.signal.aborted) {
            console.error("Location search failed:", err);
            setResults([]);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, bias]);

  const visibleResults = query.trim().length < 3 ? [] : results;

  return (
    <Combobox<Place | null>
      value={null}
      onChange={(place) => {
        if (!place) return;
        onSelect(place);
        setQuery("");
        setResults([]);
      }}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-main-other-text" aria-hidden />
        <ComboboxInput
          aria-label="Search for a place"
          placeholder="Search a city, street or address"
          autoComplete="off"
          className="w-full rounded-lg border border-main-border bg-main-surface py-2 pr-3 pl-9 text-sm placeholder:text-main-other-text focus:border-main-primary focus:ring-2 focus:ring-main-primary/30 focus:outline-none"
          onChange={(e) => setQuery(e.target.value)}
          value={query}
        />
      </div>
      <ComboboxOptions
        anchor={{ to: "bottom start", gap: 4 }}
        className="z-50 w-(--input-width) rounded-lg border border-main-border bg-main-surface py-1 shadow-xl empty:invisible"
      >
        {loading && visibleResults.length === 0 && (
          <div className="px-3 py-2 text-sm text-main-other-text">Searching…</div>
        )}
        {visibleResults.map((place) => (
          <ComboboxOption
            key={place.id}
            value={place}
            className="flex cursor-pointer items-start gap-2 px-3 py-2 text-sm data-focus:bg-main-bg-secondary"
          >
            <MapPin className="mt-0.5 size-4 shrink-0 text-main-other-text" aria-hidden />
            {place.name}
          </ComboboxOption>
        ))}
      </ComboboxOptions>
    </Combobox>
  );
}
