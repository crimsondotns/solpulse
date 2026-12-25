// The office view: one chart on the wall and four cats, one per real job of signals-main.ts. A cat works
// only when its job actually ran in the last half minute; otherwise it naps.
export const OFFICE_PAGE = `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ออฟฟิศแมวล่าเหรียญ</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mitr:wght@400;600&family=IBM+Plex+Sans+Thai:wght@400;600&display=swap">
<style>
:root{--night:#1b2342;--wall:#33416f;--paper:#fff4dc;--ink:#2a2340;--screen:#10222e;--wood:#8a5a44;--sun:#ffc857;--dim:#aeb9de}
*{box-sizing:border-box}
body{margin:0;background:var(--wall);color:var(--paper);font:14px/1.5 "IBM Plex Sans Thai",system-ui,sans-serif;height:100vh;min-height:560px;display:flex;flex-direction:column}
header{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;padding:12px 18px}
h1{font:600 21px/1.3 Mitr,"IBM Plex Sans Thai",sans-serif;margin:0}
#state{color:var(--dim);margin:0;flex:1}
a{color:var(--sun)}
.wall{flex:1;min-height:0;display:grid;grid-template-columns:1fr 230px;gap:16px;padding:0 18px 12px}
.screen{min-width:0;min-height:0;display:flex;flex-direction:column;background:var(--screen);border:8px solid var(--wood);border-radius:16px;padding:8px 10px}
.screen h2{font:400 17px Mitr,"IBM Plex Sans Thai",sans-serif;margin:0 0 2px}
#checks{display:flex;flex-wrap:wrap;gap:4px 18px}#checks .ok{color:#63d9a4}#checks .no{color:#ff9d91}
[hidden]{display:none!important}
#chart{flex:1;min-height:0;width:100%;display:block}
text{font-family:Mitr,"IBM Plex Sans Thai",sans-serif}
aside{display:flex;flex-direction:column;gap:12px;min-height:0}
.board{background:var(--paper);color:var(--ink);border-radius:12px;padding:10px 14px}
.board h3{font:600 14px Mitr,"IBM Plex Sans Thai",sans-serif;margin:0 0 2px}
#score{font:600 34px/1.2 Mitr,sans-serif}
#near{overflow:auto;min-height:0}
#near p{display:flex;justify-content:space-between;margin:0;border-top:1px solid #e3d5b5;padding:4px 0}
#clock{color:var(--sun);font-family:Mitr,"IBM Plex Sans Thai",sans-serif}
.floor{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#c98f5f;border-top:8px solid #26315a;padding:8px 18px 6px;color:var(--ink);text-align:center}
.staff{min-width:0}
.say{display:block;background:var(--paper);border-radius:12px;padding:3px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.staff svg{display:block;height:128px;width:100%}
.name{font-family:Mitr,"IBM Plex Sans Thai",sans-serif}
.zz{opacity:0}.idle .zz{opacity:1;animation:float 2.4s ease-in-out infinite}
.idle .eyes-open{display:none}.busy .eyes-shut{display:none}
.busy .paw{animation:type .32s steps(2) infinite}.busy .paw.r{animation-delay:.16s}
.busy .glow{animation:flicker 1.3s steps(3) infinite}
.tail{transform-origin:40px 40px;animation:sway 3.2s ease-in-out infinite}
.idle .head{animation:breathe 3s ease-in-out infinite}
@keyframes type{50%{transform:translateY(-9px)}}
@keyframes flicker{50%{opacity:.55}}
@keyframes sway{50%{transform:rotate(14deg)}}
@keyframes breathe{50%{transform:translateY(4px)}}
@keyframes float{50%{transform:translateY(-10px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
@media (max-width:760px){body{height:auto}.wall{grid-template-columns:1fr}.screen{height:340px}.floor{grid-template-columns:repeat(2,1fr)}}
</style></head><body>
<header>
  <h1>ออฟฟิศแมวล่าเหรียญ</h1>
  <p id="state">กำลังโหลด…</p>
  <a href="/">สนามสัญญาณ</a>
</header>
<div class="wall">
  <section class="screen"><h2 id="screen-title">จอกราฟ</h2><div id="checks"></div><svg id="chart" role="img" aria-label="กราฟแท่ง 4 ชั่วโมงพร้อมเส้นเบรกและฐาน"></svg></section>
  <aside>
    <div class="board"><h3>สัญญาณ A จบแล้ว</h3><span id="score">0</span> จาก 100<div id="open-count"></div></div>
    <div class="board" id="near"><h3>ใกล้เงื่อนไขที่สุด</h3><div id="near-list">รอข้อมูล</div></div>
    <div id="clock"></div>
  </aside>
</div>
<div class="floor" id="cats"></div>
<script>
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

const STAFF = [
  { key: "scout", name: "ส้ม หน่วยหาเหรียญ", x: 140, fur: "#f4a259", belly: "#ffe3c2", idle: "พักก่อน เดี๋ยวดูเหรียญฮิตใหม่",
    hat: '<path d="M-34-42q34-34 68 0z" fill="#3f7d6a"/><rect x="-6" y="-46" width="52" height="8" rx="4" transform="translate(4 2)" fill="#2f5f50"/>' },
  { key: "analyst", name: "หมอก นักอ่านกราฟ", x: 440, fur: "#9aa5c4", belly: "#e4e8f5", idle: "อ่านครบแล้ว รอแท่งใหม่",
    hat: '<g fill="none" stroke="#2a2340" stroke-width="4"><circle cx="-16" cy="-6" r="13"/><circle cx="16" cy="-6" r="13"/><path d="M-3-8q3-4 6 0"/></g>' },
  { key: "clerk", name: "โมจิ เสมียนราคา", x: 760, fur: "#f7ead7", belly: "#fffaf0", idle: "ยังไม่มีไม้ให้ถามราคา",
    hat: '<path d="M-40-30h80l-10-12h-60z" fill="#3f9c78"/><circle cx="24" cy="-40" r="11" fill="#d9885a"/>' },
  { key: "judge", name: "ถ่าน กรรมการ", x: 1060, fur: "#4a4460", belly: "#c9c3dc", idle: "",
    hat: '<path d="M-14 36l14 8 14-8v18l-14-8-14 8z" fill="#ff7b6b"/>' },
];

function cat(s) {
  return '<div class="staff idle" id="cat-' + s.key + '"><span class="say"></span><svg viewBox="-115 -78 230 186" aria-hidden="true">' +
    '<path class="tail" d="M40 62q56-4 40-58" fill="none" stroke="' + s.fur + '" stroke-width="17" stroke-linecap="round"/>' +
    '<ellipse cy="54" rx="50" ry="46" fill="' + s.fur + '"/><ellipse cy="62" rx="28" ry="30" fill="' + s.belly + '"/>' +
    '<g class="head"><path d="M-46-14l-4-48 34 22zM46-14l4-48-34 22z" fill="' + s.fur + '"/><path d="M-41-28l-3-22 16 11zM41-28l3-22-16 11z" fill="#f2a0a8"/>' +
    '<ellipse cy="-6" rx="52" ry="42" fill="' + s.fur + '"/><ellipse cy="10" rx="24" ry="17" fill="' + s.belly + '"/>' +
    '<g class="eyes-open"><ellipse cx="-16" cy="-6" rx="6" ry="8" fill="#1b1430"/><ellipse cx="16" cy="-6" rx="6" ry="8" fill="#1b1430"/><circle cx="-14" cy="-9" r="2.4" fill="#fff"/><circle cx="18" cy="-9" r="2.4" fill="#fff"/></g>' +
    '<g class="eyes-shut" fill="none" stroke="#1b1430" stroke-width="3.5" stroke-linecap="round"><path d="M-23-6q7 6 14 0M9-6q7 6 14 0"/></g>' +
    '<path d="M-4 5h8l-4 5z" fill="#d9637a"/><path d="M0 10q-5 8-11 3M0 10q5 8 11 3" fill="none" stroke="#1b1430" stroke-width="2.4" stroke-linecap="round"/>' +
    '<circle cx="-32" cy="8" r="7" fill="#f2a0a8" opacity=".6"/><circle cx="32" cy="8" r="7" fill="#f2a0a8" opacity=".6"/>' + s.hat + "</g>" +
    '<g class="zz" fill="#fff4dc" font-size="22"><text x="52" y="-40">z</text><text x="68" y="-60" font-size="28">z</text></g>' +
    '<rect x="-112" y="80" width="224" height="22" rx="7" fill="#8a5a44"/><rect x="-100" y="102" width="14" height="56" fill="#6e4534"/><rect x="86" y="102" width="14" height="56" fill="#6e4534"/>' +
    '<rect x="-44" y="68" width="88" height="13" rx="4" fill="#26315a"/>' +
    '<ellipse class="paw l" cx="-26" cy="72" rx="15" ry="11" fill="' + s.belly + '"/><ellipse class="paw r" cx="26" cy="72" rx="15" ry="11" fill="' + s.belly + '"/>' +
    '<g transform="translate(58 44)"><rect width="52" height="34" rx="4" fill="#26315a"/><rect class="glow" x="4" y="4" width="44" height="26" rx="2" fill="#63d9a4"/><rect x="22" y="34" width="8" height="4" fill="#26315a"/></g>' + '</svg><span class="name">' + s.name + "</span></div>";
}
$("cats").innerHTML = STAFF.map(cat).join("");

let latest = null; // the chart the analyst read last

function drawChart(chart) {
  if (!chart || !chart.candles.length) return;
  const k = chart.candles, base = k.slice(0, 54);
  const line = (k.reduce((t, c) => t + c.c, 0) / k.length) * 1.122;
  const top = Math.max(...base.map((c) => c.h)), bottom = Math.min(...base.map((c) => c.l));
  const now = k[k.length - 1].c;
  const range = top / bottom, need = line / now;
  const price = (v) => "$" + v.toPrecision(4);
  const check = (ok, text) => '<span class="' + (ok ? "ok" : "no") + '">' + (ok ? "✓ " : "✗ ") + text + "</span>";
  $("checks").innerHTML = "สัญญาณ A ต้องครบสองข้อ:" +
    check(range < 1.24, "ฐานแคบ: แกว่ง " + Math.round((range - 1) * 100) + "% (ต้องต่ำกว่า 24%)") +
    check(now > line, now > line ? "ทะลุเส้นเบรกแล้ว" : "ทะลุเส้นเบรก: ต้องขึ้นอีก " + ((need - 1) * 100).toFixed(1) + "%") +
    "<span>เส้นเบรก " + price(line) + " · ยอดฐาน " + price(top) + " · ก้นฐาน " + price(bottom) + "</span>";
  const el = $("chart"), W = el.clientWidth, H = el.clientHeight;
  if (!W || !H) return;
  const hi = Math.max(line, ...k.map((c) => c.h)), lo = Math.min(...k.map((c) => c.l));
  const y = (v) => H - 14 - ((v - lo) / (hi - lo || 1)) * (H - 30);
  const plot = W - 118, step = plot / 61;
  el.setAttribute("viewBox", "0 0 " + W + " " + H);
  let out = '<rect x="0" y="' + y(top) + '" width="' + base.length * step + '" height="' + (y(bottom) - y(top)) + '" fill="#aeb9de" opacity=".1"/>';
  k.forEach((c, i) => {
    const x = i * step + step / 2, color = c.c >= c.o ? "#63d9a4" : "#ff7b6b";
    out += '<path d="M' + x + " " + y(c.h) + "V" + y(c.l) + '" stroke="' + color + '" stroke-width="1.5"/>' +
      '<rect x="' + (x - step * 0.34) + '" y="' + y(Math.max(c.o, c.c)) + '" width="' + step * 0.68 + '" height="' + Math.max(1.5, Math.abs(y(c.o) - y(c.c))) + '" fill="' + color + '"/>';
  });
  const levels = [[line, "เบรก", "#ffc857"], [top, "ยอดฐาน", "#aeb9de"], [bottom, "ก้นฐาน", "#aeb9de"], [now, "ปิดล่าสุด", "#fff4dc"]];
  // Labels are pushed apart so close lines stay readable.
  let last = -20;
  for (const [value, name, color] of levels.sort((a, b) => b[0] - a[0])) {
    const at = Math.min(H - 4, Math.max(y(value), last + 30));
    last = at;
    out += '<path d="M0 ' + y(value) + "H" + plot + '" stroke="' + color + '" stroke-width="1.5" stroke-dasharray="' + (name === "ปิดล่าสุด" ? "2 4" : "7 6") + '"/>' +
      '<text x="' + (plot + 8) + '" y="' + at + '" fill="' + color + '" font-size="12">' + name + '<tspan x="' + (plot + 8) + '" dy="13">$' + value.toPrecision(4) + "</tspan></text>";
  }
  el.innerHTML = out;
  $("screen-title").textContent = chart.symbol + " แท่ง 4 ชั่วโมง (พื้นจาง = ฐาน)";
}

addEventListener("resize", () => drawChart(latest));

function listNearest(readings) {
  const distance = (r) => Math.max(0, Math.log(1.122 / r.above)) + Math.max(0, Math.log(r.range / 1.24));
  const near = readings.filter((r) => r.eligible).sort((a, b) => distance(a) - distance(b)).slice(0, 5);
  $("near-list").innerHTML = near.map((r) => '<p><span>' + esc(r.symbol) + "</span><span>" +
    (distance(r) === 0 ? "เข้าเงื่อนไข" : "ห่าง " + Math.round((Math.exp(distance(r)) - 1) * 100) + "%") + "</span></p>").join("") || "รอข้อมูล";
}

async function load() {
  const d = await fetch("/office-data").then((r) => r.json()).catch(() => null);
  if (!d) {
    $("state").textContent = "ติดต่อบอทไม่ได้ ตรวจว่า pnpm signals ยังรันอยู่";
    for (const s of STAFF) $("cat-" + s.key).setAttribute("class", "staff idle");
    return;
  }
  for (const s of STAFF) {
    let busy, text;
    if (s.key === "judge") {
      busy = d.open > 0;
      text = d.open > 0 ? "เฝ้าอยู่ " + d.open + " ไม้" : d.closed ? "จบแล้ว " + d.closed + " ไม้" : "ยังไม่มีไม้ให้ตัดสิน";
    } else {
      const task = d[s.key];
      busy = task !== null && d.now - task.at < 30;
      text = busy ? task.text : s.idle;
      if (!busy && s.key === "analyst" && d.scanned < d.coins) text = "รอคิวแหล่งข้อมูลฟรี";
    }
    $("cat-" + s.key).setAttribute("class", busy ? "staff busy" : "staff idle");
    $("cat-" + s.key).querySelector(".say").textContent = text;
  }
  const left = Math.max(0, d.nextBar - d.now);
  $("clock").textContent = "ปิดแท่งถัดไปใน " + Math.floor(left / 3600) + " ชม. " + Math.floor((left % 3600) / 60) + " นาที";
  $("state").textContent = "เฝ้า " + d.coins + " เหรียญ ตรวจแท่งล่าสุดแล้ว " + d.scanned + " เหรียญ";
  $("score").textContent = d.closed;
  $("open-count").textContent = "กำลังวิ่ง " + d.open + " ไม้";
  latest = d.chart;
  drawChart(latest);
  listNearest(d.readings);
}
load();
setInterval(load, 2000);
</script></body></html>`;
