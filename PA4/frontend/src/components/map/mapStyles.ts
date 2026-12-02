import type { LayerSpecification, StyleSpecification, TerrainSpecification } from "maplibre-gl";

/**
 * Map views offered in the layer picker. All sources are free and need no API key:
 *  - Base map: OpenFreeMap (vector tiles built from OpenStreetMap, refreshed about weekly)
 *  - Satellite: Esri World Imagery + Esri reference overlays (roads, place labels)
 *  - Elevation: AWS Open Data "terrarium" terrain tiles (hillshade + 3D terrain)
 *
 * NOTE: Esri imagery is fine for development and non-commercial use. For production,
 * review Esri's terms or switch to a keyed provider (e.g. MapTiler) in `satelliteStyle`.
 */
export type MapView = "default" | "satellite" | "terrain" | "buildings";

export const MAP_VIEWS: { id: MapView; label: string }[] = [
  { id: "default", label: "Default" },
  { id: "satellite", label: "Satellite" },
  { id: "terrain", label: "Terrain" },
  { id: "buildings", label: "3D Buildings" },
];

/** Camera tilt for each view, so 3D views are visible immediately. */
export const VIEW_PITCH: Record<MapView, number> = {
  default: 0,
  satellite: 0,
  terrain: 55,
  buildings: 55,
};

const OPENFREEMAP = "https://tiles.openfreemap.org/styles";
const TERRARIUM_TILES = ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"];
const TERRARIUM_ATTRIBUTION =
  '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank">Terrain: Mapzen / AWS</a>';
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const ESRI_ATTRIBUTION = "Imagery © Esri, Maxar, Earthstar Geographics, GIS User Community";

export const TERRAIN: TerrainSpecification = { source: "terrain-dem", exaggeration: 1.4 };

const baseStyleCache = new Map<string, Promise<StyleSpecification>>();

function loadBaseStyle(name: "liberty" | "dark"): Promise<StyleSpecification> {
  let style = baseStyleCache.get(name);
  if (!style) {
    style = fetch(`${OPENFREEMAP}/${name}`).then((r) => {
      if (!r.ok) throw new Error(`Failed to load map style (${r.status})`);
      return r.json() as Promise<StyleSpecification>;
    });
    style.catch(() => baseStyleCache.delete(name));
    baseStyleCache.set(name, style);
  }
  return style;
}

function insertBeforeLabels(layers: LayerSpecification[], layer: LayerSpecification): LayerSpecification[] {
  const firstSymbol = layers.findIndex((l) => l.type === "symbol");
  const index = firstSymbol === -1 ? layers.length : firstSymbol;
  return [...layers.slice(0, index), layer, ...layers.slice(index)];
}

function withElevation(style: StyleSpecification, dark: boolean): StyleSpecification {
  const dem = {
    type: "raster-dem" as const,
    tiles: TERRARIUM_TILES,
    encoding: "terrarium" as const,
    tileSize: 256,
    maxzoom: 15,
    attribution: TERRARIUM_ATTRIBUTION,
  };
  return {
    ...style,
    // Separate sources for hillshade and 3D terrain, as MapLibre recommends.
    sources: { ...style.sources, "terrain-dem": dem, "hillshade-dem": dem },
    terrain: TERRAIN,
    layers: insertBeforeLabels(style.layers, {
      id: "hillshade",
      type: "hillshade",
      source: "hillshade-dem",
      paint: {
        "hillshade-exaggeration": dark ? 0.35 : 0.5,
        "hillshade-shadow-color": dark ? "#000000" : "#3d4a5c",
        "hillshade-highlight-color": dark ? "#2a4563" : "#ffffff",
      },
    }),
  };
}

function withBuildings(style: StyleSpecification, dark: boolean): StyleSpecification {
  if (style.layers.some((l) => l.type === "fill-extrusion")) return style; // liberty already has them
  return {
    ...style,
    layers: insertBeforeLabels(style.layers, {
      id: "building-3d",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 14,
      paint: {
        "fill-extrusion-color": dark ? "#2a4563" : "#d9dee6",
        "fill-extrusion-height": ["get", "render_height"],
        "fill-extrusion-base": ["get", "render_min_height"],
        "fill-extrusion-opacity": 0.85,
      },
    }),
  };
}

function satelliteStyle(): StyleSpecification {
  const raster = (path: string, maxzoom: number, attribution?: string) => ({
    type: "raster" as const,
    tiles: [`${ESRI}/${path}/MapServer/tile/{z}/{y}/{x}`],
    tileSize: 256,
    maxzoom,
    ...(attribution ? { attribution } : {}),
  });
  return {
    version: 8,
    sources: {
      imagery: raster("World_Imagery", 19, ESRI_ATTRIBUTION),
      roads: raster("Reference/World_Transportation", 19),
      places: raster("Reference/World_Boundaries_and_Places", 19),
    },
    layers: [
      { id: "background", type: "background", paint: { "background-color": "#0b1a2c" } },
      { id: "imagery", type: "raster", source: "imagery" },
      { id: "roads", type: "raster", source: "roads", paint: { "raster-opacity": 0.7 } },
      { id: "places", type: "raster", source: "places" },
    ],
  };
}

/** Builds the full style for a view. `dark` follows the site's dark mode. */
export async function buildMapStyle(view: MapView, dark: boolean): Promise<StyleSpecification> {
  if (view === "satellite") return satelliteStyle();

  const base = await loadBaseStyle(dark ? "dark" : "liberty");
  if (view === "terrain") return withElevation(base, dark);
  if (view === "buildings") return withBuildings(base, dark);
  return base;
}
