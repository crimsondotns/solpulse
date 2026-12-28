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

/** The two kinds of address. An EVM one is the same on every EVM chain. */
export type Family = "solana" | "evm";
const FAMILIES: Family[] = ["solana", "evm"];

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

/** A wallet found in this browser. Phantom and others answer for both kinds of chain. */
export interface FoundWallet {
  id: string;
  name: string;
  icon: string;
  solana?: SolanaWallet;
  evm?: EvmProvider;
}

interface Account {
  address: string;
  account?: WalletAccount; // Solana only: what a swap is signed with
}

export interface Connection {
  wallet: FoundWallet;
  solana?: Account;
  evm?: Account;
}

interface WalletState {
  found: FoundWallet[];
  current: Connection | null;
  connecting: string | null;
  failed: string | null;
  mute: boolean; // the failed one never answered
  pickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
}

/** One wallet for the whole app, on every chain it supports. Connecting another takes its place. */
export const useWallet = create<WalletState>()((set) => ({
  found: [],
  current: null,
  connecting: null,
  failed: null,
  mute: false,
  pickerOpen: false,
  openPicker: () => set({ pickerOpen: true, failed: null }),
  closePicker: () => {
    attempt += 1;
    set({ pickerOpen: false, connecting: null, failed: null });
  },
}));

export const familyOf = (coin: string): Family =>
  splitCoin(coin).chain === "solana" ? "solana" : "evm";

export function addressesOf(connection: Connection): string[] {
  return FAMILIES.flatMap((family) => connection[family]?.address ?? []);
}

/** The wallet's address on the coin's chain. A paper order can use its other one: it only names it. */
export function addressFor(connection: Connection, coin: string): string {
  return connection[familyOf(coin)]?.address ?? addressesOf(connection)[0];
}

/** Bumped on every connect and cancel, so a late wallet reply is ignored. */
let attempt = 0;
const stopEvents: Partial<Record<Family, () => void>> = {};

function isSolanaWallet(wallet: Wallet): wallet is SolanaWallet {
  return StandardConnect in wallet.features && wallet.chains.some((chain) => chain.startsWith("solana:"));
}

function solanaAccount(accounts: readonly WalletAccount[]): WalletAccount | null {
  return accounts.find((account) => account.chains.some((chain) => chain.startsWith("solana:"))) ?? null;
}

function stopFollowing(family: Family) {
  stopEvents[family]?.();
  delete stopEvents[family];
}

function clearConnection() {
  FAMILIES.forEach(stopFollowing);
  useWallet.setState({ current: null });
}

/** Null when the wallet shares no account. `silent` never opens a prompt. */
async function askAccount(
  found: FoundWallet,
  family: Family,
  silent: boolean,
): Promise<Account | null> {
  if (family === "solana") {
    const { accounts } = (await found.solana?.features[StandardConnect].connect(
      silent ? { silent } : undefined,
    )) ?? { accounts: [] };
    const account = solanaAccount(accounts);
    return account && { address: account.address, account };
  }
  const accounts = await found.evm?.request({
    method: silent ? "eth_accounts" : "eth_requestAccounts",
  });
  const address = Array.isArray(accounts) ? accounts[0] : null;
  return typeof address === "string" ? { address } : null;
}

/** Follows the wallet when its user picks another account, or takes this site's access away. */
function follow(found: FoundWallet, family: Family): (() => void) | undefined {
  const update = (next: Account | null) => {
    const { current } = useWallet.getState();
    if (current?.wallet.id !== found.id) return;
    const changed = { ...current, [family]: next ?? undefined };
    if (addressesOf(changed).length) useWallet.setState({ current: changed });
    else clearConnection();
  };
  if (family === "solana")
    return found.solana?.features[StandardEvents]?.on("change", ({ accounts }) => {
      if (!accounts) return;
      const account = solanaAccount(accounts);
      update(account && { address: account.address, account });
    });
  const changed = (accounts: string[]) => update(accounts[0] ? { address: accounts[0] } : null);
  found.evm?.on?.("accountsChanged", changed);
  return () => found.evm?.removeListener?.("accountsChanged", changed);
}

