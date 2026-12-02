import { connection } from "next/server";
import { type ApiDetection, type Detection, toDetection } from "@/lib/detections";

/** Server-side only: base URL of the FastAPI service. */
export const backendUrl = (process.env.BACKEND_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

export class BackendUnavailableError extends Error {}

/**
 * Fetch one detection for the details page. Returns null when it does not exist.
 *
 * TODO(api): replace with `GET /detections/{id}` once the detail endpoint ships
 * (it will also return the extra metadata: image, video time, model version, etc.).
 * For now this loads the full list and picks the matching row.
 */
export async function getDetection(id: number): Promise<Detection | null> {
  // Always fetch fresh at request time (never during prerender).
  await connection();

  let response: Response;
  try {
    response = await fetch(`${backendUrl}/detections`, { cache: "no-store" });
  } catch (error) {
    console.error("Failed to fetch detections from the backend:", error);
    throw new BackendUnavailableError("Unable to connect to the pothole data service.");
  }
  if (!response.ok) {
    throw new BackendUnavailableError(`Backend responded with ${response.status}.`);
  }

  const rows = (await response.json()) as ApiDetection[];
  const row = rows.find((r) => r.id === id);
  return row ? toDetection(row) : null;
}
