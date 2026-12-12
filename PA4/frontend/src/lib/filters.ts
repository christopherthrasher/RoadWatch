import { type Detection, timestampDay } from "@/lib/detections";
import { distanceMeters, type LatLng, METERS_PER_MILE } from "@/lib/geo";

export interface DetectionFilters {
  /** Centre of the radius filter. null = no location filter. */
  center: (LatLng & { name: string | null }) | null;
  radiusMiles: number;
  /** 0–100. 0 = no confidence filter. */
  minConfidence: number;
  /** yyyy-mm-dd or "" */
  dateFrom: string;
  /** yyyy-mm-dd or "" */
  dateTo: string;
}

export const RADIUS_MIN_MILES = 0.25;
export const RADIUS_MAX_MILES = 25;

export const DEFAULT_FILTERS: DetectionFilters = {
  center: null,
  radiusMiles: 2,
  minConfidence: 0,
  dateFrom: "",
  dateTo: "",
};

export function activeFilterCount(filters: DetectionFilters): number {
  return [filters.center !== null, filters.minConfidence > 0, filters.dateFrom !== "" || filters.dateTo !== ""].filter(
    Boolean,
  ).length;
}

/**
 * Client-side filtering.
 * TODO(api): move to backend query params (e.g. ?lat=&lng=&radius=&min_confidence=&from=&to=)
 * once the dataset is too large to load in one request.
 */
export function applyFilters(detections: Detection[], filters: DetectionFilters): Detection[] {
  const radiusMeters = filters.radiusMiles * METERS_PER_MILE;

  return detections.filter((d) => {
    if (filters.center && distanceMeters(filters.center, d) > radiusMeters) return false;

    if (filters.minConfidence > 0 && (d.confidence === null || d.confidence * 100 < filters.minConfidence)) {
      return false;
    }

    if (filters.dateFrom || filters.dateTo) {
      const day = timestampDay(d.detectedAt);
      if (!day) return false;
      if (filters.dateFrom && day < filters.dateFrom) return false;
      if (filters.dateTo && day > filters.dateTo) return false;
    }

    return true;
  });
}
