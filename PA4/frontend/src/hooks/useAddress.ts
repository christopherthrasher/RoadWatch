"use client";

import { useEffect, useState } from "react";
import type { Address } from "@/lib/geocode";

export type AddressState =
  | { status: "loading" }
  | { status: "found"; address: Address }
  | { status: "none" } // no address at this spot
  | { status: "error" };

// Session cache so reopening a marker doesn't refetch.
const cache = new Map<string, Address | null>();

/** Looks up the street address for a point through `/api/geocode/reverse`. */
export function useAddress(latitude: number, longitude: number): AddressState {
  const key = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  const [result, setResult] = useState<{ key: string; state: AddressState } | null>(null);

  useEffect(() => {
    if (cache.has(key)) return;
    const controller = new AbortController();
    const [lat, lng] = key.split(",");

    fetch(`/api/geocode/reverse?lat=${lat}&lng=${lng}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Address lookup failed (${response.status})`);
        const address = (await response.json()) as Address | null;
        cache.set(key, address);
        setResult({ key, state: address ? { status: "found", address } : { status: "none" } });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.error(err);
        setResult({ key, state: { status: "error" } });
      });

    return () => controller.abort();
  }, [key]);

  if (cache.has(key)) {
    const address = cache.get(key) ?? null;
    return address ? { status: "found", address } : { status: "none" };
  }
  return result?.key === key ? result.state : { status: "loading" };
}
