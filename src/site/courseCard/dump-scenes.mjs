// src/site/courseCard/dump-scenes.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// src/site/courseCard/pixels.ts
var SCENE_W = 96;
var SCENE_H = 72;
var Pix = class _Pix {
  index;
  constructor(fill = 0) {
    this.index = new Uint8Array(SCENE_W * SCENE_H);
    if (fill) this.index.fill(fill);
  }
  clone() {
    const next = new _Pix(0);
    next.index.set(this.index);
    return next;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= SCENE_W || y >= SCENE_H) return -1;
    return this.index[y * SCENE_W + x];
  }
  set(x, y, color) {
    if (x < 0 || y < 0 || x >= SCENE_W || y >= SCENE_H) return;
    this.index[y * SCENE_W + x] = color;
  }
  fillRect(x, y, w, h, color) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) this.set(x + i, y + j, color);
    }
  }
  /** Letters missing from the map are left alone, so `.` can mean "keep what is there". */
  stamp(x, y, rows, map) {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      for (let i = 0; i < row.length; i++) {
        const color = map[row[i]];
        if (color === void 0) continue;
        this.set(x + i, y + j, color);
      }
    }
  }
  hline(x, y, w, color) {
    this.fillRect(x, y, w, 1, color);
  }
};
function rod(pix, x0, y0, x1, y1, light, mid, dark, edge) {
  const steps = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / steps);
    const y = Math.round(y0 + (y1 - y0) * i / steps);
    pix.set(x - 1, y, light);
    pix.set(x, y, mid);
    pix.set(x + 1, y, dark);
    pix.set(x + 2, y, edge);
  }
}
function shadeRim(pix, fill, edge, light, shadow) {
  const w = SCENE_W;
  const src = pix.index.slice();
  const isFill = (x, y) => x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H && src[y * w + x] === fill;
  for (let y = 0; y < SCENE_H; y++) {
    for (let x = 0; x < w; x++) {
      if (!isFill(x, y)) continue;
      if (!isFill(x - 1, y) || !isFill(x + 1, y) || !isFill(x, y - 1) || !isFill(x, y + 1)) {
        pix.set(x, y, edge);
      }
    }
  }
  const mid = pix.index.slice();
  const isEdge = (x, y) => x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H && mid[y * w + x] === edge;
  for (let y = 0; y < SCENE_H; y++) {
    for (let x = 0; x < w; x++) {
      if (mid[y * w + x] !== fill) continue;
      if (isEdge(x, y - 1) || isEdge(x - 1, y)) pix.set(x, y, light);
      else if (isEdge(x, y + 1) || isEdge(x + 1, y)) pix.set(x, y, shadow);
    }
  }
}
function outlineTouch(pix, fill, against, edge) {
  const w = SCENE_W;
  const src = pix.index.slice();
  const at = (x, y) => x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H ? src[y * w + x] : -1;
  for (let y = 0; y < SCENE_H; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) !== fill) continue;
      if (at(x - 1, y) === against || at(x + 1, y) === against || at(x, y - 1) === against || at(x, y + 1) === against) {
        pix.set(x, y, edge);
      }
    }
  }
}
function fillCircle(pix, cx, cy, r, color) {
  const r2 = r * r;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r2) pix.set(cx + x, cy + y, color);
    }
  }
}
var CORNER = [4, 2, 1, 1, 0];
function roundFace(pix, x, y, w, h, fill) {
  for (let row = 0; row < h; row++) {
    const fromTop = row < CORNER.length ? CORNER[row] : 0;
    const fromBottom = h - 1 - row < CORNER.length ? CORNER[h - 1 - row] : 0;
    const inset = Math.max(fromTop, fromBottom);
    pix.hline(x + inset, y + row, w - inset * 2, fill);
  }
}
function windowPane(pix, x, y, w, h, frame, glass, sky) {
  pix.fillRect(x, y, w, h, frame);
  pix.fillRect(x + 2, y + 2, w - 4, h - 4, glass);
  const mx = x + Math.floor(w / 2) - 1;
  const my = y + Math.floor(h / 2) - 1;
  pix.fillRect(mx, y + 2, 2, h - 4, frame);
  pix.fillRect(x + 2, my, w - 4, 2, frame);
  pix.fillRect(x + 3, y + 3, 2, Math.floor(h / 2) - 4, sky);
}
function keySpans(keys, y) {
  if (y < keys[0][0] || y > keys[keys.length - 1][0]) return null;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] < y) i += 1;
  const a = keys[i];
  const b = keys[i + 1];
  const span = b[0] - a[0] || 1;
  const t = (y - a[0]) / span;
  return [Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}
