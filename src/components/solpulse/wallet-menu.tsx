import { useRef, useState } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronsUpDown, CircleArrowOutUpRight, Copy, LogOut, RefreshCw } from "lucide-react";
import { CHAIN_IDS, CHAINS } from "@/lib/solpulse/chains";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { addressesOf, shortAddress, useWallet } from "@/lib/solpulse/wallet";
import { ChainIcon, copyText } from "./primitives";
import { WalletMark } from "./wallet-logos";

const DONE_MS = 700; // time to see the check mark before the menu closes

/** A connected account: the wallet and its chains, with the addresses and actions one click away. */
export function WalletMenu({
  collapsed,
  onDisconnect,
}: {
  collapsed: boolean;
  onDisconnect: () => void;
}) {
  const { t } = useI18n();
  const connection = useWallet((state) => state.current);
  const openPicker = useWallet((state) => state.openPicker);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<(() => void) | null>(null);
  const closing = useRef(0);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  if (!connection) return null;
  const { wallet, solana, evm } = connection;
  const addresses = addressesOf(connection);
  // An EVM address is the same on every EVM chain; its page on one of them is enough.
  const siteOf = (address: string) => CHAINS[address === solana?.address ? "solana" : "bsc"];

  // Dialogs open only after the menu has handed focus back, or it would steal focus from them.
  const afterClose = (action: () => void) => () => {
    pending.current = action;
  };

  const change = (next: boolean) => {
    window.clearTimeout(closing.current);
    setOpen(next);
    if (next) setCopied(null);
  };
  const copy = (event: Event, address: string) => {
    event.preventDefault(); // keeps the menu open for the check mark
    void copyText(address);
    setCopied(address);
    window.clearTimeout(closing.current);
    closing.current = window.setTimeout(() => setOpen(false), DONE_MS);
  };

  return (
    <Menu.Root modal={false} open={open} onOpenChange={change}>
      <Menu.Trigger
        ref={trigger}
        className={`wallet-account ${collapsed ? "is-small" : ""}`}
        data-tip={collapsed ? wallet.name : undefined}
        data-tip-side="right"
        aria-label={`${wallet.name}, ${t.walletConnected}`}
      >
        <span className="wallet-account-mark">
          {wallet.icon ? <img src={wallet.icon} alt="" /> : <WalletMark name={wallet.name} />}
        </span>
        <span className={`wallet-account-text ${collapsed ? "md:hidden" : ""}`}>
          <span className="wallet-account-name">{wallet.name}</span>
          <span className="wallet-account-chains">
            {CHAIN_IDS.filter((id) => (id === "solana" ? solana : evm)).map((id) => (
              <ChainIcon key={id} chain={id} className="size-4" />
            ))}
          </span>
        </span>
        <ChevronsUpDown
          className={`size-4 shrink-0 text-mute ${collapsed ? "md:hidden" : ""}`}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="wallet-menu"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          onCloseAutoFocus={(event) => {
            const action = pending.current;
            pending.current = null;
            if (!action) return;
            event.preventDefault();
            trigger.current?.focus();
            action();
          }}
        >
          {addresses.map((address) => (
            <Menu.Item key={address} onSelect={(event) => copy(event, address)}>
              {copied === address ? (
                <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Copy className="size-4" strokeWidth={1.5} aria-hidden="true" />
              )}
              {t.walletCopy}
              <span className="wallet-menu-hint">{shortAddress(address)}</span>
            </Menu.Item>
          ))}
          <span className="sr-only" role="status">
            {copied ? t.copied : ""}
          </span>
          {addresses.map((address) => (
            <Menu.Item key={address} asChild>
              <a
                href={siteOf(address).accountUrl + address}
                target="_blank"
                rel="noreferrer noopener"
              >
                <CircleArrowOutUpRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {fill(t.walletExplorer, { site: siteOf(address).explorer })}
              </a>
            </Menu.Item>
          ))}
          <Menu.Item onSelect={afterClose(openPicker)}>
            <RefreshCw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t.walletChange}
          </Menu.Item>
          <Menu.Separator />
          <Menu.Item onSelect={afterClose(onDisconnect)}>
            <LogOut className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t.disconnect}
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
