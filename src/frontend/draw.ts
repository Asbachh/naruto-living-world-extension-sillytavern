/** Small helpers for the drawn crests and faces. */
const turn = (deg: number, inner: string) => `<g transform="rotate(${deg})">${inner}</g>`;
export const ring = (times: number, inner: string, from = 0) => Array.from({ length: times }, (_, i) => turn(from + (360 / times) * i, inner)).join("");
export const path = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}"${more}/>`;
export const ink = (d: string, color: string, width = 2, more = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