function bake(base, count, draw) {
  const frames = [];
  for (let i = 0; i < count; i++) {
    const pix = base.clone();
    draw(pix, i);
    frames.push(pix.index.slice());
  }
  return frames;
}

// src/site/courseCard/scenes/balance.ts
var PALETTE = [
  "#3a4550",
  "#5a6874",
  "#2a3238",
  "#5c4030",
  "#8a6848",
  "#3a4450",
  "#7c8894",
  "#d0d8e0",
  "#f4f7fa",
  "#7a5418",
  "#e4a848",
  "#ffe4b0",
  "#4a3828",
  "#8a6850",
  "#2e3840",
  "#14181c"
];
var EDGE = 15;
var TIP = [0, 2, 4, 2, 0, -2, -4, -2];
var PAN = [
  "oooooooooooo",
  "ollllllllloo",
  "odddddddddo.",
  ".odddddddo..",
  "..ooooooo..."
];
var PAN_MAP = { o: EDGE, l: 7, d: 5 };
function shop() {
  const pix = new Pix(0);
  pix.fillRect(0, 0, 96, 24, 1);
  pix.fillRect(0, 52, 96, 20, 3);
  pix.fillRect(0, 50, 96, 3, 4);
  pix.fillRect(8, 62, 80, 4, 2);
  for (let i = 0; i < 16; i++) {
    pix.hline(48 - i, 36 + i, i * 2, 5);
  }
  pix.fillRect(32, 52, 32, 4, EDGE);
  pix.fillRect(46, 30, 4, 8, 6);
  pix.fillRect(47, 30, 2, 8, 8);
  return pix;
}
var balanceScene = {
  id: "balance",
  palette: PALETTE,
  rest: [0, 4],
  frameMs: 150,
  frames: bake(shop(), TIP.length, (pix, frame) => {
    const dy = TIP[frame];
    const leftX = 18;
    const rightX = 78;
    const y0 = 28 + dy;
    const y1 = 28 - dy;
    const span = rightX - leftX;
    for (let i = 0; i <= span; i++) {
      const x = leftX + i;
      const y2 = Math.round(y0 + (y1 - y0) * i / span);
      pix.set(x, y2 - 1, 11);
      pix.set(x, y2, 10);
      pix.set(x, y2 + 1, 9);
      pix.set(x, y2 + 2, EDGE);
    }
    const hang = 12;
    const y = 28;
    pix.fillRect(leftX - 1, y + dy, 2, hang, 6);
    pix.fillRect(rightX - 1, y - dy, 2, hang, 6);
    pix.stamp(leftX - 6, y + dy + hang, PAN, PAN_MAP);
    pix.stamp(rightX - 6, y - dy + hang, PAN, PAN_MAP);
    pix.fillRect(leftX - 3, y + dy + hang - 4, 6, 4, 12);
    pix.fillRect(leftX - 2, y + dy + hang - 4, 4, 1, 13);
  })
};

