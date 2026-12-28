import { sanitizeSearchQuery } from "@/lib/chains";
import { searchPairs } from "@/lib/dexscreener";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = sanitizeSearchQuery(searchParams.get("q") ?? "");
  if (!query) {
    return Response.json(
      { updatedAt: Date.now(), tokens: [], chainCounts: {}, error: "คำค้นหาไม่ถูกต้อง" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const payload = await searchPairs(query);
    return Response.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ค้นหาไม่สำเร็จ";
    return Response.json(
      { updatedAt: Date.now(), tokens: [], chainCounts: {}, error: message },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
