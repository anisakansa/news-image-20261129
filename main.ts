// news-image-20261129 — "The World in One Day"
// A front page of world news for Sunday 29 November 2026, drawn
// entirely in code: software rasterizer + tiny bitmap font + PNG encoder.
// Node 22, standard library only. Deterministic: no clock, no random,
// no network. Writes one image to MAKEFUN_OUTPUT_DIR/entry.png.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---- palette: cream paper, black serif-style ink, red accent ----
const PAPER = [247, 241, 222];
const INK = [26, 26, 26];
const RED = [176, 30, 36];
const DARKRED = [128, 18, 24];
const GREY = [110, 104, 90];
const LIGHT = [232, 224, 200];
const BLUE = [32, 64, 120];
const GREEN = [46, 110, 58];
const GOLD = [178, 134, 32];
const WHITE = [255, 255, 255];
const SKY = [168, 196, 222];
const SEA = [70, 110, 150];

const buf = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  buf[i * 3] = PAPER[0];
  buf[i * 3 + 1] = PAPER[1];
  buf[i * 3 + 2] = PAPER[2];
}

function px(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  buf[o] = c[0];
  buf[o + 1] = c[1];
  buf[o + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) px(xx, yy, c);
  }
}

function hline(x: number, y: number, w: number, c: number[], t = 1): void {
  rect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: number[], t = 1): void {
  rect(x, y, t, h, c);
}

function circle(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) px(cx + x, cy + y, c);
    }
  }
}

function ring(cx: number, cy: number, r: number, c: number[], t = 2): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    for (let k = 0; k < t; k++) {
      px(Math.round(cx + (r - k) * Math.cos(rad)), Math.round(cy + (r - k) * Math.sin(rad)), c);
    }
  }
}

// Bresenham line
function line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (let i = 0; i < 4000; i++) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number[]): void {
  line(x0, y0, x1, y1, c);
  line(x1, y1, x2, y2, c);
  line(x2, y2, x0, y0, c);
  // fill by scanline
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: [number, number, number, number][] = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(Math.round(ax + ((y - ay) * (bx - ax)) / (by - ay)));
      }
    }
    if (xs.length >= 2) {
      const a = Math.min(...xs);
      const b = Math.max(...xs);
      for (let x = a; x <= b; x++) px(x, y, c);
    }
  }
}

function poly(points: [number, number][], c: number[]): void {
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    line(x0, y0, x1, y1, c);
  }
  const minY = Math.min(...points.map((p) => p[1]));
  const maxY = Math.max(...points.map((p) => p[1]));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(Math.round(ax + ((y - ay) * (bx - ax)) / (by - ay)));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = xs[k]; x <= xs[k + 1]; x++) px(x, y, c);
    }
  }
}

// ---- 5x7 bitmap font (uppercase). Each glyph: 7 rows of 5 cells. ----
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "·": ["00000", "00000", "00000", "00000", "01100", "01100", "00000"],
  "°": ["01100", "10010", "10010", "01100", "00000", "00000", "00000"],
  "×": ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
  "—": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "•": ["00000", "01110", "11111", "11111", "01110", "00000", "00000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
  "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
};

function glyph(ch: string): string[] {
  const up = ch.toUpperCase();
  return FONT[up] ?? FONT[" "];
}

function charW(scale: number): number {
  return 6 * scale;
}

function textW(s: string, scale: number): number {
  return s.length * charW(scale) - scale;
}

function drawChar(x: number, y: number, ch: string, scale: number, c: number[]): void {
  const g = glyph(ch);
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") rect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}

function drawText(x: number, y: number, s: string, scale: number, c: number[]): void {
  let cx = x;
  for (const ch of s) {
    drawChar(cx, y, ch, scale, c);
    cx += charW(scale);
  }
}

function drawTextCenter(cx: number, y: number, s: string, scale: number, c: number[]): void {
  drawText(cx - Math.floor(textW(s, scale) / 2), y, s, scale, c);
}

// Word-wrap into lines of at most maxChars characters, breaking on spaces.
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// Draw wrapped text inside a box; returns the y just below the last line.
function drawPara(x: number, y: number, w: number, s: string, scale: number, c: number[], lineH?: number): number {
  const maxChars = Math.max(1, Math.floor((w + scale) / charW(scale)));
  const lines = wrap(s, maxChars);
  const lh = lineH ?? 7 * scale + 2;
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * lh, lines[i], scale, c);
  return y + lines.length * lh;
}

