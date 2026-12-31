import { readFile } from 'node:fs/promises';
import { SaxesParser } from 'saxes';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';
import { here } from './data.mjs';

export const themes = {
  dark: {
    bg: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    dim: '#A98F8B',
    q: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    photo: ['#680F16', '#9A1218', '#C02028', '#E83D44', '#FF7273', '#FFA396', '#FFDED0'],
    ink: '#FF686B',
    faint: '#1F1011',
    mid: '#3A1B1C',
    glow: '#FFDCD1',
  },
  light: {
    bg: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    dim: '#7A5E5A',
    q: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    photo: ['#FFE0D2', '#FFA198', '#F76D65', '#E73639', '#B81D24', '#880E13', '#4E0910'],
    ink: '#BC131A',
    faint: '#F7EBE5',
    mid: '#F0D4CF',
    glow: '#FF7F78',
  },
};
export const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c],
  );
export const clampText = (str, max) => (str.length > max ? str.slice(0, max - 1).trimEnd() + '…' : str);
export const fit = (size, str, space) =>
  Math.min(size, Math.floor(space / (Math.max(1, [...str].length) * 0.61)));
export const anim = (name, delay = 0) => ` class="${name}" style="--d:${Math.round(delay)}ms"`;
export const box = (x, y, w, h, r, color, attr = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"${attr}/>`;
export const square = (x, y, s, color, attr = '') => box(x, y, s, s, s < 8 ? 1 : 2, color, attr);
export const group = (body, name, delay) => `<g${anim(name, delay)}>${body}</g>`;
export function glyph(rows, x, y, size, color, delay = 0) {
  let s = '';
  rows.split('/').forEach((row, j) =>
    [...row].forEach((bit, i) => {
      if (bit === '1')
        s += square(x + i * size, y + j * size, size - 0.5, color, anim('pop', delay + (i + j) * 37));
    }),
  );
  return s;
}

const lineIcons = {
  email: 'M2 5H22V19H2Z M2 5L12 13L22 5',
  linkedin: 'M3 9V21H6V9Z M3 3H6V6H3Z M10 21V9H13V11C16 7 21 8 21 14V21H18V15C18 11 13 11 13 15V21Z',
  repositories: 'M5 20V5Q5 3 7 3H19V18H7Q5 18 5 20T7 22H19 M9 6V15',
  stars: 'M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z',
  followers: 'M4 21V18Q4 14 8 14H12Q16 14 16 18V21 M10 3A4 4 0 1 1 9.99 3M17 4Q22 8 17 11M18 14Q22 15 22 20',
  default: 'M8 5L1 12L8 19M16 5L23 12L16 19M14 3L10 21',
};
const logos = new Map(
  Object.values(icons)
    .filter((i) => i.slug)
    .flatMap((i) => [
      [i.slug, i.path],
      [i.title.toLowerCase(), i.path],
    ]),
);
export function logo(label, x, y, size, color) {
  const key = label.toLowerCase();
  const path = logos.get(key === 'actions' ? 'githubactions' : key);
  const attrs = path
    ? `fill="${color}"`
    : `fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"`;
  return `<path transform="translate(${x} ${y}) scale(${size / 24})" ${attrs} d="${path || lineIcons[key] || lineIcons.default}"/>`;
}

const motion = `
.pop,.flip,.drop,.line,.letter{transform-box:fill-box;transform-origin:center}
.line{transform-origin:top}
.graph{opacity:0}
@media (prefers-reduced-motion:no-preference){
 .pop,.flip,.drop,.show,.line,.letter,.graph,.finish{
   animation:appear 12s ease-out var(--d,0ms) infinite both
 }
 .pop{animation-name:pop}.flip{animation-name:flip}.drop{animation-name:drop}
 .line{animation-name:grow}.letter{animation-name:light}.graph{animation-name:noise}
 .finish{animation-name:finish}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
@keyframes appear{0%,85%,100%{opacity:0}4%,79%{opacity:1}}
@keyframes pop{0%,85%,100%{opacity:0;transform:scale(.12)}2%{opacity:1;transform:scale(1.12)}4%,80%{opacity:1;transform:scale(1)}}
@keyframes flip{0%,86%,100%{opacity:0;transform:scaleX(0)}3%{opacity:1;transform:scaleX(1.08)}5%,79%{opacity:1;transform:scaleX(1)}}
@keyframes drop{0%,86%,100%{opacity:0;transform:translateY(-54px)}3%{opacity:1;transform:translateY(3px)}5%,79%{opacity:1;transform:translateY(0)}}
@keyframes grow{0%,86%,100%{transform:scaleY(0)}4%,80%{transform:scaleY(1)}}
@keyframes light{0%,85%,100%{opacity:0;transform:scale(.25)}3%,80%{opacity:1;transform:scale(1)}5%,14%{fill:var(--ink)}9%{fill:var(--glow)}}
@keyframes noise{0%,3%,99%,100%{opacity:.82}15%,90%{opacity:0}}
@keyframes finish{0%,85%,100%{opacity:0}3%,79%{opacity:1}}
`;

// Collect only text nodes, then subset the relevant script(s) for this single image.
const faces = new Map();
async function embeddedFont(text) {
  const chars = [...new Set(text)].sort().join('');
  if (faces.has(chars)) return faces.get(chars);
  const subsets = new Map();
  for (const char of chars) {
    const set = /[ĂăĐđĨĩŨũƠơƯư\u1ea0-\u1ef9]/u.test(char)
      ? 'vietnamese'
      : /[\u0100-\u1eff]/u.test(char)
        ? 'latin-ext'
        : /[\u2190-\u2bff]/u.test(char)
          ? 'extra'
          : 'latin';
    subsets.set(set, (subsets.get(set) || '') + char);
  }
  let css = '';
  for (const [subset, glyphs] of subsets) {
    const src = await readFile(
      here(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-${subset}-600-normal.woff2`),
    );
    const data = await subsetFont(src, glyphs, { targetFormat: 'woff2' });
    const codes = [...glyphs].map((c) => 'U+' + c.codePointAt(0).toString(16)).join(',');
    const range = subsets.size === 1 ? '' : `unicode-range:${codes};`;
    css += `@font-face{font-family:'JetBrains Mono';font-weight:600;src:url(data:font/woff2;base64,${data.toString('base64')}) format('woff2');${range}}`;
  }
  faces.set(chars, css);
  return css;
}

export function validateSVG(xml) {
  const parser = new SaxesParser({ xmlns: true });
  let root;
  parser.on('opentag', (node) => {
    root ??= node.local;
    if (['script', 'foreignObject', 'image', 'a', 'animate', 'animateTransform'].includes(node.local))
      throw Error('Disallowed SVG element');
    if (Object.values(node.attributes).some((attr) => /^on/i.test(attr.local) || attr.local === 'href'))
      throw Error('External or active SVG content');
  });
  parser.write(xml).close();
  if (
    root !== 'svg' ||
    !xml.includes('data:font/woff2;base64,') ||
    /@import|:hover|url\((?!data:font\/woff2;)/i.test(xml)
  )
    throw Error('SVG must be self contained');
}

export function panel(theme, w, h) {
  const p = themes[theme];
  let chars = '';
  function text(x, y, value, size = 24, fill = p.text, anchor = 'start', extra = '') {
    chars += value;
    return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${extra}>${esc(value)}</text>`;
  }
  function heading(title, bitmap, sample = false) {
    return (
      glyph(bitmap, 40, 35, 5, p.ink) +
      text(92, 64, title, 32, p.text, 'start', anim('show')) +
      (sample ? text(w - 36, 61, 'Sample data', 19, p.dim, 'end') : '')
    );
  }
  async function svg(alt, body, extraCSS = '') {
    const style = `${await embeddedFont(chars)}svg{--ink:${p.ink};--glow:${p.glow}}text{font-family:'JetBrains Mono',monospace;font-weight:600;font-variant-ligatures:none}${motion}${extraCSS}`;
    const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(alt)}">
<title>${esc(alt)}</title>
<style>${style}</style>
${box(1, 1, w - 2, h - 2, 24, p.bg, ` stroke="${p.border}" stroke-width="2"`)}
${body}
</svg>\n`;
    validateSVG(xml);
    return xml;
  }
  return { p, text, heading, svg };
}