// src/site/courseCard/scenes/die.ts
var PALETTE2 = [
  "#2e2040",
  "#4a3468",
  "#241830",
  "#6a4838",
  "#a07858",
  "#8a7a68",
  "#f0e6d4",
  "#fff8ee",
  "#2a2040",
  "#6a3048",
  "#d07080",
  "#a07828",
  "#ffe090",
  "#1e4038",
  "#f8f4ea",
  "#140c18"
];
var FACE = 6;
var EDGE2 = 15;
var PIP = 8;
var HOP = [0, -2, -4, -5, -3, -1, 0, 1];
var PIPS = [5, 5, 5, 3, 3, 2, 5, 5];
var PIP_DOT = ["ooooo", "odddo", "odddo", "odddo", "ooooo"];
function pip(pix, x, y) {
  pix.stamp(x, y, PIP_DOT, { o: EDGE2, d: PIP });
}
function facePips(pix, x, y, count) {
  const spots = {
    5: [
      [8, 8],
      [30, 8],
      [19, 18],
      [8, 28],
      [30, 28]
    ],
    3: [
      [8, 8],
      [19, 18],
      [30, 28]
    ],
    2: [
      [30, 8],
      [8, 28]
    ]
  };
  for (const [px, py] of spots[count] ?? []) pip(pix, x + px, y + py);
}
function table() {
  const pix = new Pix(0);
  pix.fillRect(0, 0, 96, 28, 1);
  pix.fillRect(0, 44, 96, 28, 13);
  pix.fillRect(0, 44, 96, 3, 3);
  pix.fillRect(6, 58, 28, 3, 4);
  pix.fillRect(8, 61, 24, 3, 3);
  for (let i = 0; i < 4; i++) {
    pix.fillRect(14, 36 - i * 3, 16, 3, i % 2 ? 12 : 11);
    pix.hline(14, 36 - i * 3, 16, 14);
  }
  pix.fillRect(70, 18, 16, 22, 9);
  pix.fillRect(72, 16, 12, 6, 10);
  pix.fillRect(74, 20, 8, 14, 2);
  return pix;
}
var dieScene = {
  id: "die",
  palette: PALETTE2,
  rest: [0, 6],
  frameMs: 90,
  frames: bake(table(), HOP.length, (pix, frame) => {
    const x = 36;
    const y = 22 + HOP[frame];
    roundFace(pix, x, y, 44, 42, FACE);
    shadeRim(pix, FACE, EDGE2, 7, 5);
    facePips(pix, x, y, PIPS[frame]);
  })
};

// src/site/courseCard/scenes/guitar.ts
var PALETTE3 = [
  "#123832",
  "#1c5048",
  "#0c2420",
  "#6a3a22",
  "#a85a32",
  "#d48458",
  "#f0b088",
  "#1a1014",
  "#6a2838",
  "#e07080",
  "#7a8088",
  "#e4e8ee",
  "#f8fafc",
  "#4a3024",
  "#c08058",
  "#140c10"
];
var WOOD = 4;
var EDGE3 = 15;
var HOLE = 7;
var BODY = [
  [0, 42, 54],
  [8, 40, 56],
  [14, 34, 62],
  [22, 18, 78],
  [30, 22, 74],
  [38, 30, 66],
  [46, 16, 80],
  [56, 12, 84],
  [71, 14, 86]
];
var AMP = [0, 2, 4, 2, 0, -2, -4, -2];
var ENV = [0, 0, 1, 2, 3, 3, 2, 1, 0, 0];
var GRAIN = [
  [22, 28, 10],
  [58, 34, 8],
  [24, 50, 14],
  [62, 58, 12],
  [30, 64, 9]
];
function body() {
  const pix = new Pix(0);
  pix.fillRect(0, 0, 96, 20, 1);
  pix.fillRect(0, 64, 96, 8, 2);
  for (let y = 0; y < 72; y++) {
    const span = keySpans(BODY, y);
    if (!span) continue;
    pix.hline(span[0], y, span[1] - span[0], WOOD);
  }
  shadeRim(pix, WOOD, EDGE3, 6, 3);
  for (const [x, y, len] of GRAIN) {
    for (let i = 0; i < len; i += 2) pix.set(x + i, y, 14);
  }
  for (const y of [4, 8, 12]) pix.hline(41, y, 14, 13);
  fillCircle(pix, 48, 46, 14, HOLE);
  fillCircle(pix, 48, 46, 11, 2);
  outlineTouch(pix, WOOD, HOLE, EDGE3);
  for (let a = 0; a < 24; a++) {
    if (a % 7 === 2) continue;
    const t = a / 24 * Math.PI * 2;
    pix.set(48 + Math.round(Math.cos(t) * 15), 46 + Math.round(Math.sin(t) * 15), a % 2 ? 9 : 8);
  }
  pix.set(40, 36, 6);
  pix.set(41, 35, 6);
  return pix;
}
function stringX(frame, step) {
  const env = ENV[Math.min(ENV.length - 1, step)];
  return 48 + Math.round(AMP[frame] * env / 3);
}
var guitarScene = {
  id: "guitar",
  palette: PALETTE3,
  rest: [0, 4],
  frameMs: 70,
  frames: bake(body(), AMP.length, (pix, frame) => {
    const top = 6;
    const bottom = 66;
    const steps = ENV.length - 1;
    for (let i = 0; i < steps; i++) {
      const y0 = Math.round(top + (bottom - top) * i / steps);
      const y1 = Math.round(top + (bottom - top) * (i + 1) / steps);
      const x0 = stringX(frame, i);
      const x1 = stringX(frame, i + 1);
      const rows = Math.max(1, y1 - y0);
      for (let k = 0; k <= rows; k++) {
        const x = Math.round(x0 + (x1 - x0) * k / rows);
        const y = y0 + k;
        pix.set(x, y, 12);
        pix.set(x + 1, y, 11);
        pix.set(x + 2, y, 10);
      }
    }
  })
};

