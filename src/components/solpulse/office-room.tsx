import { useEffect, useRef, useState, type MouseEvent, type ReactNode, type SVGProps } from "react";
import { Check } from "lucide-react";
import type { PaperSnapshot } from "@/swap/paper5m";
import * as rule from "@/swap/rule";
import { splitCoin } from "@/lib/solpulse/chains";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { formatPct, formatPrice } from "@/lib/solpulse/format";
import { Cat } from "./office-cats";
import { DESKS, Fixtures, Floor, Rack, Workplace } from "./office-furniture";
import { alongA, alongB, Box, Layer, TALL, WIDE, X, Y } from "./office-iso";
import { BACK_AT, KEYS, linesFor, ROUND_SEC, useNews, type Key, type Staff } from "./office-round";
import { TokenAvatar } from "./primitives";

/** Where each cat stands around the table. */
const TABLE: Record<Key, { a: number; b: number }> = {
  scout: { a: 3.7, b: 6.4 },
  analyst: { a: 3.6, b: 4.5 },
  clerk: { a: 4.7, b: 3.4 },
  judge: { a: 6.5, b: 3.8 },
};
const times = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
const across = (x: number) => (x / WIDE) * 100;
const upward = (y: number) => ((TALL - y) / WIDE) * 100; // the room is measured by its width

interface Props {
  live: PaperSnapshot | null;
  chart: rule.Chart | undefined;
  staff: readonly Staff[];
  working: boolean;
  now: number;
  onChart: () => void;
  onRule: () => void;
  onNext: () => void;
  onCoin: (mint: string) => void;
}

/**
 * The bot's office. Every coin, number, lamp and party in it comes from the paper trader. The cats,
 * the screen, the whiteboard, the table and the coins on the shelf can be pressed.
 */
