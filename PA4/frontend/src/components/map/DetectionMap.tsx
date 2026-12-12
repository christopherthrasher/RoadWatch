"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { type RefObject, useEffect, useMemo, useState } from "react";
import Map, {
  GeolocateControl,
  Layer,
  type MapRef,
  Marker,
  NavigationControl,
  ScaleControl,
  Source,
} from "react-map-gl/maplibre";
import { setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import { Crosshair } from "lucide-react";
import { type Detection } from "@/lib/detections";
import { circlePolygon, type LatLng, METERS_PER_MILE } from "@/lib/geo";
import { useIsDarkMode } from "@/hooks/useMediaQuery";
import { buildMapStyle, type MapView, VIEW_PITCH } from "@/components/map/mapStyles";
import { MapLayerPicker } from "@/components/map/MapLayerPicker";

// MapLibre v6 builds its worker URL at runtime, which the bundler can't follow. Point it at
// the worker file explicitly so Turbopack emits it as a static asset.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

/** Reno, NV: used until detections load. */
export const DEFAULT_VIEW = { latitude: 39.5296, longitude: -119.8138, zoom: 12 };
const LABEL_MIN_ZOOM = 12;
const BUILDINGS_MIN_ZOOM = 16;

export interface DetectionMapProps {
  mapRef: RefObject<MapRef | null>;
  detections: Detection[];
  selectedId: number | null;
  onSelect: (detection: Detection) => void;
  /** Radius filter centre; null hides the circle. */
  center: LatLng | null;
  radiusMiles: number;
  onCenterChange: (center: LatLng) => void;
  /** While true, the next map click sets the radius centre. */
  picking: boolean;
  onLoad: () => void;
}

/** Resolve a theme CSS variable (oklch) to rgb(), since MapLibre paint colours can't read CSS vars. */
function resolveThemeColor(variable: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  if (!value) return fallback;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return fallback;
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

export default function DetectionMap({
  mapRef,
  detections,
  selectedId,
  onSelect,
  center,
  radiusMiles,
  onCenterChange,
  picking,
  onLoad,
}: DetectionMapProps) {
  const dark = useIsDarkMode();
  const [view, setView] = useState<MapView>("default");
  const [style, setStyle] = useState<StyleSpecification | null>(null);
  const [styleError, setStyleError] = useState(false);
  const [showLabels, setShowLabels] = useState(DEFAULT_VIEW.zoom >= LABEL_MIN_ZOOM);

  useEffect(() => {
    let cancelled = false;
    buildMapStyle(view, dark)
      .then((s) => {
        if (cancelled) return;
        setStyle(s);
        setStyleError(false);
      })
      .catch((err: unknown) => {
        console.error("Failed to load map style:", err);
        if (!cancelled) setStyleError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [view, dark]);

  function changeView(next: MapView) {
    setView(next);
    const map = mapRef.current;
    if (!map) return;
    // Building footprints only exist from zoom ~14, so zoom in enough to see them.
    const zoom = next === "buildings" ? Math.max(map.getZoom(), BUILDINGS_MIN_ZOOM) : undefined;
    map.easeTo({ pitch: VIEW_PITCH[next], zoom, duration: 1000 });
  }

  const radiusCircle = useMemo(
    () => (center ? circlePolygon(center, radiusMiles * METERS_PER_MILE) : null),
    [center, radiusMiles],
  );
  // Recomputed when the theme flips so the circle matches --color-main-primary.
  const circleColor = useMemo(() => {
    void dark;
    return typeof window === "undefined" ? "#0f8a84" : resolveThemeColor("--color-main-primary", "#0f8a84");
  }, [dark]);

  if (styleError && !style) {
    return (
      <div className="flex h-full items-center justify-center bg-main-bg-secondary p-6 text-center text-sm text-main-other-text">
        The map couldn&apos;t load. Check your connection and refresh the page.
      </div>
    );
  }
  if (!style) {
    return <div className="h-full animate-pulse bg-main-bg-secondary" aria-label="Loading map" />;
  }

  return (
    <Map
      ref={mapRef}
      initialViewState={DEFAULT_VIEW}
      mapStyle={style}
      maxPitch={70}
      style={{ width: "100%", height: "100%" }}
      attributionControl={{ compact: true }}
      cursor={picking ? "crosshair" : undefined}
      onLoad={onLoad}
      onZoom={(e) => setShowLabels(e.viewState.zoom >= LABEL_MIN_ZOOM)}
      onClick={(e) => {
        if (picking) onCenterChange({ latitude: e.lngLat.lat, longitude: e.lngLat.lng });
      }}
    >
      <NavigationControl position="bottom-left" visualizePitch />
      <GeolocateControl position="bottom-left" />
      <ScaleControl position="bottom-right" unit="imperial" />

      {radiusCircle && (
        <Source id="radius-filter" type="geojson" data={radiusCircle}>
          <Layer id="radius-fill" type="fill" paint={{ "fill-color": circleColor, "fill-opacity": 0.12 }} />
          <Layer
            id="radius-outline"
            type="line"
            paint={{ "line-color": circleColor, "line-width": 2, "line-dasharray": [2, 1.5] }}
          />
        </Source>
      )}

      {center && (
        <Marker
          latitude={center.latitude}
          longitude={center.longitude}
          draggable
          onDragEnd={(e) => onCenterChange({ latitude: e.lngLat.lat, longitude: e.lngLat.lng })}
        >
          <span
            className="flex size-8 cursor-grab items-center justify-center rounded-full border-2 border-white bg-main-primary text-main-on-primary shadow-lg active:cursor-grabbing"
            title="Search centre: drag to move"
          >
            <Crosshair className="size-4" aria-hidden />
          </span>
        </Marker>
      )}

      {detections.map((d) => {
        const selected = d.id === selectedId;
        return (
          <Marker
            key={d.id}
            latitude={d.latitude}
            longitude={d.longitude}
            anchor="left"
            offset={[-10, 0]}
            style={{ zIndex: selected ? 2 : 1 }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(d);
              }}
              aria-label={`${d.label}, ${d.status === "verified" ? "verified" : "pending review"}`}
              aria-pressed={selected}
              className="group flex items-center gap-1.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-main-primary"
            >
              <span
                className={`block size-5 shrink-0 rounded-full border-[3px] border-white shadow-md transition-transform group-hover:scale-110 ${
                  d.status === "verified" ? "bg-main-success" : "bg-main-warning"
                } ${selected ? "scale-125 ring-4 ring-main-primary/40" : ""}`}
              />
              {(showLabels || selected) && (
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap shadow-sm ${
                    selected
                      ? "border-main-primary bg-main-primary text-main-on-primary"
                      : "border-main-border bg-main-surface text-main-text"
                  }`}
                >
                  {d.label}
                </span>
              )}
            </button>
          </Marker>
        );
      })}

      <div className="absolute top-3 left-3 z-10">
        <MapLayerPicker view={view} onChange={changeView} />
      </div>
    </Map>
  );
}
