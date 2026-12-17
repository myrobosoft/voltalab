/* =====================================================================
   رابط کاربری
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }
  for (const kid of kids.flat()) if (kid != null) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
}
const G = GRID;
let S = newCircuit();
const ST = {
  view: { x: 60, y: 40, z: 1 }, tool: 'select', armed: null, armedRot: 0, sel: null, sim: null, state: 'stopped', speed: 1, dtMode: 'auto', dtFixed: 50e-6,
  heat: false, wiring: null, drag: null, pan: null, hover: null, mouse: { x: 0, y: 0, gx: 0, gy: 0 }, dirty: true, junc: [], juncDirty: true, elOf: new Map(),
  last: 0, rate: 0, hold: false, holdT: 0, codeId: null, hist: [], hi: -1, warn: new Set(), tick: 0, errShown: new Set(), serialN: 0
};
const COL = {};
const hex2rgb = s => { s = s.trim(); if (s[0] === '#') { if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]; return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]; } return [128, 128, 128]; };
const mixc = (a, b, t) => { const r = hex2rgb(a), q = hex2rgb(b); return 'rgb(' + r.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',') + ')'; };
function readCols() {
  const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
  Object.assign(COL, { ink: g('--ink'), wire: g('--wire'), grid: g('--grid'), canvas: g('--canvas'), accent: g('--accent'), hot: g('--hot'), muted: g('--muted'), panel: g('--panel'), sel: g('--sel'), scope: g('--scope'), scopeGrid: g('--scope-grid'), ok: g('--ok') });
}
const SCOPE_COLS = ['#ffd23f', '#4fd1c5', '#ff6b8b', '#7bd88f', '#8ab4ff', '#ff9f43', '#c792ea', '#e6e6e6'];