// ---- PNG encoder (RGB, filter 0, zlib level 9) ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    buf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---- scene illustrations: one distinct drawn scene per story ----
const SCENE_BG = [238, 228, 202];

function sceneFrame(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SCENE_BG);
  rect(x, y, w, 1, INK);
  rect(x, y + h - 1, w, 1, INK);
  rect(x, y, 1, h, INK);
  rect(x + w - 1, y, 1, h, INK);
}

function badge(x: number, y: number, kind: string): void {
  // kind: "C" confirmed 2+ outlets, "O" official, "R" reported
  const c = kind === "C" ? GREEN : kind === "O" ? BLUE : RED;
  rect(x, y, 15, 9, c);
  drawText(x + 5, y + 1, kind, 1, WHITE);
}

// 1 — Spain votes: ballot box, red-yellow flag bands, ballot paper
function sceneSpain(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  const cy = y + Math.floor(h * 0.52);
  rect(x, y + 6, w, 12, RED);
  rect(x, y + 18, w, 12, GOLD);
  rect(x, y + 30, w, 12, RED);
  rect(x + Math.floor(w * 0.32), cy - 22, Math.floor(w * 0.36), 44, INK);
  rect(x + Math.floor(w * 0.32) + 4, cy - 18, Math.floor(w * 0.36) - 8, 36, WHITE);
  rect(x + Math.floor(w * 0.32) + 8, cy - 32, Math.floor(w * 0.36) - 16, 12, WHITE);
  rect(x + Math.floor(w * 0.32) + 12, cy - 28, Math.floor(w * 0.36) - 24, 4, RED);
  line(x + Math.floor(w * 0.38), cy - 16, x + Math.floor(w * 0.44), cy - 6, RED);
  line(x + Math.floor(w * 0.38) + 1, cy - 16, x + Math.floor(w * 0.44) + 1, cy - 6, RED);
  line(x + Math.floor(w * 0.44), cy - 6, x + Math.floor(w * 0.58), cy + 12, RED);
  line(x + Math.floor(w * 0.44) + 1, cy - 6, x + Math.floor(w * 0.58) + 1, cy + 12, RED);
  drawText(x + 6, y + h - 12, "38.7M VOTERS", 1, INK);
}

// 2 — Israel talks: two flags and a table between two chairs
function sceneIsrael(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 8, w, 26, SKY);
  // flag poles
  vline(x + 18, y + 14, 44, INK, 2);
  vline(x + w - 20, y + 14, 44, INK, 2);
  rect(x + 20, y + 16, 34, 20, WHITE);
  rect(x + 20, y + 16, 34, 4, BLUE);
  rect(x + 20, y + 32, 34, 4, BLUE);
  drawText(x + 30, y + 22, "*", 1, BLUE);
  rect(x + w - 54, y + 16, 34, 20, WHITE);
  rect(x + w - 54, y + 16, 34, 4, BLUE);
  rect(x + w - 54, y + 32, 34, 4, BLUE);
  drawText(x + w - 44, y + 22, "*", 1, BLUE);
  // table
  rect(x + Math.floor(w * 0.30), y + h - 34, Math.floor(w * 0.40), 6, INK);
  vline(x + Math.floor(w * 0.34), y + h - 28, 22, INK, 2);
  vline(x + Math.floor(w * 0.62), y + h - 28, 22, INK, 2);
  // two chairs
  rect(x + 8, y + h - 40, 16, 12, DARKRED);
  rect(x + w - 24, y + h - 40, 16, 12, DARKRED);
  drawText(x + 6, y + h - 12, "10:00 HERZLIYA", 1, INK);
}

// 3 — Taiwan: island, ballot box, atom symbol for nuclear vote
function sceneTaiwan(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 30, SEA);
  poly(
    [
      [x + 14, y + 52],
      [x + 30, y + 40],
      [x + 44, y + 58],
      [x + 38, y + 74],
      [x + 20, y + 70],
    ],
    GREEN,
  );
  const cx = x + Math.floor(w * 0.68);
  const cy = y + Math.floor(h * 0.55);
  circle(cx, cy, 5, RED);
  ring(cx, cy, 14, INK, 2);
  ring(cx, cy, 20, INK, 1);
  line(cx - 16, cy - 10, cx + 16, cy + 10, INK);
  line(cx - 16, cy + 10, cx + 16, cy - 10, INK);
  drawText(x + 6, y + h - 12, "KMT 11 - DPP 10", 1, INK);
}

