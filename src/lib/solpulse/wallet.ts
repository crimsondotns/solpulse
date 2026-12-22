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

const SAVED_WALLET = "solpulse-wallet";
const MAINNET = "solana:mainnet";

type SolanaWallet = Wallet & {
  features: StandardConnectFeature &
    Partial<StandardDisconnectFeature & StandardEventsFeature & SolanaSignAndSendTransactionFeature>;
};

interface WalletState {
  wallets: SolanaWallet[];
  active: SolanaWallet | null;
  account: WalletAccount | null;
  address: string | null;
  connecting: string | null;
  failed: string | null;
  pickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
}

/** One wallet connection for the whole app, so every view sees the same account. */
export const useWallet = create<WalletState>()((set) => ({
  wallets: [],
  active: null,
  account: null,
  address: null,
  connecting: null,
  failed: null,
  pickerOpen: false,
  openPicker: () => set({ pickerOpen: true, failed: null }),
  closePicker: () => {
    attempt += 1;
    set({ pickerOpen: false, connecting: null, failed: null });
  },
}));

/** Bumped on every connect, cancel and disconnect, so a late wallet reply is ignored. */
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
  useWallet.setState({ active: null, account: null, address: null, connecting: null });
}

function adoptAccount(wallet: SolanaWallet, account: WalletAccount) {
  stopEvents?.();
  useWallet.setState({
    active: wallet,
    account,
    address: account.address,
    connecting: null,
    failed: null,
    pickerOpen: false,
  });
  window.localStorage.setItem(SAVED_WALLET, wallet.name);
  stopEvents =
    wallet.features[StandardEvents]?.on("change", ({ accounts }) => {
      if (!accounts) return;
      const next = solanaAccount(accounts);
      if (next) useWallet.setState({ account: next, address: next.address });
      else clearConnection();
    }) ?? null;
}

export async function connectWallet(wallet: SolanaWallet): Promise<void> {
  const mine = ++attempt;
  useWallet.setState({ connecting: wallet.name, failed: null });
  try {
    const { accounts } = await wallet.features[StandardConnect].connect();
    if (mine !== attempt) return;
    const account = solanaAccount(accounts);
    if (!account) throw new Error("No Solana account");
    adoptAccount(wallet, account);
  } catch {
    if (mine === attempt) useWallet.setState({ connecting: null, failed: wallet.name });
  }
}

/** Reconnects only when the wallet already trusts this site. Never opens a prompt. */
async function restoreWallet(wallet: SolanaWallet): Promise<void> {
  const mine = ++attempt;
  try {
    const { accounts } = await wallet.features[StandardConnect].connect({ silent: true });
    if (mine !== attempt) return;
    const account = solanaAccount(accounts);
    if (account) adoptAccount(wallet, account);
  } catch {
    /* not trusted any more; the user can connect again */
  }
}

export async function disconnectWallet(): Promise<void> {
  attempt += 1;
  const wallet = useWallet.getState().active;
  window.localStorage.removeItem(SAVED_WALLET);
  clearConnection();
  try {
    await wallet?.features[StandardDisconnect]?.disconnect();
  } catch {
    /* the app has already dropped the account */
  }
}

/** Mount once. Tracks installed wallets, including ones that register after the page loads. */
export function useWalletDiscovery() {
  useEffect(() => {
    const registry = getWallets();
    let restored = false;
    const sync = () => {
      const wallets = registry.get().filter(isSolanaWallet);
      useWallet.setState({ wallets });
      if (restored) return;
      const saved = window.localStorage.getItem(SAVED_WALLET);
      const match = wallets.find((wallet) => wallet.name === saved);
      if (!match) return;
      restored = true;
      const { active, connecting } = useWallet.getState();
      if (!active && !connecting) void restoreWallet(match);
    };
    sync();
    const offRegister = registry.on("register", sync);
    const offUnregister = registry.on("unregister", sync);
    return () => {
      offRegister();
      offUnregister();
    };
  }, []);
}

export async function signAndSend(owner: string, transaction: Uint8Array): Promise<string> {
  const { active, account } = useWallet.getState();
  if (!active || !account) throw new Error("Connect a wallet first.");
  if (account.address !== owner) throw new Error("The wallet account changed. Try the swap again.");
  const feature = active.features[SolanaSignAndSendTransaction];
  if (!feature) throw new Error(`${active.name} cannot send a swap from this browser.`);
  const [sent] = await feature.signAndSendTransaction({ account, transaction, chain: MAINNET });
  if (!sent) throw new Error(`${active.name} did not return a signature.`);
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
