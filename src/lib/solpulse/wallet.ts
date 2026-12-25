import { useEffect } from "react";
import { create } from "zustand";
import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import {
  StandardConnect,
  StandardDisconnect,
  StandardEvents,
  type StandardConnectFeature,
  type StandardDisconnectFeature,
  type StandardEventsFeature,
} from "@wallet-standard/features";
import {
  SolanaSignAndSendTransaction,
  type SolanaSignAndSendTransactionFeature,
} from "@solana/wallet-standard-features";
import { splitCoin } from "./chains";

const MAINNET = "solana:mainnet";
const SAVED = "solpulse-wallet";

/** An EVM address is the same on every EVM chain. */
export type Family = "solana" | "evm";

type SolanaWallet = Wallet & {
  features: StandardConnectFeature &
    Partial<StandardDisconnectFeature & StandardEventsFeature & SolanaSignAndSendTransactionFeature>;
};

/** What a browser wallet gives a page (EIP-1193). Only ever asked for addresses, never to sign. */
interface EvmProvider {
  request(args: {
    method: "eth_accounts" | "eth_requestAccounts" | "wallet_revokePermissions";
    params?: unknown[];
  }): Promise<unknown>;
  on?(event: "accountsChanged", listener: (accounts: string[]) => void): void;
  removeListener?(event: "accountsChanged", listener: (accounts: string[]) => void): void;
}

/** A wallet found in this browser. */
export type FoundWallet = { id: string; name: string; icon: string } & (
  { family: "solana"; wallet: SolanaWallet } | { family: "evm"; provider: EvmProvider }
);

export interface Connection {
  wallet: FoundWallet;
  address: string;
  account?: WalletAccount; // Solana only: what a swap is signed with
}

interface WalletState {
  found: FoundWallet[];
  current: Connection | null;
  connecting: string | null;
  failed: string | null;
  pickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
}

/** One wallet for the whole app, Solana or EVM. Connecting another one takes its place. */
export const useWallet = create<WalletState>()((set) => ({
  found: [],
  current: null,
  connecting: null,
  failed: null,
  pickerOpen: false,
  openPicker: () => set({ pickerOpen: true, failed: null }),
  closePicker: () => {
    attempt += 1;
    set({ pickerOpen: false, connecting: null, failed: null });
  },
}));

export const familyOf = (coin: string): Family =>
  splitCoin(coin).chain === "solana" ? "solana" : "evm";

/** Bumped on every connect and cancel, so a late wallet reply is ignored. */
let attempt = 0;
let stopEvents: (() => void) | null = null;

function isSolanaWallet(wallet: Wallet): wallet is SolanaWallet {
  return StandardConnect in wallet.features && wallet.chains.some((chain) => chain.startsWith("solana:"));
}

function solanaAccount(accounts: readonly WalletAccount[]): WalletAccount | null {
  return accounts.find((account) => account.chains.some((chain) => chain.startsWith("solana:"))) ?? null;
}

function clearConnection() {
  stopEvents?.();
  stopEvents = null;
  useWallet.setState({ current: null });
}

/** Null when the wallet shares no account. `silent` never opens a prompt. */
async function askAddress(
  found: FoundWallet,
  silent: boolean,
): Promise<{ address: string; account?: WalletAccount } | null> {
  if (found.family === "solana") {
    const { accounts } = await found.wallet.features[StandardConnect].connect(
      silent ? { silent } : undefined,
    );
    const account = solanaAccount(accounts);
    return account && { address: account.address, account };
  }
  const accounts = await found.provider.request({
    method: silent ? "eth_accounts" : "eth_requestAccounts",
  });
  const address = Array.isArray(accounts) ? accounts[0] : null;
  return typeof address === "string" ? { address } : null;
}

/** Follows the wallet when its user picks another account, or takes this site's access away. */
function follow(found: FoundWallet): (() => void) | null {
  const update = (next: { address: string; account?: WalletAccount } | null) => {
    if (next) useWallet.setState({ current: { wallet: found, ...next } });
    else clearConnection();
  };
  if (found.family === "solana")
    return (
      found.wallet.features[StandardEvents]?.on("change", ({ accounts }) => {
        if (!accounts) return;
        const account = solanaAccount(accounts);
        update(account && { address: account.address, account });
      }) ?? null
    );
  const { provider } = found;
  const changed = (accounts: string[]) => update(accounts[0] ? { address: accounts[0] } : null);
  provider.on?.("accountsChanged", changed);
  return () => provider.removeListener?.("accountsChanged", changed);
}

