import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "th";

const COPY = {
  en: {
    settings: "Settings",
    appearance: "Appearance",
    notifications: "Notifications",
    agents: "Agents",
    theme: "Theme",
    dark: "Dark",
    light: "Light",
    language: "Language",
    browserNotifications: "Browser notifications",
    notifyOff: "Off",
    notifyOn: "On for paper entries.",
    notifyMissing: "This browser has no notifications.",
    notifyBlocked: "Blocked in this browser.",
    notifyDenied: "Not allowed.",
    noAgent: "No agent is saved.",
    liveSwap: "Live swaps",
    liveSwapNote: "On asks Phantom to sign a real SOL swap. Off stays on paper. Nothing sends until you approve it.",
    order: "Order",
    orderPlaceholder: "Buy the strongest pair",
    agentBy: "Grok picks the pair. Phantom still signs a live swap.",
    run: "Run",
    orderEmpty: "Write an order first.",
    orderNoTape: "The tape is empty.",
    orderNeedWallet: "Connect Phantom first.",
    orderAsking: "Asking Phantom…",
    orderFailed: "Swap failed.",
    slippage: "Slippage",
    size: "Size",
    takeProfit: "Take profit",
    stopLoss: "Stop loss",
    maxOpen: "Max open",
    revoked: "Revoked authorities",
    cancel: "Cancel",
    save: "Save",
    pairs: "Pairs",
    paperLog: "Paper log",
    feeds: "Feeds",
    connect: "Connect Phantom",
    disconnect: "Disconnect",
    expand: "Expand sidebar",
    collapse: "Collapse sidebar",
  },
  th: {
    settings: "ตั้งค่า",
    appearance: "รูปลักษณ์",
    notifications: "การแจ้งเตือน",
    agents: "เอเจนต์",
    theme: "ธีม",
    dark: "มืด",
    light: "สว่าง",
    language: "ภาษา",
    browserNotifications: "การแจ้งเตือนของเบราว์เซอร์",
    notifyOff: "ปิด",
    notifyOn: "เปิดเมื่อมีการเข้า paper",
    notifyMissing: "เบราว์เซอร์นี้ไม่มีการแจ้งเตือน",
    notifyBlocked: "ถูกบล็อกในเบราว์เซอร์นี้",
    notifyDenied: "ไม่ได้รับอนุญาต",
    noAgent: "ยังไม่มีเอเจนต์",
    liveSwap: "สวอปจริง",
    liveSwapNote: "เปิดแล้ว Phantom จะให้เซ็นสวอป SOL จริง ปิดแล้วอยู่บนกระดาษ ไม่มีอะไรส่งจนกว่าคุณจะอนุมัติ",
    order: "คำสั่ง",
    orderPlaceholder: "ซื้อตัวที่ขึ้นแรงสุด",
    agentBy: "Grok เลือกคู่ให้ Phantom ยังต้องเซ็นสวอปจริง",
    run: "สั่ง",
    orderEmpty: "พิมพ์คำสั่งก่อน",
    orderNoTape: "เทปยังว่าง",
    orderNeedWallet: "เชื่อม Phantom ก่อน",
    orderAsking: "กำลังถาม Phantom…",
    orderFailed: "สวอปไม่สำเร็จ",
    slippage: "สลิปเพจ",
    size: "ขนาด",
    takeProfit: "ทำกำไร",
    stopLoss: "ตัดขาดทุน",
    maxOpen: "เปิดได้สูงสุด",
    revoked: "สิทธิ์ถูกเพิกถอน",
    cancel: "ยกเลิก",
    save: "บันทึก",
    pairs: "คู่เหรียญ",
    paperLog: "บันทึก paper",
    feeds: "ฟีด",
    connect: "เชื่อม Phantom",
    disconnect: "ตัดการเชื่อมต่อ",
    expand: "ขยายแถบด้านข้าง",
    collapse: "ย่อแถบด้านข้าง",
  },
} as const;

type Copy = { [K in keyof (typeof COPY)["en"]]: string };

const LangContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void; t: Copy }>({
  lang: "en",
  setLang: () => {},
  t: COPY.en,
});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem("solpulse-lang");
    if (saved === "th" || saved === "en") setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "th" ? "th" : "en";
  }, [lang]);

  const setLang = (next: Lang) => {
    window.localStorage.setItem("solpulse-lang", next);
    setLangState(next);
  };

  return <LangContext.Provider value={{ lang, setLang, t: COPY[lang] }}>{children}</LangContext.Provider>;
}

export function useI18n() {
  return useContext(LangContext);
}
