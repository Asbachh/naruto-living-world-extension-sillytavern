/** The registration card, stats and the pouch. */
export const SHEET = `
/* sheet */
.nlw-row{display:grid;grid-template-columns:78px minmax(0,1fr);gap:8px;padding:3px 0}
.nlw-row--act{grid-template-columns:minmax(0,1fr) auto;align-items:center}
.nlw-k{color:var(--red);font-weight:700;font-size:12.5px;overflow-wrap:anywhere}.nlw-v{min-width:0;overflow-wrap:anywhere}.nlw-v::first-letter{text-transform:uppercase}
.nlw-wheel{display:block;width:100%;max-width:300px;margin:0 auto}
.nlw-wheel .ring{fill:none;stroke:#9e7a38;stroke-opacity:.45}.nlw-wheel .rim{fill:var(--paper);stroke:#784a18;stroke-width:2}
.nlw-wheel .spoke{stroke:#9e7a38;stroke-opacity:.45}.nlw-wheel .base{fill:rgba(158,35,28,.14);stroke:#9e231c;stroke-width:1.5;stroke-dasharray:4 3}
.nlw-wheel .now{fill:rgba(217,83,40,.5);stroke:#9e231c;stroke-width:2;stroke-linejoin:round}
.nlw-wheel text{font:700 12px Georgia,serif;fill:#1c140d}.nlw-wheel .val{font-size:14px;fill:#5b3612}.nlw-wheel .val.down{fill:#c21f1f}.nlw-wheel .roll{font-size:11.5px;fill:#1f7361}
.nlw-roll{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid var(--rule);font-variant-numeric:lining-nums tabular-nums}.nlw-roll .nlw-tag{white-space:normal}
.nlw-style{display:grid;grid-template-columns:minmax(0,1fr) 130px;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--rule)}
.nlw-style b{margin-right:8px;overflow-wrap:anywhere}.nlw-style small{color:var(--ink-2);font-size:12px}
.nlw-cells{display:flex;gap:2px}.nlw-cells i{flex:1;min-width:8px;height:10px;transform:skewX(-14deg);border:1px solid #8a6a34;background:#d9c79a}.nlw-cells i.on{background:linear-gradient(180deg,#5fcbb0,#1f7361)}
.nlw-regcard{overflow:hidden;border:2px solid var(--gold);border-radius:6px;background:radial-gradient(130% 150% at 100% 0,color-mix(in srgb,var(--nation) 42%,transparent),transparent 58%),linear-gradient(180deg,#2d1910,#130a06);color:#faf1d6}
.nlw-regcard header{display:flex;align-items:center;gap:8px;padding:5px 11px;border-bottom:1px solid var(--gold);background:linear-gradient(90deg,var(--nation-lo),transparent);color:#f7cf60;font-size:13px}.nlw-regcard header svg{width:24px;height:24px;border-radius:50%;background:var(--nation-hi);color:#1f0c07}.nlw-regcard header span{margin-left:auto;color:#d9a95a;letter-spacing:.12em}
.nlw-regcard>div{display:grid;grid-template-columns:150px minmax(0,1fr);min-height:170px}.nlw-regcard .nlw-face.wide{clip-path:polygon(0 0,100% 0,84% 100%,0 100%)}.nlw-regcard>div>div:last-child{align-self:center;padding:10px 12px 11px 4px}
.nlw .nlw-regcard h3{margin:0 0 6px;color:#f7cf60;font-size:20px;line-height:1.15}.nlw-regcard dl{display:grid;gap:3px;margin:0}.nlw-regcard dl div{display:grid;grid-template-columns:62px minmax(0,1fr);gap:8px;font-size:13px;line-height:1.35}.nlw-regcard dt{color:var(--gold-hi);font-weight:700}.nlw-regcard dd{margin:0}
.nlw .nlw-regcard ul{display:flex;gap:6px;margin-top:9px}.nlw-regcard li{--f:#6b5c48;display:flex;align-items:center;gap:6px;padding-right:9px;border-radius:14px;background:rgba(255,246,232,.12);font-size:12.5px;font-weight:700}.nlw-regcard li i{display:grid;place-items:center;width:25px;height:25px;border-radius:50%;background:var(--f);box-shadow:inset 0 0 0 1.5px rgba(255,246,232,.7);color:#fff8e8;font-size:14px;font-style:normal}
.nlw-regcard .n-fire{--f:#c23a1c}.nlw-regcard .n-wind{--f:#2f7d55}.nlw-regcard .n-lightning{--f:#9a6c00}.nlw-regcard .n-earth{--f:#7a4a1f}.nlw-regcard .n-water{--f:#1f6fae}
.nlw-pouch{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:7px}.nlw-pouch li{padding:6px 10px 8px;border:1px solid #9e7a38;border-radius:4px;background:var(--paper)}.nlw-pouch b{display:block;font-size:20px;line-height:1.2}.nlw-pouch b small{color:var(--ink-2);font-size:13px}.nlw-pouch span{display:block;font-size:12.5px}.nlw-pouch .nlw-track{height:6px;margin-top:5px}.nlw-pouch .few{border-color:#a3560d;box-shadow:inset 0 3px 0 #a3560d}.nlw-pouch .out{border-color:var(--red);box-shadow:inset 0 3px 0 var(--red)}.nlw-pouch .out b{color:var(--red)}
.nlw-ryo{display:flex;align-items:center;gap:9px;font-size:14px}.nlw-ryo i{display:grid;place-items:center;width:36px;height:36px;border:2px solid #8a6414;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff2b2,#d3a03a 60%,#8a6414);color:#4a2f06;font-size:17px;font-style:normal;font-weight:700}.nlw-ryo b{font-size:21px}
.nlw-styles .nlw-style:last-child{border-bottom:0}
`;
