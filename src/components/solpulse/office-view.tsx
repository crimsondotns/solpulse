import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePaper } from "@/lib/solpulse/use-paper";
import { Check, Eye, EyeOff, Minus, X } from "lucide-react";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import type { Profile } from "@/swap/paper5m";
import * as rule from "@/swap/rule";
import { GlassDialog } from "./glass-dialog";
import { OfficeRoom } from "./office-room";
import { ROUND_SEC, useClock, type Staff } from "./office-round";
import { officeCss } from "./office-style";
import { formatPct, formatPrice, formatUsd } from "@/lib/solpulse/format";
import { CopyAddressButton, PairSocials, TokenAvatar, TokenLinks } from "./primitives";

const CARDS = "solpulse-office-cards";
/** How long a coin that was picked by hand stays, in seconds. Then the cats go on with their rounds. */
const PICK_SEC = 45;

/**
 * The cat office, showing what `pnpm paper` is doing. A cat works only when its job really is
 * running. The room fills the page on every screen; the cards lie in its four empty corners.
 */
export function OfficeView() {
  const { t } = useI18n();
  const copy = t.scene;
  const { live, recording, reading, state } = usePaper();

  const now = useClock();

  const [cards, setCards] = useState(true);
  useEffect(() => setCards(window.localStorage.getItem(CARDS) !== "off"), []);
  const toggleCards = () => {
    window.localStorage.setItem(CARDS, cards ? "off" : "on");
    setCards(!cards);
  };

  // The cats take the next coin every round, and the wall shows that coin, unless one was picked.
  const charts = live?.charts ?? [];
  const [picked, setPicked] = useState({ mint: "", until: 0 });
  const [open, setOpen] = useState<"chart" | "rule" | null>(null);
  const chart =
    (picked.until > now || open === "chart"
      ? charts.find((c) => c.mint === picked.mint)
      : undefined) ?? charts[Math.floor(now / ROUND_SEC) % charts.length];
  const pick = (mint: string) => setPicked({ mint, until: now + PICK_SEC });
  const hasChart = (mint: string) => charts.some((c) => c.mint === mint);
  const nextCoin = () => {
    const at = charts.findIndex((c) => c.mint === chart?.mint);
    if (charts.length) pick(charts[(at + 1) % charts.length].mint);
  };
  // The coin must not change under someone who is reading its chart.
  const openChart = () => {
    if (chart) pick(chart.mint);
    setOpen("chart");
  };
  const close = () => setOpen(null);

  // Only the rule's own trades, like the shelf and the card. The random ones are there to compare.
  const main = live?.stats.RULE;
  const holding = main?.open ?? 0;
  const closed = main?.closed ?? 0;

  const staff: Staff[] = [
    {
      key: "scout",
      name: copy.scoutName,
      busy: recording,
      say: recording ? fill(copy.scoutBusy, { count: live?.coins ?? 0 }) : copy.scoutIdle,
    },
    {
      key: "analyst",
      name: copy.analystName,
      busy: reading && chart !== undefined,
      say: reading && chart ? fill(copy.analystBusy, { symbol: chart.symbol }) : copy.analystIdle,
    },
    {
      key: "clerk",
      name: copy.clerkName,
      busy: reading && holding > 0,
      say: reading && holding > 0 ? fill(copy.clerkBusy, { count: holding }) : copy.clerkIdle,
    },
    {
      key: "judge",
      name: copy.judgeName,
      busy: reading && holding > 0,
      say:
        holding > 0
          ? fill(copy.judgeBusy, { count: holding })
          : closed > 0
            ? fill(copy.judgeDone, { count: closed })
            : copy.judgeIdle,
    },
  ];

  return (
    <div className={`office ${cards ? "has-cards" : ""}`}>
      <style>{officeCss}</style>
      <h1 className="sr-only">{t.office}</h1>
      <div className="office-floor">
        <OfficeRoom
          live={live}
          chart={chart}
          staff={staff}
          working={reading}
          now={now}
          onChart={openChart}
          onRule={() => setOpen("rule")}
          onNext={nextCoin}
          onCoin={(mint) => hasChart(mint) && pick(mint)}
        />

        {/* Whatever is hidden, this says it when the bot is not running. */}
        {cards || !reading ? (
          <div className="office-card at-top-left">
            {cards && chart ? (
              <p className="office-coin">
                <TokenAvatar symbol={chart.symbol} mint={chart.mint} />
                <b>{chart.symbol}</b>
                <strong>{formatPrice(chart.profile.price)}</strong>
              </p>
            ) : null}
            <p className={`office-state ${reading ? "is-fine" : ""}`} role="status">
              {state}
            </p>
          </div>
        ) : null}

        <div className="office-corner">
          {cards ? (
            <div className="office-card at-top-right">
              <h2>{copy.done}</h2>
              <p>
                <strong>{closed}</strong> {copy.of}
              </p>
              <p>{fill(copy.running, { count: holding })}</p>
            </div>
          ) : null}
          <button
            type="button"
            className="office-toggle"
            aria-label={cards ? copy.hideCards : copy.showCards}
            data-tip={cards ? copy.hideCards : copy.showCards}
            onClick={toggleCards}
          >
            {cards ? (
              <EyeOff className="size-5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Eye className="size-5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>

        {cards ? (
          <>
            <div className="office-card at-bottom-left">
              <h2>{copy.near}</h2>
              {live?.near.length ? (
                <ul>
                  {live.near.map((row) => (
                    <li key={row.mint}>
                      <button
                        type="button"
                        aria-pressed={row.mint === chart?.mint}
                        disabled={!hasChart(row.mint)}
                        onClick={() => pick(row.mint)}
                      >
                        <TokenAvatar symbol={row.symbol} mint={row.mint} />
                        <b>{row.symbol}</b>
                        <span>{formatPct(row.fallPct, 1)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{copy.nearNone}</p>
              )}
            </div>
            <button
              type="button"
              className="office-card at-bottom-right"
              aria-label={copy.openChart}
              onClick={openChart}
            >
              <Wall chart={chart} />
            </button>
          </>
        ) : null}
      </div>

      {open ? (
        <GlassDialog className="office-dialog" aria-labelledby="office-dialog" onClose={close}>
          <button
            type="button"
            className="btn-soft office-close"
            aria-label={t.telegram.close}
            onClick={close}
          >
            <X className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>
          {open === "rule" ? (
            <Rule />
          ) : chart ? (
            <>
              <CoinHeader chart={chart} />
              <Checks chart={chart} />
              <Wall chart={chart} />
              <p className="text-xs text-mute">{copy.chartNote}</p>
            </>
          ) : (
            <h2 id="office-dialog">{copy.noChart}</h2>
          )}
        </GlassDialog>
      ) : null}
    </div>
  );
}

/** What is on the whiteboard, in full. */
function Rule() {
  const { bot, scene } = useI18n().t;
  return (
    <>
      <h2 id="office-dialog">{scene.openRule}</h2>
      {[
        [bot.ruleCoins, bot.coins],
        [bot.ruleBuys, bot.buys],
        [bot.ruleSells, bot.sells],
      ].map(([name, text]) => (
        <div key={name}>
          <h3 className="font-medium">{name}</h3>
          <p className="text-mute">{text}</p>
        </div>
      ))}
    </>
  );
}

/** The coin on the wall: who it is, what it costs now, and where to look it up. */
function CoinHeader({ chart }: { chart: rule.Chart & { profile: Profile } }) {
  const { t, lang } = useI18n();
  const copy = t.scene;
  const p = chart.profile;
  const time = p.priceAt
    ? new Date(p.priceAt * 1000).toLocaleTimeString(lang === "th" ? "th-TH" : "en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <TokenAvatar symbol={chart.symbol} mint={chart.mint} />
        <div className="min-w-0">
          <h2 id="office-dialog" className="truncate">
            {fill(copy.chartTitle, { symbol: chart.symbol })}
          </h2>
          {p.name ? <p className="truncate text-sm text-mute">{p.name}</p> : null}
        </div>
        <span className="flex items-center gap-1">
          <PairSocials socials={p.socials} />
          <CopyAddressButton mint={chart.mint} />
          <TokenLinks mint={chart.mint} />
        </span>
        <p className="ml-auto text-right">
          <span className="block text-2xl font-medium tabular-nums">{formatPrice(p.price)}</span>
          <span className="block text-xs text-mute">{fill(copy.priceAt, { time })}</span>
        </p>
      </div>
      <p className="mt-1 text-sm text-mute tabular-nums">
        {fill(copy.facts, {
          mcap: formatUsd(p.mcap),
          liquidity: formatUsd(p.liquidity),
          holders: p.holders === null ? "—" : p.holders.toLocaleString("en-US"),
        })}
      </p>
    </div>
  );
}

/** What the rule looks at on this coin's last finished bar: the buy, or the sale once it holds it. */
function Checks({ chart }: { chart: rule.Chart }) {
  const { t } = useI18n();
  const copy = t.scene;
  const { entry } = chart;
  const whole = (value: number) => `${value.toFixed(0)}%`;
  const check = (ok: boolean, text: string) => (
    <li className={`flex items-center gap-1 ${ok ? "text-up" : "text-mute"}`}>
      {ok ? (
        <Check className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Minus className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      )}
      {text}
    </li>
  );
  const row = "flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums";
  return (
    <div className="mt-2 space-y-1 text-sm">
      <ul className={row}>
        <li className="font-medium">{copy.coinRow}</li>
        {chart.traded ? null : check(false, copy.noTrade)}
        {check(
          (chart.ageDays ?? 0) >= rule.MIN_AGE_DAYS,
          fill(copy.age, { days: chart.ageDays === null ? "–" : Math.floor(chart.ageDays) }),
        )}
        {check(
          (chart.liquidity ?? 0) >= rule.MIN_LIQUIDITY_USD,
          fill(copy.liquid, { usd: formatUsd(chart.liquidity) }),
        )}
        {check(
          chart.volume24h >= rule.MIN_VOLUME_USD,
          fill(copy.active, { usd: formatUsd(chart.volume24h) }),
        )}
        {check(
          chart.change3dPct !== null && chart.change3dPct >= rule.MIN_CHANGE_3D_PCT,
          fill(copy.kept, { pct: formatPct(chart.change3dPct, 0) }),
        )}
        {check(
          chart.emptyPct <= rule.MAX_EMPTY_PCT,
          fill(copy.quiet, { pct: whole(chart.emptyPct) }),
        )}
      </ul>
      {entry === null ? (
        <ul className={row}>
          <li className="font-medium">{copy.buyRow}</li>
          {check(
            chart.fallPct <= rule.FALL_PCT,
            fill(copy.fall, { pct: formatPct(chart.fallPct, 1) }),
          )}
          {check(
            chart.reboundPct >= rule.MIN_REBOUND_PCT,
            fill(copy.rebound, { pct: whole(chart.reboundPct) }),
          )}
          {check(chart.rsi7 < rule.BUY_RSI7, fill(copy.rsiLow, { rsi: chart.rsi7.toFixed(0) }))}
        </ul>
      ) : (
        <ul className={row}>
          <li className="font-medium">{copy.sellRow}</li>
          {check(
            chart.price >= entry * (1 + rule.SELL_MIN_PCT / 100),
            fill(copy.gain, { pct: formatPct((chart.price / entry - 1) * 100, 1) }),
          )}
          {check(
            chart.rsi14 >= rule.SELL_RSI14,
            fill(copy.rsiHigh, { rsi: chart.rsi14.toFixed(0) }),
          )}
          <li className="text-mute">{copy.sellElse}</li>
        </ul>
      )}
    </div>
  );
}

/** Price bars with the lines the rule waits for, and underneath the RSI it waits for. */
function Wall({ chart }: { chart: rule.Chart | undefined }) {
  const { t } = useI18n();
  const copy = t.scene;
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current!;
    const watch = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const { w, h } = size;
  const drawing: ReactNode[] = [];
  if (chart && chart.candles.length && w && h) {
    const k = chart.candles;
    const last = k[k.length - 1].c;
    const plot = w - 112;
    const step = plot / rule.CHART_BARS;
    const priceH = h * 0.68;
    const { entry } = chart;
    // A line far from the price would only squash the bars, so it shows up on the way there.
    const levels = [
      ...(entry === null
        ? chart.fallPct <= -5
          ? [{ value: chart.buyAt, name: copy.buyLine, color: "var(--color-up)", dash: "7 6" }]
          : []
        : [
            {
              value: entry * (1 + rule.SELL_MIN_PCT / 100),
              name: copy.sellLine,
              color: "var(--color-up)",
              dash: "7 6",
            },
            { value: entry, name: copy.boughtLine, color: "var(--color-warn)", dash: "7 6" },
            ...(last <= entry * 0.85
              ? [
                  {
                    value: entry * (1 + rule.STOP_PCT / 100),
                    name: copy.stopLine,
                    color: "var(--color-down)",
                    dash: "7 6",
                  },
                ]
              : []),
          ]),
      { value: last, name: copy.last, color: "var(--color-ink)", dash: "2 4" },
    ].sort((a, b) => b.value - a.value);
    const hi = Math.max(...k.map((c) => c.h), ...levels.map((l) => l.value));
    const lo = Math.min(...k.map((c) => c.l), ...levels.map((l) => l.value));
    const y = (v: number) => priceH - 6 - ((v - lo) / (hi - lo || 1)) * (priceH - 18);
    const ry = (v: number) => h - 4 - (v / 100) * (h - priceH - 10);
    k.forEach((c, i) => {
      const x = i * step + step / 2;
      const color = c.c >= c.o ? "var(--color-up)" : "var(--color-down)";
      drawing.push(
        <path key={`w${i}`} d={`M${x} ${y(c.h)}V${y(c.l)}`} stroke={color} strokeWidth="1.5" />,
        <rect
          key={`b${i}`}
          x={x - step * 0.34}
          y={y(Math.max(c.o, c.c))}
          width={step * 0.68}
          height={Math.max(1.5, Math.abs(y(c.o) - y(c.c)))}
          fill={color}
        />,
      );
    });
    // Labels are pushed apart so close lines stay readable: down from the top, then up from the floor.
    const rows = levels.map((level) => y(level.value));
    for (let i = 1; i < rows.length; i++) rows[i] = Math.max(rows[i], rows[i - 1] + 34);
    let floor = priceH - 16;
    for (let i = rows.length - 1; i >= 0; i--) {
      rows[i] = Math.min(rows[i], floor);
      floor = rows[i] - 34;
    }
    levels.forEach((level, i) =>
      drawing.push(
        <path
          key={`l${level.name}`}
          d={`M0 ${y(level.value)}H${plot}`}
          stroke={level.color}
          strokeWidth="1.5"
          strokeDasharray={level.dash}
        />,
        <text key={`t${level.name}`} x={plot + 8} y={rows[i]} fill={level.color} fontSize="12">
          {level.name}
          <tspan x={plot + 8} dy="16">
            ${level.value.toPrecision(4)}
          </tspan>
        </text>,
      ),
    );
    const line = chart.rsiLine.map((v, i) => `${i * step + step / 2},${ry(v)}`);
    const [length, level, act] =
      entry === null
        ? ([7, rule.BUY_RSI7, copy.rsiBuys] as const)
        : ([14, rule.SELL_RSI14, copy.rsiSells] as const);
    drawing.push(
      <path
        key="rsiLevel"
        d={`M0 ${ry(level)}H${plot}`}
        stroke="var(--color-warn)"
        strokeWidth="1"
        strokeDasharray="4 4"
      />,
      <polyline
        key="rsi"
        points={line.join(" ")}
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="1.5"
      />,
      <text
        key="rsiName"
        x={plot + 8}
        y={Math.min(ry(level) - 2, h - 20)}
        fill="var(--color-warn)"
        fontSize="12"
      >
        RSI {length}
        <tspan x={plot + 8} dy="16">
          {act}
        </tspan>
      </text>,
    );
  }

  return (
    <svg
      ref={ref}
      className="office-chart"
      role="img"
      aria-label={chart ? fill(copy.chartTitle, { symbol: chart.symbol }) : copy.noChart}
      viewBox={`0 0 ${w || 1} ${h || 1}`}
    >
      {drawing.length ? (
        drawing
      ) : (
        <text
          x={(w || 1) / 2}
          y={(h || 1) / 2}
          textAnchor="middle"
          fill="var(--color-mute)"
          fontSize="14"
        >
          {copy.noChart}
        </text>
      )}
    </svg>
  );
}
