import { loadRadar } from "@/lib/dexscreener";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await loadRadar();
    return Response.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "โหลดข้อมูลไม่สำเร็จ";
    return Response.json(
      { updatedAt: Date.now(), tokens: [], chainCounts: {}, error: message },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
