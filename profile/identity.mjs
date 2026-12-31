import { createHash } from 'node:crypto';
import { wordmark } from './pixels.mjs';
import { anim, box, clampText, fit, glyph, group, logo, panel, square } from './svg.mjs';

const heart = '0110110/1111111/1111111/0111110/0011100/0001000';
const branch = '0111001/0101001/0111011/0011100/0010000/0111000/0111000';

// Both layers use one 12-second clock. With motion disabled only the name is visible.
const sequence = `
.yearPixels{opacity:0}
@media (prefers-reduced-motion:no-preference){
  .namePixels .letter{animation-name:writeName}
  .yearPixels{opacity:1}
  .yearPixels .letter{animation-name:writeYear}
  .show{animation-name:holdLabel}
  .pop{animation-name:holdPortrait}
}
@keyframes writeName{
  0%,44%,100%{opacity:0;transform:scale(.15)}
  3%,40%{opacity:1;transform:scale(1)}
  5%,14%{fill:var(--ink)}9%{fill:var(--glow)}
}
@keyframes writeYear{
  0%,51%,88%,100%{opacity:0;transform:scale(.15)}
  54%,84%{opacity:1;transform:scale(1)}
  56%,65%{fill:var(--ink)}60%{fill:var(--glow)}
}
@keyframes holdLabel{0%,90%,100%{opacity:0}4%,87%{opacity:1}}
@keyframes holdPortrait{
  0%,90%,100%{opacity:0;transform:scale(.12)}
  2%{opacity:1;transform:scale(1.12)}
  4%,87%{opacity:1;transform:scale(1)}
}
`;

export function header(theme, config, image) {
  const { p, text, svg } = panel(theme, 1280, 420);
  const { name, username, role, birthYear, studyYears, location, tagline } = config;
  let art = '',
    texture = '',
    noise = '';
  const shades = theme === 'dark' ? p.photo : [...p.photo].reverse();
  for (let i = 0; i < 1600; i++) {
    const x = i % 40,
      y = Math.floor(i / 40),
      v = image.grid[i];
    art += square(
      38 + 9 * x,
      31 + 9 * y,
      8,
      v ? shades[v - 1] : p.q[0],
      v ? anim('pop', x * 18 + y * 14) : '',
    );
  }
  const glyphs = wordmark(name);
  const year = birthYear ? wordmark(String(birthYear)) : [];
  const size = Math.min(21, Math.floor(802 / (Math.max(glyphs.length, year.length) * 6 + 1)));
  const width = Math.floor(802 / size);
  const left = (x) => 436 + x * size;
  const top = (y) => 192 + size * (y - 5) - Math.floor(size / 2);
  for (let x = 0; x < width; x++)
    for (let y = 0; y < 11; y++) {
      const a = left(x),
        b = top(y);
      const r = ((x + 81) * (y + 72) * 1723 + x * x * 37 + y * 11) % 101;
      texture += square(a, b, size - 2, r < 8 ? p.mid : p.q[0]);
      if (r < 55) noise += square(a, b, size - 2, p.q[1 + (r % 4)]);
    }

  function pixelLayer(chars, layer, duration) {
    const columns = chars.length * 6 - 1;
    const start = Math.floor((width - columns) / 2);
    let pixels = '';
    chars.forEach((symbol, index) =>
      symbol.forEach((bits, y) => {
        for (let dx = 0; dx < 5; dx++) {
          if (!(bits & (16 >> dx))) continue;
          const x = 6 * index + dx;
          const delay = 180 + (duration * x) / columns + y * 9;
          pixels += square(left(start + x), top(2 + y), size - 2, p.ink, anim('letter', delay));
        }
      }),
    );
    return `<g class="${layer}">${pixels}</g>`;
  }
  const handle = '@' + username;
  let body = art + texture + group(noise, 'graph', 0) + pixelLayer(glyphs, 'namePixels', 1150);
  if (year.length) body += pixelLayer(year, 'yearPixels', 850);
  body += group(
    logo('GitHub', 438, 45, 36, p.text) + text(492, 73, handle, fit(28, handle, 520)),
    'show',
    100,
  );
  for (let k = 0; k < 3; k++) body += glyph(heart, 1090 + 52 * k, 48, 5, p.q[4 - k], 450 + k * 130);
  const first = role || tagline;
  const y = location || studyYears ? 326 : 348;
  body += group(
    text(437, y, '>', 29, p.ink) +
      text(473, y, first, fit(28, first, 735)) +
      box(484 + Math.round(0.6 * first.length * fit(28, first, 735)), y - 22, 13, 25, 1, p.ink),
    'show',
    980,
  );
  if (studyYears)
    body += group(
      glyph('0100010/1111111/1000001/1111111/1010101/1000001/1111111', 437, 352, 4, p.ink) +
        text(477, 375, studyYears, 26, p.dim),
      'show',
      1100,
    );
  if (location)
    body += group(
      glyph('01110/10001/10101/10001/01010/00100', studyYears ? 700 : 437, 352, 4, p.dim) +
        text(studyYears ? 736 : 473, 374, location, fit(24, location, studyYears ? 500 : 750), p.dim),
      'show',
      1180,
    );
  const education = [first, studyYears].filter(Boolean).join(', ');
  return svg(
    [name, handle, birthYear, education, location].filter(Boolean).join(' · '),
    body,
    year.length ? sequence : '',
  );
}

