/** Scrolls: jutsu, missions and saves share them. */
export const JUTSU = `
/* jutsu scrolls */
.nlw-segs{display:grid;grid-template-columns:repeat(3,auto);border:1px solid #784a18;border-radius:4px;overflow:hidden}
.nlw-seg{min-height:32px;padding:0 10px;border:0;background:var(--paper);color:#5b3612;font-size:12.5px;font-weight:700;cursor:pointer}
.nlw-seg[aria-pressed=true]{background:linear-gradient(180deg,#3d1a10,#220e08);color:var(--gold-hi)}
.nlw-tools{display:flex;gap:6px;margin-bottom:10px}.nlw-tools input{flex:1;min-width:0}
.nlw-cards{display:grid;gap:8px}.nlw-cards+.nlw-note{margin-top:14px}
.nlw [hidden]{display:none}
/* a jutsu scroll: rolled up when closed, paper hanging between two rolls when open */
.nlw-scroll-j{padding:0 10px;filter:drop-shadow(0 2px 2px rgba(60,38,12,.4))}
.nlw .nlw-scroll-j__top{position:relative;min-height:50px;margin:0;padding:5px 10px 5px 9px;list-style:none;border:1px solid #7a5a2a;border-radius:4px;
  background:linear-gradient(90deg,transparent 12px,rgba(140,29,22,.92) 12px 31px,transparent 31px),linear-gradient(180deg,#a8854a,#ead9a8 13%,#fbf4df 32%,#f6ebca 62%,#dcc48c 86%,#94713a)}
summary.nlw-scroll-j__top{cursor:pointer}summary.nlw-scroll-j__top::-webkit-details-marker{display:none}summary.nlw-scroll-j__top:hover{filter:brightness(1.05)}
.nlw-scroll-j__top::before,.nlw-scroll-j__top::after,.nlw-scroll-j__paper::before,.nlw-scroll-j__paper::after{content:"";position:absolute;width:10px;background:linear-gradient(180deg,#4d1b12,#c23a2c 38%,#8c1d16 62%,#3a120b)}
.nlw-scroll-j__top::before,.nlw-scroll-j__top::after{top:9px;bottom:9px}
.nlw-scroll-j__top::before,.nlw-scroll-j__paper::before{right:100%;border-radius:4px 0 0 4px;box-shadow:inset -3px 0 0 #d6b25e}
.nlw-scroll-j__top::after,.nlw-scroll-j__paper::after{left:100%;border-radius:0 4px 4px 0;box-shadow:inset 3px 0 0 #d6b25e}
.nlw-scroll-j__top .nlw-rank{position:relative;box-shadow:0 0 0 2px #d6b25e}
/* the paper's border is the lower roll, with its own knobs */
.nlw-scroll-j__paper{position:relative;margin:0 6px;padding-bottom:16px;background:linear-gradient(180deg,#94713a,#f6ebca 30%,#fbf4df 48%,#dcc48c 80%,#94713a) bottom/100% 16px no-repeat,linear-gradient(90deg,#e2cfa0,transparent 9px calc(100% - 9px),#e2cfa0),linear-gradient(180deg,rgba(96,65,24,.45),transparent 10px),var(--paper)}
.nlw-scroll-j__paper::before,.nlw-scroll-j__paper::after{bottom:2px;height:12px}
.nlw-scroll-j__paper>*{overflow:hidden;padding:12px 13px}
.nlw-card__t{flex:1;min-width:0}.nlw-card__t b,.nlw-card__t small{display:block}.nlw-card__t small{color:var(--ink-2);font-size:12px;font-variant-numeric:lining-nums tabular-nums}.nlw-card__h>.nlw-good,.nlw-card__h>.nlw-warn,.nlw-card__h>.nlw-bad{flex:none;font-size:12.5px}
.nlw-sort{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px;margin:-2px 0 10px;color:var(--ink-2);font-size:12.5px}.nlw-sort label{display:flex;align-items:center;gap:6px}.nlw .nlw-sort select{width:auto;min-height:28px}
.nlw-card__h{display:flex;align-items:center;gap:7px;margin-bottom:6px}.nlw-card__h b{min-width:0;overflow-wrap:anywhere;font-size:14.5px;line-height:1.25}
.nlw-rank{flex:none;width:25px;height:25px;border-radius:50%;background:#5d5650;box-shadow:inset 0 0 0 1.5px rgba(255,246,232,.75);color:#fff8e8;font-size:14px;font-weight:700;line-height:25px;text-align:center}
.r-S{background:#e6c229;color:#140e08}.r-A{background:#b93f1a}.r-B{background:#7c3f9f}.r-C{background:#1f6fae}.r-D{background:#3d7a22}
.nlw-sum{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-bottom:7px}.nlw-sum span{padding:1px 7px;border:1px solid #9e7a38;border-radius:3px;background:#f3e8c8}.nlw-sum b{color:#0c5478;font-size:15px}
.nlw-flow{display:flex;height:12px;border:1px solid #8a6a34;border-radius:3px;overflow:hidden;background:repeating-linear-gradient(135deg,#c98a6a 0 4px,#e2b79a 4px 8px)}
.nlw-flow i{background:linear-gradient(180deg,#8eeeff,#148ec9);border-right:2px solid var(--paper)}
.nlw-state{margin-top:6px}.nlw-scroll-j .nlw-row{margin-top:2px;font-size:12.5px}
.nlw-study{display:flex;align-items:center;gap:10px;margin:6px 0}.nlw-study .nlw-cells{flex:1}
.nlw-acts{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}
`;
