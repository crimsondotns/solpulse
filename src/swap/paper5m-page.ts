// Dashboard for paper5m-main.ts.
export const PAPER_PAGE = `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>เทรดจำลอง 5 นาที</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;700&family=IBM+Plex+Sans+Thai:wght@400;600&display=swap">
<style>
:root{--sea:#0d2b33;--deck:#133943;--rail:#2a5763;--ink:#eaf4f1;--dim:#93b4bb;--amber:#ffb547;--win:#5fdc9c;--loss:#ff7262}
*{box-sizing:border-box}body{margin:0;background:var(--sea);color:var(--ink);font:15px/1.6 "IBM Plex Sans Thai",system-ui,sans-serif}
main{max-width:860px;margin:0 auto;padding:28px 18px 70px}a{color:var(--amber)}
h1{font:700 clamp(28px,5vw,44px)/1.2 "Chakra Petch","IBM Plex Sans Thai",sans-serif;margin:0}
h2{font:700 19px "Chakra Petch","IBM Plex Sans Thai",sans-serif;margin:34px 0 8px}
.dim,.note{color:var(--dim)}.note{font-size:13px}
.teams{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:20px;border-block:1px solid var(--rail);padding:14px 0}
.teams b{display:block;font:700 34px "Chakra Petch",sans-serif}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{padding:6px 8px 6px 0;border-bottom:1px solid var(--deck);text-align:right}th:first-child,td:first-child{text-align:left}
th{color:var(--dim);font-weight:400;font-size:13px}.up{color:var(--win)}.down{color:var(--loss)}
@media (max-width:520px){.teams{grid-template-columns:1fr}table{font-size:13px}}
</style></head><body><main>
<h1>เทรดจำลอง 5 นาที</h1>
<p class="dim" id="state">กำลังโหลด…</p>
<p class="note">ซื้อเมื่อ RSI ตัดกลับขึ้นเหนือ 30 และราคา 1 ชม. บวกอย่างน้อย 1% · ขายเมื่อราคาขึ้น 30% หรือลง 15% หรือครบ 24 ชม. · เงินจำลองไม้ละ $100 ราคาจาก Jupiter จริง ผลหักต้นทุนซื้อขายแล้ว · ย้อนหลังได้ราวเท่าทุน ยังพิสูจน์ไม่ได้ว่าทำกำไร ห้ามตัดสินก่อนจบครบ 100 ไม้</p>
<div class="teams" id="teams"></div>
<h2>ไม้ที่ซื้อ</h2><div id="trades"></div>
<h2>เหรียญที่ผ่าน 1 ชม. ตอนนี้ (RSI ต่ำสุดอยู่บน)</h2><div id="up"></div>
</main><script>
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const pct = (v) => (v === null ? "–" : (v > 0 ? "+" : "") + v.toFixed(1) + "%");
const tone = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");
const when = (t) => new Date(t * 1000).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const coin = (x) => '<a href="https://dexscreener.com/solana/' + encodeURIComponent(x.mint) + '" target="_blank" rel="noopener">' + esc(x.symbol) + "</a>" + (x.source === "picked" ? ' <span class="note">คุณเลือก</span>' : "");
const table = (head, rows, empty) => rows.length ? "<table><tr>" + head.map((h) => "<th>" + h + "</th>").join("") + "</tr>" + rows.join("") + "</table>" : '<p class="dim">' + empty + "</p>";
const STATUS = { open: "ถืออยู่", win: "ถึงเป้า", loss: "ตัดขาดทุน", time: "ครบ 24 ชม.", rug: "ขายไม่ได้", untradable: "ซื้อไม่ได้", missed: "ไม่ได้ราคา" };

async function load() {
  const d = await fetch("/data").then((r) => r.json()).catch(() => null);
  if (!d) { $("state").textContent = "ติดต่อตัวเทรดจำลองไม่ได้ ตรวจว่า pnpm paper ยังรันอยู่"; return; }
  const stale = d.now - d.lastSnapshot > 180;
  $("state").textContent = stale
    ? "ตัวจดข้อมูลหยุดตั้งแต่ " + when(d.lastSnapshot) + " เปิด pnpm flow ก่อน"
    : d.ready === 0
      ? "กำลังอุ่นเครื่อง: มีแท่ง 5 นาที " + d.longest + " จาก " + d.minBars + " แท่ง เริ่มซื้อได้ราว " + when(d.now + (d.minBars - d.longest) * 300)
      : "เฝ้าอยู่ " + d.ready + " จาก " + d.coins + " เหรียญ (แท่งล่าสุด " + when(d.barAt) + ")";
  $("teams").innerHTML = [["RULE", "ตามเกณฑ์"], ["RANDOM", "สุ่มซื้อ (ตัวเทียบ)"]].map(([g, name]) => {
    const s = d.stats[g];
    return "<div>" + name + '<b class="' + tone(s.mean) + '">' + pct(s.mean) + "</b>เฉลี่ยต่อไม้ · จบ " + s.closed + " ไม้ กำไร " + s.wins + " · ถืออยู่ " + s.open +
      '<div class="note">ไม่นับ 3 ไม้ดีสุด ' + pct(s.meanWithoutBest3) + (s.missed ? " · ซื้อไม่ได้ " + s.missed : "") + (s.late ? " · ขายช้า " + s.late : "") + "</div></div>";
  }).join("");
  $("trades").innerHTML = table(["เหรียญ", "กลุ่ม", "ซื้อเมื่อ", "สถานะ", "ผล"], d.trades.map((t) =>
    "<tr><td>" + coin(t) + "</td><td>" + (t.grp === "RULE" ? "เกณฑ์" : "สุ่ม") + "</td><td>" + when(t.loggedAt) + "</td><td>" + STATUS[t.status] + (t.late ? " (ช้า)" : "") + '</td><td class="' + tone(t.markPct) + '">' + (t.status === "untradable" || t.status === "missed" ? "–" : pct(t.markPct)) + "</td></tr>"),
    "ยังไม่มีไม้ ต้องรอให้มีเหรียญเข้าเงื่อนไขครบ");
  $("up").innerHTML = table(["เหรียญ", "1 ชม.", "RSI"], d.up.map((r) =>
    "<tr><td>" + coin(r) + '</td><td class="up">' + pct(r.change1hPct) + "</td><td>" + r.rsi.toFixed(0) + "</td></tr>"),
    "ยังไม่มี");
}
load();
setInterval(load, 15000);
</script></body></html>`;
