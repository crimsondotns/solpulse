import { createServerFn } from "@tanstack/react-start";
import type { DexRow } from "./types";

export const loadDexFeed = createServerFn({ method: "GET" }).handler(async (): Promise<DexRow[]> => {
  const { fetchSolanaTrending } = await import("./dexscreener.server");
  return fetchSolanaTrending();
});
