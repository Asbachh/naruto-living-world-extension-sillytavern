/** Forms, switches and what moves. */
export const FORMS = `
/* forms */
.nlw-form{display:grid;gap:9px;margin:2px 0 10px;padding:10px 12px;border:1.5px solid #9e7a38;border-radius:4px;background:var(--paper)}.nlw-form>b{color:var(--red);font-size:14.5px}
.nlw-scroll-j .nlw-form{margin:0;border:0;background:none}
.nlw-vital{display:grid;grid-template-columns:62px minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center}
.nlw-fields{display:grid;grid-template-columns:1fr 1fr;gap:8px}.nlw-fields label{display:grid;gap:2px;min-width:0;color:var(--ink-2);font-size:12px;font-weight:700}.nlw-fields .wide{grid-column:1/-1}
.nlw input:not([type=checkbox]),.nlw select,.nlw textarea{width:100%;min-height:30px;padding:4px 8px;border:1px solid #8a6a34;border-radius:3px;background:#fffaf0;color:var(--ink);font:13px Georgia,serif}
.nlw ::placeholder{color:#7a6240;opacity:1}.nlw textarea{resize:vertical;line-height:1.4}
.nlw-set{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--rule)}.nlw .nlw-set select{width:auto}.nlw-set small{display:block;color:var(--ink-2);font-size:12.5px}.nlw-set:has(input:disabled){opacity:.5}
.nlw-sets .nlw-set{margin:0;border:0}.nlw-sets .nlw-set+.nlw-set{border-top:1px solid var(--rule)}.nlw-tools--note{align-items:center}
.nlw input[type=checkbox]{flex:none;width:18px;height:18px;accent-color:var(--red)}
@media (prefers-reduced-motion:reduce){.nlw-g.low .nlw-g__t{animation:none}}
`;
