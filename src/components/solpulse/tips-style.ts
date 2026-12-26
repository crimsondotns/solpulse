export const tipsCss = `
.tip-box{position:fixed;left:0;top:0;z-index:100;width:max-content;max-width:min(20rem,calc(100vw - 16px));padding:9px;pointer-events:none;filter:drop-shadow(0 6px 16px rgb(0 0 0/.28))}
.tip-box.can-copy{pointer-events:auto;cursor:pointer}
.tip{position:relative;display:flex;align-items:center;gap:.5rem;width:fit-content;font-size:.8125rem;line-height:1.25rem;font-weight:400;text-align:left;font-variant-numeric:tabular-nums;animation:tip-in .16s cubic-bezier(.2,.9,.3,1.2) both}
.tip-box .tip{transform-origin:var(--tip-x,50%) 100%}.tip-box[data-side=below] .tip{transform-origin:var(--tip-x,50%) 0}.tip-box[data-side=right] .tip{transform-origin:0 50%}
.tip-icon{width:.875rem;height:.875rem;flex:none}.tip.is-done .tip-icon{animation:tip-tick .3s cubic-bezier(.2,1.8,.4,1)}
.tip-text{overflow-wrap:anywhere}.tip-label{color:var(--color-mute);font-size:.75rem;line-height:1rem}

.tip-glass{padding:.4rem .75rem;border-radius:14px;background:color-mix(in srgb,var(--dialog) 58%,transparent);backdrop-filter:blur(18px) saturate(1.8);color:var(--color-ink);box-shadow:inset 0 1px 0 rgb(255 255 255/.28),inset 0 0 0 1px color-mix(in srgb,var(--color-ink) 14%,transparent);animation-name:tip-melt;animation-duration:.26s}
.tip-box:has(.tip-glass){filter:none}.tip-glass.has-copy{padding-right:.4rem}
.tip-glass .tip-copy{display:grid;place-items:center;width:1.65rem;height:1.65rem;border-radius:9px;background:color-mix(in srgb,var(--color-ink) 12%,transparent);transition:background .2s}.tip-glass.is-done .tip-copy{background:var(--color-up);color:#0b1f15}

.tip-ticket{gap:0;color:#3a2a14;font-weight:500}
.tip-ticket .tip-main,.tip-ticket .tip-stub{display:flex;flex-direction:column;justify-content:center;min-height:2.1rem;background:#ffe2a3;padding:.35rem .8rem}
.tip-ticket .tip-main{border-radius:7px;background:radial-gradient(circle at 0 50%,transparent 5px,#ffe2a3 5.5px)}.tip-ticket.has-copy .tip-main{border-radius:7px 0 0 7px}
.tip-ticket .tip-label{color:#8a6a35;font-weight:400}.tip-ticket .tip-stub{border-left:2px dashed #b98f45;border-radius:0 7px 7px 0;background:radial-gradient(circle at 100% 50%,transparent 5px,#ffc85c 5.5px);padding-right:1rem;align-self:stretch;transform-origin:0 100%;transition:transform .35s cubic-bezier(.3,1.5,.5,1)}
.tip-ticket.is-done .tip-stub{transform:translate(7px,3px) rotate(11deg);border-left-color:transparent;color:#146c43}

.tip-cat{margin-top:1.9rem;padding:.45rem .8rem;border:2px solid #f4a259;border-radius:11px;background:var(--dialog);color:var(--color-ink);font-weight:500}
.tip-cat .tip-face{position:absolute;left:50%;bottom:calc(100% - 3px);width:3.6rem;translate:-50% 0;z-index:-1;animation:tip-peek .36s .08s cubic-bezier(.2,1.5,.4,1) both}
.tip-cat:before,.tip-cat:after{content:"";position:absolute;top:-7px;left:calc(50% - 26px);width:13px;height:11px;border-radius:7px;background:#ffe3c2;border:1.5px solid #f4a259}.tip-cat:after{left:calc(50% + 13px)}
.tip-cat .tip-eyes{transform-origin:0 -10px;animation:tip-blink 3.4s infinite}.tip-cat.is-done{color:var(--color-up)}

.tip-picker{border:1px solid var(--color-line);border-radius:12px;padding:12px 14px 14px;font-size:14px;line-height:20px}.tip-picker legend{float:left;margin-bottom:10px}
.tip-picker>div{clear:both;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.tip-picker label{display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 6px 10px;border:1px solid var(--color-line);border-radius:10px;color:var(--color-mute);cursor:pointer}
.tip-picker label:hover{background:var(--color-wash)}.tip-picker label:has(:checked){border-color:var(--color-ink);color:var(--color-ink);font-weight:500}.tip-picker label:has(:focus-visible){outline:2px solid var(--color-link);outline-offset:2px}
.tip-sample{display:grid;place-items:center;height:5.25rem;isolation:isolate;white-space:nowrap}
@media (max-width:40rem){.tip-picker>div{grid-template-columns:minmax(0,1fr)}.tip-picker label{flex-direction:row-reverse;justify-content:space-between;padding:0 14px}.tip-sample{height:4.75rem}}
@keyframes tip-in{from{opacity:0;transform:scale(.92) translateY(3px)}}
@keyframes tip-melt{from{opacity:0;transform:scale(.9);filter:blur(6px)}}
@keyframes tip-peek{from{transform:translateY(80%)}}
@keyframes tip-tick{from{transform:scale(.2) rotate(-30deg)}}
@keyframes tip-blink{0%,93%,100%{transform:none}96%{transform:scaleY(.1)}}
@media (prefers-reduced-motion:reduce){.tip,.tip *{animation:none!important;transition:none!important}}
`;