// src/site/courseCard/scenes/knight.ts
var PALETTE4 = [
  "#121820",
  "#1c2838",
  "#2c3c50",
  "#243430",
  "#3c5048",
  "#d8d0b4",
  "#8a8470",
  "#4a3828",
  "#222a38",
  "#4a586c",
  "#8a98b0",
  "#d0d8e6",
  "#a08048",
  "#f0d498",
  "#10141c",
  "#0a0e14"
];
var EDGE4 = 15;
var STAND = [
  "..........oooo............",
  "........oolllloo..........",
  ".......olhhhhhlo..........",
  ".......olhhhlhlo..........",
  ".......olhhhhhlo..oo......",
  "........ollllloo.oloo.....",
  ".......oollllloo.oloo.....",
  ".....oollllllllo.ooo......",
  "....olllhhhhlllo..........",
  "...olllhhhhhhlllo.........",
  "..olllhhhhhhhhlllo........",
  "..olllhhhhhhhllloo........",
  "..ollllllllllloo..........",
  "...oollllllllo............",
  "....oollllllo.............",
  "....oollllllo.............",
  "...oolllllllo.............",
  "..oollllllllo.............",
  ".oollllllllllo............",
  "oollllllllllllo...........",
  "ooooooooooooooo..........."
];
var STEP = [
  "..........oooo............",
  "........oolllloo..........",
  ".......olhhhhhlo..........",
  ".......olhhhlhlo..........",
  ".......olhhhhhlo..oo......",
  "........ollllloo.oloo.....",
  ".......oollllloo.oloo.....",
  ".....oollllllllo.ooo......",
  "....olllhhhhlllo..........",
  "...olllhhhhhhlllo.........",
  "..olllhhhhhhhhlllo........",
  "..olllhhhhhhhllloo........",
  "..ollllllllllloo..........",
  "...oollllllloo............",
  "....oolllllloo............",
  ".....oollllllo............",
  "....oolllllllo............",
  "...oolllllllll............",
  "..oollllllllll............",
  ".oollllllllllll...........",
  "ooooooooooooooo..........."
];
var MAP = { o: EDGE4, l: 9, h: 11, g: 12 };
var MOVE = [
  [0, 0, 0],
  [2, 0, 1],
  [4, 0, 1],
  [6, -1, 1],
  [6, -4, 0],
  [4, -4, 0],
  [2, -3, 1],
  [0, -1, 1]
];
function night() {
  const pix = new Pix(0);
  pix.fillRect(0, 0, 96, 16, 1);
  pix.fillRect(0, 52, 96, 20, 3);
  pix.fillRect(8, 54, 28, 16, 4);
  pix.fillRect(40, 54, 28, 16, 14);
  pix.fillRect(68, 54, 22, 16, 4);
  pix.fillRect(40, 54, 28, 16, 12);
  pix.fillRect(42, 56, 24, 12, 4);
  windowPane(pix, 8, 6, 22, 26, 7, 1, 2);
  fillCircle(pix, 16, 14, 5, 5);
  pix.fillRect(14, 12, 2, 2, 6);
  pix.fillRect(28, 58, 18, 12, 4);
  pix.fillRect(48, 50, 18, 12, 13);
  return pix;
}
var knightScene = {
  id: "knight",
  palette: PALETTE4,
  rest: [0],
  frameMs: 140,
  frames: bake(night(), MOVE.length, (pix, frame) => {
    const [dx, dy, pose] = MOVE[frame];
    const rows = pose === 1 ? STEP : STAND;
    pix.stamp(36 + dx, 32 + dy, rows, MAP);
    pix.fillRect(40 + dx, 40 + dy, 3, 2, 13);
    pix.set(39 + dx, 41 + dy, 12);
  })
};

