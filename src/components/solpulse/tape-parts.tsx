import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, X, type ArrowDown } from "lucide-react";
import { CHAIN_IDS, CHAINS, type ChainId } from "@/lib/solpulse/chains";
import { useI18n } from "@/lib/solpulse/i18n";
import { ChainIcon } from "./primitives";

/** Over a list of coins: the chains, the search box and, as children, the buttons beside it. */
export function ListBar({
  chain,
  onChain,
  query,
  onQuery,
  children,
}: {
  chain: ChainId | null;
  onChain: (chain: ChainId | null) => void;
  query: string;
  onQuery: (query: string) => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key === "Escape" && document.activeElement === searchRef.current) {
        if (query) onQuery("");
        else searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [query, onQuery]);

  return (
    <div className="sticky top-0 z-20 bg-canvas px-4 py-4 md:px-8">
      <div className="flex flex-col gap-4 min-[90rem]:flex-row min-[90rem]:items-center min-[90rem]:justify-between">
        <div role="group" aria-label={t.chain} className="flex min-w-0 gap-2 overflow-x-auto">
          <button
            type="button"
            aria-pressed={!chain}
            onClick={() => onChain(null)}
            className="chip shrink-0"
          >
            {t.allChains}
          </button>
          {CHAIN_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={chain === id}
              onClick={() => onChain(chain === id ? null : id)}
              className="chip inline-flex shrink-0 items-center gap-1.5"
            >
              <ChainIcon chain={id} className="size-4" />
              {CHAINS[id].name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 min-[90rem]:shrink-0">
          <div className="composer flex h-9 min-w-0 flex-1 items-center gap-2 px-4 min-[90rem]:w-64 min-[90rem]:flex-none">
            <Search className="size-4 shrink-0 text-mute" strokeWidth={1.5} />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={t.searchPlaceholder}
              className="h-full min-w-0 flex-1 bg-transparent text-base leading-6 outline-none placeholder:text-mute"
            />
            {query ? (
              <button
                type="button"
                aria-label={t.clearSearch}
                onClick={() => onQuery("")}
                className="text-mute"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            ) : !focused ? (
              <kbd className="num hidden text-xs text-mute sm:inline">/</kbd>
            ) : null}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function TapeSkeleton() {
  return (
    <div className="tape-grid" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <div className="tape-row" key={index}>
          <div className="tape-pair">
            <span className="shimmer h-3 w-6 rounded-full" />
            <span className="shimmer size-7 rounded-full" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="shimmer h-3 w-24 rounded-full" />
              <span className="shimmer h-3 w-16 rounded-full" />
            </span>
            <span className="size-9 shrink-0" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-12 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-12 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-12 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-12 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-14 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-16 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-10 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-14 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-10 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-14 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-8 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SortHead({
  label,
  title,
  active,
  onClick,
  icon: Icon,
}: {
  label: string;
  title?: string;
  active: boolean;
  onClick: () => void;
  icon: typeof ArrowDown;
}) {
  return (
    <div className="tape-num" role="columnheader">
      <button
        type="button"
        data-tip={title}
        onClick={onClick}
        className={`inline-flex w-full items-center justify-end gap-1 ${active ? "text-ink" : ""}`}
      >
        {active ? <Icon className="size-3" strokeWidth={1.5} /> : null}
        {label}
      </button>
    </div>
  );
}