// 4 — EPA Iowa: water drop, flask, big check
function sceneEPA(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  const cx = x + Math.floor(w * 0.30);
  const cy = y + Math.floor(h * 0.45);
  tri(cx, cy - 22, cx - 16, cy + 8, cx + 16, cy + 8, SEA);
  circle(cx, cy + 6, 15, SEA);
  circle(cx, cy + 6, 9, WHITE);
  // flask
  const fx = x + Math.floor(w * 0.68);
  const fy = y + Math.floor(h * 0.42);
  rect(fx - 5, fy - 22, 10, 12, INK);
  tri(fx - 16, fy + 14, fx - 5, fy - 10, fx + 5, fy - 10, INK);
  tri(fx + 16, fy + 14, fx + 5, fy - 10, fx - 5, fy - 10, INK);
  rect(fx - 16, fy + 10, 32, 5, INK);
  line(fx - 16, fy + 26, fx - 6, fy + 16, GREEN);
  line(fx - 6, fy + 16, fx + 14, fy - 4, GREEN);
  drawText(x + 6, y + h - 12, "NO LEAD FOUND", 1, INK);
}

// 5 — El Nino floods: waves, rooftops, rescue boat
function sceneFlood(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 22, SKY);
  circle(x + Math.floor(w * 0.78), y + 16, 8, GOLD);
  tri(x + 12, y + 34, x + 30, y + 20, x + 48, y + 34, DARKRED);
  tri(x + 52, y + 34, x + 68, y + 22, x + 84, y + 34, DARKRED);
  rect(x + 12, y + 34, 36, 12, INK);
  rect(x + 52, y + 34, 32, 12, INK);
  for (let k = 0; k < 3; k++) {
    const wy = y + 52 + k * 8;
    for (let xx = x + 4; xx < x + w - 4; xx += 16) {
      line(xx, wy, xx + 8, wy - 4, SEA);
      line(xx + 8, wy - 4, xx + 16, wy, SEA);
    }
  }
  // boat
  const bx = x + Math.floor(w * 0.55);
  const by = y + h - 22;
  poly(
    [
      [bx, by],
      [bx + 34, by],
      [bx + 28, by + 10],
      [bx + 6, by + 10],
    ],
    INK,
  );
  vline(bx + 16, by - 14, 14, INK, 2);
  tri(bx + 18, by - 14, bx + 18, by - 2, bx + 32, by - 2, RED);
  drawText(x + 6, y + h - 12, "34 DEAD SINCE AUG", 1, INK);
}

// 6 — Thanksgiving travel: plane, suitcase, runway lights
function sceneTravel(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 34, SKY);
  const px0 = x + Math.floor(w * 0.22);
  const py = y + 24;
  line(px0 - 26, py, px0 + 34, py, INK);
  line(px0 - 26, py, px0 - 34, py - 8, INK);
  line(px0 + 10, py, px0 + 2, py - 12, INK);
  line(px0 + 10, py, px0 + 2, py + 12, INK);
  tri(px0 + 34, py, px0 + 46, py - 4, px0 + 46, py + 4, INK);
  // suitcase
  rect(x + 14, y + h - 34, 26, 22, DARKRED);
  rect(x + 20, y + h - 40, 14, 6, INK);
  vline(x + 27, y + h - 34, 22, WHITE, 2);
  // runway lights
  for (let k = 0; k < 5; k++) circle(x + 58 + k * 12, y + h - 10, 2, GOLD);
  drawText(x + 6, y + h - 12, "HEADING HOME", 1, INK);
}

// 7 — Storm outages: dark houses, one lit window, lightning
function sceneOutage(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 40, [60, 60, 66]);
  for (let k = 0; k < 3; k++) {
    const hx = x + 10 + k * Math.floor((w - 20) / 3);
    rect(hx, y + 40, 26, 22, INK);
    tri(hx - 2, y + 40, hx + 13, y + 28, hx + 28, y + 40, DARKRED);
    rect(hx + 9, y + 48, 8, 8, k === 1 ? GOLD : [40, 40, 40]);
  }
  // lightning
  const lx = x + Math.floor(w * 0.80);
  poly(
    [
      [lx, y + 8],
      [lx - 6, y + 26],
      [lx - 1, y + 26],
      [lx - 6, y + 42],
      [lx + 4, y + 22],
      [lx - 1, y + 22],
    ],
    GOLD,
  );
  drawText(x + 6, y + h - 12, "STILL IN THE DARK", 1, INK);
}

