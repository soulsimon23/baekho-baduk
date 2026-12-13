// Shared by the UI, rules and offline Worker. Widths are maxima, times are soft limits.
export const MAX_LEVEL = 15;
export const EXPERT = {
  11: {root:12, width:4, depth:3, ladder:10, nodes:  540, ms: 220},
  12: {root:14, width:5, depth:4, ladder:16, nodes: 1300, ms: 420},
  13: {root:16, width:5, depth:5, ladder:24, nodes: 3000, ms: 750},
  14: {root:18, width:6, depth:6, ladder:40, nodes: 6600, ms:1250},
  15: {root:22, width:7, depth:7, ladder:68, nodes:24000, ms:2000}
};
export function normalizeLevel(value){
  return Math.max(1,Math.min(MAX_LEVEL,Math.floor(Number(value))||5));
}
