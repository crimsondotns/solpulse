import { createServerFn } from "@tanstack/react-start";
import type { AgentPick, AgentTapeRow } from "./agent.server";

export type { AgentPick, AgentTapeRow };

export const askAgent = createServerFn({ method: "POST" })
  .validator((data: { order: string; tape: AgentTapeRow[] }) => data)
  .handler(async ({ data }): Promise<AgentPick> => {
    const { askGrok } = await import("./agent.server");
    return askGrok(data);
  });