// src/site/courseCard/scenes/lens.ts
var PALETTE5 = [
  "#2c3c48",
  "#466070",
  "#f0c878",
  "#fff4d0",
  "#1c2830",
  "#6a5040",
  "#a07858",
  "#f2e6d2",
  "#c8b49a",
  "#2a3038",
  "#3a5870",
  "#8ab4d0",
  "#e4f4fc",
  "#ffe0a0",
  "#fffaf0",
  "#141210"
];
var EDGE5 = 15;
var PAPER = 7;
var GLASS = 11;
var LENS = [
  "......oooooooo......",
  "....oolllllllloo....",
  "...olllhhhhhhlllo...",
  "..olllhhhhhhhhlllo..",
  ".olllhhhhhhhhhhlllo.",
  ".olllhhhhhhhhhhlllo.",
  "olllhhhhhhhhhhhhlllo",
  "olllhhhhhhhhhhhhlllo",
  "olllhhhhhhhhhhhhlllo",
  ".olllhhhhhhhhhhlllo.",
  ".olllhhhhhhhhhhlllo.",
  "..olllhhhhhhhhlllo..",
  "...olllhhhhhhlllo...",
  "....oolllllllloo....",
  "......oooooooo......"
];
var LENS_MAP = { o: EDGE5, l: 10, h: GLASS };
var SLUG = [
  [10, 28],
  [22, 30],
  [34, 34],
  [46, 38],
  [58, 44],
  [46, 38],
  [34, 34],
  [22, 30]
];
function desk() {
  const pix = new Pix(0);
  pix.fillRect(0, 0, 96, 22, 1);
  pix.fillRect(0, 48, 96, 24, 5);
  pix.fillRect(0, 46, 96, 3, 6);
  windowPane(pix, 4, 4, 24, 28, 9, 4, 2);
  pix.fillRect(8, 8, 6, 6, 3);
  pix.fillRect(18, 18, 28, 4, 13);
  pix.fillRect(46, 22, 18, 3, 13);
  pix.fillRect(64, 26, 14, 3, 2);
  roundFace(pix, 22, 40, 58, 28, PAPER);
  shadeRim(pix, PAPER, 8, 14, 8);
  pix.stamp(38, 28, LENS, LENS_MAP);
  pix.fillRect(56, 34, 22, 5, 9);
  pix.fillRect(56, 35, 20, 3, 1);
  pix.fillRect(74, 33, 8, 7, 9);
  return pix;
}
var lensScene = {
  id: "lens",
  palette: PALETTE5,
  rest: [0],
  frameMs: 90,
  frames: bake(desk(), SLUG.length, (pix, frame) => {
    const [x, y] = SLUG[frame];
    pix.fillRect(x, y, 5, 3, 14);
    pix.fillRect(x + 1, y + 1, 3, 1, 3);
  })
};

