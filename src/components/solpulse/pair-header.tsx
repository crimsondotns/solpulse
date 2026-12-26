import type { ReactNode } from "react";
import { ArrowLeft, Copy } from "lucide-react";
import type { LiveTokenSnapshot } from "@/lib/solpulse/types";
import { deltaTone, formatPct, formatPrice, toneClass } from "@/lib/solpulse/format";
import { useI18n } from "@/lib/solpulse/i18n";
import { CHAINS, dexUrl, splitCoin } from "@/lib/solpulse/chains";
import { OutboundLink, SocialGlyph, TokenAvatar, copyText } from "./primitives";

/** Who the coin is, where to read about it and what it costs. `order` is the button that buys. */
export function PairHeader({
  token,
  order,
  onBack,
}: {
  token: LiveTokenSnapshot;
  order: ReactNode;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const change = token.change24hPct;
  const { symbol, quoteSymbol: quote } = token;
  // Many coins are named after their own symbol: once is enough.
  const name = token.name.trim().toLowerCase() === symbol.trim().toLowerCase() ? "" : token.name;
  return (
    <header className="@container shrink-0 border-b border-line">
      <div className="py-2.5 pr-4 pl-2 @4xl:py-3 @4xl:pr-8 @4xl:pl-6">
        <div className="flex min-w-0 items-center gap-2 @4xl:gap-4">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.back}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink"
          >
            <ArrowLeft className="size-5" strokeWidth={1.5} />
          </button>
          <TokenAvatar symbol={token.symbol} mint={token.mint} size="size-10 @4xl:size-15" />
          <div className="min-w-0 flex-1 pl-1">
            <div className="flex min-w-0 flex-col @4xl:flex-row @4xl:items-baseline @4xl:gap-2.5">
              <h1
                className="truncate text-lg font-medium leading-7 @4xl:text-2xl"
                data-tip={quote ? `${symbol} / ${quote}` : symbol}
              >
                {symbol}
                {quote ? (
                  <span className="text-[0.75em] font-normal text-mute"> / {quote}</span>
                ) : null}
              </h1>
              {name ? (
                <span className="truncate text-sm text-mute" data-tip={name}>
                  {name}
                </span>
              ) : null}
            </div>
            <div className="hidden @4xl:block">
              <LinkIcons token={token} size="size-8" />
            </div>
          </div>
          <div className="shrink-0 text-right">
            <Price usd={token.priceUsd} />
            <p className="flex justify-end gap-1.5 text-sm">
              <span className="text-mute">{t.h24}</span>
              <span className={`font-medium tabular-nums ${toneClass(deltaTone(change))}`}>
                {formatPct(change)}
              </span>
            </p>
          </div>
          <div className="hidden pl-2 @4xl:block">{order}</div>
        </div>
        <div className="pt-1.5 pl-2 @4xl:hidden">
          <LinkIcons token={token} size="size-9" />
        </div>
      </div>
    </header>
  );
}

/** The count of zeros in a small price is drawn large enough to read. */
function Price({ usd }: { usd: number }) {
  const [head, zeros, tail] = formatPrice(usd).split(/([₀-₉]+)/);
  return (
    <p className="text-xl font-medium leading-tight whitespace-nowrap tabular-nums @4xl:text-3xl">
      {head}
      {zeros ? <span className="text-[1.3em] leading-[0]">{zeros}</span> : null}
      {tail}
    </p>
  );
}

const SOCIAL_NAME = { x: "X", telegram: "Telegram", instagram: "Instagram" };

/** Copies the address, then links to DEX Screener, the chain's explorer and the coin's own pages. */
function LinkIcons({ token, size }: { token: LiveTokenSnapshot; size: string }) {
  const { t } = useI18n();
  const { chain, address } = splitCoin(token.mint);
  const { explorer, tokenUrl } = CHAINS[chain];
  const glyph = "size-[1.125rem]";
  const look = `inline-flex ${size} shrink-0 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink`;
  // Some of the logos are dark: the white disc keeps them visible in either theme.
  const logo = (name: string) => (
    <img
      src={`/logos/${name}.png`}
      alt=""
      className="size-5 rounded-full bg-white object-contain p-0.5"
    />
  );
  const links = [
    {
      label: "DEX Screener",
      href: token.pairUrl || dexUrl(token.mint),
      icon: logo("dexscreener"),
    },
    { label: explorer, href: tokenUrl + address, icon: logo(explorer.toLowerCase()) },
    ...token.socials.map(({ kind, url }) => ({
      label: kind === "website" ? t.website : SOCIAL_NAME[kind],
      href: url,
      icon: <SocialGlyph kind={kind} className={glyph} />,
    })),
  ];
  return (
    <div className="-ml-[0.4375rem] flex items-center gap-0.5">
      <button
        type="button"
        data-copy={address}
        aria-label={t.copyMint}
        data-tip={t.copyMint}
        className={look}
      >
        <Copy className={glyph} strokeWidth={1.5} />
      </button>
      {links.map(({ label, href, icon }) => (
        <OutboundLink key={label} href={href} aria-label={label} data-tip={label} className={look}>
          {icon}
        </OutboundLink>
      ))}
    </div>
  );
}
