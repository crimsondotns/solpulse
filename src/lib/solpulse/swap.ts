import { VersionedTransaction } from "@solana/web3.js";
import { getPhantom } from "./phantom";

const SOL = "So11111111111111111111111111111111111111112";

export async function swapSolForMint(input: { owner: string; mint: string; sol: number; slippagePct: number }) {
  const provider = getPhantom();
  if (!provider?.signAndSendTransaction) throw new Error("Phantom cannot send a swap in this browser.");
  if (input.mint === SOL) throw new Error("That mint is already SOL.");
  const lamports = Math.round(input.sol * 1_000_000_000);
  if (lamports <= 0) throw new Error("Set a swap size above 0.");

  const quoteUrl = new URL("https://lite-api.jup.ag/swap/v1/quote");
  quoteUrl.searchParams.set("inputMint", SOL);
  quoteUrl.searchParams.set("outputMint", input.mint);
  quoteUrl.searchParams.set("amount", String(lamports));
  quoteUrl.searchParams.set("slippageBps", String(Math.max(1, Math.round(input.slippagePct * 100))));
  const quote = await fetch(quoteUrl).then((response) => response.json());
  if (!quote || quote.error) throw new Error(quote?.error || "Jupiter did not quote this pair.");

  const built = await fetch("https://lite-api.jup.ag/swap/v1/swap", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey: input.owner,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
    }),
  }).then((response) => response.json());
  if (!built?.swapTransaction) throw new Error(built?.error || "Jupiter did not build a swap.");

  const raw = atob(built.swapTransaction);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  const transaction = VersionedTransaction.deserialize(bytes);
  const sent = await provider.signAndSendTransaction(transaction);
  const signature = typeof sent === "string" ? sent : sent.signature;
  if (!signature) throw new Error("Phantom did not return a signature.");
  return signature;
}
