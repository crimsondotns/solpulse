import { useCallback, useEffect, useState } from "react";
import { getPhantom } from "./phantom";

export function usePhantom() {
  const [address, setAddress] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const provider = getPhantom();
    if (!provider) {
      setMissing(true);
      return;
    }
    const onChange = (key: { toString(): string } | null) => setAddress(key ? key.toString() : null);
    provider.on("accountChanged", onChange);
    provider.connect({ onlyIfTrusted: true }).then(
      (result) => setAddress(result.publicKey.toString()),
      () => undefined,
    );
    return () => provider.off("accountChanged", onChange);
  }, []);

  const connect = useCallback(async () => {
    const provider = getPhantom();
    if (!provider) {
      setMissing(true);
      return;
    }
    setMissing(false);
    const result = await provider.connect();
    setAddress(result.publicKey.toString());
  }, []);

  const disconnect = useCallback(async () => {
    await getPhantom()?.disconnect();
    setAddress(null);
  }, []);

  return { address, missing, connect, disconnect };
}
