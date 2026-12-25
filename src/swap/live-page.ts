// The page served by live.ts. No dependencies: one SVG redrawn every 30 seconds.
export const LIVE_PAGE = `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>บอทเห็นอะไร (สด)</title>
<style>
body{margin:0;background:#111214;color:#eceae5;font:15px/1.6 system-ui,sans-serif}main{max-width:1000px;margin:0 auto;padding:20px 16px}
select{font:inherit;background:#191b1e;color:inherit;border:1px solid #3a3e45;border-radius:8px;padding:6px 10px}
header{display:flex;gap:14px;align-items:center;flex-wrap:wrap}#price{font-size:24px;font-weight:700}#age,#info,.key{color:#9a9da4;font-size:13px}
svg{display:block;width:100%;height:auto;background:#191b1e;border-radius:12px;margin:10px 0}
ul{list-style:none;padding:0}li{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #2c2f34;padding:8px 0}
.ok{color:#35c49b}.no{color:#f26b6b}.key i{display:inline-block;width:20px;border-top:3px solid;vertical-align:middle;margin:0 6px 0 14px}
</style></head><body><main>
<header><select id="coin"></select><span id="price">…</span><span id="age"></span></header>
<svg id="chart" viewBox="0 0 960 420"></svg>
<div class="key"><i style="border-color:#6ea8ff;border-top-style:dashed;margin-left:0"></i>จุดสูงสุด 20 วัน (ทะลุ = สัญญาณซื้อ)<i style="border-color:#f0ab3c"></i>เส้นตาม 5×ATR (หลุด = ขาย) · จุดเขียว/แดง = กฎจะซื้อ/ขายตรงนั้น (จำลองย้อนหลัง ไม่ใช่การซื้อจริง)</div>
<h3 id="verdict"></h3><ul id="checks"></ul><div id="info"></div>
</main><script>
const $ = (id) => document.getElementById(id);
const fmt = (p) => Number(p.toPrecision(4)).toString();
for (const s of __COINS__) $("coin").add(new Option(s, s));
let data = null, busy = false;

function draw(d) {
  const W = 960, H = 420, n = d.candles.length;
  const vals = [...d.candles.flatMap((k) => [k.h, k.l]), ...d.level, ...d.stops].filter((v) => v !== null && v > 0);
  const max = Math.max(...vals), min = Math.min(...vals), pad = (max - min) * 0.08;
  const x = (i) => 8 + ((i + 0.5) * (W - 90)) / n;
  const y = (p) => 10 + ((max + pad - p) / (max - min + 2 * pad)) * (H - 36);
  const line = (ps, c, dash) => '<path fill="none" stroke-width="2" stroke="' + c + '" stroke-dasharray="' + dash + '" d="' +
    ps.map((p, i) => (p === null ? "" : (i && ps[i - 1] !== null ? "L" : "M") + x(i) + "," + y(p))).join("") + '"/>';
  let out = d.candles.map((k, i) => {
    const c = k.c >= k.o ? "#35c49b" : "#f26b6b";
    return '<line stroke="' + c + '" x1="' + x(i) + '" x2="' + x(i) + '" y1="' + y(k.h) + '" y2="' + y(k.l) + '"/><rect fill="' + c + '" x="' + (x(i) - 1.6) + '" width="3.2" y="' + Math.min(y(k.o), y(k.c)) + '" height="' + Math.max(1, Math.abs(y(k.o) - y(k.c))) + '"/>';
  }).join("");
  out += line(d.level, "#6ea8ff", "6 4") + line(d.stops, "#f0ab3c", "");
  out += d.marks.map((m) => '<circle r="6" stroke="#fff" fill="' + (m.side === "buy" ? "#35c49b" : "#f26b6b") + '" cx="' + x(m.i) + '" cy="' + y(m.price) + '"/>').join("");
  const py = y(d.price);
  out += '<line stroke="#eceae5" stroke-dasharray="2 4" x1="8" x2="' + (W - 82) + '" y1="' + py + '" y2="' + py + '"/><text fill="#eceae5" font-size="13" x="' + (W - 78) + '" y="' + (py + 4) + '">' + fmt(d.price) + "</text>";
  for (let i = 0; i < n; i += 36) out += '<text fill="#9a9da4" font-size="12" x="' + x(i) + '" y="' + (H - 8) + '">' + new Date(d.candles[i].t * 1000).toLocaleDateString("th-TH", { day: "numeric", month: "short" }) + "</text>";
  $("chart").innerHTML = out;
}

async function load() {
  const s = $("coin").value;
  if (busy) return;
  busy = true;
  const d = await fetch("/data?s=" + encodeURIComponent(s)).then((r) => r.json()).catch(() => ({ error: "ติดต่อตัวบอทไม่ได้" }));
  busy = false;
  if (s !== $("coin").value) return load();
  if (d.error) { $("age").textContent = d.error; return; }
  data = d;
  $("price").textContent = "$" + fmt(d.price);
  draw(d);
  const all = d.checks.every((c) => c.ok);
  $("verdict").textContent = all ? "ผ่านครบทุกด่าน บอทจะซื้อ" : "บอทไม่ซื้อ: ผ่าน " + d.checks.filter((c) => c.ok).length + " จาก " + d.checks.length + " ด่าน";
  $("verdict").className = all ? "ok" : "no";
  $("checks").innerHTML = d.checks.map((c) => '<li><span class="' + (c.ok ? "ok" : "no") + '">' + (c.ok ? "✓ " : "✗ ") + c.name + "</span><span>" + c.value + "</span></li>").join("");
  $("info").textContent = d.info + " (RSI แสดงให้ดูเฉยๆ ไม่ได้ใช้ตัดสิน)";
}
$("coin").onchange = () => { $("chart").innerHTML = ""; $("checks").innerHTML = ""; $("verdict").textContent = ""; $("price").textContent = "…"; load(); };
setInterval(() => data && ($("age").textContent = "ราคาเมื่อ " + Math.round((Date.now() - data.at) / 1000) + " วินาทีก่อน"), 1000);
setInterval(load, 30000);
load();
</script></body></html>`;
