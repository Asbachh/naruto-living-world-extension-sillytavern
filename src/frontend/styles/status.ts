/** The fight, recovery and the body. */
export const STATUS = `
/* fight and recovery */
.nlw-fight{margin-bottom:14px;padding:0 10px 8px;border:1.5px solid var(--gold);border-radius:4px;background:linear-gradient(180deg,#4d1b12,#260d09);color:#faf1d6}
.nlw-fight h3{display:flex;align-items:center;gap:8px;margin:0 -10px 6px;padding:5px 10px;border-bottom:1px solid var(--gold);color:#f7cf60;font-size:15px}
.nlw-fight h3 span{color:#ff9a6a;font-size:19px;line-height:1}.nlw-fight h3 em{margin-left:auto;font-size:12.5px;font-style:normal}
.nlw-fight li{border-bottom:1px solid rgba(201,162,75,.35)}
.nlw-fighter{display:grid;grid-template-columns:52px minmax(0,1fr);gap:11px;align-items:start;padding:8px 0 9px}.nlw-fighter>div{min-width:0}.nlw-fighter .nlw-face{width:52px;height:62px;border:2px solid var(--gold);border-radius:5px}.nlw-fighter .nlw-face i{font-size:24px}
.nlw-fight__b{display:grid;grid-template-columns:52px minmax(0,1fr) 78px;gap:8px;align-items:center;font-size:12.5px}
.nlw-fight__b .nlw-track{border-color:#8a7846;background:#0a0d10}.nlw-fight__b.hp i{background:linear-gradient(90deg,#c83228,#f0a030)}.nlw-fight__b.ck i{background:linear-gradient(180deg,#e4feff,#4ae0ff 38%,#148ec9)}
.nlw-fight .nlw-k{color:var(--gold-hi)}.nlw-fight .nlw-chips{margin:4px 0}
.nlw-cl{margin:8px -10px -8px;border-top:1px solid var(--gold)}
.nlw-cl summary{display:flex;align-items:center;gap:8px;min-height:36px;padding:5px 10px;color:#f7cf60;font-size:14.5px;font-weight:700;cursor:pointer;list-style:none}.nlw-cl summary::-webkit-details-marker{display:none}.nlw-cl summary:hover{background:rgba(217,83,40,.22)}
.nlw-cl summary span{color:#ff9a6a;font-size:18px;line-height:1}.nlw-cl summary small{margin-left:auto;color:#e6d4a6;font-size:12px;font-weight:400}.nlw-cl summary::after{content:"▸";color:var(--gold)}.nlw-cl[open] summary::after{content:"▾"}
.nlw-cl__in{container-type:inline-size;padding:10px;border-top:1px solid var(--gold);border-radius:0 0 3px 3px;background:linear-gradient(180deg,#eadfc0,#f6edd3);color:var(--ink)}.nlw .nlw-cl p{margin:0}
.nlw-cl__who{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.nlw-cl__who [aria-pressed=true]{border-color:#5c100c;background:#3d1a10;color:var(--gold-hi)}
.nlw-cl__pick{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}.nlw-cl__pick>div:last-child{flex:1 1 170px;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:7px}.nlw-cl__pick small{color:var(--ink-2);font-size:12px}
.nlw-cl__name{display:grid;gap:2px;color:var(--red);font-size:12.5px;font-weight:700}
.nlw-cl__ranks{display:flex;gap:5px}.nlw-cl__ranks button{width:28px;height:28px;padding:0;border:0;line-height:28px;opacity:.55;cursor:pointer}.nlw-cl__ranks button:hover{opacity:.85}.nlw-cl__ranks [aria-pressed=true]{opacity:1;box-shadow:inset 0 0 0 1.5px rgba(255,246,232,.75),0 0 0 2px var(--paper),0 0 0 4px var(--red)}
.nlw-cl__wheel{position:relative;flex:none;width:160px;height:160px;margin:0 auto}.nlw-cl__wheel svg{position:absolute;inset:0}
.nlw-cl__wheel g{color:#8a6a34}.nlw-cl__wheel path{fill:none;stroke:currentColor;stroke-width:2.2}.nlw-cl__wheel .tip{fill:currentColor;stroke:none}.nlw-cl__wheel .off{opacity:.4}.nlw-cl__wheel .good{color:var(--jade)}.nlw-cl__wheel .bad{color:var(--red)}.nlw-cl__wheel .good path,.nlw-cl__wheel .bad path{stroke-width:3.4}
.nlw-cl__wheel button{--f:#6b5c48;position:absolute;display:grid;justify-items:center;gap:1px;width:52px;margin:-18px 0 0 -26px;padding:0;border:0;background:none;color:var(--ink);cursor:pointer}
.nlw-cl__wheel b{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--paper);box-shadow:inset 0 0 0 2px var(--f);color:var(--f);font-size:17px;line-height:1}.nlw-cl__wheel button span{padding:0 3px;border-radius:3px;background:#eee3c6;font-size:11px;font-weight:700;line-height:1.15}
.nlw-cl__wheel button:hover b{background:color-mix(in srgb,var(--f) 18%,var(--paper))}.nlw-cl__wheel [aria-pressed=true] b{background:var(--f);box-shadow:0 0 0 2px var(--paper),0 0 0 4px var(--f);color:#fff8e8}
.nlw-cl .n-fire{--f:#c23a1c}.nlw-cl .n-wind{--f:#2f7d55}.nlw-cl .n-lightning{--f:#9a6c00}.nlw-cl .n-earth{--f:#7a4a1f}.nlw-cl .n-water{--f:#1f6fae}
.nlw-cl__checks{display:flex;flex-wrap:wrap;gap:4px 16px;margin:10px 0;padding:7px 0;border:solid var(--rule);border-width:1px 0}.nlw-cl__checks label{display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer}
.nlw .nlw-cl__ask{padding:6px 0;color:var(--ink-2);font-style:italic}
.nlw-cl section{--f:#6b5c48;margin-bottom:9px;border:1px solid var(--rule);border-left:4px solid var(--f);border-radius:4px;background:var(--paper)}.nlw-cl .r2{--f:#1f7361}.nlw-cl .r1{--f:#4c8a3a}.nlw-cl .r0{--f:#b07a14}.nlw-cl .r-1{--f:#b8561c}.nlw-cl .r-2{--f:#9e231c}
.nlw-cl h4{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 8px;margin:0;padding:5px 9px;background:color-mix(in srgb,var(--f) 14%,var(--paper));color:color-mix(in srgb,var(--f) 80%,#000);font-size:14px}.nlw-cl h4 small{color:var(--ink-2);font-size:12px;font-weight:400}
.nlw .nlw-cl li{display:flex;align-items:center;gap:9px;padding:6px 9px;border:0;border-top:1px solid var(--rule)}.nlw-cl li>div:nth-child(2){flex:1;min-width:0}.nlw-cl li b,.nlw-cl li small{display:block}.nlw-cl li small{color:var(--ink-2);font-size:12px;font-variant-numeric:lining-nums tabular-nums}
.nlw-cl li i{margin-right:8px;font-style:normal;font-weight:700}.nlw-cl li .good{color:var(--jade)}.nlw-cl li .bad{color:var(--red)}
.nlw-cl__acts{flex:none;display:grid;gap:4px;justify-items:stretch}.nlw .nlw-btn--pour{border-style:dashed;border-color:#0f6a96;color:#0b5577}
@container (max-width:420px){.nlw .nlw-cl li{flex-wrap:wrap}.nlw-cl li>div:nth-child(2){flex-basis:calc(100% - 40px)}.nlw-cl__acts{display:flex;margin-left:34px}}
.nlw .nlw-cl__h{margin:0 0 6px;padding:0;border:0;color:var(--ink-2);font-size:13px;letter-spacing:.03em}.nlw .nlw-cl__h::before{content:none}
.nlw-tips{display:grid;gap:6px;margin-bottom:12px!important}
.nlw .nlw-cl .nlw-tips li{display:flex;flex-wrap:nowrap;align-items:flex-start;gap:9px;padding:7px 9px 8px;border:1px solid var(--rule);border-left:4px solid var(--f);border-radius:4px;background:var(--paper)}
.nlw .nlw-tips .k-danger{--f:#9e231c}.nlw .nlw-tips .k-chance{--f:#1f7361}.nlw .nlw-tips .k-care{--f:#b07a14}.nlw .nlw-tips .k-ground{--f:#1f6fae}
.nlw-tips li>span{flex:none;display:grid;place-items:center;width:25px;height:25px;margin-top:1px;border-radius:4px;background:var(--f);color:#fff8e8;font-size:15px;font-weight:700;line-height:1}
.nlw-tips li>div:nth-child(2){flex:1;min-width:0}.nlw .nlw-tips b{display:block;color:color-mix(in srgb,var(--f) 80%,#000);font-size:14px;line-height:1.3}.nlw .nlw-tips p{margin-top:1px;line-height:1.4}
.nlw-tips .nlw-tips__do{flex:none;align-self:center;display:grid;gap:5px}
.nlw .nlw-cl .nlw-ans p{padding:7px 10px}
.nlw .nlw-cl .nlw-ans{--f:#8a3a1c}.nlw .nlw-cl li em{display:inline-block;margin-right:6px;color:var(--f);font-size:12.5px;font-style:normal;font-weight:700}
.nlw-foe{margin-bottom:9px;border:1px solid #b9995a;border-radius:4px;background:var(--paper);overflow:hidden}
.nlw-cl .nlw-foe h4{align-items:center;padding:6px 10px;background:linear-gradient(90deg,#3d1a10,#5a2415);color:#f7cf60;font-size:15px}.nlw-cl .nlw-foe h4 small{margin-left:auto;color:#eadfc0}
.nlw .nlw-foe h5,.nlw .nlw-bk h5{margin:0 0 3px;color:var(--ink-2);font-size:12.5px;font-weight:700}
.nlw-foe__t{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 18px;padding:9px 10px 5px!important}
.nlw :is(.nlw-cl,.nlw-bk) .nlw-foe__t li{--f:#7a5a2a;display:grid;grid-template-columns:72px minmax(20px,1fr) 74px;gap:8px;align-items:center;padding:0;border:0;font-size:12.5px}
.nlw :is(.nlw-cl,.nlw-bk) .nlw-foe__t.exact li{grid-template-columns:72px minmax(20px,1fr) 24px 42px}.nlw :is(.nlw-cl,.nlw-bk) .nlw-foe__t .bad{--f:#b3301f}.nlw :is(.nlw-cl,.nlw-bk) .nlw-foe__t .good{--f:#1f7361}
.nlw-foe__bar{height:9px;padding:1px;border:1px solid #a58a55;border-radius:2px;background:repeating-linear-gradient(90deg,#e7dab6 0 calc(20% - 1px),#c9b482 calc(20% - 1px) 20%)}.nlw-foe__bar i{display:block;height:100%;margin:0;border-radius:1px;background:var(--f)}
.nlw .nlw-foe__t b{color:color-mix(in srgb,var(--f) 85%,#000);font-variant-numeric:lining-nums tabular-nums}.nlw .nlw-foe__t small{font-size:11.5px}
.nlw .nlw-cl p.nlw-foe__sum{padding:0 10px 6px;color:var(--ink-2);font-size:12px}
.nlw-foe__u{padding:5px 10px 6px;border-top:1px solid var(--rule)}.nlw-foe__u>div{display:flex;flex-wrap:wrap;gap:5px 12px}.nlw-foe__u span{display:inline-flex;align-items:center;gap:6px;font-size:13px}.nlw-foe__u .nlw-rank{width:19px;height:19px;font-size:11px;font-style:normal;line-height:19px}.nlw-foe__u em{color:var(--jade);font-size:12px;font-style:normal;font-weight:700}
.nlw-foe__c{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.nlw-foe__l{padding:6px 10px 7px;border-top:1px solid var(--rule)}.nlw-foe__l:only-child{grid-column:1/-1}.nlw-foe__l.w{background:color-mix(in srgb,var(--jade) 9%,var(--paper))}.nlw-foe__l.w h5{color:var(--jade)}
.nlw :is(.nlw-cl,.nlw-bk) .nlw-foe__l li{display:block;position:relative;padding:1px 0 2px 12px;border:0;font-size:13px;line-height:1.38}.nlw-foe__l li::before{content:"";position:absolute;left:1px;top:9px;width:5px;height:5px;transform:rotate(45deg);background:#a5762c}.nlw-foe__l.w li::before{background:var(--jade)}
.nlw :is(.nlw-cl,.nlw-bk) p.nlw-foe__n{margin:0;padding:6px 10px 7px;border-top:1px dashed var(--rule);color:var(--ink-2);font-size:12.5px;font-style:italic}
.nlw .nlw-cl__in>p.nlw-foe__n{margin-bottom:9px;padding:0 2px;border:0}
.nlw-cl__m{border:1px solid var(--rule);border-radius:4px;background:rgba(251,244,223,.55)}.nlw-cl .nlw-cl__m summary{min-height:34px;color:var(--ink);font-size:13.5px}.nlw-cl .nlw-cl__m summary:hover{background:rgba(201,162,75,.2)}.nlw-cl .nlw-cl__m summary small{color:var(--ink-2)}.nlw-cl .nlw-cl__m>summary::after{content:"▸";color:var(--ink-2)}.nlw-cl .nlw-cl__m[open]>summary::after{content:"▾"}.nlw-cl__m>div{padding:9px;border-top:1px solid var(--rule)}
.nlw-cl .nlw-set{margin-top:4px;border:0;font-size:12.5px}
@container (max-width:400px){.nlw .nlw-cl .nlw-tips li{flex-wrap:wrap}.nlw-tips .nlw-tips__do{display:flex;flex-basis:calc(100% - 34px);margin-left:34px}}
@container (max-width:470px){.nlw-foe__t,.nlw-foe__c{grid-template-columns:minmax(0,1fr)}}
.nlw-cl__notes{display:grid;gap:4px;color:var(--ink-2);font-size:12px;line-height:1.4}
.nlw-lead{margin:0 0 6px}.nlw-hint{margin:12px 0 8px}
.nlw-rest{width:100%;border-collapse:collapse;background:var(--paper)}.nlw-rest th,.nlw-rest td{padding:4px 10px;border:1px solid var(--rule);text-align:right;font-variant-numeric:lining-nums tabular-nums}
.nlw-rest em{color:var(--jade);font-style:normal;font-weight:700}.nlw-rest td:last-child{width:1%}.nlw-rest th{color:var(--red)}.nlw-rest tbody th{color:var(--ink);text-align:left}
@container (max-width:420px){.nlw-rest th,.nlw-rest td{padding:4px 5px}.nlw .nlw-rest .nlw-btn{padding-inline:7px}}

/* body */
.nlw-body{display:grid;grid-template-columns:minmax(112px,38%) minmax(0,1fr);gap:12px;align-items:start;padding:10px 12px;border:1px solid var(--rule);border-radius:4px;background:radial-gradient(circle at 19% 46%,#fffaf0,var(--paper) 45%)}
.nlw-body svg{display:block;width:100%;max-height:270px}
.nlw-body .part{fill:#d8c596;stroke:#6b4d22;stroke-width:1.6;stroke-linejoin:round}
.nlw-body .part.raw{fill:#cf3a30;stroke:#5c100c}.nlw-body .part.treated{fill:#e9ab55;stroke:#784a18}.nlw-body .part.healed{fill:#86c2ae;stroke:var(--jade)}.nlw-body .part.perm{fill:#77706a;stroke:#241f1a}
.nlw-body .line{fill:none;stroke:#6b4d22;stroke-opacity:.45;stroke-width:1.3;stroke-linecap:round}.nlw-body path.plate{fill:#dfe3e6;stroke:#4b5358;stroke-width:1}
.nlw-body .dot circle{stroke:#fff6e8;stroke-width:1.6}.nlw-body .dot text{font:700 10.5px Georgia,serif;fill:#fff6e8}
.nlw-num{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;color:#fff6e8;font-size:12px;font-weight:700}
.nlw .dot.raw circle{fill:#8c1d16}.nlw .dot.treated circle{fill:#94500c}.nlw .dot.healed circle{fill:var(--jade)}.nlw .dot.perm circle{fill:#37312c}
.nlw-num.raw,.nlw-heal .raw{background:#8c1d16}.nlw-num.treated,.nlw-heal .treated{background:#94500c}.nlw-num.healed,.nlw-heal .healed{background:var(--jade)}.nlw-num.perm{background:#37312c}
.nlw-body.whole{align-items:center}.nlw-body.whole svg{max-height:210px}.nlw .nlw-body__none{margin:4px 0 0}
.nlw .nlw-body__t{margin:0 0 6px;color:var(--red);font-size:14px;line-height:1.3}.nlw-body .nlw-good{margin:0}
.nlw-body .nlw-cond{grid-template-columns:30px minmax(0,1fr);gap:0 8px;min-height:38px;overflow-wrap:anywhere}.nlw-body .nlw-seal{width:30px;height:30px;font-size:16px}
.nlw-body [data-part]{cursor:pointer}.nlw-body .line,.nlw-body .plate{pointer-events:none}.nlw-body .reach{fill:none;stroke:transparent;stroke-width:14;pointer-events:stroke}
.nlw-body .part:hover{filter:brightness(1.08)}.nlw-body .part:focus{outline:none}.nlw-body .part[aria-pressed=true]{stroke:#d95328;stroke-width:3.2}.nlw-body .part:focus-visible{stroke:#d95328;stroke-width:3.2;stroke-dasharray:4 2}
.nlw-picked{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}.nlw .nlw-picked .nlw-body__t{margin:0}
.nlw .nlw-body .nlw-wounds{margin:0}.nlw-body .nlw-wounds li{display:block;padding:8px}.nlw-body .nlw-num{float:left;margin-right:7px}.nlw-body .nlw-heal{display:flex;clear:left;width:fit-content}.nlw-body .nlw-heal i{padding:0 5px}.nlw-body .nlw-wounds .nlw-btn{margin-top:6px}
.nlw .nlw-wounds{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}
.nlw-wounds li{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:9px;align-items:start;padding:8px 10px;border:1px solid var(--rule);border-radius:4px;background:var(--paper)}
.nlw-wound__h{margin-bottom:4px;line-height:1.35}.nlw-wounds .nlw-small{margin-top:4px}
.nlw-heal{display:inline-flex;overflow:hidden;border:1px solid #9e7a38;border-radius:3px;font-size:11.5px;font-weight:700}.nlw-heal i{padding:0 8px;font-style:normal;color:#7a6240}.nlw-heal i+i{border-left:1px solid #9e7a38}.nlw-heal .past{background:#e4d3a4}.nlw-heal .at{color:#fff6e8}
.nlw-new,.nlw-since{display:inline-block;font-size:11.5px;color:var(--ink-2);white-space:nowrap}.nlw-new{padding:0 6px;border-radius:3px;background:var(--red);color:#fff6e8;font-weight:700}
.nlw-changes{margin-bottom:12px;padding:7px 12px;border:1px solid #9e7a38;border-radius:4px;background:var(--paper)}.nlw-changes b{color:var(--ink-2);font-size:12px}
.nlw-changes li{padding-left:16px;text-indent:-16px;overflow-wrap:anywhere}.nlw-changes li::before{display:inline-block;width:16px;text-indent:0;font-weight:700}.nlw-changes .bad{color:var(--red)}.nlw-changes .bad::before{content:"▾"}.nlw-changes .good{color:var(--jade)}.nlw-changes .good::before{content:"▴"}
.nlw-tag{display:inline-block;padding:0 6px;border:1px solid #9e7a38;border-radius:3px;background:#f3e8c8;color:#5b3612;font-size:11.5px;font-weight:700;white-space:nowrap}
.nlw-tag--raw{border-color:#5c100c;background:#9e231c;color:#fff6e8}.nlw-tag--treated{border-color:#784a18;background:#a3560d;color:#fff6e8}.nlw-tag--healed{border-color:#10463b;background:var(--jade);color:#fff6e8}
.nlw-tag--unstable,.nlw-tag--studying{border:1px dashed #b8761c;background:repeating-linear-gradient(135deg,#f3d9a4 0 4px,#e9c27a 4px 8px);color:#5e3206}
.nlw-tag--mastered{border-color:#8a6414;background:linear-gradient(180deg,#ffe88a,#d3a03a);color:#2b1804}
.nlw-track{display:block;height:11px;overflow:hidden;border:1px solid #8a6a34;border-radius:3px;background:#cdb888}
.nlw-track i{display:block;height:100%;background:linear-gradient(180deg,#5fcbb0,#1f7361)}
.nlw .nlw-forms{margin:8px 0 0;padding:6px 12px;border:1px solid var(--rule);border-left:4px solid var(--gold);border-radius:4px;background:var(--paper)}.nlw-forms b{color:var(--red)}
`;
