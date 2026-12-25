// Dashboard for signals-main.ts. Each signal is a lane: a runner between the stop and the target.
export const SIGNALS_PAGE = `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>สนามสัญญาณ</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;700&family=IBM+Plex+Sans+Thai:wght@400;600&display=swap">
<style>
:root{--sea:#0d2b33;--deck:#133943;--rail:#2a5763;--ink:#eaf4f1;--dim:#93b4bb;--amber:#ffb547;--rose:#ee7fb0;--slate:#8fb3c9;--win:#5fdc9c;--loss:#ff7262}
*{box-sizing:border-box}body{margin:0;background:var(--sea);color:var(--ink);font:15px/1.6 "IBM Plex Sans Thai",system-ui,sans-serif}
main{max-width:1040px;margin:0 auto;padding:28px 18px 70px}
h1{font:700 clamp(30px,6vw,52px)/1.15 "Chakra Petch","IBM Plex Sans Thai",sans-serif;margin:0}
h2{font:700 19px "Chakra Petch","IBM Plex Sans Thai",sans-serif;margin:38px 0 10px}
.sub,.note{color:var(--dim)}.note{font-size:13px}
#slots{display:grid;grid-template-columns:repeat(50,1fr);gap:3px;margin:20px 0 6px}
#slots i{height:22px;background:var(--deck);border-radius:2px}#slots i.on{background:var(--amber)}#slots i.mark{box-shadow:0 0 0 1px var(--ink) inset}
.teams{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:var(--rail);margin-top:22px;border-block:1px solid var(--rail)}
.team{background:var(--sea);padding:14px 14px 14px 0}.team+.team{padding-left:14px}
.team b{display:block;font:700 34px "Chakra Petch",sans-serif}.team h3{margin:0;font-size:14px;color:var(--c)}
.lane{display:grid;grid-template-columns:150px 1fr 74px;gap:14px;align-items:center;padding:7px 0;border-bottom:1px solid var(--deck)}
.lane strong{color:var(--c);font-family:"Chakra Petch",sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lane small{display:block;color:var(--dim);font:13px "IBM Plex Sans Thai",sans-serif}
.track{position:relative;height:24px;background:linear-gradient(90deg,rgba(255,114,98,.28),transparent 24%,transparent 76%,rgba(95,220,156,.28));border-inline:3px solid;border-image:linear-gradient(90deg,var(--loss) 50%,var(--win) 50%) 1}
.zero{position:absolute;left:33.33%;top:0;bottom:0;border-left:1px dashed var(--dim)}
.run{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:var(--c);transition:left .8s ease}
.open .run{box-shadow:0 0 0 0 var(--c);animation:ping 2s infinite}
@keyframes ping{70%{box-shadow:0 0 0 9px transparent}100%{box-shadow:0 0 0 0 transparent}}
@media (prefers-reduced-motion:reduce){.run{animation:none!important;transition:none}}
.pct{text-align:right;font:700 17px "Chakra Petch",sans-serif}.up{color:var(--win)}.down{color:var(--loss)}
.empty{padding:22px 0;color:var(--dim);border-block:1px dashed var(--rail)}
@media (max-width:640px){#slots{grid-template-columns:repeat(25,1fr)}.teams{grid-template-columns:1fr}.team+.team{padding-left:0}.lane{grid-template-columns:96px 1fr 62px;gap:8px}}
</style></head><body><main>
<h1 id="title">สนามสัญญาณ</h1>
<p style="margin:0"><a href="/office" style="color:var(--amber)">เข้าไปดูในออฟฟิศ</a></p>
<p class="sub" id="state">กำลังโหลด…</p>
<div id="slots" role="img"></div>
<p class="note">หนึ่งช่องคือสัญญาณ A ที่จบแล้วหนึ่งครั้ง ครบ 30 (ขอบขาว) แค่ดูคร่าวๆ ครบ 100 จึงตัดสิน เงินจำลอง ไม้ละ $100 ราคาจาก Jupiter จริง</p>
<div class="teams" id="teams"></div>
<h2>กำลังวิ่ง</h2><div id="open"></div>
<h2>จบแล้ว (เก็บทุกไม้ รวมไม้แพ้)</h2><div id="done"></div>
<p class="note">ซ้ายสุดคือ -15% ขวาสุดคือ +30% เส้นประคือเสมอตัว ถือนานสุด 7 วัน สัญญาณ A ซื้อ<em>หลัง</em>ราคาเริ่มเบรกแล้ว ไม่ได้ทำนายก่อนพุ่ง</p>
<p class="note" id="health"></p>
</main><script>
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const GROUPS = {
  A: ["A: ฐานนิ่งแล้วเบรก", "var(--amber)", "ยังพิสูจน์ไม่ได้"],
  B: ["B: เด้งหลังร่วงหนัก", "var(--rose)", "คาดว่าแพ้ (ย้อนหลังได้ -3.1%)"],
  C: ["C: สุ่มซื้อ (ตัวเทียบ)", "var(--slate)", "A ต้องชนะตัวนี้"],
};
const STATUS = { open: "", win: "ถึงเป้า", loss: "ตัดขาดทุน", time: "ครบ 7 วัน", rug: "ขายไม่ได้", untradable: "ซื้อไม่ได้" };
const pct = (v) => (v === null ? "–" : (v > 0 ? "+" : "") + v.toFixed(1) + "%");
const when = (t) => new Date(t * 1000).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function lane(s) {
  const at = Math.max(0, Math.min(100, ((s.markPct + 15) / 45) * 100));
  return '<div class="lane ' + s.status + '" style="--c:' + GROUPS[s.grp][1] + '"><strong>' + s.grp + " · " + esc(s.symbol) + "<small>" + when(s.loggedAt) + " " + STATUS[s.status] + "</small></strong>" +
    '<div class="track"><span class="zero"></span><span class="run" style="left:' + at + '%"></span></div>' +
    '<span class="pct ' + (s.markPct > 0 ? "up" : "down") + '">' + (s.status === "untradable" ? "–" : pct(s.markPct)) + "</span></div>";
}

async function load() {
  const d = await fetch("/data").then((r) => r.json()).catch(() => null);
  if (!d) { $("state").textContent = "ติดต่อตัวจดไม่ได้ ตรวจว่า pnpm signals ยังรันอยู่"; return; }
  const v = d.verdict;
  $("state").textContent = {
    collecting: "กำลังเก็บผล: A จบแล้ว " + v.n + " จาก " + d.goals.verdict + " ครั้ง ยังตัดสินอะไรไม่ได้",
    early: "ดูคร่าวๆ ได้แล้ว (" + v.n + " ครั้ง) ขอบล่างของกำไรเฉลี่ย " + pct(v.lower) + " แต่ยังไม่ตัดสิน",
    passed: "ผ่าน: A ชนะการสุ่มซื้อใน " + v.n + " ครั้ง (ขอบล่าง " + pct(v.lower) + ")",
    failed: "ไม่ผ่าน: A ไม่ได้ดีกว่าการสุ่มซื้ออย่างเชื่อถือได้ (" + v.n + " ครั้ง)",
  }[v.state];
  $("slots").innerHTML = Array.from({ length: d.goals.verdict }, (_, i) => '<i class="' + (i < v.n ? "on" : "") + (i === d.goals.early - 1 ? " mark" : "") + '"></i>').join("");
  $("slots").setAttribute("aria-label", v.n + " จาก " + d.goals.verdict);
  $("teams").innerHTML = Object.entries(GROUPS).map(([g, [name, color, tag]]) => {
    const s = d.stats[g];
    return '<div class="team" style="--c:' + color + '"><h3>' + name + '</h3><b class="' + (s.mean > 0 ? "up" : s.mean < 0 ? "down" : "") + '">' + pct(s.mean) + "</b>" +
      "จบ " + s.closed + " (ถึงเป้า " + s.wins + ", แพ้ " + s.losses + ") วิ่งอยู่ " + s.open + (s.untradable ? ", ซื้อไม่ได้ " + s.untradable : "") +
      '<div class="note">' + tag + " · ไม่นับ 3 ไม้ดีสุด " + pct(s.meanWithoutBest3) + "</div></div>";
  }).join("");
  const open = d.signals.filter((s) => s.status === "open"), done = d.signals.filter((s) => s.status !== "open");
  $("open").innerHTML = open.map(lane).join("") || '<p class="empty">ยังไม่มีสัญญาณ ระบบกำลังเฝ้า ' + d.coins + " เหรียญ และตรวจใหม่ทุกครั้งที่ปิดแท่ง 4 ชั่วโมง สัญญาณ A อาจหลายวันจึงเจอสักครั้ง</p>";
  $("done").innerHTML = done.map(lane).join("") || '<p class="empty">ยังไม่มีไม้ที่จบ</p>';
  const last = d.scans[0];
  const missed = d.scans.slice(1).reduce((n, s) => n + s.total - s.done, 0);
  $("health").textContent = last ? "แท่ง " + when(last.bar) + " ตรวจแล้ว " + last.done + " จาก " + last.total + " เหรียญ · ตกหล่นใน " + (d.scans.length - 1) + " แท่งก่อนหน้า " + missed + " ครั้ง" : "ยังไม่ได้ตรวจรอบแรก";
}
load();
setInterval(load, 15000);
</script></body></html>`;