/** Adds one kind of address to the connection, replacing a different wallet. */
function adopt(found: FoundWallet, family: Family, account: Account) {
  const { current } = useWallet.getState();
  const same = current?.wallet.id === found.id;
  if (!same) FAMILIES.forEach(stopFollowing);
  useWallet.setState({ current: { ...(same ? current : {}), wallet: found, [family]: account } });
  window.localStorage.setItem(SAVED, found.id);
  stopFollowing(family);
  const stop = follow(found, family);
  if (stop) stopEvents[family] = stop;
}

const saidNo = (error: unknown) => (error as { code?: number } | null)?.code === 4001;

const ANSWER_MS = 2_000;

/**
 * Phantom shows itself on the network address, then answers nothing there, not even a refusal. So it
 * is first asked something that needs no approval, which a wallet that works answers at once.
 */
async function answers(found: FoundWallet, family: Family): Promise<boolean> {
  if (window.isSecureContext) return true;
  return Promise.race([
    askAccount(found, family, true).then(
      () => true,
      () => true, // a refusal is an answer
    ),
    new Promise<boolean>((resolve) => window.setTimeout(resolve, ANSWER_MS, false)),
  ]);
}

/** Asks for every kind of address the wallet has. One that it does not give is left out. */
export async function connectWallet(found: FoundWallet): Promise<void> {
  const mine = ++attempt;
  useWallet.setState({ connecting: found.id, failed: null, mute: false });
  const got: [Family, Account][] = [];
  let mute = false;
  for (const family of FAMILIES) {
    if (!found[family]) continue;
    if (!(await answers(found, family))) {
      mute = true;
      continue;
    }
    if (mine !== attempt) return;
    try {
      const account = await askAccount(found, family, false);
      if (account) got.push([family, account]);
    } catch (error) {
      if (saidNo(error)) break; // no second prompt after a refusal
    }
    if (mine !== attempt) return;
  }
  if (mine !== attempt) return;
  for (const [family, account] of got) adopt(found, family, account);
  useWallet.setState(
    got.length
      ? { connecting: null, failed: null, pickerOpen: false }
      : { connecting: null, failed: found.name, mute },
  );
}

/** Reconnects only when the wallet already trusts this site. Never opens a prompt. */
async function restoreWallet(found: FoundWallet, family: Family): Promise<void> {
  const mine = attempt;
  try {
    const account = await askAccount(found, family, true);
    if (account && mine === attempt) adopt(found, family, account);
  } catch {
    /* not trusted any more; the user can connect again */
  }
}

export async function disconnectWallet(): Promise<void> {
  const wallet = useWallet.getState().current?.wallet;
  attempt += 1;
  window.localStorage.removeItem(SAVED);
  clearConnection();
  await Promise.allSettled([
    wallet?.solana?.features[StandardDisconnect]?.disconnect(),
    wallet?.evm?.request({
      method: "wallet_revokePermissions",
      params: [{ eth_accounts: {} }],
    }),
  ]);
}

/** Mount once. Tracks installed wallets, including ones that register after the page loads. */
export function useWalletDiscovery() {
  useEffect(() => {
    const registry = getWallets();
    const evm = new Map<string, FoundWallet>();
    const restored = new Set<Family>();
    const sync = () => {
      const byName = new Map<string, FoundWallet>();
      for (const wallet of registry.get().filter(isSolanaWallet))
        byName.set(wallet.name, {
          id: wallet.name,
          name: wallet.name,
          icon: wallet.icon,
          solana: wallet,
        });
      for (const wallet of evm.values()) {
        const same = byName.get(wallet.name);
        if (!same?.evm) byName.set(wallet.name, { ...wallet, ...same, evm: wallet.evm });
      }
      const found = [...byName.values()];
      useWallet.setState({ found });
      const saved = found.find((wallet) => wallet.id === window.localStorage.getItem(SAVED));
      // Its two halves can turn up one after the other.
      for (const family of FAMILIES) {
        if (!saved?.[family] || restored.has(family) || useWallet.getState().connecting) continue;
        restored.add(family);
        void restoreWallet(saved, family);
      }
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
        id: info.name,
        name: info.name,
        icon: info.icon?.startsWith("data:image/") ? info.icon : "",
        evm: provider,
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
  const { wallet: found, solana } = useWallet.getState().current ?? {};
  const account = solana?.account;
  if (!found || !account) throw new Error("Connect a Solana wallet first.");
  if (account.address !== owner) throw new Error("The wallet account changed. Try the swap again.");
  const feature = found.solana?.features[SolanaSignAndSendTransaction];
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
