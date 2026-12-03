/**
 * Detection data model shared by the map dashboard and the detail page.
 *
 * PLACEHOLDERS: the backend currently returns only
 *   id, latitude, longitude, confidence, timestamp, recording_id
 * Every other field below is a placeholder until the API provides it.
 * Search the codebase for `TODO(api)` to find every spot that still needs real data.
 */

export type DetectionStatus = "pending" | "verified" | "rejected";

/** Pixel-space box drawn over the detection image (fractions 0–1 of width/height). */
export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

/**
 * Raw row from `GET /detections`.
 * Optional fields exist in the DB schema (or are planned) but are NOT returned yet.
 * TODO(api): confirm final field names with the backend when the detail endpoint ships.
 */
export interface ApiDetection {
  id: number;
  latitude: number;
  longitude: number;
  confidence: number | null;
  timestamp: string | null;
  recording_id?: string | null;
  // In DB schema, not yet in API response
  video_timestamp?: number | null;
  review_status?: DetectionStatus | null;
  image_url?: string | null;
  model_version?: string | null;
  gps_accuracy?: number | null;
  // Not in DB schema yet
  status?: DetectionStatus | null;
  road_name?: string | null;
  locality?: string | null;
  issue_type?: string | null;
  source?: string | null;
  notes?: string | null;
  bounding_box?: BoundingBox | null;
}

export interface Detection {
  id: number;
  /** Display ID, e.g. RW-001 */
  label: string;
  latitude: number;
  longitude: number;
  /** 0–1 */
  confidence: number | null;
  detectedAt: string | null;
  recordingId: string | null;

  // ---------- Placeholders (not provided by the API yet) ----------
  /** TODO(api): review workflow status. Defaults to "pending" until the API returns it. */
  status: DetectionStatus;
  /**
   * Road/street name. Until the API stores it, the UI reverse-geocodes lat/lng
   * (see lib/geocode.ts). TODO(api): store at ingestion and return as `road_name`.
   */
  road: string | null;
  /** City/region such as "Reno, NV". Reverse-geocoded for now. TODO(api): return as `locality`. */
  locality: string | null;
  /** TODO(api): e.g. "Pothole", "Crack". */
  issueType: string | null;
  /** TODO(api): e.g. "Vehicle scan", "Manual upload". */
  source: string | null;
  /** TODO(api): reviewer notes. */
  notes: string | null;
  /** TODO(api): image URL (DB has image_path, API does not return it yet). */
  imageUrl: string | null;
  /** TODO(api): seconds into the recording (DB has video_timestamp). */
  videoTimestamp: number | null;
  /** TODO(api): metres (DB has gps_accuracy). */
  gpsAccuracy: number | null;
  /** TODO(api): DB has model_version. */
  modelVersion: string | null;
  /** TODO(api): bounding box for the image overlay. Not in DB yet. */
  boundingBox: BoundingBox | null;
}

/** Shown wherever a placeholder field has no value yet. */
export const PLACEHOLDER_TEXT = "Not available yet";

export function detectionLabel(id: number): string {
  return `RW-${String(id).padStart(3, "0")}`;
}

/** Convert a raw API row into the view model. Placeholder fields fall back to null. */
export function toDetection(row: ApiDetection): Detection {
  return {
    id: row.id,
    label: detectionLabel(row.id),
    latitude: row.latitude,
    longitude: row.longitude,
    confidence: row.confidence ?? null,
    detectedAt: row.timestamp ?? null,
    recordingId: row.recording_id ?? null,

    // TODO(api): every field below is a placeholder until the backend returns it.
    status: row.review_status ?? row.status ?? "pending",
    road: row.road_name ?? null,
    locality: row.locality ?? null,
    issueType: row.issue_type ?? null,
    source: row.source ?? null,
    notes: row.notes ?? null,
    imageUrl: row.image_url ? `/api/detections/${row.id}/image` : null,
    videoTimestamp: row.video_timestamp ?? null,
    gpsAccuracy: row.gps_accuracy ?? null,
    modelVersion: row.model_version ?? null,
    boundingBox: row.bounding_box ?? null,
  };
}

export const STATUS_LABEL: Record<DetectionStatus, string> = {
  pending: "Pending Review",
  verified: "Verified",
  rejected: "Rejected",
};

// ---------- Formatters ----------

export function formatConfidence(confidence: number | null): string | null {
  if (confidence === null) return null;
  return `${Math.round(confidence * 100)}%`;
}

export function formatCoordinate(value: number, digits = 4): string {
  return value.toFixed(digits);
}

export function formatLatLng(lat: number, lng: number): string {
  return `${formatCoordinate(lat)}, ${formatCoordinate(lng)}`;
}

/**
 * The DB column is a TIMESTAMP without a time zone, so it is shown exactly as stored
 * (parsed and formatted as UTC). This also keeps server and client output identical.
 * TODO(api): switch to the user's time zone once the API returns timestamps with an offset.
 */
export function parseTimestamp(value: string): Date {
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  return new Date(hasZone ? value : `${value}Z`);
}

const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

export function formatDateTime(value: string | null): string | null {
  if (!value) return null;
  const date = parseTimestamp(value);
  return Number.isNaN(date.getTime()) ? null : dateTimeFormat.format(date);
}

/** yyyy-mm-dd of the stored timestamp, used by the date filter. */
export function timestampDay(value: string | null): string | null {
  if (!value) return null;
  const date = parseTimestamp(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export function formatVideoTime(seconds: number | null): string | null {
  if (seconds === null) return null;
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}
