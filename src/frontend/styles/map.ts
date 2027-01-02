/** The maps and floor plans. */
export const MAP = `
/* map: marks sit in .s groups that undo the zoom, so they stay readable */
.nlw-atlas{position:relative;box-sizing:content-box;margin-bottom:8px;border:2px solid #784a18;border-radius:4px;overflow:hidden;background:#8fb0b4;box-shadow:inset 0 0 0 1px var(--gold)}
.nlw-atlas__svg{display:block;width:100%;height:100%;cursor:grab;touch-action:none;user-select:none;background:#2a5f72}.nlw-atlas__svg:active{cursor:grabbing}.nlw-atlas__svg.l-konoha{background:#2c4a20}.nlw-atlas__svg.l-suna{background:#c08a50}.nlw-atlas__svg.l-kiri{background:#3c5a58}.nlw-atlas__svg.l-iwa{background:#5a5248}.nlw-atlas__svg.l-kumo{background:#c3d0de}
.nlw-atlas__svg path,.nlw-atlas__svg polyline,.nlw-atlas__svg line{vector-effect:non-scaling-stroke;stroke-linejoin:round;stroke-linecap:round}
.nlw-atlas .border{fill:none;stroke:#3a2412;stroke-opacity:.6;stroke-width:1.2;stroke-dasharray:5 4}
.nlw-atlas .sea{pointer-events:none}.nlw-atlas .sea text{font-size:14px;font-style:italic;letter-spacing:.12em;fill:#d9ecec;stroke:#1d4a5a;stroke-width:2.5px}
.nlw-atlas .way{pointer-events:none}.nlw-atlas .way.off{display:none}.nlw-atlas .way text{font-size:10.5px;font-style:italic;font-weight:400;letter-spacing:.06em;fill:#4a3218;stroke-width:3px;stroke-opacity:.8}
.nlw-atlas .trail{fill:none;stroke:#ffe9b0;stroke-width:2.6;stroke-dasharray:1 7}.nlw-atlas .trail.under{stroke:#6b120c;stroke-width:5.5}
.nlw-atlas .going{stroke:#fff1c4;stroke-width:3;stroke-dasharray:9 7;filter:drop-shadow(0 0 1.5px #6b120c) drop-shadow(0 0 1.5px #6b120c)}
.nlw-atlas .s{transform:scale(var(--u,1))}
.nlw-atlas .p{cursor:pointer;outline:none}.nlw-atlas .hit{fill:transparent}.nlw-atlas .dot{fill:var(--paper);stroke:var(--ink);stroke-width:1.8}
.nlw-atlas text{font:700 11.5px Georgia,serif;fill:var(--ink);stroke:#fbf2d8;stroke-width:3.6px;paint-order:stroke;stroke-linejoin:round}
.nlw-atlas .area{font-size:11px;font-style:italic;fill:#7a4a1a}.nlw-atlas .l-world .k-great .area{font-size:13px;font-style:normal;fill:var(--red)}
.nlw-atlas .opens .dot{fill:#ffc83d}.nlw-atlas .been .dot{fill:var(--red)}.nlw-atlas .been text{fill:var(--red)}
.nlw-atlas .p:hover text{fill:#d95328}.nlw-atlas .p:hover .dot{stroke:#d95328}
.nlw-atlas .p:focus-visible .hit{stroke:#d95328;stroke-width:2}
.nlw-atlas .mute text{display:none}.nlw-atlas .mute:hover text,.nlw-atlas .mute:focus-visible text{display:inline}
.nlw-atlas .l-world[data-zoom=far] .p:not(.k-great,.here,.been){display:none}
.nlw-atlas .l-world[data-zoom=mid] .k-site:not(.here,.been){display:none}
.nlw-atlas .now-ruin .dot{fill:none;stroke:#5c1f14;stroke-width:2.6;stroke-linecap:round}.nlw-atlas .now-ruin text,.nlw-atlas .now-empty text{fill:#5a4a40;font-style:italic}.nlw-atlas .now-empty .dot{fill:#b9ac97}.nlw-atlas :is(.now-building,.now-rebuilding) .dot{fill:#e0ba80;stroke-dasharray:2.4 1.8}.nlw-atlas .now-hurt .dot{fill:#d9803c}.nlw-atlas .now-alert .dot{fill:#e8a02a}.nlw-atlas .now-held .dot{fill:#2f2a34}.nlw-atlas .now-busy .dot{fill:#3d7fb0}.nlw-atlas .now-asleep .dot{fill:#d8cbb0}
.nlw-atlas .l-konoha:not([data-zoom=near]) .lost:not(.here,.been) text{display:none}.nlw-atlas .l-konoha .lost:hover text,.nlw-atlas .l-konoha .lost:focus-visible text{display:inline}
.nlw-atlas .front{pointer-events:none}.nlw-atlas .front text{font-size:11.5px;font-style:italic;fill:#7c1410}.nlw-atlas .swords{fill:none;stroke:#7c1410;stroke-width:2}.nlw-atlas .swords.under{stroke:#fbf2d8;stroke-width:5}.nlw-atlas .front.mute .swords{display:inline}
.nlw-atlas__view.was{filter:sepia(.85) brightness(.82) contrast(.92)}.nlw-atlas__was{position:absolute;top:8px;left:8px;padding:2px 9px;border:1px solid #784a18;border-radius:3px;background:var(--paper);font:italic 12.5px Georgia,serif}
.nlw-atlas .me{pointer-events:none}.nlw-atlas .me path{fill:var(--red);stroke:#fff6e8;stroke-width:1.5}.nlw-atlas .me circle{fill:var(--gold-hi)}
.nlw-atlas__svg.l-plan{background:#cbb48a}.nlw-atlas .fine *{vector-effect:none}.nlw-atlas .fine{pointer-events:none}.nlw-atlas .fine .ink{stroke:none;font-family:"Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif}
.nlw-atlas .room{cursor:pointer;outline:none}.nlw-atlas .room .hit{fill:transparent}.nlw-atlas .room text{font-size:11.5px}.nlw-atlas .room:hover .hit{fill:#fff3c4;fill-opacity:.28}.nlw-atlas .room.on .hit{fill:#ffe48a;fill-opacity:.34;stroke:#d95328;stroke-width:2.5;vector-effect:non-scaling-stroke}.nlw-atlas .room:focus-visible .hit{stroke:#d95328;stroke-width:2.5;vector-effect:non-scaling-stroke}
.nlw-atlas .room:hover text,.nlw-atlas .room.on text{fill:#b83a14}.nlw-atlas .room.here text{fill:var(--red)}
.nlw-floors{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:7px}.nlw-floors [aria-pressed=true]{background:var(--red);color:#fff6e8}
.nlw-atlas__tools{position:absolute;bottom:6px;right:6px;display:grid;gap:4px}.nlw-atlas__tools .nlw-btn{width:32px;height:32px;padding:0;font-size:17px;line-height:1}
.nlw-atlas__bar{position:relative;display:grid;gap:6px;margin-bottom:9px}.nlw-atlas__bar input{flex:1;min-width:0;width:auto}
.nlw-atlas__found{position:absolute;z-index:2;top:100%;right:0;left:0;margin-top:3px;border:1px solid #784a18;border-radius:4px;background:var(--paper);box-shadow:0 4px 12px rgba(30,16,6,.45)}.nlw-atlas__found:empty{display:none}
.nlw-atlas__found button{display:flex;justify-content:space-between;gap:8px;width:100%;min-height:34px;padding:5px 10px;border:0;border-bottom:1px solid var(--rule);background:none;color:var(--ink);font:13px Georgia,serif;text-align:left;cursor:pointer}.nlw-atlas__found button:hover{background:#f3e3b8}.nlw-atlas__found button span{color:var(--ink-2)}.nlw-atlas__found p{margin:0;padding:8px 10px}
.nlw-atlas__crumb{display:flex;align-items:center;gap:10px;margin-bottom:7px}.nlw-atlas__crumb b{min-width:0;font-size:16px}.nlw-atlas__near{width:100%;margin-bottom:8px}.nlw-atlas__view{display:block;width:100%;height:auto}
@media (prefers-reduced-motion:no-preference){.nlw-atlas.in{animation:nlw-enter .22s ease-out}.nlw-atlas.out>svg{animation:nlw-leave .22s ease-out}}
@keyframes nlw-enter{from{opacity:.2;transform:scale(.9)}}@keyframes nlw-leave{from{opacity:.2;transform:scale(1.12)}}
.nlw-atlas__tag{display:inline-block;margin-left:4px;padding:1px 7px;border-radius:3px;background:#6d5a3c;color:#fff6e8;font-size:11.5px;font-weight:400;vertical-align:1px}.nlw-atlas__tag.now-ruin{background:#7c1410}.nlw-atlas__tag.now-hurt{background:#9a4f12}.nlw-atlas__tag.now-alert{background:#96550c}.nlw-atlas__tag.now-held{background:#2f2a34}.nlw-atlas__tag.now-busy{background:#2c5f88}.nlw-atlas__tag.now-asleep{background:#6b1420}
.nlw-atlas__age{display:grid;gap:2px;margin-bottom:8px;padding:6px 10px;border:1px solid #9e7a38;border-left:4px solid var(--gold);background:var(--paper);line-height:1.4}.nlw-atlas__age b{font-size:14px}.nlw-atlas__age.below{margin:10px 0}
.nlw-atlas__about p{margin:5px 0;line-height:1.45}.nlw-atlas__about .nlw-btn{justify-self:start;margin-top:6px}
.nlw-links{display:flex;flex-wrap:wrap;gap:3px 12px}.nlw-link{padding:2px 0;border:0;background:none;color:#8a3a12;font:inherit;text-align:left;text-decoration:underline;text-underline-offset:2px;cursor:pointer}.nlw-link:hover{color:#d95328}
.nlw-atlas__about{display:grid;gap:1px;margin-bottom:8px;padding:6px 10px;border:1px solid #9e7a38;border-left:4px solid var(--red);background:var(--paper)}.nlw-atlas__about b{font-size:14.5px}
`;