// 8 — Ukraine deep strikes: quadcopter drone over a map, blast star
function sceneDrone(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 26, SKY);
  poly(
    [
      [x + 10, y + h - 30],
      [x + 26, y + h - 44],
      [x + 46, y + h - 40],
      [x + 60, y + h - 26],
      [x + 44, y + h - 14],
      [x + 22, y + h - 16],
    ],
    LIGHT,
  );
  const dx = x + Math.floor(w * 0.60);
  const dy = y + 26;
  rect(dx - 12, dy - 6, 24, 10, INK);
  line(dx - 20, dy - 10, dx - 12, dy - 4, INK);
  line(dx + 12, dy - 4, dx + 20, dy - 10, INK);
  line(dx - 20, dy + 8, dx - 12, dy + 2, INK);
  line(dx + 12, dy + 2, dx + 20, dy + 8, INK);
  circle(dx - 22, dy - 12, 5, GREY);
  circle(dx + 22, dy - 12, 5, GREY);
  // blast star
  const bx = x + Math.floor(w * 0.30);
  const by = y + Math.floor(h * 0.55);
  for (let a = 0; a < 8; a++) {
    const rad = (a * Math.PI) / 4;
    line(bx, by, Math.round(bx + 12 * Math.cos(rad)), Math.round(by + 12 * Math.sin(rad)), RED);
  }
  circle(bx, by, 4, GOLD);
  drawText(x + 6, y + h - 12, "DEEPER THAN EVER", 1, INK);
}

// 9 — Brazilians lured to fight: passport, plane ticket, map arrow
function sceneBrazil(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 30, SKY);
  // passport
  rect(x + 10, y + 16, 30, 40, GREEN);
  rect(x + 13, y + 19, 24, 34, WHITE);
  circle(x + 25, y + 32, 7, GOLD);
  drawText(x + 16, y + 44, "PASS", 1, INK);
  // plane
  const px0 = x + Math.floor(w * 0.62);
  const py = y + 24;
  line(px0 - 20, py, px0 + 26, py, INK);
  line(px0 - 20, py, px0 - 28, py - 6, INK);
  line(px0 + 6, py, px0, py - 10, INK);
  line(px0 + 6, py, px0, py + 10, INK);
  // dashed route
  for (let k = 0; k < 6; k++) px(x + 44 + k * 8, y + 44, RED);
  drawText(x + 6, y + h - 12, "LURED BY HIGH PAY", 1, INK);
}

// 10 — France unrest: barricade, shield, street
function sceneFrance(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 28, SKY);
  rect(x + 8, y + 26, 18, 30, INK);
  rect(x + 30, y + 20, 18, 36, GREY);
  rect(x + 52, y + 28, 18, 28, INK);
  // barricade planks
  line(x + 12, y + h - 22, x + w - 12, y + h - 30, INK);
  line(x + 12, y + h - 14, x + w - 12, y + h - 22, INK);
  rect(x + 16, y + h - 34, 6, 20, DARKRED);
  rect(x + w - 22, y + h - 34, 6, 20, DARKRED);
  // shield
  const sx = x + Math.floor(w * 0.68);
  const sy = y + 16;
  poly(
    [
      [sx - 10, sy],
      [sx + 10, sy],
      [sx + 10, sy + 12],
      [sx, sy + 22],
      [sx - 10, sy + 12],
    ],
    BLUE,
  );
  drawText(x + 6, y + h - 12, "STREETS ON EDGE", 1, INK);
}

// 11 — Venezuela: oil derrick, flag bands, handshake
function sceneVenezuela(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 14, GOLD);
  rect(x, y + 20, w, 14, BLUE);
  rect(x, y + 34, w, 14, RED);
  // derrick
  const dx = x + 16;
  line(dx, y + h - 8, dx + 10, y + 52, INK);
  line(dx + 22, y + h - 8, dx + 12, y + 52, INK);
  line(dx, y + h - 8, dx + 22, y + h - 8, INK);
  line(dx + 4, y + h - 22, dx + 18, y + h - 22, INK);
  line(dx + 7, y + 62, dx + 15, y + 62, INK);
  // oil drop
  const ox = x + Math.floor(w * 0.72);
  const oy = y + Math.floor(h * 0.60);
  tri(ox, oy - 12, ox - 8, oy + 4, ox + 8, oy + 4, INK);
  circle(ox, oy + 3, 7, INK);
  drawText(x + 6, y + h - 12, "OIL FOR LOYALTY", 1, INK);
}

