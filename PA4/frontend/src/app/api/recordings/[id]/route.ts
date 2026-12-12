import { backendUrl } from "@/lib/backend";

export async function GET(_request: Request, context: RouteContext<"/api/recordings/[id]">) {
  const { id } = await context.params;
  if (!/^[a-f0-9]{32}$/i.test(id)) return new Response(null, { status: 404 });
  try {
    const response = await fetch(backendUrl + "/recordings/" + id, { cache: "no-store" });
    return new Response(response.body, { status: response.status, headers: {
      "Content-Type": "application/json", "Cache-Control": "no-store",
    } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
