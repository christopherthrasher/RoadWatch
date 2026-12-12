import { backendUrl } from "@/lib/backend";

export async function POST(request: Request) {
  const type = request.headers.get("content-type");
  if (!request.body || !type?.startsWith("multipart/form-data")) {
    return Response.json({ detail: "Select a video and GPS file." }, { status: 400 });
  }
  // Stream large recordings with the original multipart boundary.
  const options: RequestInit & { duplex: "half" } = {
    method: "POST", body: request.body, duplex: "half",
    headers: { "Content-Type": type }, cache: "no-store",
  };
  try {
    const result = await fetch(backendUrl + "/recordings", options);
    return new Response(result.body, { status: result.status, headers: { "Content-Type": "application/json" } });
  } catch {
    return Response.json({ detail: "Recording service unavailable." }, { status: 502 });
  }
}
