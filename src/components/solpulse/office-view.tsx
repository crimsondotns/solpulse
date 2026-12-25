import { useEffect, useState } from "react";
import { useI18n } from "@/lib/solpulse/i18n";

/** The office is served by `pnpm signals` on the machine serving this page. */
export function OfficeView() {
  const { t } = useI18n();
  const [url, setUrl] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const base = `http://${window.location.hostname}:8788`;
    void fetch(`${base}/coins`)
      .then(() => setUrl(`${base}/office`))
      .catch(() => setOffline(true));
  }, []);

  if (offline) return <p className="px-4 py-6 text-base text-mute md:px-8">{t.officeOffline}</p>;
  return url ? <iframe title={t.office} src={url} className="block h-full min-h-[560px] w-full border-0" /> : null;
}
