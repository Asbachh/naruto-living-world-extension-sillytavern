/** Scene, missions, goals, news and the ledger. */
export const STORY = `
/* story */
.nlw-map{display:flex;align-items:center;gap:8px;margin:4px 0 8px;padding:6px 10px;border:1px solid #cfa955;border-radius:4px;background:linear-gradient(90deg,#2d1d11,#160f09);color:#faf1d6}
.nlw-map>div{flex:1;min-width:0}.nlw-map b{display:block;font-size:14.5px}.nlw-map small{color:#d6b25e;font-size:12px}
.nlw-chips{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:5px}.nlw-chips span{padding:1px 8px;border:1px solid #9e7a38;border-radius:3px;background:var(--paper);font-weight:700}
.nlw-chips .out{border-color:#5c100c;background:var(--red);color:#fff6e8}
.nlw-checks{margin:0 0 10px;padding:5px 10px;border:1px dashed #b8761c;background:var(--paper)}.nlw-checks summary{color:#8a4a08;font-weight:700;cursor:pointer}.nlw-checks li{padding:3px 0}
.nlw-scene{padding:9px 12px;border:1px solid var(--rule);border-left:4px solid var(--red);border-radius:4px;background:var(--paper)}.nlw-scene small{color:var(--ink-2);font-size:12.5px}.nlw .nlw-scene p{margin:3px 0 7px;font-size:14.5px;line-height:1.45}
.nlw-job{margin-bottom:9px}.nlw .nlw-job p{margin:0 0 7px}
.nlw-goal{display:grid;grid-template-columns:34px minmax(0,1fr);gap:10px;align-items:center;margin-bottom:7px;padding:7px 10px 7px 7px;border:1px solid var(--rule);border-radius:4px;background:var(--paper)}.nlw-goal i{display:grid;place-items:center;width:34px;height:34px;border-radius:4px;box-shadow:inset 0 0 0 2px var(--jade);color:var(--jade);font-size:18px;font-style:normal;font-weight:700}.nlw-goal b,.nlw-goal span,.nlw-goal span{font-size:13px}.nlw-goal small{display:block}.nlw-goal b{font-size:14px;line-height:1.3}.nlw-goal span{font-size:13px}.nlw-goal small{color:var(--ink-2);font-size:12.5px}
.nlw-logbook .nlw-row+.nlw-row{padding-top:7px;margin-top:4px;border-top:1px solid var(--rule)}
`;
