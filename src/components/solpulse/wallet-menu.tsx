import { useRef } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ChevronsUpDown, CircleArrowOutUpRight, Copy, LogOut, RefreshCw } from "lucide-react";
import { useI18n } from "@/lib/solpulse/i18n";
import { shortAddress, useWallet } from "@/lib/solpulse/wallet";
import { copyText } from "./primitives";

/** The connected account: wallet icon and name, with the address and actions one click away. */
export function WalletMenu({ collapsed, onDisconnect }: { collapsed: boolean; onDisconnect: () => void }) {
  const { t } = useI18n();
  const wallet = useWallet((state) => state.active);
  const address = useWallet((state) => state.address);
  const openPicker = useWallet((state) => state.openPicker);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<(() => void) | null>(null);
  if (!wallet || !address) return null;

  // Dialogs open only after the menu has handed focus back, or it would steal focus from them.
  const afterClose = (action: () => void) => () => {
    pending.current = action;
  };

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        ref={trigger}
        className={`wallet-account ${collapsed ? "md:w-auto md:justify-center md:px-2" : ""}`}
        title={wallet.name}
        aria-label={`${wallet.name}, ${t.walletConnected}`}
      >
        <img src={wallet.icon} alt="" />
        <span className={`wallet-account-text ${collapsed ? "md:hidden" : ""}`}>
          <span className="wallet-account-name">{wallet.name}</span>
          <span className="wallet-account-state">{t.walletConnected}</span>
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
          <Menu.Item onSelect={() => void copyText(address)}>
            <Copy className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t.walletCopy}
            <span className="wallet-menu-hint">{shortAddress(address)}</span>
          </Menu.Item>
          <Menu.Item asChild>
            <a href={`https://solscan.io/account/${address}`} target="_blank" rel="noreferrer noopener">
              <CircleArrowOutUpRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              {t.walletExplorer}
            </a>
          </Menu.Item>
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
