import sharp from 'sharp';
import { access, readFile, writeFile } from 'node:fs/promises';
import { here } from './data.mjs';

// Seven rows of five-bit glyphs. Remove accents only for the pixel wordmark.
const glyphs = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  0: [14, 17, 19, 21, 25, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [14, 16, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 1, 14],
  '-': [0, 0, 0, 31, 0, 0, 0],
};
export function wordmark(name) {
  const letters = [...name.trim().toUpperCase().replaceAll('Đ', 'D').normalize('NFD').replace(/\p{M}/gu, '')];
  if (!letters.length || letters.length > 8 || letters.some((c) => !glyphs[c]))
    throw Error('Use 1–8 letters or digits for name.');
  return letters.map((c) => glyphs[c]);
}

export function computer(initial) {
  const grid = new Uint8Array(1600);
  function paint(x, y, w, h, shade) {
    for (let j = y; j < y + h; j++) grid.fill(shade, j * 40 + x, j * 40 + x + w);
  }
  // A small CRT with a stepped bezel, vent slots and a sloped keyboard.
  paint(9, 4, 22, 25, 4);
  paint(7, 6, 26, 21, 4);
  paint(8, 5, 24, 23, 5);
  paint(9, 5, 20, 22, 6);
  paint(8, 6, 22, 20, 6);
  paint(10, 4, 18, 1, 7);
  paint(7, 7, 1, 18, 7);
  paint(29, 6, 1, 20, 5);
  paint(31, 8, 2, 17, 3);
  for (let i = 0; i < 4; i++) paint(31, 10 + i * 2, 2, 1, 1);
  paint(10, 7, 18, 15, 4);
  paint(9, 8, 20, 13, 4);
  paint(10, 8, 18, 13, 2);
  paint(11, 9, 16, 11, 1);
  paint(12, 10, 3, 1, 3);
  paint(11, 11, 1, 2, 3);
  const m = wordmark(initial)[0];
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 5; x++) if (m[y] & (16 >> x)) paint(14 + x * 2, 11 + y, 2, 1, 7);
  paint(11, 23, 2, 2, 4);
  paint(18, 24, 9, 1, 2);
  paint(9, 27, 20, 1, 5);
  paint(11, 29, 17, 2, 3);
  paint(12, 29, 14, 1, 2);
  for (let i = 0; i < 3; i++) {
    paint(7 - i, 31 + i, 25 + i * 2, 1, 6);
    for (let x = 8 - i; x <= 30 + i; x += 3) paint(x, 31 + i, 2, 1, 3);
  }
  paint(4, 34, 31, 1, 6);
  paint(13, 34, 12, 1, 4);
  paint(5, 35, 29, 1, 4);
  for (const [x, y, r] of [
    [4, 10, 2],
    [35, 27, 2],
    [34, 4, 1],
    [3, 24, 1],
  ]) {
    paint(x - r, y, 2 * r + 1, 1, 5);
    paint(x, y - r, 1, 2 * r + 1, 5);
    paint(x, y, 1, 1, 7);
  }
  return grid;
}

// Levels 1..7 run from the darkest to lightest visible tone. Zero is the empty background.
export async function portrait({ photo, name }) {
  const src = here(photo.file);
  try {
    await access(src);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    try {
      const saved = (await readFile(here('portrait.txt'), 'utf8')).replace(/\s/g, '');
      if (!/^[0-7]{1600}$/.test(saved)) throw Error('Invalid portrait grid');
      return { grid: Uint8Array.from(saved, Number), fallback: false };
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      return { grid: computer(name[0]), fallback: true };
    }
  }
  const { data, info } = await sharp(await readFile(src))
    .autoOrient()
    .removeAlpha()
    .toColourspace('srgb')
    .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const size = Math.max(1, Math.floor(Math.min(width, height) / Math.max(1, photo.zoom)));
  const offset = (edge, center) => Math.max(0, Math.min(edge - size, Math.round(edge * center - size / 2)));
  const rgb = await sharp(data, { raw: info })
    .extract({
      left: offset(width, photo.centerX),
      top: offset(height, photo.centerY),
      width: size,
      height: size,
    })
    .resize(40, 40, { fit: 'fill' })
    .raw()
    .toBuffer();
  const pixels = Array.from({ length: 1600 }, (_, i) => [...rgb.subarray(3 * i, 3 * i + 3)]);
  // Flood-fill only flat, border-connected areas, preserving highlights on the face.
  const empty = new Set();
  const dist = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
  for (const start of [0, 39, 1560, 1599]) {
    const todo = [start],
      seen = new Set();
    while (todo.length) {
      const i = todo.pop();
      if (seen.has(i) || dist(pixels[i], pixels[start]) > 42) continue;
      seen.add(i);
      for (const j of [i - 1, i + 1, i - 40, i + 40]) {
        if (j >= 0 && j < 1600 && Math.abs((i % 40) - (j % 40)) <= 1 && dist(pixels[i], pixels[j]) < 25)
          todo.push(j);
      }
    }
    if (seen.size >= 30) for (const i of seen) empty.add(i);
  }
  if (empty.size > 1300) empty.clear();
  // Optional hand-traced outline in grid coordinates for a busy background.
  if (photo.outline?.length) {
    empty.clear();
    for (let i = 0; i < 1600; i++) {
      const x = (i % 40) + 0.5,
        y = Math.floor(i / 40) + 0.5;
      let inside = false;
      let [a, b] = photo.outline.at(-1);
      for (const [u, v] of photo.outline) {
        if (b > y !== v > y && x < a + ((y - b) * (u - a)) / (v - b)) inside = !inside;
        [a, b] = [u, v];
      }
      if (!inside) empty.add(i);
    }
  }
  const lum = pixels.map(([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b);
  const sorted = lum.filter((_, i) => !empty.has(i)).sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.035)],
    high = sorted[Math.floor(sorted.length * 0.965)];
  // Preserve the eyes and mouth after resampling highlights down to seven tones.
  const grid = Uint8Array.from(lum, (v, i) => {
    if (empty.has(i)) return 0;
    const neighbours = [i - 40, i + 40, i - 1, i + 1].filter(
      (j) => j >= 0 && j < 1600 && !empty.has(j) && Math.abs((i % 40) - (j % 40)) <= 1,
    );
    const mean = neighbours.reduce((s, j) => s + lum[j], 0) / Math.max(1, neighbours.length);
    const adjusted = v + Math.max(-42, Math.min(23, (v - mean) * 1.35));
    const tone = Math.max(0, Math.min(1, (adjusted - low) / Math.max(1, high - low)));
    return 1 + Math.round(6 * tone ** 1.35);
  });
  const rows = Array.from({ length: 40 }, (_, i) => grid.slice(40 * i, 40 * i + 40).join(''));
  await writeFile(here('portrait.txt'), rows.join('\n') + '\n');
  return { grid, fallback: false };
}