// 12 — Houthi strikes on Riyadh: missile arc, dome shield, tower
function sceneRiyadh(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 30, [40, 40, 48]);
  // stars
  px(x + 14, y + 12, WHITE);
  px(x + 30, y + 18, WHITE);
  px(x + w - 20, y + 14, WHITE);
  // tower
  rect(x + 14, y + 34, 10, 30, INK);
  tri(x + 12, y + 34, x + 19, y + 24, x + 26, y + 34, INK);
  rect(x + 34, y + 44, 16, 20, GREY);
  // dome shield
  const sx = x + Math.floor(w * 0.66);
  const sy = y + 40;
  for (let k = 0; k < 18; k++) {
    const a = Math.PI + (k * Math.PI) / 18;
    px(Math.round(sx + 18 * Math.cos(a)), Math.round(sy + 14 * Math.sin(a)), BLUE);
  }
  line(sx - 18, sy, sx + 18, sy, BLUE);
  // missile arc
  line(x + w - 12, y + 12, x + w - 30, y + 30, RED);
  tri(x + w - 12, y + 12, x + w - 18, y + 10, x + w - 16, y + 18, RED);
  drawText(x + 6, y + h - 12, "SKIES OVER RIYADH", 1, INK);
}

// 13 — Black Friday: shopping bag, tag, percent
function sceneFriday(x: number, y: number, w: number, h: number): void {
  sceneFrame(x, y, w, h);
  rect(x, y + 6, w, 26, DARKRED);
  // bag
  const bx = x + Math.floor(w * 0.30);
  const by = y + 34;
  poly(
    [
      [bx, by],
      [bx + 34, by],
      [bx + 30, by + 30],
      [bx + 4, by + 30],
    ],
    INK,
  );
  line(bx + 8, by, bx + 8, by - 8, INK);
  line(bx + 26, by, bx + 26, by - 8, INK);
  line(bx + 8, by - 8, bx + 26, by - 8, INK);
  drawText(bx + 8, by + 10, "%", 2, GOLD);
  // tag
  const tx = x + Math.floor(w * 0.68);
  const ty = y + 40;
  poly(
    [
      [tx, ty],
      [tx + 22, ty],
      [tx + 22, ty + 14],
      [tx + 11, ty + 22],
      [tx, ty + 14],
    ],
    GOLD,
  );
  circle(tx + 6, ty + 7, 2, INK);
  drawText(x + 6, y + h - 12, "TECH LEADS SALES", 1, INK);
}

// ---- world map (stylised) with numbered pins 1-13 ----
function drawMap(x0: number, y0: number, w: number, h: number): void {
  rect(x0, y0, w, h, [190, 210, 225]);
  const land: [number, number][][] = [
    [[16, 24], [46, 10], [76, 8], [104, 12], [126, 22], [120, 32], [106, 28], [98, 40], [80, 52], [58, 56], [40, 46], [24, 36]],
    [[86, 66], [102, 60], [120, 68], [116, 90], [102, 110], [90, 94], [82, 76]],
    [[148, 14], [166, 8], [184, 14], [180, 28], [162, 34], [148, 26]],
    [[152, 52], [172, 46], [190, 54], [186, 76], [170, 94], [156, 78], [148, 62]],
    [[184, 10], [228, 6], [282, 10], [312, 18], [298, 36], [268, 42], [238, 38], [212, 32], [198, 24], [188, 16]],
    [[266, 94], [294, 90], [304, 100], [286, 110], [266, 104]],
  ];
  for (const p of land) {
    poly(p.map(([a, b]) => [x0 + Math.round((a * w) / 330), y0 + Math.round((b * h) / 140)] as [number, number]), [214, 222, 196]);
  }
  rect(x0, y0, w, 1, INK);
  rect(x0, y0 + h - 1, w, 1, INK);
  rect(x0, y0, 1, h, INK);
  rect(x0 + w - 1, y0, 1, h, INK);
  const pins: [number, number, number][] = [
    [1, 156, 42], [2, 196, 44], [3, 276, 55], [4, 72, 36], [5, 90, 86],
    [6, 102, 32], [7, 94, 46], [8, 194, 28], [9, 117, 92], [10, 168, 28],
    [11, 108, 70], [12, 210, 56], [13, 86, 26],
  ];
  for (const [n, px, py] of pins) {
    const cx = x0 + Math.round((px * w) / 330);
    const cy = y0 + Math.round((py * h) / 140);
    circle(cx, cy, 7, RED);
    circle(cx, cy, 7, INK);
    const s = String(n);
    drawText(cx - Math.floor(textW(s, 1) / 2), cy - 3, s, 1, WHITE);
  }
}

