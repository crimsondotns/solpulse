import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import {
  FILTER_KEYS,
  limitsOf,
  readAmount,
  type FilteredList,
  type FilterKey,
  type PairFilter,
} from "@/lib/solpulse/pair-filter";
import { GlassDialog } from "./glass-dialog";

type Range = NonNullable<PairFilter[FilterKey]>;
const NO_RANGE: Range = { min: "", max: "" };
const SHORT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });

type Ready = Record<FilterKey, [side: "min" | "max", amount: string][]>;

/** One press sets one of these. The list already starts at $100K of liquidity and 3 days of age. */
const READY: Ready = {
  liquidityUsd: ["250k", "500k", "1m", "2.5m", "5m", "10m"].map((x) => ["min", x]),
  marketCapUsd: ["500k", "1m", "5m", "10m", "50m", "100m"].map((x) => ["min", x]),
  volume24hUsd: ["50k", "100k", "250k", "500k", "1m", "5m"].map((x) => ["min", x]),
  traders24h: ["50", "100", "250", "500", "1k", "5k"].map((x) => ["min", x]),
  poolAgeDays: [
    ["max", "7"],
    ["max", "30"],
    ["max", "90"],
    ["min", "30"],
    ["min", "90"],
    ["min", "365"],
  ],
  change1mPct: [
    ["min", "1"],
    ["min", "3"],
    ["min", "5"],
    ["max", "-3"],
    ["max", "-5"],
    ["max", "-10"],
  ],
  change1hPct: [
    ["min", "1"],
    ["min", "3"],
    ["min", "5"],
    ["min", "10"],
    ["max", "-5"],
    ["max", "-10"],
  ],
  change6hPct: [
    ["min", "3"],
    ["min", "5"],
    ["min", "10"],
    ["min", "25"],
    ["max", "-5"],
    ["max", "-10"],
  ],
  change24hPct: [
    ["min", "5"],
    ["min", "10"],
    ["min", "25"],
    ["min", "50"],
    ["max", "-10"],
    ["max", "-25"],
  ],
};

/** New pairs start at $10K of liquidity and are at most 3 days old. */
const READY_NEW: Ready = {
  ...READY,
  liquidityUsd: ["20k", "30k", "50k", "100k", "250k", "500k"].map((x) => ["min", x]),
  marketCapUsd: ["20k", "50k", "100k", "500k", "1m", "5m"].map((x) => ["min", x]),
  volume24hUsd: ["10k", "50k", "100k", "250k", "500k", "1m"].map((x) => ["min", x]),
  poolAgeDays: [
    ["max", "0.25"],
    ["max", "0.5"],
    ["max", "1"],
    ["min", "0.25"],
    ["min", "0.5"],
    ["min", "1"],
  ],
};

/** The button beside the search box, with how many limits are set, and the dialog it opens. */
export function PairFilterButton({
  list,
  filter,
  onChange,
  shown,
  total,
  more,
}: {
  list: FilteredList;
  filter: PairFilter;
  onChange: (filter: PairFilter) => void;
  shown: number;
  total: number;
  more?: { section: ReactNode; count: number; clear: () => void }; // what only this list has
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const title = useRef<HTMLHeadingElement>(null);
  // Enter is the main button, except on a control reached with Tab: there it presses that. One that
  // was clicked keeps the focus, and Enter would undo the click.
  const tabbed = useRef(false);
  const confirm = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Tab") tabbed.current = true;
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (tabbed.current && (event.target as HTMLElement).closest("button, summary")) return;
    event.preventDefault();
    if (!event.repeat && !event.currentTarget.querySelector("[aria-invalid=true]")) close();
  };
  const count = limitsOf(filter).length + (more?.count ?? 0);
  const names: Record<FilterKey, [label: string, unit: string]> = {
    liquidityUsd: [t.liquidity, "$"],
    marketCapUsd: [t.filter.marketCap, "$"],
    volume24hUsd: [t.filter.volume, "$"],
    traders24h: [t.filter.traders, ""],
    poolAgeDays: [t.age, t.filter.days],
    change1mPct: [t.filter.m5, "%"],
    change1hPct: [t.filter.h1, "%"],
    change6hPct: [t.filter.h6, "%"],
    change24hPct: [t.filter.h24, "%"],
  };

  return (
    <>
      <button
        type="button"
        className="btn-line pair-filter-button"
        aria-haspopup="dialog"
        aria-label={count ? `${t.filter.title}, ${count}` : t.filter.title}
        data-tip={t.filter.title}
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal className="size-4" strokeWidth={1.5} aria-hidden="true" />
        {count ? <span className="pair-filter-count">{count}</span> : null}
      </button>
      {open ? (
        <GlassDialog
          className="pair-filter"
          aria-labelledby="filter-title"
          onClose={close}
          onKeyDown={confirm}
          onPointerDown={() => (tabbed.current = false)}
        >
          {/* Takes the first focus, or a phone would open its keyboard over the dialog. */}
          <h2 id="filter-title" ref={title} tabIndex={-1}>
            {t.filter.title}
          </h2>
          <div className="pair-filter-list">
            {more?.section}
            {FILTER_KEYS.map((key) => (
              <Section
                key={key}
                ready={(list === "new" ? READY_NEW : READY)[key]}
                label={names[key][0]}
                unit={names[key][1]}
                range={filter[key] ?? NO_RANGE}
                onChange={(range) => onChange({ ...filter, [key]: range })}
              />
            ))}
          </div>
          <button type="button" className="btn-solid" onClick={close}>
            {fill(t.filter.shown, { shown, total })}
          </button>
          <button
            type="button"
            className="btn-soft"
            disabled={!more?.count && !Object.values(filter).some((x) => x.min || x.max)}
            onClick={() => {
              onChange({});
              more?.clear();
              title.current?.focus(); // this button is about to be disabled, and would lose the keys
            }}
          >
            {t.clear}
          </button>
        </GlassDialog>
      ) : null}
    </>
  );
}

