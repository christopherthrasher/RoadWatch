"use client";

import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import { MapPin, RotateCw, SlidersHorizontal, X } from "lucide-react";
import { useDetections } from "@/hooks/useDetections";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Detection } from "@/lib/detections";
import { activeFilterCount, applyFilters, DEFAULT_FILTERS, type DetectionFilters } from "@/lib/filters";
import { circleBounds, type LatLng, METERS_PER_MILE } from "@/lib/geo";
import { DetectionSummary } from "@/components/dashboard/DetectionSummary";
import { FilterPanel } from "@/components/dashboard/FilterPanel";
import type { Place } from "@/components/dashboard/LocationSearch";

// MapLibre needs the browser (WebGL, window), so skip server rendering for the map itself.
const DetectionMap = dynamic(() => import("@/components/map/DetectionMap"), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse bg-main-bg-secondary" aria-label="Loading map" />,
});

type PanelMode = "details" | "filters" | null;

export function MapDashboard() {
  const recording = useSearchParams().get("recording_id");
  const mapRef = useRef<MapRef | null>(null);
  const { detections, loading, error, reload } = useDetections(recording);
  const [filters, setFilters] = useState<DetectionFilters>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [panel, setPanel] = useState<PanelMode>(null);
  const [picking, setPicking] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [hasFitted, setHasFitted] = useState(false);

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const isTablet = useMediaQuery("(min-width: 768px)");

  const visible = useMemo(() => applyFilters(detections, filters), [detections, filters]);
  const selected = visible.find((d) => d.id === selectedId) ?? null;
  const pendingCount = visible.filter((d) => d.status === "pending").length;
  const verifiedCount = visible.filter((d) => d.status === "verified").length;
  const filterCount = activeFilterCount(filters);

  // Frame all detections the first time they load.
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || hasFitted || detections.length === 0) return;
    setHasFitted(true);
    if (detections.length === 1) {
      map.jumpTo({ center: [detections[0].longitude, detections[0].latitude], zoom: 15 });
      return;
    }
    const lngs = detections.map((d) => d.longitude);
    const lats = detections.map((d) => d.latitude);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 60, maxZoom: 15, duration: 0 },
    );
  }, [mapReady, detections, hasFitted]);

  /** Pans so the point isn't hidden behind the tablet overlay or phone bottom sheet. */
  function panTo(point: LatLng) {
    const map = mapRef.current;
    if (!map) return;
    let offset: [number, number] = [0, 0];
    if (isTablet && !isDesktop) {
      offset = [-190, 0]; // half the floating panel's width
    } else if (!isTablet) {
      // Centre the point in the strip of map left visible above the bottom sheet (max 60dvh).
      const rect = map.getContainer().getBoundingClientRect();
      const visibleBottom = Math.min(rect.bottom, window.innerHeight * 0.4);
      const visibleCentre = (Math.max(rect.top, 0) + visibleBottom) / 2;
      offset = [0, visibleCentre - (rect.top + rect.height / 2)];
    }
    map.easeTo({ center: [point.longitude, point.latitude], offset, duration: 600 });
  }

  function selectDetection(d: Detection) {
    setSelectedId(d.id);
    setPanel("details");
    panTo(d);
  }

  function closePanel() {
    setPanel(null);
    setSelectedId(null);
  }

  function setCenter(center: LatLng, name: string | null) {
    const next = { ...filters, center: { ...center, name } };
    setFilters(next);
    setPicking(false);
    // Phones: close the sheet so the circle is visible. Larger screens keep filters open.
    setPanel(isTablet ? "filters" : null);
    mapRef.current?.fitBounds(circleBounds(center, next.radiusMiles * METERS_PER_MILE), {
      padding: isDesktop ? 48 : isTablet ? { top: 48, bottom: 48, left: 48, right: 420 } : 32,
      duration: 800,
    });
  }

  const panelOpen = panel !== null && !(picking && !isDesktop);

  let panelContent: React.ReactNode;
  if (panel === "filters") {
    panelContent = (
      <FilterPanel
        filters={filters}
        onChange={setFilters}
        onCenterSelect={(p: Place) => setCenter(p, p.name)}
        onStartPicking={() => setPicking(true)}
        resultCount={visible.length}
        searchBias={filters.center}
        onClose={() => setPanel(selected ? "details" : null)}
      />
    );
  } else if (selected) {
    panelContent = <DetectionSummary detection={selected} onClose={closePanel} />;
  } else {
    panelContent = (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-main-other-text">
        <MapPin className="size-10 opacity-50" aria-hidden />
        <p className="text-sm">Select a marker on the map to see its details.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6 lg:h-[calc(100dvh-4rem)] lg:min-h-140">
      {/* ---- Header ---- */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Map</h1>
          <p className="text-sm text-main-other-text">{recording ? <>
            {loading ? "Loading drive…" : error ? "Selected drive" : detections.length ? "Showing this drive" : "Scan complete. No GPS-matched detections."}
            {" "}<a className="underline" href="/">Show all drives</a>
          </> : "Explore detected road conditions on the map."}</p>
        </div>

        <div className="flex items-stretch gap-3">
          <div className="flex flex-1 items-center gap-4 rounded-xl border border-main-border bg-main-surface px-4 py-2 md:flex-none">
            <div className="text-center leading-tight">
              <div className="text-2xl font-bold">{loading ? "–" : visible.length}</div>
              <div className="text-xs text-main-other-text">detections</div>
            </div>
            <div className="h-9 w-px bg-main-border" aria-hidden />
            {/* TODO(api): counts are placeholders. Everything is "pending" until the API returns a status. */}
            <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-xs whitespace-nowrap">
              <dt className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-main-warning" aria-hidden /> Pending review
              </dt>
              <dd className="text-right font-semibold">{pendingCount}</dd>
              <dt className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-main-success" aria-hidden /> Verified
              </dt>
              <dd className="text-right font-semibold">{verifiedCount}</dd>
            </dl>
          </div>

          <button
            type="button"
            onClick={() => setPanel(panel === "filters" ? (selected ? "details" : null) : "filters")}
            aria-pressed={panel === "filters"}
            className="relative flex items-center gap-2 rounded-xl bg-main-primary px-4 text-sm font-semibold text-main-on-primary hover:bg-main-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary focus-visible:ring-offset-2"
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            <span className="hidden sm:inline">Filter detections</span>
            <span className="sm:hidden">Filters</span>
            {filterCount > 0 && (
              <span className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-main-warning text-[11px] font-bold text-main-sidebar">
                {filterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ---- Map + panel ---- */}
      <div className="relative flex min-h-105 flex-1 gap-4 lg:min-h-0">
        <div className="relative min-w-0 flex-1 overflow-hidden rounded-xl border border-main-border bg-main-surface">
          <DetectionMap
            mapRef={mapRef}
            detections={visible}
            selectedId={selected?.id ?? null}
            onSelect={selectDetection}
            center={filters.center}
            radiusMiles={filters.radiusMiles}
            onCenterChange={(c) => setCenter(c, null)}
            picking={picking}
            onLoad={() => setMapReady(true)}
          />

          {/* Status overlays */}
          <div
            className={`pointer-events-none absolute inset-x-3 top-14 z-10 flex flex-col items-center gap-2 sm:top-3 sm:left-40 ${
              panelOpen ? "md:right-94 lg:right-3" : ""
            }`}
          >
            {picking && (
              <div className="pointer-events-auto flex items-center gap-3 rounded-lg bg-main-sidebar px-4 py-2 text-sm text-white shadow-lg">
                Tap the map to set the search centre
                <button
                  type="button"
                  onClick={() => setPicking(false)}
                  className="rounded p-0.5 text-main-sidebar-text hover:text-white"
                  aria-label="Cancel picking"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            )}
            {loading && (
              <div className="rounded-lg bg-main-surface px-3 py-1.5 text-sm text-main-other-text shadow-md">
                Loading detections…
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="pointer-events-auto flex items-center gap-3 rounded-lg bg-main-danger-soft px-3 py-2 text-sm text-main-danger shadow-md"
              >
                {error}
                <button
                  type="button"
                  onClick={reload}
                  className="flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
                >
                  <RotateCw className="size-3.5" aria-hidden /> Retry
                </button>
              </div>
            )}
            {!loading && !error && detections.length > 0 && visible.length === 0 && (
              <div className="rounded-lg bg-main-surface px-3 py-1.5 text-sm text-main-other-text shadow-md">
                No detections match these filters.
              </div>
            )}
          </div>
        </div>

        {/*
          One panel, three layouts:
          - phone (<md):    bottom sheet fixed to the viewport
          - tablet (md):    card floating over the right side of the map
          - desktop (lg+):  fixed column beside the map, always visible
        */}
        <aside
          aria-label={panel === "filters" ? "Filters" : "Detection details"}
          className={`z-30 flex-col overflow-hidden border-main-border bg-main-surface ${
            panelOpen ? "flex" : "hidden"
          } lg:flex fixed inset-x-0 bottom-0 max-h-[60dvh] rounded-t-2xl border-t shadow-[0_-8px_30px_rgb(0_0_0/0.18)] md:absolute md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:max-h-[calc(100%-1.5rem)] md:w-88 md:rounded-xl md:border md:shadow-xl lg:static lg:max-h-none lg:w-96 lg:shrink-0 lg:shadow-none`}
        >
          <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-main-border md:hidden" aria-hidden />
          {panelContent}
        </aside>
      </div>
    </div>
  );
}