export function OfficeRoom({
  live,
  chart,
  staff,
  working,
  now,
  onChart,
  onRule,
  onNext,
  onCoin,
}: Props) {
  const { t } = useI18n();
  const copy = t.scene;
  const news = useNews(live);
  const { talk, ask } = useTalk();
  // Nobody dances over a loss: the sign still tells it.
  const party = news !== null && (news.pct === null || news.pct > 0);
  const second = now % ROUND_SEC;
  const gathered = working && chart !== undefined && second < BACK_AT;
  const moving = working && chart !== undefined && (second === 0 || second === BACK_AT);
  const step = gathered && second >= 2 ? Math.min(3, Math.floor((second - 2) / 2)) : -1;
  const lines = chart ? linesFor(chart, copy) : null;
  const left = rule.BAR_SEC - (now % rule.BAR_SEC);
  const time = now ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "–:––";
  const hour = now ? new Date(now * 1000).getHours() : 12;
  const night = hour < 6 || hour >= 18;
  const held = live?.trades.filter((x) => x.grp === "RULE" && x.status === "open") ?? [];
  // On a narrow screen the view follows the cats: the table first, then one desk after another.
  const visit = DESKS[KEYS[Math.floor(now / ROUND_SEC) % KEYS.length]];
  const focus = gathered || !working ? 50 : across(X(visit.a + 1.1, visit.b));

  return (
    <section
      aria-label={copy.floor}
      className={`room ${working ? "is-on" : ""} ${night ? "is-night" : ""} ${party ? "is-party" : ""}`}
    >
      <div
        className="world"
        style={{ transform: `translateX(clamp(100cqw - 100%, 50cqw - ${focus}%, 0px))` }}
      >
        <Floor />
        <Layer near={0.1}>
          <LeftWall hour={hour} closed={live?.stats.RULE.closed ?? 0} />
          <RightWall
            chart={working ? chart : undefined}
            time={time}
            soon={left <= 10}
            held={held}
          />
          {night ? null : (
            <g className="sunlight" fill="#fff3c4" opacity=".22">
              {[2.2, 4.5, 6.8].map((b) => (
                <path
                  key={b}
                  d={`M${X(1.2, b)} ${Y(1.2, b)}L${X(1.2, b + 1.6)} ${Y(1.2, b + 1.6)}L${X(4, b + 2.4)} ${Y(4, b + 2.4)}L${X(4, b + 0.8)} ${Y(4, b + 0.8)}z`}
                />
              ))}
            </g>
          )}
        </Layer>
        <Fixtures />
        <Rack on={working} />
        {staff.map((cat) => (
          <Workplace key={cat.key} who={cat.key} name={cat.name} busy={cat.busy} />
        ))}

        <Layer near={10}>
          <ellipse cx="500" cy={Y(5, 5) + 4} rx="66" ry="32" fill="#1b1430" opacity=".25" />
          <path d={`M476 ${Y(5, 5) - 26}h48l8 28q-32 14-64 0z`} fill="#7a4c39" />
          <path d={`M434 ${Y(5, 5) - 38}v9a66 32 0 0 0 132 0v-9z`} fill="#a86f4e" />
          <ellipse cx="500" cy={Y(5, 5) - 38} rx="66" ry="32" fill="#dba679" />
          <ellipse
            cx="500"
            cy={Y(5, 5) - 38}
            rx="56"
            ry="26"
            fill="none"
            stroke="#c08a5e"
            strokeWidth="2"
          />
          <ellipse cx="500" cy={Y(5, 5) - 38} rx="34" ry="15" fill="#3b2d5c" />
          <ellipse
            className={gathered ? "plinth" : ""}
            cx="500"
            cy={Y(5, 5) - 38}
            rx="34"
            ry="15"
            fill="none"
            stroke={gathered ? "#6ff0c0" : "#6b5a94"}
            strokeWidth="3"
          />
          {/* one lamp for each cat's answer */}
          {KEYS.map((key, i) => {
            const answer = lines && step >= i ? lines[key].ok : null;
            const x = 458 + i * 28;
            const y = Y(5, 5) - (i === 0 || i === 3 ? 8.5 : 2);
            return (
              <g key={key} transform={`translate(${x} ${y})`}>
                <circle
                  r="8"
                  fill={answer === null ? "#5d3b2c" : answer ? "#5fe3a1" : "#c3cadb"}
                  stroke="#ffe0b8"
                  strokeWidth="1.6"
                />
                {answer === null ? null : (
                  <path
                    d={answer ? "M-3.5 0l2.6 2.8 4.8-5.4" : "M-3.6 0h7.2"}
                    stroke="#1b1430"
                    strokeWidth="2.2"
                    fill="none"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}
        </Layer>

        {gathered && chart ? (
          <div
            key={chart.mint}
            className={`spot coin ${step >= 0 && step < 3 ? "is-poked" : ""}`}
            style={spot(500, Y(5, 5) - 38, 10.2)}
          >
            <TokenAvatar symbol={chart.symbol} mint={chart.mint} size="size-14" />
          </div>
        ) : null}

        {staff.map((cat, i) => {
          const desk = DESKS[cat.key];
          const { a, b } = gathered ? TABLE[cat.key] : { a: desk.a + 1.1, b: desk.b - 0.5 };
          const line = step === i ? lines?.[cat.key] : undefined;
          return (
            <button
              key={cat.key}
              type="button"
              aria-label={cat.name}
              onClick={(event) => ask(cat.key, event)}
              className={`spot cat-spot ${cat.busy ? "busy" : "idle"} ${gathered ? "at-table" : "at-desk"} ${moving ? "is-moving" : ""} ${line || talk?.who === cat.key ? "speaks" : ""}`}
              style={spot(X(a, b), Y(a, b) - (gathered ? -4 : 10), a + b)}
            >
              <Cat who={cat.key} />
            </button>
          );
        })}

        <Layer near={24}>
          {/* pendant lamp over the table */}
          <path d="M500 0v150" stroke="#2b2440" strokeWidth="3" />
          {gathered || night ? (
            <path className="beam" d="M474 176L404 392q96 46 192 0L526 176z" fill="#ffe9a8" />
          ) : null}
          <path d="M470 178q2-32 30-34 28 2 30 34z" fill="#e0564b" />
          <path
            d="M478 172q3-20 18-23"
            stroke="#fff"
            strokeOpacity=".5"
            strokeWidth="3"
            fill="none"
          />
          <ellipse cx="500" cy="178" rx="30" ry="8" fill={working ? "#ffe9a8" : "#8d4a44"} />
          {night || !working ? (
            <path
              className="dark"
              d={`M500 ${Y(-0.25, -0.25) - 158}L${X(10.15, -0.25)} ${Y(10.15, -0.25) - 158}V${Y(10.15, -0.25) + 18}L500 ${Y(10.15, 10.15) + 18}L${X(-0.25, 10.15)} ${Y(-0.25, 10.15) + 18}V${Y(-0.25, 10.15) - 158}z`}
              fill="#0a0f2e"
              opacity={working ? 0.42 : 0.55}
            />
          ) : null}
          {night && working ? (
            <g className="glows">
              <defs>
                <radialGradient id="office-glow">
                  <stop stopColor="#ffdc93" stopOpacity=".62" />
                  <stop offset="1" stopColor="#ffb75e" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="office-screen-glow">
                  <stop stopColor="#5f9bff" stopOpacity=".4" />
                  <stop offset="1" stopColor="#5f9bff" stopOpacity="0" />
                </radialGradient>
              </defs>
              <ellipse cx="500" cy="365" rx="215" ry="125" fill="url(#office-glow)" />
              <ellipse cx="625" cy="150" rx="150" ry="110" fill="url(#office-screen-glow)" />
              {staff.map(({ key, busy }) => {
                const { a, b } = DESKS[key];
                return busy ? (
                  <ellipse
                    key={key}
                    cx={X(a + 0.6, b + 0.4)}
                    cy={Y(a + 0.6, b + 0.4) - 48}
                    rx="92"
                    ry="66"
                    fill="url(#office-glow)"
                  />
                ) : null;
              })}
            </g>
          ) : null}
        </Layer>

        <svg className="hits" viewBox={`0 0 ${WIDE} ${TALL}`}>
          <g transform={alongB(0, 10)}>
            <Hit label={copy.openRule} press={onRule} d="M364-134h86v80h-86z" />
          </g>
          <g transform={alongA(0, 0)}>
            <Hit label={copy.openChart} press={onChart} d="M28-142h206v98h-206z" />
            {held.slice(0, 6).map((trade, i) => (
              <Hit
                key={trade.id}
                label={trade.symbol}
                press={() => onCoin(trade.mint)}
                d={`M${347 + (i % 3) * 35} ${i < 3 ? -121 : -79}a15 15 0 1 0 30 0a15 15 0 1 0-30 0`}
              />
            ))}
          </g>
          <Hit
            label={copy.nextCoin}
            press={onNext}
            d={`M430 ${Y(5, 5) - 32}a70 40 0 1 0 140 0a70 40 0 1 0-140 0`}
          />
        </svg>

        {/* What is said stands above everything, so no lamp or neighbour covers it. */}
        {step >= 0 && lines && !talk ? (
          <Speech key={step} who={KEYS[step]} {...lines[KEYS[step]]} />
        ) : null}
      </div>

      <p className={`sign ${news ? "has-news" : ""}`} role="status">
        {news
          ? fill(news.kind === "bought" ? copy.newsBought : copy.newsSold, {
              symbol: news.symbol,
              pct: formatPct(news.pct, 1),
            })
          : null}
      </p>
      {talk ? (
        <p key={talk.id} className="talk" role="status" style={{ left: talk.x, top: talk.y }}>
          <b>{staff.find((cat) => cat.key === talk.who)?.name}</b>
          {staff.find((cat) => cat.key === talk.who)?.say}
        </p>
      ) : null}
      <p className={`small-clock ${left <= 10 ? "is-near" : ""}`} aria-hidden="true">
        <b>{time}</b> {copy.clock}
      </p>
      {party ? (
        <div className="rain" aria-hidden="true">
          {times(48, (i) => (
            <span
              key={i}
              style={{
                left: `${(i * 37) % 100}%`,
                animationDelay: `${((i * 53) % 24) / 10}s`,
                animationDuration: `${1.8 + ((i * 29) % 12) / 10}s`,
              }}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

const spot = (x: number, y: number, near: number) => ({
  transform: `translate(calc(${across(x)}cqw - 50%), ${-upward(y)}cqw)`,
  zIndex: Math.round(near * 10),
});

/** The cat that was just pressed, and where to put its answer so that none of it is cut off. */
function useTalk() {
  const [talk, setTalk] = useState<{ who: Key; x: number; y: number; id: number } | null>(null);
  const id = useRef(0);
  useEffect(() => {
    if (!talk) return;
    const timer = window.setTimeout(() => setTalk(null), 3_500);
    return () => window.clearTimeout(timer);
  }, [talk]);
  const ask = (who: Key, event: MouseEvent<HTMLElement>) => {
    const cat = event.currentTarget.getBoundingClientRect();
    const room = event.currentTarget.closest(".room")!.getBoundingClientRect();
    const half = Math.min(128, room.width / 2);
    const x = cat.left + cat.width / 2 - room.left;
    setTalk({
      who,
      x: Math.max(half, Math.min(room.width - half, x)),
      y: Math.max(72, cat.top - room.top),
      id: ++id.current,
    });
  };
  return { talk, ask };
}

/** A shape over the drawing that works as a button. */
function Hit({
  label,
  press,
  ...shape
}: { label: string; press: () => void } & SVGProps<SVGPathElement>) {
  return (
    <path
      {...shape}
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={press}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        press();
      }}
    />
  );
}

function Speech({ who, ok, text }: { who: Key; ok: boolean; text: string }) {
  const { a, b } = TABLE[who];
  return (
    <div className="spot speech" style={spot(X(a, b), Y(a, b) - 96, 30)} aria-hidden="true">
      <span>
        {ok ? <Check className="mt-0.5 size-4 shrink-0 text-up" strokeWidth={2} /> : null}
        {text}
      </span>
    </div>
  );
}

/** Windows with the sky of this hour, and the whiteboard with the rule on it. */
function LeftWall({ hour, closed }: { hour: number; closed: number }) {
  const { t } = useI18n();
  const copy = t.scene;
  const dusk = hour === 6 || hour === 17;
  const night = hour < 6 || hour >= 18;
  const sky = night
    ? ["#141b47", "#2f3a78"]
    : dusk
      ? ["#f58e78", "#ffd59a"]
      : ["#6cb8ee", "#d3f0ff"];
  const far = night ? "#1d2552" : dusk ? "#c9788a" : "#8fbfe0";
  const near = night ? "#0f1536" : dusk ? "#8d5375" : "#6a9cc4";
  return (
    <>
      <defs>
        <linearGradient id="office-sky" x2="0" y2="1">
          <stop stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
        <clipPath id="office-panes">
          {[74, 170, 266].map((x) => (
            <rect key={x} x={x} y="-128" width="82" height="86" />
          ))}
        </clipPath>
      </defs>
      <Box a={-0.25} b={-0.25} w={0.25} d={10.25} h={158} color="#f0d9b5" />
      <g transform={alongB(0, 10)}>
        <rect y="-158" width="460" height="158" fill="#f3d8ac" />
        {times(23, (i) => (
          <path key={i} d={`M${i * 20 + 10}-158V-36`} stroke="#eccd9b" strokeWidth="6" />
        ))}
        <rect y="-36" width="460" height="36" fill="#fff4e2" />
        {times(12, (i) => (
          <rect
            key={i}
            x={i * 38.4 + 4}
            y="-30"
            width="30"
            height="20"
            fill="none"
            stroke="#e2cfae"
            strokeWidth="1.6"
          />
        ))}
        <path d="M0-37h460M0-5h460" stroke="#d9bd8f" strokeWidth="2.4" />
        <g clipPath="url(#office-panes)">
          <rect x="70" y="-130" width="284" height="90" fill="url(#office-sky)" />
          {night ? (
            <>
              <path d="M320-118a12 12 0 1 0 10 18 10 10 0 0 1-10-18z" fill="#ffe9a8" />
              {times(18, (i) => (
                <circle
                  key={i}
                  className="led"
                  cx={76 + ((i * 47) % 270)}
                  cy={-124 + ((i * 19) % 44)}
                  r="1.2"
                  fill="#fff"
                  style={{ animationDelay: `${(i % 6) * 0.5}s` }}
                />
              ))}
            </>
          ) : (
            <>
              <circle cx="318" cy={dusk ? -74 : -108} r="12" fill="#ffe07a" />
              <g className="clouds" fill="#fff" opacity=".92">
                {[96, 200, 292].map((x, i) => (
                  <path
                    key={x}
                    d={`M${x} ${-100 + i * 9}a7 7 0 0 1 12-4 8 8 0 0 1 15 4 5 5 0 0 1 0 10h-25a5 5 0 0 1-2-10z`}
                  />
                ))}
              </g>
            </>
          )}
          {times(16, (i) => (
            <rect
              key={i}
              x={70 + i * 18}
              y={-78 + ((i * 13) % 22)}
              width="16"
              height="60"
              fill={far}
            />
          ))}
          {times(11, (i) => (
            <g key={i}>
              <rect x={68 + i * 27} y={-68 + ((i * 17) % 20)} width="22" height="60" fill={near} />
              {times(6, (k) => (
                <rect
                  key={k}
                  x={72 + i * 27 + (k % 2) * 8}
                  y={-63 + ((i * 17) % 20) + Math.floor(k / 2) * 7}
                  width="4"
                  height="3.4"
                  fill="#ffe9a8"
                  opacity={night ? ((i + k) % 3 ? 0.9 : 0.2) : 0.35}
                />
              ))}
            </g>
          ))}
        </g>
        {[74, 170, 266].map((x) => (
          <g key={x}>
            <path
              d={`M${x + 8}-46l26-80M${x + 18}-46l26-80`}
              stroke="#fff"
              strokeWidth="4"
              opacity=".16"
            />
            <path d={`M${x + 41}-128v86M${x}-92h82`} stroke="#fffaf0" strokeWidth="3.4" />
            <rect
              x={x}
              y="-128"
              width="82"
              height="86"
              fill="none"
              stroke="#fffaf0"
              strokeWidth="6"
            />
            <rect x={x - 3} y="-131" width="88" height="92" fill="none" stroke="#c9a877" />
            <rect x={x - 7} y="-42" width="96" height="6" rx="1.5" fill="#fffaf0" />
            <path d={`M${x - 7}-36h96`} stroke="#c9a877" strokeWidth="1.6" />
            <path
              d={`M${x - 5}-133h16q2 40-10 74h-6zM${x + 87}-133h-16q-2 40 10 74h6z`}
              fill="#d9707f"
            />
            <path d={`M${x - 10}-134h102`} stroke="#8a5a44" strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
        {/* whiteboard */}
        <rect x="364" y="-134" width="86" height="80" rx="3" fill="#8d97a8" />
        <rect x="367" y="-131" width="80" height="74" fill="#fdfefe" />
        <g fontSize="8.6" fontWeight="500">
          <text x="372" y="-119" fill="#1f8a5f">
            {copy.buyRow}
          </text>
          <text x="372" y="-108" fill="#33405e">
            {formatPct(rule.FALL_PCT, 0)} · RSI7 &lt; {rule.BUY_RSI7}
          </text>
          <text x="372" y="-94" fill="#c3463c">
            {copy.sellRow}
          </text>
          <text x="372" y="-83" fill="#33405e">
            +{rule.SELL_MIN_PCT}% · RSI14 ≥ {rule.SELL_RSI14}
          </text>
          <text x="372" y="-66" fill="#6d5aa8">
            {closed} / {rule.VERDICT.trades}
          </text>
        </g>
        <path d="M371-78q36 3 70 0" stroke="#e0564b" strokeWidth="1.2" fill="none" />
        <rect x="428" y="-75" width="14" height="14" fill="#ffe07a" transform="rotate(5 435 -68)" />
        <rect x="368" y="-56" width="78" height="4" rx="1" fill="#a5b0bd" />
        <path d="M376-57h12M394-57h12" stroke="#e0564b" strokeWidth="3" strokeLinecap="round" />
      </g>
    </>
  );
}

/** The screen with the coin's real bars, the bar clock and the shelf of coins the rule holds. */
function RightWall({
  chart,
  time,
  soon,
  held,
}: {
  chart: rule.Chart | undefined;
  time: string;
  soon: boolean;
  held: PaperSnapshot["trades"];
}) {
  const { t } = useI18n();
  const copy = t.scene;
  const bars = chart?.candles.slice(-44) ?? [];
  const hi = Math.max(...bars.map((c) => c.h));
  const lo = Math.min(...bars.map((c) => c.l));
  const y = (v: number) => -62 - ((v - lo) / (hi - lo || 1)) * 52;
  return (
    <>
      <Box a={-0.25} b={-0.25} w={10.25} d={0.25} h={158} color="#e6c491" />
      <g transform={alongA(0, 0)}>
        <rect y="-158" width="460" height="158" fill="#e2bd86" />
        {times(23, (i) => (
          <path key={i} d={`M${i * 20 + 10}-158V-36`} stroke="#dab378" strokeWidth="6" />
        ))}
        <rect y="-36" width="460" height="36" fill="#f3e2c6" />
        <path d="M0-37h460M0-5h460" stroke="#c9a877" strokeWidth="2.4" />

        <rect x="28" y="-142" width="206" height="98" rx="6" fill="#1b1f33" />
        <rect x="33" y="-137" width="196" height="88" rx="2" fill={chart ? "#0f1a30" : "#0a0d18"} />
        {chart ? (
          <>
            <text x="40" y="-124" fontSize="11" fontWeight="500" fill="#fff">
              {chart.symbol}
            </text>
            <text x="222" y="-124" fontSize="10" textAnchor="end" fill="#a9f0c6">
              {formatPrice(chart.price)}
            </text>
            {times(4, (i) => (
              <path key={i} d={`M38 ${-62 - i * 17}h186`} stroke="#fff" strokeOpacity=".09" />
            ))}
            {bars.map((c, i) => {
              const x = 40 + i * 4.2;
              const color = c.c >= c.o ? "#3dd68c" : "#ff6b63";
              return (
                <g key={i}>
                  <path d={`M${x + 1.5} ${y(c.h)}V${y(c.l)}`} stroke={color} />
                  <rect
                    x={x}
                    y={y(Math.max(c.o, c.c))}
                    width="3"
                    height={Math.max(1, Math.abs(y(c.o) - y(c.c)))}
                    fill={color}
                  />
                </g>
              );
            })}
            <path
              className="led"
              d={`M38 ${y(bars[bars.length - 1]?.c ?? 0)}h186`}
              stroke="#fff"
              strokeDasharray="3 4"
              strokeOpacity=".7"
            />
          </>
        ) : null}
        <path d="M40-137h40l-34 88h-13v-70z" fill="#fff" opacity=".05" />
        <circle cx="131" cy="-46.5" r="1.6" fill={chart ? "#5fe3a1" : "#ff6b63"} />

        <rect x="250" y="-138" width="82" height="50" rx="6" fill="#3b2d2a" />
        <rect x="254" y="-134" width="74" height="42" rx="3" fill="#10222e" />
        <text
          className={soon ? "led" : ""}
          x="291"
          y="-113"
          fontSize="20"
          fontWeight="500"
          textAnchor="middle"
          fill={soon ? "#ffb35c" : "#63d9a4"}
        >
          {time}
        </text>
        <text x="291" y="-99" fontSize="8.6" textAnchor="middle" fill="#9fd9c0">
          {copy.clock}
        </text>

        <text x="348" y="-141" fontSize="9" fontWeight="500" fill="#6e4534">
          {copy.shelf}
        </text>
        {[-108, -66].map((v) => (
          <g key={v}>
            <rect x="344" y={v} width="106" height="12" rx="1.5" fill="#6e4534" />
            <path d={`M344 ${v + 13}h106`} stroke="#1b1430" strokeOpacity=".22" strokeWidth="2" />
          </g>
        ))}
        {held.length ? null : (
          <text x="350" y="-116" fontSize="8.6" fill="#8a6a4e">
            {copy.shelfEmpty}
          </text>
        )}
        {held.slice(0, 6).map((trade, i) => {
          const good = (trade.markPct ?? 0) >= 0;
          return (
            <g key={trade.id} transform={`translate(${362 + (i % 3) * 35} ${i < 3 ? -121 : -79})`}>
              <Picture mint={trade.mint} symbol={trade.symbol} />
              <text
                y="21.8"
                fontSize="8.8"
                fontWeight="500"
                textAnchor="middle"
                fill={good ? "#8ff5c3" : "#ffb3ad"}
              >
                {formatPct(trade.markPct, 1)}
              </text>
            </g>
          );
        })}
      </g>
    </>
  );
}

/** A coin's picture hung on the wall. Its first letter stays when there is no picture. */
function Picture({ mint, symbol }: { mint: string; symbol: string }) {
  const { chain, address } = splitCoin(mint);
  return (
    <>
      <circle r="12.5" fill="#ffd34d" stroke="#c98a1b" />
      <text y="4" fontSize="11" textAnchor="middle" fill="#6e4534">
        {symbol.slice(0, 1)}
      </text>
      <image
        key={mint}
        href={`https://cdn.dexscreener.com/tokens/${chain}/${address}.png`}
        x="-11"
        y="-11"
        width="22"
        height="22"
        style={{ clipPath: "circle(50%)" }}
        onError={(event) => event.currentTarget.remove()}
      />
    </>
  );
}