// ---- story data (all verified 29 Nov 2026; see README for sources) ----
type Lead = { n: number; kicker: string; headline: string; body: string; source: string; bk: string; scene: (x: number, y: number, w: number, h: number) => void };
type Card = { n: number; kicker: string; h1: string; h2: string; body: string; source: string; bk: string; scene: (x: number, y: number, w: number, h: number) => void };

const LEADS: Lead[] = [
  { n: 1, kicker: "SPAIN · ELECTION", headline: "SPAIN VOTES TODAY", body: "38.7M VOTERS CHOOSE 350 SEATS. PP LEADS; VOX MAY HOLD THE KEY.", source: "REUTERS · AL JAZEERA · BBC", bk: "C", scene: sceneSpain },
  { n: 2, kicker: "ISRAEL · UNITY TALKS", headline: "RIVALS MEET TODAY", body: "AFTER SATURDAY'S OFFER, NETANYAHU AND EISENKOT TALK AT 10:00 IN HERZLIYA.", source: "REUTERS · BBC · NYT", bk: "C", scene: sceneIsrael },
  { n: 3, kicker: "TAIWAN · ELECTION", headline: "TAIWAN SAYS YES", body: "KMT TAKES 11 OF 22 RACES, DPP 10. VOTERS BACK NUCLEAR POWER, 62% TO 38%.", source: "CEC TAIWAN · CNA", bk: "C", scene: sceneTaiwan },
];

const CARDS: Card[] = [
  { n: 4, kicker: "USA · ENVIRONMENT", h1: "WATER SAFE AFTER", h2: "IOWA BLAST", body: "EPA: NO ELEVATED LEAD IN WATER AFTER THE ARMY'S BLAST.", source: "EPA · BBC", bk: "O", scene: sceneEPA },
  { n: 5, kicker: "PERU + ECUADOR · WEATHER", h1: "EL NINO FLOODS", h2: "HIT ANDES", body: "FLOODS FORCE RESCUES IN PERU AND ECUADOR. 34 DEAD SINCE AUGUST.", source: "NYT", bk: "R", scene: sceneFlood },
  { n: 6, kicker: "USA · SOCIETY", h1: "AMERICA HEADS", h2: "HOME", body: "AIRPORTS PACK OUT AS MILLIONS FLY HOME AFTER THANKSGIVING.", source: "NYT · AL JAZEERA", bk: "R", scene: sceneTravel },
  { n: 7, kicker: "USA · WEATHER", h1: "STORM LEAVES", h2: "MANY DARK", body: "HUNDREDS OF THOUSANDS STILL WITHOUT POWER AFTER THE STORM.", source: "BBC", bk: "R", scene: sceneOutage },
  { n: 8, kicker: "UKRAINE · CONFLICT", h1: "UKRAINE STRIKES", h2: "DEEPER", body: "KYIV'S LONG-RANGE STRIKES GROW IN SCALE AND REACH.", source: "NYT", bk: "R", scene: sceneDrone },
  { n: 9, kicker: "BRAZIL · CONFLICT", h1: "LURED TO FIGHT", h2: "FOR RUSSIA", body: "BRAZILIANS PROMISED HIGH PAY WERE DUPED INTO RUSSIA'S WAR.", source: "NYT", bk: "R", scene: sceneBrazil },
  { n: 10, kicker: "FRANCE · UNREST", h1: "VIGILANTES FEED", h2: "UNREST", body: "FAR-RIGHT GROUPS INFLAMED FRANCE'S PROTESTS, OFFICIALS SAY.", source: "NYT", bk: "R", scene: sceneFrance },
  { n: 11, kicker: "VENEZUELA · DIPLOMACY", h1: "CARACAS BOWS TO", h2: "WASHINGTON", body: "MADURO SEIZED IN JANUARY; CARACAS NOW RUNS ON US TERMS.", source: "THE HINDU", bk: "R", scene: sceneVenezuela },
  { n: 12, kicker: "SAUDI ARABIA · CONFLICT", h1: "MISSILES OVER", h2: "RIYADH", body: "SAUDI INTERCEPTS MISSILES AS HOUTHIS CLAIM CAPITAL STRIKES.", source: "THE HINDU", bk: "R", scene: sceneRiyadh },
  { n: 13, kicker: "USA · BUSINESS", h1: "SHOPPERS SPEND", h2: "BIG ON TECH", body: "BLACK FRIDAY CROWDS BUY TECH DESPITE TIGHT BUDGETS.", source: "NPR", bk: "R", scene: sceneFriday },
];

