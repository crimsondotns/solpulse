import { parseWatchIds } from "@/lib/chains";
import { loadTokens } from "@/lib/dexscreener";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const items = parseWatchIds(searchParams.get("ids") ?? "");

  try {
    const payload = await loadTokens(items);
    return Response.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "โหลด Watchlist ไม่สำเร็จ";
    return Response.json(
      { updatedAt: Date.now(), tokens: [], chainCounts: {}, error: message },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
