// The cats' movement and their screens (green while working); the cat colours live with the drawing.
export const officeCss = `
.office .cat .glow{fill:#10222e}.office .busy .cat .glow{fill:#63d9a4;animation:office-flicker 1.3s steps(3) infinite}
.office .zz{opacity:0}.office .idle .zz{opacity:1;animation:office-float 2.4s ease-in-out infinite}
.office .idle .eyes-open,.office .busy .eyes-shut{display:none}
.office .busy .paw{animation:office-type .32s steps(2) infinite}.office .busy .paw.r{animation-delay:.16s}
.office .tail{transform-origin:40px 40px;animation:office-sway 3.2s ease-in-out infinite}
.office .idle .head{animation:office-breathe 3s ease-in-out infinite}
@keyframes office-type{50%{transform:translateY(-9px)}}
@keyframes office-flicker{50%{opacity:.55}}
@keyframes office-sway{50%{transform:rotate(14deg)}}
@keyframes office-breathe{50%{transform:translateY(4px)}}
@keyframes office-float{50%{transform:translateY(-10px)}}
@media (prefers-reduced-motion:reduce){.office *{animation:none!important}}
`;
