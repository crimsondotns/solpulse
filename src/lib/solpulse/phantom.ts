export interface PhantomProvider {
  isPhantom?: boolean;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString(): string } }>;
  disconnect: () => Promise<void>;
  signAndSendTransaction?: (transaction: unknown) => Promise<{ signature: string } | string>;
  on: (event: "accountChanged", cb: (key: { toString(): string } | null) => void) => void;
  off: (event: "accountChanged", cb: (key: { toString(): string } | null) => void) => void;
}

export function getPhantom(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const provider = (window as Window & { phantom?: { solana?: PhantomProvider } }).phantom?.solana;
  return provider?.isPhantom ? provider : null;
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}
