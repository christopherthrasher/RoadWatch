import { connection } from "next/server";
import { type ApiDetection, type Detection, toDetection } from "@/lib/detections";

/** Server-side only: base URL of the FastAPI service. */
export const backendUrl = (process.env.BACKEND_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

export class BackendUnavailableError extends Error {}

export async function getDetection(id: number): Promise<Detection | null> {
  // Always fetch fresh at request time (never during prerender).
  await connection();

  let response: Response;
  try {
    response = await fetch(`${backendUrl}/detections/${id}`, { cache: "no-store" });
  } catch (error) {
    console.error("Failed to fetch detections from the backend:", error);
    throw new BackendUnavailableError("Unable to connect to the pothole data service.");
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new BackendUnavailableError(`Backend responded with ${response.status}.`);
  }

  return toDetection((await response.json()) as ApiDetection);
}
