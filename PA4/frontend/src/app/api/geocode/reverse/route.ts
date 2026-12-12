import type { NextRequest } from "next/server";
import { reverseGeocode, roundCoordinate } from "@/lib/geocode";

/** GET /api/geocode/reverse?lat=39.5296&lng=-119.8138 → Address | null */
export async function GET(request: NextRequest) {
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  const lng = Number(request.nextUrl.searchParams.get("lng"));

  const valid =
    request.nextUrl.searchParams.has("lat") &&
    request.nextUrl.searchParams.has("lng") &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180;
  if (!valid) {
    return Response.json({ detail: "lat and lng query parameters are required." }, { status: 400 });
  }

  try {
    const address = await reverseGeocode(roundCoordinate(lat), roundCoordinate(lng));
    return Response.json(address, {
      // Let the browser reuse it too; addresses at a fixed point don't change.
      headers: { "Cache-Control": "private, max-age=86400" },
    });
  } catch (error) {
    console.error("Reverse geocoding failed:", error);
    return Response.json({ detail: "Address lookup is unavailable." }, { status: 502 });
  }
}