export function about(theme, config) {
  const entries = config.about;
  const studies = [
    ['Major', config.major, '000010000/001111100/111111111/001111101/010001001/011111001/001110000'],
    [
      'Specialization',
      config.specialization,
      '000001000/001001100/010010010/100010001/010010010/001100100/000100000',
    ],
  ].filter(([, value]) => value);
  const offset = [0, 74, 108][studies.length];
  const { p, text, heading, svg } = panel(theme, 1280, 130 + offset + entries.length * 61);
  let body = heading('About me', branch) + text(1236, 62, '$ git log --graph', 23, p.dim, 'end');
  const birth = config.birthYear ? `Born in ${config.birthYear}` : '';
  if (birth) body += group(text(274, 62, '· ' + birth, 24, p.dim), 'show', 120);
  if (studies.length) body += box(41, 81 + offset, 1198, 2, 0, p.border);
  if (studies.length === 1) {
    const [[label, value, icon]] = studies;
    const valueX = 98 + (label.length + 3) * 15;
    body += glyph(icon, 40, 96, 5, p.ink, 60);
    body += group(
      text(98, 123, label + ' ·', 25, p.dim) +
        text(valueX, 124, value, fit(31, value, 1236 - valueX)),
      'show',
      150,
    );
  } else if (studies.length === 2) {
    body += box(625, 99, 2, 63, 0, p.border);
    studies.forEach(([label, value, icon], i) => {
      const x = i ? 674 : 42;
      body += glyph(icon, x, 111, 6, p.ink, 60 + i * 140);
      body += group(
        text(x + 78, 118, label, 22, p.dim) + text(x + 78, 158, value, fit(31, value, 483)),
        'show',
        150 + i * 140,
      );
    });
  }
  const mid = entries.length >= 3;
  const y = (i) => 128 + offset + i * 61;
  for (let i = 0; i < entries.length - 1; i++) {
    body += box(55, y(i), 4, 62, 0, p.q[2], anim('line', 185 + i * 340));
    if (mid && (i === 0 || i === 1)) {
      const path =
        i === 0
          ? `M57 ${y(0)}v14q0 10 12 10h5q14 0 14 14v23`
          : `M88 ${y(1)}v21q0 12 -14 12h-5q-12 0 -12 12v16`;
      body += `<path d="${path}" fill="none" stroke="${p.ink}" stroke-width="4"${anim('line', 200 + i * 340)}/>`;
    }
  }
  entries.forEach(({ message, date }, i) => {
    const hash = createHash('sha256').update(message).digest('hex').slice(0, 7);
    const label = i ? '' : '(HEAD -> main)';
    const x = mid && i === 1 ? 88 : 57;
    const start = i ? 273 : 474;
    body += group(
      box(x - 10, y(i) - 10, 20, 20, 4, p.ink) +
        box(x - 5, y(i) - 5, 10, 10, 2, i ? p.bg : p.ink) +
        text(133, y(i) + 8, hash, 24, p.ink) +
        text(271, y(i) + 8, label, 21, p.ink) +
        text(start, y(i) + 8, message, fit(25, message, 1042 - start)) +
        text(1236, y(i) + 8, date, 23, p.dim, 'end'),
      'show',
      150 + i * 340,
    );
  });
  const summary = [
    'About me',
    birth,
    ...studies.map(([label, value]) => label + ' · ' + value),
    ...entries.map((e) => `${e.message} (${e.date})`),
  ];
  return svg(summary.filter(Boolean).join('. '), body);
}

export function stack(theme, config) {
  const { stack } = config;
  if (!stack.length || stack.length > 16) throw Error('Choose 1–16 tools.');
  const rows = Math.ceil(stack.length / 8);
  const { p, text, heading, svg } = panel(theme, 1280, 125 + rows * 153);
  let body = heading('Toolbox', '0011100/0100010/1111111/1000001/1111111/1010101/1111111');
  stack.forEach((tool, i) => {
    const count = Math.min(8, stack.length - 8 * Math.floor(i / 8));
    const x = 40 + (8 - count) * 76 + 152 * (i % 8),
      y = 99 + 153 * Math.floor(i / 8);
    const tile =
      box(x, y, 136, 136, 15, p.faint, ` stroke="${p.border}" stroke-width="2"`) +
      logo(tool, x + 41, y + 21, 54, p.ink) +
      text(x + 68, y + 111, tool, fit(20, tool, 122), p.text, 'middle');
    body += group(tile, 'flip', 80 + Math.round((1480 * i) / stack.length));
  });
  return svg('Tools: ' + stack.join(', '), body);
}

