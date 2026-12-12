import { backendUrl } from "@/lib/backend";

export async function GET(_request: Request, context: RouteContext<"/api/detections/[id]/image">) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) return new Response(null, { status: 404 });
  try {
    const response = await fetch(backendUrl + "/detections/" + id + "/image", { cache: "no-store" });
    if (!response.ok) return new Response(null, { status: response.status });
    return new Response(response.body, { headers: { "Content-Type": "image/jpeg" } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