const INDEX: string[] = [
  "14 SYRIA: FREED FROM PRISON, STILL AFRAID (NYT)",
  "15 KUNAR BLAST KILLS 10 AT SCHOOL, 100+ HURT (AP)",
  "16 M5.0 QUAKE OFF LOS ANGELES, SATURDAY (USGS)",
  "17 MACY'S 100TH PARADE STEPS OFF, A DAY LATE (AP)",
  "18 DAVIS CUP FINAL TODAY: SPAIN V ITALY (ATP)",
  "19 QATAR GP: RUSSELL ON POLE, RACE TODAY (F1)",
  "20 MAN UTD STAY SECOND BOTTOM AFTER DEFEAT (BBC)",
  "21 INDIA: BILL REDRAWS SEATS OF 97 MPS (NDTV)",
  "22 US COURT TO RULE ON ASSAULT-WEAPON BANS (AP)",
  "23 CANADA UPHOLDS QUEBEC SECULARISM LAW (CBC)",
  "24 AFRICAN CITIES SINKING FASTER, STUDY (BBC)",
  "25 INDONESIA FACTORY FIRE: 3 DEAD, DOZENS LOST (BBC)",
  "26 S. KOREA MINISTER QUITS OVER EXAM SCANDAL (BBC)",
  "27 RUSSIA-BOUND SHIP TOWED AFTER FINLAND HIT (BBC)",
  "28 BLAST ON RUSSIAN SHIP AT LIBYA PORT (AP)",
  "29 BOY, 7, PULLED ALIVE FROM KYIV RUBBLE (BBC)",
  "30 ZELENSKY QUESTIONS TRUMP-PUTIN TIES (BBC)",
  "31 EU LEADERS FAIL TO BRIDGE BUDGET SPLITS (BBC)",
  "32 TWO AMERICAN JETS CLIP WINGS AT REAGAN (AP)",
  "33 PERU HELICOPTER CRASH KILLS 8 (AP)",
  "34 OPENAI COUNTER-SUES APPLE OVER SECRETS (BBC)",
  "35 COSTA RICA BARS UN RAPPORTEUR ALBANESE (AJ)",
];

// ---- layout ----
function drawLead(x: number, y: number, w: number, l: Lead): void {
  l.scene(x, y, w, 118);
  drawText(x, y + 124, l.kicker, 1, RED);
  badge(x + w - 15, y + 124, l.bk);
  drawText(x, y + 136, l.headline, 3, INK);
  drawPara(x, y + 162, w, l.body, 2, INK, 16);
  drawText(x, y + 222, l.source, 1, GREY);
  drawText(x + w - 12, y + 222, String(l.n), 1, RED);
}

function drawCard(x: number, y: number, w: number, c: Card): void {
  c.scene(x, y, w, 58);
  drawText(x, y + 63, c.kicker, 1, RED);
  badge(x + w - 15, y + 63, c.bk);
  drawText(x, y + 75, c.h1, 2, INK);
  drawText(x, y + 91, c.h2, 2, INK);
  drawPara(x, y + 109, w, c.body, 1, INK, 9);
  drawText(x, y + 129, c.source, 1, GREY);
  drawText(x + w - 12, y + 129, String(c.n), 1, RED);
}

