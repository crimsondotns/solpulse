import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CircleArrowOutUpRight, Wallet } from "lucide-react";
import { useI18n } from "@/lib/solpulse/i18n";
import { CHAIN_IDS, CHAINS } from "@/lib/solpulse/chains";
import { connectWallet, useWallet, type Family } from "@/lib/solpulse/wallet";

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

const EVM_CHAINS = CHAIN_IDS.filter((chain) => CHAINS[chain].evm)
  .map((chain) => CHAINS[chain].name)
  .join(", ");

export function WalletPicker() {
  const open = useWallet((state) => state.pickerOpen);
  return open ? createPortal(<PickerDialog />, document.body) : null;
}

function PickerDialog() {
  const { t } = useI18n();
  const found = useWallet((state) => state.found);
  const current = useWallet((state) => state.current);
  const connecting = useWallet((state) => state.connecting);
  const failed = useWallet((state) => state.failed);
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

  return (
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center px-4" onClick={close}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-title"
        className="dialog wallet-picker"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="wallet-title">{t.chooseWallet}</h2>
        {(["solana", "evm"] as const).map((family) => {
          const wallets = found.filter((wallet) => wallet.family === family);
          return (
            <section key={family}>
              <h3>{family === "solana" ? "Solana" : `EVM: ${EVM_CHAINS}`}</h3>
              {wallets.length > 0 ? (
                <ul>
                  {wallets.map((wallet) => (
                    <li key={wallet.id}>
                      <button
                        type="button"
                        className="wallet-row"
                        disabled={connecting !== null}
                        onClick={() => void connectWallet(wallet)}
                      >
                        {wallet.icon ? (
                          <img src={wallet.icon} alt="" />
                        ) : (
                          <Wallet
                            className="size-5 text-mute"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        )}
                        <span className="wallet-name">{wallet.name}</span>
                        <span className="wallet-hint">
                          {connecting === wallet.id
                            ? t.walletApprove
                            : current?.wallet.id === wallet.id
                              ? t.walletConnected
                              : t.walletDetected}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul>
                  {SUGGESTED[family].map((item) => (
                    <li key={item.name}>
                      <a className="wallet-row" href={item.url} target="_blank" rel="noreferrer">
                        <Wallet className="size-5 text-mute" strokeWidth={1.5} aria-hidden="true" />
                        <span className="wallet-name">{item.name}</span>
                        <span className="wallet-hint">
                          {t.walletInstall}
                          <CircleArrowOutUpRight
                            className="size-4"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
        <p className="note">{t.walletEvmNote}</p>
        <p className="note" role="status">
          {failed ? `${failed}: ${t.walletFailed}` : ""}
        </p>
        <div className="dialog-actions">
          <button type="button" className="btn-quiet" onClick={close}>
            {t.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
