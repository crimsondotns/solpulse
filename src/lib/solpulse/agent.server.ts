import { env } from "@/lib/env.server";

export interface AgentTapeRow {
  mint: string;
  symbol: string;
  change1mPct: number | null;
  liquidityUsd: number;
}

export interface AgentPick {
  mint: string;
  symbol: string;
  reason: string;
}

export async function askGrok(input: { order: string; tape: AgentTapeRow[] }): Promise<AgentPick> {
  const key = env("XAI_API_KEY");
  if (!key) throw new Error("XAI_API_KEY is not set.");
  const tape = input.tape.slice(0, 24).map((row) => ({
    mint: row.mint,
    symbol: row.symbol,
    change5m: row.change1mPct,
    liquidityUsd: Math.round(row.liquidityUsd),
  }));
  const response = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: "grok-4.7",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are the SolPulse trading agent. Pick exactly one token from the tape that best matches the order. Reply with JSON only: {\"mint\",\"symbol\",\"reason\"}. mint must be copied from the tape. reason is one short sentence.",
        },
        { role: "user", content: JSON.stringify({ order: input.order, tape }) },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Grok ${response.status}`);
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content ?? "";
  const parsed = JSON.parse(text) as { mint?: string; symbol?: string; reason?: string };
  const match =
    input.tape.find((row) => row.mint === parsed.mint) ??
    input.tape.find((row) => row.symbol.toLowerCase() === String(parsed.symbol ?? "").toLowerCase());
  if (!match) throw new Error("Grok picked a token that is not on the tape.");
  return { mint: match.mint, symbol: match.symbol, reason: String(parsed.reason ?? "").slice(0, 180) };
}