// src/site/courseCard/scenes/orbit.ts
var PALETTE6 = [
  "#101828",
  "#1a3050",
  "#0c1420",
  "#8a8470",
  "#d8d0b4",
  "#f6f1e2",
  "#2a4080",
  "#7090e0",
  "#e0c080",
  "#4a3828",
  "#8a6848",
  "#2a3038",
  "#7a8898",
  "#d0a050",
  "#e8eef8",
  "#080c14"
];
var EDGE6 = 15;
var MOON = [
  ".....ooooooo.....",
  "...ooddddddddo...",
  "..odmmmmmmmmmdo..",
  ".odmmhhhhhmmmmdo.",
  ".odmhhhhhhmmmmdo.",
  "odmhhhhhhhmmmmmdo",
  "odmhhhhhhmmmmmmdo",
  "odmmhhhhmmmmmmmdo",
  "odmmmmmmmmmmmmmdo",
  ".odmmmmmmmmmmmdo.",
  ".odmmmmmmmmmmmdo.",
  "..odmmmmmmmmmdo..",
  "...ooddddddddo...",
  ".....ooooooo....."
];
var PLANET = [
  "..ooo..",
  ".ohhho.",
  "ohbbbho",
  "ohbbbho",
  "ohbbbho",
  ".ohhho.",
  "..ooo.."
];
var MOON_MAP = { o: EDGE6, d: 3, m: 4, h: 5 };
var PLANET_MAP = { o: EDGE6, h: 7, b: 8 };
var PATH = [
  [18, 30],
  [24, 24],
  [32, 20],
  [40, 22],
  [46, 28],
  [40, 34],
  [32, 36],
  [24, 34]
];
var STARS = [
  [8, 8],
  [30, 6],
  [44, 12],
  [12, 22],
  [52, 8]
];
function observatory() {
  const pix = new Pix(0);
  pix.fillRect(0, 0, 96, 48, 1);
  pix.fillRect(0, 46, 96, 26, 9);
  pix.fillRect(0, 46, 96, 4, 10);
  pix.fillRect(4, 4, 70, 40, 11);
  pix.fillRect(8, 8, 62, 32, 0);
  for (const [x, y] of STARS) {
    pix.fillRect(x, y, 2, 2, 14);
  }
  pix.stamp(58, 2, MOON, MOON_MAP);
  pix.fillRect(18, 44, 28, 8, 11);
  pix.fillRect(22, 40, 8, 10, 12);
  pix.fillRect(30, 36, 22, 6, 13);
  pix.fillRect(50, 34, 6, 8, 11);
  pix.fillRect(20, 52, 10, 16, 12);
  pix.fillRect(34, 54, 6, 14, 11);
  return pix;
}
var orbitScene = {
  id: "orbit",
  palette: PALETTE6,
  rest: [0],
  frameMs: 160,
  frames: bake(observatory(), PATH.length, (pix, frame) => {
    const [x, y] = PATH[frame];
    pix.stamp(x, y, PLANET, PLANET_MAP);
  })
};

