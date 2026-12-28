import { useEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, LoaderCircle, X } from "lucide-react";
import { CHAIN_IDS } from "@/lib/solpulse/chains";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { connectWallet, useWallet, type Family } from "@/lib/solpulse/wallet";
import { ChainIcon } from "./primitives";
import { WalletMark, walletColor } from "./wallet-logos";

/** Offered only when the browser has no wallet of that kind. Any installed one is listed instead. */
const SUGGESTED: Record<Family, { name: string; url: string }[]> = {
  solana: [
    { name: "Phantom", url: "https://phantom.com/download" },
    { name: "Jupiter", url: "https://jup.ag/wallet" },
  ],
  evm: [
    { name: "MetaMask", url: "https://metamask.io/download" },
    { name: "Rabby", url: "https://rabby.io" },
  ],
};

export function WalletPicker() {
  const open = useWallet((state) => state.pickerOpen);
  return open ? createPortal(<PickerDialog />, document.body) : null;
}

const cardColor = (name: string) => ({ "--wallet": walletColor(name) }) as CSSProperties;

/**
 * A purse with a card for every wallet. Not the browser's own modal: that would lock out a wallet
 * that asks for approval inside this page.
 */
function PickerDialog() {
  const { t } = useI18n();
  const found = useWallet((state) => state.found);
  const current = useWallet((state) => state.current);
  const connecting = useWallet((state) => state.connecting);
  const failed = useWallet((state) => state.failed);
  const mute = useWallet((state) => state.mute);
  const close = useWallet((state) => state.closePicker);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement;
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key !== "Tab" || !dialog.current) return;
      const items = [
        ...dialog.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)"),
      ];
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (event.shiftKey && (at === first || at === dialog.current)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && at === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (before instanceof HTMLElement) before.focus();
    };
  }, [close]);

  // Not one that is already in the purse for the other kind of chain.
  const missing = (["solana", "evm"] as const)
    .flatMap((family) => (found.some((wallet) => wallet[family]) ? [] : SUGGESTED[family]))
    .filter((item) => !found.some((wallet) => wallet.name === item.name));

  return (
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center px-4" onClick={close}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-title"
        className="purse"
        onClick={(event) => event.stopPropagation()}
      >
        <ul>
          {missing.map((item) => (
            <li key={item.name}>
              <a
                className="purse-card"
                style={cardColor(item.name)}
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                <WalletMark name={item.name} />
                <b>{item.name}</b>
                <span>
                  {t.walletInstall}
                  <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
          {found.map((wallet) => (
            <li key={wallet.id}>
              <button
                type="button"
                className={`purse-card ${connecting === wallet.id ? "is-up" : ""}`}
                style={cardColor(wallet.name)}
                disabled={connecting === wallet.id}
                onClick={() => void connectWallet(wallet)}
              >
                {wallet.icon ? <img src={wallet.icon} alt="" /> : <WalletMark name={wallet.name} />}
                <b>{wallet.name}</b>
                <span>
                  {connecting === wallet.id ? (
                    <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                  ) : current?.wallet.id === wallet.id ? (
                    t.walletConnected
                  ) : (
                    CHAIN_IDS.filter((id) => wallet[id === "solana" ? "solana" : "evm"]).map(
                      (id) => <ChainIcon key={id} chain={id} className="size-4" />,
                    )
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="purse-pocket">
          <div role="status">
            <h2 id="wallet-title">
              {connecting
                ? fill(t.walletApprove, { wallet: connecting })
                : failed
                  ? t.walletFailed
                  : t.chooseWallet}
            </h2>
            {failed && <p>{fill(mute ? t.walletMute : t.walletRetry, { wallet: failed })}</p>}
            {!found.length && !window.isSecureContext && <p>{t.walletAddress}</p>}
          </div>
          <button type="button" aria-label={t.cancel} onClick={close}>
            <X className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