/** One folded row of the dialog. Opening one closes the others. */
function Fold({
  label,
  summary,
  children,
}: {
  label: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <details name="pair-filter" className="pair-filter-section">
      <summary>
        <span>{label}</span>
        <span className="pair-filter-now">{summary}</span>
        <ChevronDown className="size-4" strokeWidth={1.75} aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}

/** A folded row of things to press, any number of them at once. */
export function PickSection({
  label,
  options,
  picked,
  onToggle,
}: {
  label: string;
  options: { id: string; label: string }[];
  picked: string[];
  onToggle: (id: string) => void;
}) {
  const names = options.filter(({ id }) => picked.includes(id)).map((option) => option.label);
  return (
    <Fold label={label} summary={names.length > 1 ? String(names.length) : (names[0] ?? "")}>
      <div className="pair-filter-ready is-wide">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={picked.includes(option.id)}
            onClick={() => onToggle(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </Fold>
  );
}

/** Ready-made limits and the two amounts to type. */
function Section({
  ready: choices,
  label,
  unit,
  range,
  onChange,
}: {
  ready: Ready[FilterKey];
  label: string;
  unit: string;
  range: Range;
  onChange: (range: Range) => void;
}) {
  const { t } = useI18n();
  const name = (amount: string) => {
    const value = readAmount(amount);
    if (value === null || value === undefined) return "";
    const short = SHORT.format(value);
    if (unit === "$") return value < 0 ? `-$${short.slice(1)}` : `$${short}`;
    return unit === "%" ? `${short}%` : `${short}${unit ? ` ${unit}` : ""}`;
  };
  const [min, max] = [name(range.min), name(range.max)];
  const summary = min && max ? `${min} – ${max}` : min ? `> ${min}` : max ? `< ${max}` : "";

  return (
    <Fold label={label} summary={summary}>
      <div className="pair-filter-ready">
        {choices.map(([side, amount]) => {
          const ready = { ...NO_RANGE, [side]: amount };
          const on = range.min === ready.min && range.max === ready.max;
          return (
            <button
              key={side + amount}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? NO_RANGE : ready)}
            >
              {side === "min" ? ">" : "<"}
              {name(amount)}
            </button>
          );
        })}
      </div>
      <div className="pair-filter-amounts">
        {(["min", "max"] as const).map((side) => (
          <label key={side} className={readAmount(range[side]) === undefined ? "is-wrong" : ""}>
            {unit ? <span>{unit}</span> : null}
            <input
              value={range[side]}
              onChange={(event) => onChange({ ...range, [side]: event.target.value })}
              placeholder={t.filter[side]}
              aria-label={`${label} ${t.filter[side]}`}
              aria-invalid={readAmount(range[side]) === undefined}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        ))}
      </div>
    </Fold>
  );
}
