import { useRef } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ChevronsUpDown, CircleArrowOutUpRight, Copy, LogOut, RefreshCw, Wallet } from "lucide-react";
import { CHAINS } from "@/lib/solpulse/chains";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { addressesOf, shortAddress, useWallet } from "@/lib/solpulse/wallet";
import { copyText } from "./primitives";

/** A connected account: wallet icon and name, with the address and actions one click away. */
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
  if (!connection) return null;
  const { wallet, solana } = connection;
  const addresses = addressesOf(connection);
  // An EVM address is the same on every EVM chain; its page on one of them is enough.
  const siteOf = (address: string) => CHAINS[address === solana?.address ? "solana" : "bsc"];

  // Dialogs open only after the menu has handed focus back, or it would steal focus from them.
  const afterClose = (action: () => void) => () => {
    pending.current = action;
  };

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        ref={trigger}
        className={`wallet-account ${collapsed ? "md:w-auto md:justify-center md:px-2" : ""}`}
        data-tip={collapsed ? wallet.name : undefined}
        data-tip-side="right"
        aria-label={`${wallet.name}, ${t.walletConnected}`}
      >
        {wallet.icon ? <img src={wallet.icon} alt="" /> : <Wallet className="size-6" strokeWidth={1.5} aria-hidden="true" />}
        <span className={`wallet-account-text ${collapsed ? "md:hidden" : ""}`}>
          <span className="wallet-account-name">{wallet.name}</span>
          <span className="wallet-account-state">
            {addresses.map(shortAddress).join(" · ")}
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
            <Menu.Item key={address} onSelect={() => void copyText(address)}>
              <Copy className="size-4" strokeWidth={1.5} aria-hidden="true" />
              {t.walletCopy}
              <span className="wallet-menu-hint">{shortAddress(address)}</span>
            </Menu.Item>
          ))}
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
