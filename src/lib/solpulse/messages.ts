/**
 * Thai for text that is written in English outside the components: engine reasons,
 * notices and errors. Those are saved with each trade, so they are translated when
 * shown, which also covers records saved earlier. Unknown text is returned unchanged.
 */
const EXACT: Record<string, string> = {
  "Established 5m breakout": "เบรกเอาต์ 5 นาที เหรียญที่อยู่ตัวแล้ว",
  "Deep liquidity only": "เฉพาะสภาพคล่องสูง",
  "Manual order": "สั่งเอง",

  "5m window still warming": "ข้อมูล 5 นาทียังเก็บไม่ครบ",
  "Tick marked unreliable": "ราคาล่าสุดไม่น่าเชื่อถือ",
  "Mint or freeze authority is still set": "ยังไม่ได้เพิกถอนสิทธิ์ mint หรือ freeze",
  "Max open shadow positions reached": "เปิดเทรดจำลองครบจำนวนสูงสุดแล้ว",
  "Already in a shadow position on this mint": "มีเทรดจำลองของเหรียญนี้เปิดอยู่แล้ว",
  "Daily loss limit reached": "ขาดทุนถึงขีดจำกัดรายวันแล้ว",

  "Stop loss": "ตัดขาดทุน",
  "Take profit": "ทำกำไร",
  "Trailing stop": "จุดตัดขาดทุนแบบเลื่อนตาม",
  "Moonbag trailing stop": "จุดตัดขาดทุนแบบเลื่อนตามของ moonbag",
  "Manual close": "ปิดเอง",

  "Test signal · paper entry only": "สัญญาณทดสอบ · เข้าเทรดจำลองเท่านั้น",
  "no strategy is enabled.": "ยังไม่ได้เปิดใช้กลยุทธ์",
  "No warmed pair to test.": "ยังไม่มีคู่เหรียญที่ข้อมูลพร้อมทดสอบ",
  "That pair is not in the list.": "ไม่มีคู่เหรียญนี้ในรายการ",
  "A snipe needs one enabled rule for size and exits.": "ต้องเปิดใช้กฎอย่างน้อยหนึ่งข้อ เพื่อกำหนดขนาดและจุดออก",

  "DEX Screener did not answer.": "DEX Screener ไม่ตอบกลับ",
  "DEX Screener · trending 5m and 6h on five chains · liquidity at least $100k · pair age at least 72 hours.":
    "DEX Screener · มาแรงใน 5 นาทีและ 6 ชม. ทั้ง 5 เชน · สภาพคล่องอย่างน้อย $100k · คู่เหรียญอายุอย่างน้อย 72 ชม.",
  "Waiting for DEX Screener. Showing the local replay until it answers.":
    "กำลังรอ DEX Screener ระหว่างนี้แสดงข้อมูลจำลองในเครื่อง",
  "Buyer counts are part of the replay, not a live wash-trade filter":
    "จำนวนผู้ซื้อมาจากข้อมูลจำลอง ไม่ใช่ตัวกรองการปั่นวอลุ่มแบบสด",
  "Slippage is modeled, including a latency penalty": "สลิปเพจเป็นค่าประมาณ รวมค่าความล่าช้าแล้ว",

  "Write an order first.": "พิมพ์คำสั่งก่อน",
  "The tape is empty.": "ยังไม่มีข้อมูลราคา",
  "Connect a Solana wallet first.": "เชื่อมวอลเล็ต Solana ก่อน",
  "Asking your wallet…": "กำลังถามวอลเล็ต…",
  "Swap failed.": "สวอปไม่สำเร็จ",
  "XAI_API_KEY is not set.": "ยังไม่ได้ตั้งค่า XAI_API_KEY",
  "Grok picked a token that is not on the tape.": "Grok เลือกเหรียญที่ไม่มีในรายการ",

  "Real swaps work on Solana only.": "สวอปจริงใช้ได้เฉพาะ Solana",
  "That mint is already SOL.": "เหรียญนี้คือ SOL อยู่แล้ว",
  "Set a swap size above 0.": "ตั้งขนาดสวอปให้มากกว่า 0",
  "Jupiter did not quote this pair.": "Jupiter ไม่มีราคาเสนอสำหรับคู่นี้",
  "Jupiter did not build a swap.": "Jupiter สร้างรายการสวอปไม่สำเร็จ",
  "The wallet account changed. Try the swap again.": "บัญชีวอลเล็ตเปลี่ยนไป ลองสวอปอีกครั้ง",
};

const PATTERNS: [RegExp, (...parts: string[]) => string][] = [
  [/^5m (\S+)% is under \+(\S+)%$/, (now, min) => `5 นาทีขยับ ${now}% ยังไม่ถึง +${min}%`],
  [/^Liquidity under the (\S+) USD floor$/, (usd) => `สภาพคล่องต่ำกว่าขั้นต่ำ ${usd} USD`],
  [/^Pool is younger than (\S+) days$/, (days) => `พูลอายุไม่ถึง ${days} วัน`],
  [/^Only (\S+) unique buyers in 5m$/, (count) => `มีผู้ซื้อไม่ซ้ำแค่ ${count} รายใน 5 นาที`],
  [/^Modeled slippage (\S+)% exceeds the cap$/, (pct) => `สลิปเพจโดยประมาณ ${pct}% เกินเพดาน`],
  [/^Cooldown (\S+)s still running$/, (sec) => `ยังอยู่ในช่วงพัก ${sec} วินาที`],
  [/^Paper entry (\S+) SOL · not a live swap$/, (sol) => `เข้าเทรดจำลอง ${sol} SOL · ไม่ใช่สวอปจริง`],
  [/^Paper snipe from (.+)\. Nothing was signed\.$/, (tag) => `สไนป์จำลองจาก ${tag} ไม่มีการเซ็นใดๆ`],
  [/^Paper snipe on (.+)\. Tagged (.+)\. Not a live swap\.$/, (symbol, tag) => `สไนป์จำลอง ${symbol} แล้ว ในชื่อ ${tag} ไม่ใช่สวอปจริง`],
  [/^Simulated shadow entry on (.+)\. Logged in Shadow Log\.$/, (symbol) => `เข้าเทรดจำลอง ${symbol} แล้ว ดูได้ในหน้าเทรดจำลอง`],
  [/^Signal rejected: (.+) · (.+)$/, (symbol, reason) => `สัญญาณถูกปฏิเสธ: ${symbol} · ${toThai(reason)}`],
  [/^Signal rejected: (.+)$/, (reason) => `สัญญาณถูกปฏิเสธ: ${toThai(reason)}`],
  [/^(.+) not sniped\. (.+)$/, (symbol, reason) => `ไม่ได้สไนป์ ${symbol}: ${toThai(reason)}`],
  [/^Sent (\S+…)$/, (signature) => `ส่งแล้ว ${signature}`],
  [/^Grok (\d+)$/, (status) => `Grok ตอบกลับด้วยข้อผิดพลาด ${status}`],
  [/^(.+) cannot send a swap from this browser\.$/, (wallet) => `${wallet} ส่งสวอปจากเบราว์เซอร์นี้ไม่ได้`],
  [/^(.+) did not return a signature\.$/, (wallet) => `${wallet} ไม่ได้ส่งลายเซ็นกลับมา`],
];

export function toThai(text: string): string {
  const exact = EXACT[text];
  if (exact) return exact;
  for (const [pattern, write] of PATTERNS) {
    const match = pattern.exec(text);
    if (match) return write(...match.slice(1));
  }
  return text;
}
