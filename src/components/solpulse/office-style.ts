// The room and its cats keep their own colours in both themes. Movement stops with reduced motion.
export const officeCss = `
.office{height:100%;container:office/size}
.office-floor{position:relative;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);height:100%;overflow:hidden;background:#1a2342}
.room{position:relative;display:grid;place-items:center;overflow:hidden;isolation:isolate;container-type:size;background:radial-gradient(circle at 50% 42%,#33467c,#1a2342 72%);color:#fff}
/* The whole room, as large as the page allows. A tall page is filled instead, and follows the cats. */
.room .world{position:relative;width:min(100cqw,calc(100cqh*1000/670));aspect-ratio:1000/670;container-type:inline-size;transition:transform 1.1s cubic-bezier(.45,.05,.3,1)}
@container office (aspect-ratio>1/1){.room .world{transform:none!important}}
@container office (aspect-ratio<=1/1){.room{place-items:start}.room .world{width:max(100cqw,calc(100cqh*1000/670))}}
.room .hits{position:absolute;inset:0;z-index:40;width:100%;height:100%;pointer-events:none}
.room .hits path{fill:transparent;stroke:#ffe28a;stroke-width:0;stroke-linejoin:round;pointer-events:auto;cursor:pointer;outline:none}
.room .hits path:hover,.room .hits path:focus-visible{fill:#ffe28a29;stroke-width:3}
.room .talk{position:absolute;z-index:310;display:grid;width:max-content;max-width:min(15rem,calc(100% - 1rem));padding:.5rem .75rem;border-radius:12px;translate:-50% calc(-100% - 6px);background:var(--dialog);color:var(--color-ink);box-shadow:0 6px 20px #0007;font-size:.875rem;line-height:1.25rem;pointer-events:none;animation:office-pop .25s cubic-bezier(.2,1.5,.4,1)}
.room .talk b{font-weight:500}
.office-card,.office-toggle{border-radius:16px;background:color-mix(in srgb,var(--dialog) 84%,transparent);color:var(--color-ink);backdrop-filter:blur(16px);box-shadow:0 6px 22px #0004}
.office-card{padding:12px 14px;font-size:13px;line-height:18px;text-align:left}
.office-card h2,.office-card p{color:var(--color-mute)}
.office-card strong{font-size:26px;line-height:32px;font-weight:500;color:var(--color-ink);font-variant-numeric:tabular-nums}
.office-card b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;color:var(--color-ink)}
.at-top-left{position:absolute;left:16px;top:16px;width:min(18rem,27cqw)}
.office-coin{display:flex;align-items:center;gap:10px;font-size:16px}
.office-coin strong{margin-left:auto;font-size:22px;line-height:28px}
.office-coin+.office-state{margin-top:6px}
.office-corner{position:absolute;right:16px;top:16px;display:flex;align-items:flex-start;gap:8px}
.office-toggle{display:grid;place-items:center;flex:none;width:44px;height:44px}
.office-toggle:hover,button.office-card:hover{background:var(--dialog)}
.at-bottom-left{position:absolute;left:16px;bottom:16px}
.at-bottom-left ul{display:flex;margin:4px 0 0 -6px}
.at-bottom-left button{display:grid;justify-items:center;width:54px;padding:6px 2px;border-radius:12px;font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;color:var(--color-mute)}
.at-bottom-left button b{max-width:100%;margin-top:5px}
.at-bottom-left button:hover:not(:disabled){background:var(--color-wash)}
.at-bottom-left button[aria-pressed=true]{background:color-mix(in srgb,var(--color-ink) 14%,transparent)}
.at-bottom-right{position:absolute;right:16px;bottom:16px;display:flex;width:clamp(17rem,30cqw,28rem);height:clamp(9rem,28cqh,17rem)}
.office-chart{display:block;flex:1;width:100%;min-width:0;min-height:0}
.glass.office-dialog{position:relative;display:flex;flex-direction:column;gap:12px;width:min(100%,40rem);max-height:calc(100dvh - 32px);padding:22px;overflow-y:auto;font-size:14px;line-height:21px}
.office-dialog>:nth-child(2){padding-right:48px}
.office-dialog .office-chart{flex:none;height:min(42dvh,21rem)}
.glass .office-close{position:absolute;right:16px;top:16px;display:grid;place-items:center;width:36px;height:36px;border-radius:50%}
/* Held upright: the coin on top, its chart below the room. */
@container office (aspect-ratio<=1/1){
.has-cards .office-floor{grid-template-rows:minmax(0,1fr) 25cqh}
.at-top-left{left:12px;top:12px;right:68px;width:auto}.office-corner{right:12px;top:12px}
.at-top-right,.at-bottom-left{display:none}
.at-bottom-right{left:12px;right:12px;bottom:12px;width:auto;height:30cqh}
.is-fine{display:none}
.has-cards .room .small-clock{right:12px;top:76px}
}
/* A phone on its side: only the coin fits. The wall still opens its chart. */
@container office (aspect-ratio>1/1) and (height<30rem){
.at-top-right,.at-bottom-left,.at-bottom-right,.is-fine{display:none}
.at-top-left{left:8px;top:8px;width:auto;max-width:45cqw}.office-coin{gap:8px}.office-corner{right:8px;top:8px}
}
.room .layer{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.room .spot{position:absolute;left:0;bottom:0;transition:transform .95s cubic-bezier(.45,.05,.3,1)}
.room .cat-spot{display:block;width:9.2cqw}
.room .coin{display:flex;flex-direction:column;align-items:center;transition:none}
.room .coin>span{animation:office-drop .8s cubic-bezier(.3,0,.5,1) both}.room .coin.is-poked>span{animation:office-drop .8s cubic-bezier(.3,0,.5,1) both,office-poke .36s .8s ease-in-out infinite}
.room .speech{transition:none}
.room .speech span{position:relative;display:flex;gap:.35rem;width:max-content;max-width:15rem;padding:.45rem .7rem;border-radius:10px;background:var(--dialog);color:var(--color-ink);box-shadow:0 6px 20px #0007;font-size:.8125rem;line-height:1.25rem;transform-origin:50% 100%;animation:office-pop .28s cubic-bezier(.2,1.5,.4,1)}
.room .speech span:after{content:"";position:absolute;left:50%;top:100%;translate:-50% -1px;border:7px solid transparent;border-top-color:var(--dialog);border-bottom:0}
.room .sign{position:absolute;left:50%;top:1rem;z-index:2;translate:-50% 0;padding:.6rem 1.1rem;border-radius:10px;background:#10222e;color:#63d9a4;font-weight:500;white-space:nowrap;box-shadow:0 8px 30px #0008;visibility:hidden}.room .sign.has-news{visibility:visible}
.room .small-clock{display:none}
.office .zz{opacity:0}.office .idle .zz{opacity:1;animation:office-float 2.4s ease-in-out infinite}
.office .idle .eyes-open,.office .busy .eyes-shut{display:none}
.office .busy .eyes-open{transform-origin:0 -6px;animation:office-blink 4.6s infinite}
.office .tail{transform-origin:40px 62px;animation:office-sway 3.2s ease-in-out infinite}
.office .idle .head{animation:office-breathe 3s ease-in-out infinite}
.office .at-desk.busy .paw{animation:office-type .32s steps(2) infinite}.office .paw.r{animation-delay:.16s!important}
.office .at-desk.busy .head{animation:office-look 5s ease-in-out infinite}
.office .is-moving .cat{animation:office-leap .95s ease-in-out}.office .is-moving .foot{animation:office-type .2s steps(2) infinite}.office .foot.r{animation-delay:.1s!important}
.office .speaks .cat{animation:office-hop .5s ease-in-out infinite}
.office .is-party .busy .cat{animation:office-jump .55s ease-in-out infinite}
.room .led{animation:office-flicker 1.8s ease-in-out infinite}.room .lid{animation:office-flicker 2.4s ease-in-out infinite}
.room .beam{opacity:.16}.room.is-night .beam{opacity:.26}.room .plinth{animation:office-flicker 1s ease-in-out infinite}
.room .clouds{animation:office-drift 26s ease-in-out infinite alternate}
.room .leaves path{transform-box:fill-box}.room .toy{transform-box:fill-box;transform-origin:50% 0;animation:office-swing 2.2s ease-in-out infinite}
.room .scale{transform-box:fill-box;transform-origin:50% 0;animation:office-swing 3.4s ease-in-out infinite}
.room .glows{mix-blend-mode:screen}.room.is-on .robot{animation:office-robot 16s ease-in-out infinite}
.room .steam-up{animation:office-steam 2.6s ease-in-out infinite}.room .bubble-up{animation:office-bubble 2.8s ease-in infinite}
.room .rain{position:absolute;inset:0;z-index:3;pointer-events:none}
.room .rain span{position:absolute;top:-1.5rem;width:1rem;height:1rem;border-radius:50%;background:#ffd34d;border:2px solid #c98a1b;animation:office-rain 2s linear infinite}
@container (max-width:44rem){.room .small-clock{display:block;position:absolute;right:4.1rem;top:.9rem;z-index:2;padding:.35rem .7rem;border-radius:8px;background:#10222ee6;color:#63d9a4;font-size:.75rem;font-variant-numeric:tabular-nums}.room .small-clock b{font-size:1rem;font-weight:500}.room .small-clock.is-near{color:#ffb35c}.room .sign{top:3.4rem}}
@keyframes office-type{50%{transform:translateY(-9px)}}
@keyframes office-blink{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}
@keyframes office-look{0%,40%,100%{transform:none}50%,90%{transform:rotate(-5deg) translateX(-3px)}}
@keyframes office-flicker{50%{opacity:.4}}
@keyframes office-sway{50%{transform:rotate(14deg)}}
@keyframes office-breathe{50%{transform:translateY(4px)}}
@keyframes office-float{50%{transform:translateY(-10px)}}
@keyframes office-leap{0%,100%{transform:none}20%{transform:scale(1.08,.9)}50%{transform:translateY(-38%) rotate(6deg)}85%{transform:scale(1.08,.9)}}
@keyframes office-hop{50%{transform:translateY(-6px)}}
@keyframes office-jump{50%{transform:translateY(-26px) rotate(5deg)}}
@keyframes office-drift{from{transform:translateX(-16px)}to{transform:translateX(34px)}}
@keyframes office-swing{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes office-steam{0%{opacity:0;transform:translateY(5px)}40%{opacity:.8}100%{opacity:0;transform:translateY(-8px)}}
@keyframes office-bubble{0%{opacity:0}20%{opacity:.9}100%{opacity:0;transform:translateY(-30px)}}
@keyframes office-pop{from{transform:scale(.4);opacity:0}}
@keyframes office-robot{0%,100%{transform:none}20%{transform:translate(70px,-35px)}25%{transform:translate(70px,-35px)}50%{transform:translate(0,-6px)}72%{transform:translate(-62px,-20px)}80%{transform:translate(-62px,-20px)}}
@keyframes office-drop{0%{transform:translateY(-10rem) scale(.5);opacity:0}65%{transform:none;opacity:1}80%{transform:translateY(-14px)}100%{transform:none}}
@keyframes office-poke{25%{transform:rotate(-8deg) scale(1.05,.95)}75%{transform:rotate(8deg) scale(.95,1.05)}}
@keyframes office-rain{to{transform:translateY(48rem) rotateY(720deg)}}
@media (prefers-reduced-motion:reduce){.office *{animation:none!important;transition:none!important}.room .rain{display:none}}
`;