function adopt(found: FoundWallet, account: { address: string; account?: WalletAccount }) {
  stopEvents?.();
  useWallet.setState({ current: { wallet: found, ...account } });
  window.localStorage.setItem(SAVED, found.id);
  stopEvents = follow(found);
}

export async function connectWallet(found: FoundWallet): Promise<void> {
  const mine = ++attempt;
  useWallet.setState({ connecting: found.id, failed: null });
  try {
    const account = await askAddress(found, false);
    if (mine !== attempt) return;
    if (!account) throw new Error("No account");
    adopt(found, account);
    useWallet.setState({ connecting: null, failed: null, pickerOpen: false });
  } catch {
    if (mine === attempt) useWallet.setState({ connecting: null, failed: found.name });
  }
}

/** Reconnects only when the wallet already trusts this site. Never opens a prompt. */
async function restoreWallet(found: FoundWallet): Promise<void> {
  const mine = attempt;
  try {
    const account = await askAddress(found, true);
    if (account && mine === attempt && !useWallet.getState().current) adopt(found, account);
  } catch {
    /* not trusted any more; the user can connect again */
  }
}

export async function disconnectWallet(): Promise<void> {
  const wallet = useWallet.getState().current?.wallet;
  window.localStorage.removeItem(SAVED);
  clearConnection();
  try {
    if (wallet?.family === "solana") await wallet.wallet.features[StandardDisconnect]?.disconnect();
    if (wallet?.family === "evm")
      await wallet.provider.request({
        method: "wallet_revokePermissions",
        params: [{ eth_accounts: {} }],
      });
  } catch {
    /* the app has already dropped the account */
  }
}

/** Mount once. Tracks installed wallets, including ones that register after the page loads. */
export function useWalletDiscovery() {
  useEffect(() => {
    const registry = getWallets();
    const evm = new Map<string, FoundWallet>();
    let restored = false;
    const sync = () => {
      const solana = registry
        .get()
        .filter(isSolanaWallet)
        .map(
          (wallet): FoundWallet => ({
            family: "solana",
            id: wallet.name,
            name: wallet.name,
            icon: wallet.icon,
            wallet,
          }),
        );
      const found = [...solana, ...evm.values()];
      useWallet.setState({ found });
      const saved = found.find((wallet) => wallet.id === window.localStorage.getItem(SAVED));
      if (restored || !saved) return;
      restored = true;
      const { current, connecting } = useWallet.getState();
      if (!current && !connecting) void restoreWallet(saved);
    };
    // EVM wallets answer this event one by one (EIP-6963). Whatever they say about themselves is
    // only shown, and an icon has to be a picture inside the message, not an address to load.
    const announced = (event: Event) => {
      const { info, provider } =
        (event as CustomEvent<{
          info?: { rdns?: string; name?: string; icon?: string };
          provider?: EvmProvider;
        }>).detail ?? {};
      if (!info?.rdns || !info.name || typeof provider?.request !== "function") return;
      evm.set(info.rdns, {
        family: "evm",
        id: info.rdns,
        name: info.name,
        icon: info.icon?.startsWith("data:image/") ? info.icon : "",
        provider,
      });
      sync();
    };
    window.addEventListener("eip6963:announceProvider", announced);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    sync();
    const offRegister = registry.on("register", sync);
    const offUnregister = registry.on("unregister", sync);
    return () => {
      window.removeEventListener("eip6963:announceProvider", announced);
      offRegister();
      offUnregister();
    };
  }, []);
}

export async function signAndSend(owner: string, transaction: Uint8Array): Promise<string> {
  const { wallet: found, account } = useWallet.getState().current ?? {};
  if (found?.family !== "solana" || !account) throw new Error("Connect a Solana wallet first.");
  if (account.address !== owner) throw new Error("The wallet account changed. Try the swap again.");
  const feature = found.wallet.features[SolanaSignAndSendTransaction];
  if (!feature) throw new Error(`${found.name} cannot send a swap from this browser.`);
  const [sent] = await feature.signAndSendTransaction({ account, transaction, chain: MAINNET });
  if (!sent) throw new Error(`${found.name} did not return a signature.`);
  return base58(sent.signature);
}

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let text = "";
  for (; value > 0n; value /= 58n) text = BASE58[Number(value % 58n)] + text;
  for (const byte of bytes) {
    if (byte !== 0) break;
    text = `1${text}`;
  }
  return text;
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}