// src/site/courseCard/scenes/pendulum.ts
var PALETTE7 = [
  "#3c261c",
  "#5c3a28",
  "#2a1812",
  "#1a3048",
  "#4a78a8",
  "#d5e2f0",
  "#6a442c",
  "#a86a3c",
  "#e0a868",
  "#3a2418",
  "#8a5c20",
  "#e8a848",
  "#ffe4b0",
  "#243848",
  "#6a8cb0",
  "#140e0c"
];
var WOOD2 = 6;
var EDGE7 = 15;
var GLASS2 = 13;
var BOB = [
  "....oooooo....",
  "..oodmmmmdo...",
  ".odmhhmmmmdo..",
  "odmhhhmmmmmdo.",
  "odmhhmmmmmmdo.",
  "odmmmmmmmmmdo.",
  ".odmmmmmmmdo..",
  "..odmmmmmdo...",
  "...oooooo....."
];
var BOB_MAP = { o: EDGE7, d: 10, m: 11, h: 12 };
var DX = [0, 3, 7, 11, 14, 11, 7, 3, 0, -3, -7, -11, -14, -11, -7, -3];
var RISE = [0, 0, 1, 2, 4, 2, 1, 0, 0, 0, 1, 2, 4, 2, 1, 0];
function room() {
  const pix = new Pix(0);
  pix.fillRect(0, 0, 96, 18, 1);
  pix.fillRect(0, 58, 96, 14, 2);
  pix.fillRect(0, 56, 96, 3, 9);
  windowPane(pix, 6, 10, 26, 32, 9, 3, 4);
  fillCircle(pix, 14, 20, 4, 5);
  pix.fillRect(12, 18, 2, 2, 14);
  pix.fillRect(40, 0, 56, 72, WOOD2);
  shadeRim(pix, WOOD2, EDGE7, 8, 9);
  fillCircle(pix, 68, 2, 16, 5);
  fillCircle(pix, 68, 2, 14, 13);
  pix.fillRect(67, 4, 2, 12, EDGE7);
  pix.fillRect(68, 4, 8, 2, EDGE7);
  pix.fillRect(50, 24, 40, 40, GLASS2);
  pix.fillRect(50, 24, 40, 2, EDGE7);
  pix.fillRect(50, 62, 40, 2, EDGE7);
  pix.fillRect(50, 24, 2, 40, EDGE7);
  pix.fillRect(88, 24, 2, 40, 9);
  pix.fillRect(52, 26, 1, 12, 14);
  return pix;
}
var pendulumScene = {
  id: "pendulum",
  palette: PALETTE7,
  rest: [0, 8],
  frameMs: 110,
  frames: bake(room(), DX.length, (pix, frame) => {
    const pivotX = 70;
    const pivotY = 28;
    const dx = DX[frame];
    const rise = RISE[frame];
    const endX = pivotX + dx;
    const endY = pivotY + 26 - rise;
    rod(pix, pivotX, pivotY, endX, endY, 12, 11, 10, EDGE7);
    fillCircle(pix, pivotX, pivotY, 2, 12);
    pix.stamp(endX - 7, endY - 2, BOB, BOB_MAP);
  })
};

