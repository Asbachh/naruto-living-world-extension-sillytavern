/** The window itself: bars, tabs, sections, page and conditions. */
export const FRAME = `
.nlw{--nation-hi:#ffb15c;--nation:#d95328;--nation-lo:#781a0e;--gold:#c9a24b;--gold-hi:#f0cf72;--ink:#1c140d;--ink-2:#64441d;--red:#9e231c;--jade:#1f7361;--blue:#0f6a96;--paper:#fbf4df;--rule:rgba(110,74,28,.38);
  position:relative;display:flex;flex-direction:column;height:100%;min-height:0;box-sizing:border-box;overflow:hidden;border:2px solid #4f3418;border-radius:8px;
  background:#120d08;box-shadow:inset 0 0 0 1px var(--gold);color:var(--ink);font:13.5px/1.45 Georgia,'Palatino Linotype',serif;font-variant-numeric:lining-nums;color-scheme:light}
.nlw *{box-sizing:border-box}
.nlw ul{list-style:none;margin:0;padding:0}
.nlw button{font-family:inherit}
.nlw button:focus-visible,.nlw input:focus-visible,.nlw select:focus-visible,.nlw textarea:focus-visible,.nlw summary:focus-visible{outline:2px solid #d95328;outline-offset:1px}
.nlw-gap{flex:1}

/* fight HUD */
.nlw-hud{position:relative;flex:none;display:grid;grid-template-columns:50px minmax(0,1fr);gap:0 10px;padding:9px 10px 10px;cursor:move;color:#faf1d6;
  background:radial-gradient(120% 160% at 0 0,color-mix(in srgb,var(--nation) 50%,transparent),transparent 46%),linear-gradient(180deg,#2a1710,#0c0907);border-bottom:2px solid var(--gold)}
.nlw-crest{position:relative;z-index:1;align-self:center;width:50px;height:50px;border-radius:50%;padding:3px;background:conic-gradient(from 210deg,#8a6414,#fff2b2,#c9a24b,#784a18,#f0cf72,#8a6414);box-shadow:0 0 12px color-mix(in srgb,var(--nation) 60%,transparent)}
.nlw-crest svg{display:block;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 40% 35%,var(--nation-hi),var(--nation) 45%,var(--nation-lo));color:#1f0c07;--cut:#fff3d8}
.nlw-crest .spiral{fill:none;stroke:#2a0b05;stroke-width:7;stroke-linecap:round}
.nlw-plate{display:block;color:#23292d}.nlw-plate .cloth{fill:#1d2a44}.nlw-plate .steel{fill:#dfe3e6;stroke:#4b5358;stroke-width:4;stroke-linejoin:round}.nlw-plate .rivets{fill:#7d868c}
.nlw-moods{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px;margin-top:7px;padding:0;border:0;background:none;cursor:pointer}
.nlw-moods i{--f:#c9a24b;display:flex;align-items:center;gap:6px;max-width:100%;padding-right:8px;border:1px solid var(--f);border-radius:3px;background:#160f09;color:#f1e2b8;font-size:12.5px;font-style:normal;font-weight:700;line-height:1}
.nlw-moods i b{display:grid;place-items:center;flex:none;width:22px;height:22px;color:var(--f);font-size:13px}
.nlw .nlw-moods .grave b{background:var(--f);color:#fff}.nlw .nlw-moods .k-hp{--f:#d5402f}.nlw .nlw-moods .k-chakra{--f:#2790c4}.nlw .nlw-moods .k-status{--f:#5d8f25}.nlw .nlw-moods .k-seal,.nlw .nlw-moods .k-sight{--f:#9a5fc0}.nlw .nlw-moods .k-pill{--f:#d98324}
.nlw-hud__top{display:flex;align-items:center;gap:6px;min-width:0}
.nlw-hud__who{flex:1;min-width:0}.nlw-hud__who b,.nlw-hud__who small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nlw-hud__who b{font-size:18px;line-height:1.25;color:#f7cf60;text-shadow:0 1px 0 #000,0 0 8px rgba(235,134,33,.55)}
.nlw-hud__who small{color:#d9c79a;font-size:12px}.nlw-hud__who small span{margin-right:8px;color:#fff8e6;font-weight:700}
.nlw-hud .nlw-icon{flex:none;align-self:flex-start;width:28px;height:28px;padding:0;border:1px solid #8a7846;border-radius:4px;background:#160f09;color:var(--gold-hi);font-size:13px;line-height:1;cursor:pointer}
.nlw-hud .nlw-icon:hover{border-color:var(--gold-hi);background:#3d1a10}
/* one grid for every bar, so they start, end and count in line */
.nlw-bars{grid-column:1/-1;display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:5px 8px;align-items:center;margin-top:8px}
.nlw-g{display:contents}
.nlw-g__k{color:var(--gold-hi);font-size:12.5px;font-weight:700}
.nlw-g__t{height:16px;padding:2px;background:linear-gradient(180deg,#f0cf72,#8a6414);clip-path:polygon(0 0,100% 0,calc(100% - 11px) 100%,0 100%)}
.nlw-g__t>span{display:block;height:100%;background:#0a0d10;clip-path:polygon(0 0,100% 0,calc(100% - 9px) 100%,0 100%)}
.nlw-g__t i{display:block;height:100%;clip-path:polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)}
.nlw-g--hp i{background:linear-gradient(180deg,#c9f2b0,#58c25a 38%,#23803a)}
.nlw-g--hp.half i{background:linear-gradient(180deg,#ffe6a3,#f0a030 38%,#b8641a)}
.nlw-g--hp.low i{background:linear-gradient(180deg,#ff9d8c,#d5301f 38%,#8c1d16)}
.nlw-g--ck i{background:linear-gradient(180deg,#e4feff,#4ae0ff 38%,#148ec9)}
.nlw-g--pool .nlw-g__t{height:12px}
.nlw-g--pool i{background:linear-gradient(180deg,#fff2b2,#f0c659 40%,#b8761c)}
.nlw-g__n{color:#e9d9ae;font-size:12.5px;font-variant-numeric:lining-nums tabular-nums;text-align:right;white-space:nowrap}.nlw-g__n b{font-size:15px;color:#fff8e6}
.nlw-g__d{font-size:12.5px;font-weight:700;font-variant-numeric:lining-nums tabular-nums;text-align:right}.nlw-g__d:empty{margin-left:-8px}.nlw-g__d.up{color:#8fe39a}.nlw-g__d.down{color:#ff9a8a}
.nlw-g.low .nlw-g__n b{color:#ff9a8a}
.nlw-g.low .nlw-g__t{animation:nlw-low .8s ease-in-out 4 alternate}
@keyframes nlw-low{to{filter:brightness(1.6)}}

/* minimized */
.nlw-pill{display:flex;align-items:center;gap:9px;width:100%;height:100%;padding:0 12px 0 5px;border:0;background:linear-gradient(180deg,#2a1710,#0c0907);color:#f7cf60;font-size:13px;font-weight:700;text-align:left;cursor:pointer}
.nlw-pill.low{background:linear-gradient(180deg,#7a1a12,#2a0b07);color:#ffe3c0}
.nlw-pill .nlw-crest{flex:none;width:28px;height:28px;padding:2px}
.nlw-pill span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* tabs */
.nlw-tabs{flex:none;display:flex;gap:3px;padding:6px 8px 0;background:linear-gradient(180deg,#1f160f,#2d1d11)}
.nlw-tabs button{position:relative;flex:1 1 auto;min-width:0;padding:4px 2px 5px;border:1px solid #6d5226;border-bottom:0;border-radius:6px 6px 0 0;background:#160f09;color:#d6b25e;font-size:11.5px;font-weight:700;cursor:pointer}
.nlw-tabs button span{display:block;font-size:17px;line-height:1.15;color:#a98540}
.nlw-tabs em{position:absolute;top:-4px;right:-3px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:#d5402f;color:#fff;font-size:11px;font-style:normal;line-height:17px}
.nlw-tabs em.fight{box-shadow:0 0 8px #ff7a3a;font-family:serif;font-weight:700}
.nlw-tabs button:hover{background:#3d1a10}
.nlw-tabs button[aria-selected=true]{border-color:var(--gold);background:#efe2bf;color:var(--red)}
.nlw-tabs button[aria-selected=true] span{color:var(--red)}

/* the sections of a tab: a strip of paper tags on the parchment */
.nlw-secs{flex:none;display:flex;gap:4px;padding:9px 12px 0;border-bottom:2px solid var(--red);background:#efe2bf}
.nlw-secs button{position:relative;flex:1 1 auto;min-width:0;min-height:31px;padding:3px 6px 4px;border:1px solid #b08a48;border-bottom:0;border-radius:3px 3px 0 0;background:linear-gradient(180deg,#f7ecca,#e0cb97);color:#6a4518;font-size:13px;font-weight:700;white-space:nowrap;cursor:pointer}
.nlw-secs button:hover{background:#fbf4df;color:var(--red)}
.nlw-secs [aria-selected=true],.nlw-secs [aria-selected=true]:hover{border-color:#5c100c;background:linear-gradient(180deg,#b93227,#8c1d16);color:#fff6e8}
.nlw-secs small{display:inline-block;min-width:18px;margin-left:5px;padding:0 5px;border-radius:9px;background:rgba(92,16,12,.14);font-size:11.5px;line-height:16px}.nlw-secs [aria-selected=true] small{background:rgba(255,246,232,.24)}

/* page */
.nlw-scroll{container-type:size;flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:10px 12px 18px;scrollbar-width:thin;scrollbar-color:#9e7a38 transparent;
  background:linear-gradient(180deg,#efe2bf,#e2cfa0 52%,#eadbb4);box-shadow:inset 0 0 26px rgba(96,65,24,.34)}
.nlw-foot{flex:none;display:flex;align-items:center;gap:6px;min-height:30px;padding:3px 8px;border-top:2px solid var(--gold);background:linear-gradient(90deg,#1e140c,#0b0806 50%,#1e140c);color:#d6b25e;font-size:11.5px}
.nlw-checklist{flex:none;max-height:40%;overflow:auto;padding:8px 12px;border-top:2px solid #b8761c;background:var(--paper)}.nlw-checklist b{color:#8a4a08}.nlw-checklist li{padding:3px 0}
.nlw-foot .nlw-btn{border-color:#6d5226;background:#160f09;color:var(--gold-hi)}
.nlw-h{display:flex;align-items:center;gap:8px;margin:16px 0 7px;padding-bottom:3px;border-bottom:2px solid var(--red);color:var(--red);font-size:15px;font-weight:700;line-height:1.3}
.nlw-scroll [role=tabpanel]>.nlw-h:first-child{margin-top:0}
.nlw-fold>summary{list-style:none;cursor:pointer}.nlw-fold>summary::-webkit-details-marker{display:none}.nlw-fold>summary::before{content:"";flex:none;width:7px;height:7px;margin:0 3px 0 1px;border:solid var(--red);border-width:0 2px 2px 0;transform:rotate(-45deg)}.nlw-fold[open]>summary::before{transform:rotate(45deg) translate(-2px,-2px)}.nlw-fold>summary small{color:var(--ink-2);font-size:12.5px}
.nlw-dim{color:var(--ink-2)}.nlw-bad{margin:0;color:var(--red);font-weight:700}.nlw-warn{color:#8a4a08;font-weight:700}.nlw-good{color:var(--jade);font-weight:700}
.nlw-paper{padding:8px 12px;border:1px solid var(--rule);border-radius:4px;background:var(--paper)}
.nlw-empty{margin:0;padding:8px 0;color:var(--ink-2);font-style:italic}
.nlw-note{margin:0 0 10px;padding:6px 10px;border:1px solid #9e7a38;border-left:4px solid var(--red);background:var(--paper)}
.nlw-note--now{position:sticky;top:0;z-index:6;box-shadow:0 2px 6px rgba(96,65,24,.4)}
.nlw-btn{min-height:26px;padding:2px 10px;border:1px solid #9e7a38;border-radius:4px;background:var(--paper);color:#5b3612;font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer}
.nlw-btn:hover:not(:disabled){border-color:var(--red);color:var(--red)}
.nlw-foot .nlw-btn:hover:not(:disabled){border-color:var(--gold-hi);color:#fff8e6}
.nlw-btn:disabled{opacity:.4;cursor:default}
.nlw-btn--main{border-color:#5c100c;background:linear-gradient(180deg,#b93227,#8c1d16);color:#fff6e8}
.nlw-btn--main:hover:not(:disabled){background:#c83228;color:#fff}
.nlw-btn--bad{border-color:transparent;background:none}
.nlw-btn--sq{width:26px;padding:0}

/* conditions: ink seals */
.nlw-conds{display:grid;gap:6px}
.nlw .nlw-cond{--f:#6b5a1c;display:grid;grid-template-columns:36px minmax(0,1fr);gap:0 10px;align-items:center;min-height:44px;padding:4px 8px 4px 4px;border:1px solid var(--rule);border-radius:4px;background:linear-gradient(90deg,color-mix(in srgb,var(--f) 20%,var(--paper)),var(--paper) 62%)}
.nlw-seal{display:grid;place-items:center;width:36px;height:36px;border-radius:4px;background:var(--paper);box-shadow:inset 0 0 0 2px var(--f);color:var(--f);font-size:19px;font-weight:700;line-height:1}
.nlw .grave .nlw-seal{background:var(--f);box-shadow:inset 0 0 0 2px var(--f),inset 0 0 0 3.5px rgba(255,246,232,.85);color:#fff6e8}
.nlw-cond b{font-size:14.5px;color:color-mix(in srgb,var(--f) 72%,#000)}
.nlw-small{font-size:12.5px;line-height:1.35}
.nlw .k-hp{--f:#9e231c}.nlw .k-chakra{--f:#12658f}.nlw .k-status{--f:#4f7a1f}.nlw .k-seal,.nlw .k-sight{--f:#6d3a8c}.nlw .k-pill{--f:#a3560d}
`;
