import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CircleArrowOutUpRight, Wallet } from "lucide-react";
import { useI18n } from "@/lib/solpulse/i18n";
import { connectWallet, useWallet } from "@/lib/solpulse/wallet";

const SUGGESTED = [
  { name: "Jupiter", url: "https://jup.ag/wallet" },
  { name: "Phantom", url: "https://phantom.com/download" },
  { name: "Solflare", url: "https://www.solflare.com/download/" },
  { name: "Backpack", url: "https://backpack.app/download" },
];

export function WalletPicker() {
  const open = useWallet((state) => state.pickerOpen);
  return open ? createPortal(<PickerDialog />, document.body) : null;
}

function PickerDialog() {
  const { t } = useI18n();
  const wallets = useWallet((state) => state.wallets);
  const active = useWallet((state) => state.active);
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
      const items = [...dialog.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)")];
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

  const missing = SUGGESTED.filter(
    (item) => !wallets.some((wallet) => wallet.name.toLowerCase().startsWith(item.name.toLowerCase())),
  );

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
        {wallets.length > 0 ? (
          <ul>
            {wallets.map((wallet) => (
              <li key={wallet.name}>
                <button
                  type="button"
                  className="wallet-row"
                  disabled={connecting !== null}
                  onClick={() => void connectWallet(wallet)}
                >
                  <img src={wallet.icon} alt="" />
                  <span className="wallet-name">{wallet.name}</span>
                  <span className="wallet-hint">
                    {connecting === wallet.name
                      ? t.walletApprove
                      : active?.name === wallet.name
                        ? t.walletConnected
                        : t.walletDetected}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="note">{t.walletNone}</p>
        )}
        {missing.length > 0 ? (
          <>
            <h3>{t.walletGet}</h3>
            <ul>
              {missing.map((item) => (
                <li key={item.name}>
                  <a className="wallet-row" href={item.url} target="_blank" rel="noreferrer">
                    <Wallet className="size-5 text-mute" strokeWidth={1.5} aria-hidden="true" />
                    <span className="wallet-name">{item.name}</span>
                    <span className="wallet-hint">
                      {t.walletInstall}
                      <CircleArrowOutUpRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : null}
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
