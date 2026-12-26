// The room and its cats keep their own colours in both themes. Movement stops with reduced motion.
export const officeCss = `
.room{position:relative;overflow:hidden;isolation:isolate;container-type:inline-size;border:1px solid var(--color-line);border-radius:12px;background:radial-gradient(circle at 50% 42%,#33467c,#1a2342 72%);color:#fff}
.room .world{position:relative;width:max(100%,50rem);aspect-ratio:1000/670;container-type:inline-size;transition:transform 1.1s cubic-bezier(.45,.05,.3,1)}
.room .layer{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.room .spot{position:absolute;left:0;bottom:0;transition:transform .95s cubic-bezier(.45,.05,.3,1)}
.room .cat-spot{width:9.2cqw}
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
@container (max-width:44rem){.room .small-clock{display:block;position:absolute;right:.6rem;top:.6rem;z-index:2;padding:.35rem .7rem;border-radius:8px;background:#10222ee6;color:#63d9a4;font-size:.75rem;font-variant-numeric:tabular-nums}.room .small-clock b{font-size:1rem;font-weight:500}.room .small-clock.is-near{color:#ffb35c}.room .sign{top:3.4rem}}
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
