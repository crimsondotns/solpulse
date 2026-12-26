import { Resvg } from "@resvg/resvg-js";
import { chainOf, dexUrl, splitCoin } from "../lib/solpulse/chains.js";
import { formatPct, formatPrice } from "../lib/solpulse/format.js";

/** One buy or sale on paper, as Telegram is told about it. */
export interface TradeNews {
  key: string; // the trade's own, so a sale can answer the message of its buy
  kind: "buy" | "part" | "sell";
  who: "you" | "bot";
  mint: string;
  symbol: string;
  sizeUsd: number;
  size?: string; // the same in the coin of its chain
  entry: number;
  price: number | null; // of this step; null when it could not be sold
  pct: number; // the result so far, on the whole trade
  soldPct: number;
  reason: string;
  heldSec: number;
}

const MAX_SYMBOL = 12;
const PICTURE_MS = 4_000;
const W = 304;
const H = 190;

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The symbol as the card can draw it: no emoji, which its fonts lack, and cut to fit. */
function drawable(symbol: string): string {
  let room = MAX_SYMBOL;
  let text = "";
  for (const letter of symbol.replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, "").trim()) {
    room -= letter > "\u2e7f" ? 2 : 1; // Chinese, Japanese and Korean letters are twice as wide
    if (room < 0) return `${text.trim()}…`;
    text += letter;
  }
  return text;
}

export type AlertLang = "en" | "th";

const WORDS = {
  en: {
    you: { buy: "You bought", sell: "You sold" },
    bot: { buy: "Bot bought", sell: "Bot sold" },
    chart: "Chart",
    paper: "paper",
    held: "held",
    minutes: "min",
    hours: "h",
    rest: "The rest is still held",
    unsold: "no buyer",
  },
  th: {
    you: { buy: "คุณซื้อ", sell: "คุณขาย" },
    bot: { buy: "บอทซื้อ", sell: "บอทขาย" },
    chart: "กราฟ",
    paper: "จำลอง",
    held: "ถือ",
    minutes: "นาที",
    hours: "ชม.",
    rest: "ที่เหลือยังถืออยู่",
    unsold: "ขายไม่ออก",
  },
};

function heldFor(seconds: number, lang: AlertLang): string {
  const { held, minutes, hours } = WORDS[lang];
  const h = seconds / 3600;
  return `${held} ${h < 1 ? `${Math.round(h * 60)} ${minutes}` : `${h.toFixed(1)} ${hours}`}`;
}

function signedUsd(usd: number): string {
  return `${usd < 0 ? "-" : "+"}$${Math.abs(usd).toFixed(2)}`;
}

function did({ who, kind, soldPct }: TradeNews, lang: AlertLang): string {
  const { buy, sell } = WORDS[lang][who];
  if (kind === "buy") return buy;
  return kind === "part" ? `${sell} ${Math.round(soldPct)}%` : sell;
}

/** Under the picture, and in the notification. Telegram's HTML. */
export function caption(news: TradeNews, lang: AlertLang): string {
  const { kind, reason, heldSec, pct } = news;
  const words = WORDS[lang];
  const title = `${did(news, lang)} ${escape(news.symbol)}`;
  const chart = `<a href="${dexUrl(news.mint)}">${words.chart}</a>`;
  if (kind === "buy") return `<b>${title}</b> · ${chart} · ${words.paper}`;
  const why = kind === "part" ? words.rest : escape(reason);
  return `<b>${title} ${formatPct(pct, 1)}</b> · ${chart}\n${why} · ${heldFor(heldSec, lang)} · ${words.paper}`;
}

/** The same without a picture, for when the picture could not be sent. */
export function plain(news: TradeNews, lang: AlertLang): string {
  const { left, right } = numbers(news, lang);
  return `${caption(news, lang)}\n${left} · ${right}`;
}

function numbers(
  { kind, entry, price, pct, size, sizeUsd }: TradeNews,
  lang: AlertLang,
): { big: string; left: string; right: string } {
  if (kind === "buy") return { big: `$${sizeUsd}`, left: size ?? "", right: formatPrice(entry) };
  return {
    big: formatPct(pct, 1),
    left: `${formatPrice(entry)} → ${price === null ? WORDS[lang].unsold : formatPrice(price)}`,
    right: signedUsd((pct / 100) * sizeUsd),
  };
}

export interface Pictures {
  logo: string | null;
  chain: string | null;
}

export function cardSvg(news: TradeNews, lang: AlertLang, { logo, chain }: Pictures): string {
  const { big, left, right } = numbers(news, lang);
  const back = news.kind === "buy" ? "#2563a8" : news.pct < 0 ? "#a93333" : "#157a4c";
  const symbol = drawable(news.symbol);
  const picture = (href: string, x: number, y: number, size: number, clip = "") =>
    `<image href="${href}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice"${clip}/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" fill="#fff" font-family="Helvetica Neue, Helvetica, Arial, Thonburi, Noto Sans Thai, sans-serif">
<defs><clipPath id="round"><circle cx="38" cy="38" r="22"/></clipPath></defs>
<rect width="${W}" height="${H}" fill="${back}"/>
<circle cx="38" cy="38" r="22" fill="#fff" fill-opacity=".16"/>
${logo ? picture(logo, 16, 16, 44, ' clip-path="url(#round)"') : `<text x="38" y="45" font-size="20" font-weight="700" text-anchor="middle">${escape([...symbol][0] ?? "?")}</text>`}
${chain ? `<circle cx="56" cy="54" r="10" fill="#1e1d1d"/>${picture(chain, 49, 47, 14)}` : ""}
<text x="72" y="35" font-size="18" font-weight="700">${escape(symbol)}</text>
<text x="72" y="52" font-size="12" fill-opacity=".75">${chainOf(news.mint).name}</text>
<text x="288" y="35" font-size="14" text-anchor="end" fill-opacity=".85">${did(news, lang)}</text>
<text x="15" y="138" font-size="48" font-weight="700" letter-spacing="-1">${big}</text>
<text x="16" y="169" font-size="14" fill-opacity=".9">${escape(left)}</text>
<text x="288" y="169" font-size="14" fill-opacity=".9" text-anchor="end">${escape(right)}</text>
</svg>`;
}

/** A picture as a data address, or null: a card without a logo is better than none. */
async function load(url: string, request: typeof fetch): Promise<string | null> {
  try {
    const signal = AbortSignal.timeout(PICTURE_MS);
    let res = await request(url, { signal });
    // Coin pictures lead to a small WebP, which the renderer cannot read; the same place has others.
    if (res.url.includes("format=webp")) {
      const other = new URL(res.url);
      for (const [key, value] of [
        ["width", "256"],
        ["height", "256"],
        ["format", "png"],
      ])
        other.searchParams.set(key, value);
      res = await request(other.href, { signal });
    }
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(png|jpeg|gif)/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/** The card as a PNG. */
export async function drawCard(
  news: TradeNews,
  lang: AlertLang,
  request: typeof fetch = fetch,
): Promise<Buffer> {
  const { chain, address } = splitCoin(news.mint);
  const [logo, mark] = await Promise.all([
    load(`https://cdn.dexscreener.com/tokens/${chain}/${address}.png`, request),
    load(`https://dd.dexscreener.com/ds-data/chains/${chain}.png`, request),
  ]);
  const image = new Resvg(cardSvg(news, lang, { logo, chain: mark }), {
    fitTo: { mode: "width", value: W * 4 },
    font: { loadSystemFonts: true },
  });
  return image.render().asPng();
}