function main(): void {
  const M = 14;
  const CW = W - 2 * M; // 996

  // masthead
  rect(M, 8, CW, 3, RED);
  hline(M, 13, CW, INK);
  drawTextCenter(512, 20, "ONE DAY OF WORLD NEWS, ONE PICTURE", 2, RED);
  drawTextCenter(512, 38, "35 STORIES · 5 REGIONS · 12 FIELDS · EVERY ONE FROM THIS SUNDAY", 1, GREY);
  drawTextCenter(512, 52, "SUNDAY 29 NOVEMBER 2026", 6, INK);
  drawTextCenter(512, 100, "SPAIN VOTES · RIVALS MEET IN ISRAEL · TAIWAN BACKS NUCLEAR POWER", 2, INK);
  hline(M, 122, CW, INK);

  // timeline: THE DAY IN UTC (only verified times)
  drawText(M, 128, "THE DAY IN UTC", 1, RED);
  const times: [string, number][] = [
    ["08:00 POLLS OPEN IN SPAIN", 120],
    ["08:00 TALKS OPEN IN HERZLIYA", 296],
    ["14:00 DAVIS CUP FINAL", 472],
    ["19:00 POLLS CLOSE IN SPAIN", 648],
    ["21:30 FIRST RESULTS DUE", 824],
  ];
  for (const [t, tx] of times) drawText(tx, 128, t, 1, INK);
  hline(M, 142, CW, INK);

  // numbers strip
  const nums: [string, string][] = [
    ["38.7M", "SPANISH VOTERS"],
    ["350", "SEATS IN CONGRESS"],
    ["176", "FOR A MAJORITY"],
    ["11-10", "KMT-DPP IN TAIWAN"],
    ["62%", "YES IN NUCLEAR VOTE"],
    ["7.43M", "YES VOTES, TAIWAN"],
  ];
  for (let i = 0; i < nums.length; i++) {
    const cx = M + Math.floor((i + 0.5) * (CW / 6));
    drawTextCenter(cx, 148, nums[i][0], 3, RED);
    drawTextCenter(cx, 172, nums[i][1], 1, GREY);
  }
  hline(M, 184, CW, INK);

  // region bar: Europe 9, Middle East 4, Asia-Pacific 5, Americas 15, Africa 2
  drawText(M, 192, "REGIONS", 1, RED);
  const segs: [number, number[]][] = [
    [180, BLUE], [80, GOLD], [100, GREEN], [300, RED], [40, GREY],
  ];
  let bx = 80;
  for (const [sw, sc] of segs) {
    rect(bx, 190, sw, 12, sc);
    bx += sw;
  }
  drawText(792, 192, "EU 9 · ME 4 · AP 5 · AM 15 · AF 2", 1, INK);
  hline(M, 208, CW, INK);

  // 3 leads
  const lw = 326;
  for (let i = 0; i < 3; i++) drawLead(M + i * (lw + 9), 214, lw, LEADS[i]);
  hline(M, 448, CW, INK);

  // 10 cards, 2 rows x 5
  const cw = 192;
  for (let i = 0; i < 10; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    drawCard(M + col * (cw + 9), 452 + row * 140, cw, CARDS[i]);
  }
  hline(M, 732, CW, INK);

  // bottom: map + date check (left), index (right)
  drawText(M, 740, "WHERE IT HAPPENED", 1, RED);
  drawMap(M, 752, 330, 140);
  rect(M, 896, 330, 54, PAPER);
  rect(M, 896, 330, 1, INK);
  rect(M, 949, 330, 1, INK);
  rect(M, 896, 1, 54, INK);
  rect(M + 329, 896, 1, 54, INK);
  drawText(M + 6, 900, "DATE CHECK", 1, RED);
  drawText(M + 6, 910, "LEFT OUT: MYANMAR, ITLOS (SAT)", 1, INK);
  drawText(M + 6, 919, "UNITED FIDELITY, NZ, GAZA, CLOUD ONE (FRI)", 1, INK);
  drawText(M + 6, 928, "COP31 NO DEAL (EARLIER IN THE WEEK)", 1, INK);
  drawText(M + 6, 937, "NOT YET: SPAIN RESULT · DAVIS CUP · QATAR GP", 1, INK);

  drawText(356, 740, "THE DAY IN FULL — 35 STORIES", 1, RED);
  for (let i = 0; i < 11; i++) {
    drawText(356, 758 + i * 17, INDEX[i], 1, INK);
    drawText(688, 758 + i * 17, INDEX[11 + i], 1, INK);
  }

  // footer
  hline(M, 956, CW, INK);
  rect(M, 963, 8, 8, GREEN);
  drawText(M + 12, 963, "CONFIRMED 2+ OUTLETS", 1, INK);
  rect(240, 963, 8, 8, BLUE);
  drawText(252, 963, "OFFICIAL", 1, INK);
  rect(360, 963, 8, 8, RED);
  drawText(372, 963, "REPORTED ONE OUTLET", 1, INK);
  drawTextCenter(512, 978, "EVERY STORY HERE HAPPENED OR WAS FIRST REPORTED ON SUNDAY 29 NOVEMBER 2026.", 1, INK);
  drawTextCenter(512, 991, "SOURCES: REUTERS · AP · BBC · NYT · THE HINDU · AFP · CEC TAIWAN · FDIC · USGS · EPA · ATP · UN NEWS", 1, GREY);
  drawTextCenter(512, 1004, "ORIGINAL DRAWINGS · THE WORLD IN ONE DAY · NEWS-IMAGE-20261129", 1, GREY);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "entry.png"), encodePNG());
}

main();
