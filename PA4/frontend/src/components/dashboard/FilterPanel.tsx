"use client";

import { useState } from "react";
import { Crosshair, LocateFixed, X } from "lucide-react";
import { formatLatLng } from "@/lib/detections";
import {
  DEFAULT_FILTERS,
  type DetectionFilters,
  RADIUS_MAX_MILES,
  RADIUS_MIN_MILES,
} from "@/lib/filters";
import type { LatLng } from "@/lib/geo";
import { LocationSearch, type Place } from "@/components/dashboard/LocationSearch";

interface FilterPanelProps {
  filters: DetectionFilters;
  onChange: (filters: DetectionFilters) => void;
  /** Sets centre and moves the map to it. */
  onCenterSelect: (place: Place) => void;
  onStartPicking: () => void;
  resultCount: number;
  searchBias: LatLng | null;
  onClose: () => void;
}

const fieldLabel = "mb-2 block text-sm font-semibold";
const secondaryButton =
  "flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-main-border px-3 py-2 text-sm font-medium hover:bg-main-bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary disabled:opacity-50";
const dateInput =
  "w-full rounded-lg border border-main-border bg-main-surface px-3 py-2 text-sm focus:border-main-primary focus:ring-2 focus:ring-main-primary/30 focus:outline-none dark:scheme-dark";

export function FilterPanel({
  filters,
  onChange,
  onCenterSelect,
  onStartPicking,
  resultCount,
  searchBias,
  onClose,
}: FilterPanelProps) {
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const update = (patch: Partial<DetectionFilters>) => onChange({ ...filters, ...patch });

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setLocateError("Location isn't supported by this browser.");
      return;
    }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onCenterSelect({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, name: "My location" });
      },
      () => {
        setLocating(false);
        setLocateError("Couldn't get your location. Check location permissions.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <h2 className="text-xl font-bold">Filters</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-main-other-text hover:bg-main-bg-secondary hover:text-main-text focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary"
          aria-label="Close filters"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-5">
        {/* ---- Location + radius ---- */}
        <section>
          <span className={fieldLabel}>Location</span>
          <LocationSearch bias={searchBias} onSelect={onCenterSelect} />
          <div className="mt-2 flex gap-2">
            <button type="button" className={secondaryButton} onClick={onStartPicking}>
              <Crosshair className="size-4" aria-hidden /> Pick on map
            </button>
            <button type="button" className={secondaryButton} onClick={useMyLocation} disabled={locating}>
              <LocateFixed className="size-4" aria-hidden /> {locating ? "Locating…" : "My location"}
            </button>
          </div>
          {locateError && (
            <p role="alert" className="mt-2 text-xs text-main-danger">
              {locateError}
            </p>
          )}

          {filters.center && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-main-accent px-3 py-2 text-sm">
              <span className="min-w-0 truncate">
                <span className="text-main-other-text">Centre: </span>
                <span className="font-medium">
                  {filters.center.name ?? formatLatLng(filters.center.latitude, filters.center.longitude)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => update({ center: null })}
                className="shrink-0 rounded p-0.5 text-main-other-text hover:text-main-text"
                aria-label="Clear location"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          )}

          <div className={`mt-4 ${filters.center ? "" : "opacity-50"}`}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <label htmlFor="radius">Radius</label>
              <span className="font-semibold">{filters.radiusMiles} mi</span>
            </div>
            <input
              id="radius"
              type="range"
              min={RADIUS_MIN_MILES}
              max={RADIUS_MAX_MILES}
              step={0.25}
              value={filters.radiusMiles}
              disabled={!filters.center}
              onChange={(e) => update({ radiusMiles: Number(e.target.value) })}
              className="w-full accent-main-primary"
            />
            {!filters.center && (
              <p className="mt-1 text-xs text-main-other-text">Choose a location to filter by distance.</p>
            )}
          </div>
        </section>

        {/* ---- Confidence ---- */}
        <section>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="confidence" className="text-sm font-semibold">
              Minimum confidence
            </label>
            <span className="text-sm font-semibold">
              {filters.minConfidence === 0 ? "Any" : `${filters.minConfidence}%`}
            </span>
          </div>
          <input
            id="confidence"
            type="range"
            min={0}
            max={100}
            step={5}
            value={filters.minConfidence}
            onChange={(e) => update({ minConfidence: Number(e.target.value) })}
            className="w-full accent-main-primary"
          />
        </section>

        {/* ---- Date ---- */}
        <section>
          <span className={fieldLabel}>Date detected</span>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-main-other-text">
              From
              <input
                type="date"
                value={filters.dateFrom}
                max={filters.dateTo || undefined}
                onChange={(e) => update({ dateFrom: e.target.value })}
                className={`mt-1 ${dateInput}`}
              />
            </label>
            <label className="text-xs text-main-other-text">
              To
              <input
                type="date"
                value={filters.dateTo}
                min={filters.dateFrom || undefined}
                onChange={(e) => update({ dateTo: e.target.value })}
                className={`mt-1 ${dateInput}`}
              />
            </label>
          </div>
        </section>
      </div>

      <div className="flex gap-2 border-t border-main-border p-4">
        <button type="button" className={secondaryButton} onClick={() => onChange(DEFAULT_FILTERS)}>
          Reset
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex-[2] rounded-lg bg-main-primary px-4 py-2 text-sm font-semibold text-main-on-primary hover:bg-main-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary focus-visible:ring-offset-2"
        >
          Show {resultCount} {resultCount === 1 ? "result" : "results"}
        </button>
      </div>
    </div>
  );
}