export function projectHeading(theme) {
  const { p, text, heading, svg } = panel(theme, 1280, 102);
  const label = 'Projects';
  return svg(
    label,
    heading(label, '1110000/1001111/1111111/1000001/1000001/1000001/1111111') +
      group(text(1235, 62, '$ git remote -v', 22, p.dim, 'end'), 'show', 350),
  );
}

export function project(theme, item) {
  const { name, description, tags, kind } = item;
  const language = item.language || item.format || '';
  const { p, text, svg } = panel(theme, 630, 278);
  const title = kind === 'team' ? 'Team project' : kind === 'private' ? 'Private repo' : 'My repo';
  const displayName = clampText(item.displayName || name, 36);
  const icon =
    kind === 'private'
      ? '0011100/0100010/0100010/1111111/1110111/1110111/1111111'
      : kind === 'team'
        ? '0110011/0110011/0000000/1110111/1010101/1010101/1010101'
        : '111111/100001/101101/101101/100001/111111/010010';
  let body = glyph(icon, 35, 34, 4, p.ink);
  body += group(
    text(75, 56, title, 20, p.dim) + text(35, 108, displayName, fit(32, displayName, 550)),
    'show',
    180,
  );
  body += glyph('011111/000011/000101/001001/010001/100000', 567, 34, 5, p.ink, 460);
  const summary = description.trim().replace(/\s+/g, ' ') || item.url.slice(8);
  const lines = [''];
  for (const word of summary.split(' ')) {
    if (lines.at(-1).length + word.length > 39) lines.push('');
    lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
  }
  const rows = [lines[0], clampText(lines.slice(1).join(' '), 42)].filter(Boolean);
  rows.forEach(
    (l, i) => (body += group(text(35, 151 + i * 30, l, fit(23, l, 555), p.dim), 'show', 420 + i * 140)),
  );
  const languageColor =
    language === 'Python'
      ? '#4389BE'
      : language === 'TypeScript'
        ? '#3178C6'
        : language === 'JavaScript'
          ? theme === 'dark'
            ? '#F7DF70'
            : '#BC890E'
          : p.ink;
  if (language)
    body += group(
      `<circle cx="44" cy="232" r="9" fill="${languageColor}"/>` +
        text(64, 239, language, fit(21, language, 168)),
      'show',
      770,
    );
  let right = 595;
  // Share the space among tags before truncating longer tool names.
  const budget = Math.floor((354 - 22 * tags.length - 10 * Math.max(0, tags.length - 1)) / 11.5);
  let maxTag = budget;
  while (maxTag > 1 && tags.reduce((n, tag) => n + Math.min(tag.length, maxTag), 0) > budget) maxTag--;
  [...tags].reverse().forEach((tag, i) => {
    const label = clampText(tag, maxTag),
      width = label.length * 11.5 + 22;
    right -= width;
    body += group(
      box(right, 213, width, 38, 8, p.mid) + text(right + width / 2, 239, label, 19, p.text, 'middle'),
      'pop',
      970 - 100 * i,
    );
    right -= 10;
  });
  return svg(
    [
      `${title} · ${item.displayName ? item.displayName + ' (' + name + ')' : name}.`,
      summary,
      language && language + '.',
      tags.join(', '),
    ]
      .filter(Boolean)
      .join(' '),
    body,
  );
}

// Keep all four buttons useful without guessing someone's email or social handles.
export function contacts({ links, username }) {
  const owner = links.github || 'https://github.com/' + username;
  return [
    links.instagram ? ['Instagram', links.instagram] : ['Repositories', owner + '?tab=repositories'],
    ['GitHub', owner],
    links.linkedin ? ['LinkedIn', links.linkedin] : ['Stars', owner + '?tab=stars'],
    links.email
      ? ['Email', 'mailto:' + links.email.replace(/^mailto:/i, '')]
      : ['Followers', owner + '?tab=followers'],
  ];
}
export function button(theme, label) {
  const { p, text, svg } = panel(theme, 300, 94);
  const size = fit(25, label, 187),
    x = Math.floor((300 - (0.6 * size * label.length + 52)) / 2);
  const icon = logo(label, x, 29, 36, p.ink);
  return svg(label, group(icon + text(x + 52, 55, label, size), 'flip', 140));
}
export function footer(theme) {
  const { p, text, svg } = panel(theme, 1280, 125);
  const command = 'git push origin main',
    status = 'Everything up-to-date';
  let body = group(text(39, 72, '$', 27, p.ink) + text(73, 72, command, 24), 'show', 0);
  for (let i = 0; i < 22; i++) {
    const x = 403 + i * 22;
    body +=
      square(x, 54, 17, p.q[0]) + square(x, 54, 17, p.q[2 + Math.floor(i / 8)], anim('pop', 230 + i * 68));
  }
  body += group(text(1239, 72, status, 24, p.text, 'end'), 'finish', 1830);
  return svg(command + ' · ' + status, body);
}