// src/site/courseCard/scenes/tree.ts
var PALETTE8 = [
  "#5a90b8",
  "#9ec4de",
  "#2f648c",
  "#3a6848",
  "#68a060",
  "#3a2818",
  "#6a4830",
  "#b08058",
  "#1a4828",
  "#2f8844",
  "#70c070",
  "#d0ec90",
  "#4a3424",
  "#7a5840",
  "#8a4038",
  "#101810"
];
var EDGE8 = 15;
var LEAF = 9;
var LEAF_DARK = 8;
var LEAF_LIGHT = 10;
var WIND = [
  [0, 0],
  [1, 0],
  [2, 1],
  [1, 1],
  [0, 0],
  [-1, 1],
  [-2, 0],
  [-1, 0]
];
function canopy(pix, ox, oy, shift) {
  const clusters = [
    [30, 28, 14, LEAF_DARK, false],
    [48, 22, 16, LEAF, false],
    [62, 30, 12, LEAF_DARK, true],
    [40, 18, 10, LEAF_LIGHT, true],
    [54, 34, 11, LEAF, false],
    [36, 36, 9, LEAF_DARK, false]
  ];
  for (const [x, y, r, color, outer] of clusters) {
    const dx = outer ? shift[0] : Math.round(shift[0] / 2);
    const dy = outer ? shift[1] : 0;
    fillCircle(pix, ox + x + dx, oy + y + dy, r, color);
  }
  pix.fillRect(ox + 34, oy + 12, 4, 2, 11);
  pix.fillRect(ox + 32, oy + 16, 2, 2, 11);
}
function garden() {
  const pix = new Pix(0);
  pix.fillRect(0, 0, 96, 40, 1);
  pix.fillRect(0, 36, 96, 20, 2);
  pix.fillRect(0, 48, 96, 24, 3);
  pix.fillRect(0, 48, 96, 6, 4);
  pix.fillRect(0, 0, 8, 72, 12);
  pix.fillRect(88, 0, 8, 72, 12);
  pix.fillRect(0, 0, 96, 8, 12);
  pix.fillRect(0, 60, 96, 12, 13);
  pix.fillRect(36, 58, 24, 14, 14);
  pix.fillRect(40, 56, 16, 4, 5);
  pix.fillRect(44, 40, 8, 20, 6);
  pix.fillRect(44, 40, 2, 20, 7);
  pix.fillRect(50, 40, 2, 20, 5);
  pix.fillRect(50, 44, 14, 4, 6);
  pix.fillRect(50, 44, 14, 1, 7);
  pix.fillRect(60, 36, 4, 12, 6);
  return pix;
}
var treeScene = {
  id: "tree",
  palette: PALETTE8,
  rest: [0, 4],
  frameMs: 130,
  frames: bake(garden(), WIND.length, (pix, frame) => {
    canopy(pix, 0, 0, [WIND[frame][0], WIND[frame][1]]);
    const leafColors = /* @__PURE__ */ new Set([LEAF, LEAF_DARK, LEAF_LIGHT, 11]);
    const src = pix.index.slice();
    for (let y = 0; y < 72; y++) {
      for (let x = 0; x < 96; x++) {
        if (!leafColors.has(src[y * 96 + x])) continue;
        const neighbor = (nx, ny) => nx >= 0 && ny >= 0 && nx < 96 && ny < 72 && leafColors.has(src[ny * 96 + nx]);
        if (!neighbor(x - 1, y) || !neighbor(x + 1, y) || !neighbor(x, y - 1) || !neighbor(x, y + 1)) {
          pix.set(x, y, EDGE8);
        }
      }
    }
  })
};

// src/site/courseCard/scenes/index.ts
var SCENES = [
  pendulumScene,
  guitarScene,
  knightScene,
  lensScene,
  balanceScene,
  dieScene,
  orbitScene,
  treeScene
];
var BY_ID = new Map(SCENES.map((scene) => [scene.id, scene]));

// src/site/courseCard/dump-scenes.ts
var OUT = "C:/Users/thetj/syntax-next-planning/scratch/wave1/LIBRARY/round1";
function crc(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c >>> 1 ^ 3988292384 & -(c & 1);
  }
  const out = Buffer.alloc(4);
  out.writeUInt32BE(~c >>> 0);
  return out;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body2 = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([len, body2, crc(body2)]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 4 + 1);
    raw[row] = 0;
    rgba.copy(raw, row + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}
function rgbaOf(palette, indices, scale) {
  const w = 96 * scale;
  const h = 72 * scale;
  const buf = Buffer.alloc(w * h * 4);
  const rgb = palette.map((hex) => [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16)
  ]);
  for (let y = 0; y < 72; y++) {
    for (let x = 0; x < 96; x++) {
      const color = rgb[indices[y * 96 + x]] ?? [0, 0, 0];
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const o = ((y * scale + dy) * w + (x * scale + dx)) * 4;
          buf[o] = color[0];
          buf[o + 1] = color[1];
          buf[o + 2] = color[2];
          buf[o + 3] = 255;
        }
      }
    }
  }
  return buf;
}
mkdirSync(OUT, { recursive: true });
for (const scene of SCENES) {
  for (const frame of [0, 3]) {
    const scale = 4;
    const file = `${OUT}/${scene.id}-f${frame}.png`;
    writeFileSync(file, png(96 * scale, 72 * scale, rgbaOf(scene.palette, scene.frames[frame], scale)));
  }
}
console.log("wrote", OUT);
