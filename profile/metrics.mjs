import { streaks, percentages } from './data.mjs';
import { anim, box, fit, group, panel, square } from './svg.mjs';

const number = (n) => n.toLocaleString('en-US');
const date = (iso) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const range = (days) =>
  days.length
    ? days.length === 1
      ? date(days[0])
      : date(days[0]) + ' – ' + date(days.at(-1))
    : 'No active days';
const alt = (d, t) => (d.sample ? 'Sample data. ' + t : t);

export function stats(theme, data) {
  const { p, text, heading, svg } = panel(theme, 630, 438);
  const metrics = [
    ['Commits', data.commits],
    ['PRs', data.prs],
    ['Issues', data.issues],
    ['Stars', data.stars],
    ['Repos', data.repos],
  ];
  const top = Math.max(1, ...metrics.map(([, v]) => v));
  let body = heading('GitHub stats', '0000011/0000011/0011011/0011011/1011011/1011011/1011011', data.sample);
  metrics.forEach(([label, value], i) => {
    const x = 87 + i * 114,
      count = value ? Math.max(1, Math.round((Math.log1p(value) / Math.log1p(top)) * 12)) : 0;
    for (let j = 0; j < count; j++)
      for (let k = 0; k < 5; k++) {
        const index = 2 + Math.floor((j * 3) / count);
        body += square(
          x - 36 + k * 15,
          311 - j * 15,
          12,
          p.q[index],
          anim('drop', i * 134 + j * 84 + k * 26),
        );
      }
    const amount = number(value);
    body += group(
      text(x, 306 - count * 15, amount, fit(26, amount, 108), p.text, 'middle'),
      'show',
      i * 134 + count * 84 + 150,
    );
    body += text(x, 359, label, 21, p.dim, 'middle');
  });
  body += box(36, 382, 558, 2, 0, p.border);
  body +=
    text(38, 416, 'Activity over 365 days', 19, p.dim) +
    text(
      592,
      416,
      number(data.followers) + (data.followers === 1 ? ' follower' : ' followers'),
      19,
      p.dim,
      'end',
    );
  return svg(
    alt(
      data,
      metrics.map(([label, n]) => label + ' ' + number(n)).join(', ') +
        ', followers ' +
        number(data.followers),
    ),
    body,
  );
}

export function languages(theme, data) {
  const { p, text, heading, svg } = panel(theme, 630, 438);
  const rows = percentages(data.languages);
  const colors =
    theme === 'dark'
      ? ['#FF5A5E', '#FFABA1', '#D21A28', '#FFDBCA', '#832A39']
      : ['#9A0B10', '#F08A80', '#E1141A', '#FBC7B2', '#883445'];
  let body = heading('Languages', '0010100/0101010/1001001/1001001/1001001/0101010/0010100', data.sample);
  let filled = 0;
  for (let i = 0; i < 100; i++) body += square(37 + (i % 10) * 26, 104 + Math.floor(i / 10) * 26, 22, p.q[0]);
  rows.forEach(({ name, percent }, i) => {
    const y = 231 + (i - (rows.length - 1) / 2) * 51;
    for (let j = 0; j < percent; j++) {
      const k = filled + j;
      body += square(
        37 + (k % 10) * 26,
        104 + Math.floor(k / 10) * 26,
        22,
        colors[i],
        anim('pop', 100 + k * 16),
      );
    }
    body += group(
      square(330, y - 10, 18, colors[i]) +
        text(364, y + 7, name, fit(21, name, 155)) +
        text(591, y + 7, percent + '%', 22, p.text, 'end'),
      'show',
      110 + filled * 16,
    );
    filled += percent;
  });
  if (!rows.length) body += text(333, 240, 'No language data', 21, p.dim);
  body += box(36, 382, 558, 2, 0, p.border) + text(37, 416, 'Public repositories · by bytes', 19, p.dim);
  return svg(
    alt(
      data,
      'Languages. ' + (rows.map((r) => r.name + ' ' + r.percent + '%').join(', ') || 'No language data'),
    ),
    body,
  );
}

export function streak(theme, data) {
  const { p, text, heading, svg } = panel(theme, 1280, 366);
  const { days } = data,
    { current, longest } = streaks(days);
  const dates = days.map((d) => d.date),
    total = days.reduce((s, d) => s + d.count, 0);
  const skip = new Date(dates[0]).getUTCDay();
  const cols = Math.ceil((skip + days.length) / 7),
    step = Math.min(16, Math.floor(850 / cols));
  const x = (i) => 40 + Math.floor((i + skip) / 7) * step;
  let body = heading(
    'Contribution streak',
    '0010100/0011100/0111110/1111111/1101011/0100010/0011100',
    data.sample,
  );
  body += text(40, 108, number(total) + ' contributions', 25, p.text);
  body += text(40 + cols * step - 3, 108, dates[0] + ' – ' + dates.at(-1), 21, p.dim, 'end');
  let lastX = -100;
  days.forEach(({ date: day, level }, i) => {
    const a = x(i),
      b = 161 + ((skip + i) % 7) * step;
    if ((!i || day.endsWith('-01')) && a - lastX > 50 && a < x(days.length - 1) - 31) {
      body += text(a, 146, date(day).split(' ')[0], 17, p.dim);
      lastX = a;
    }
    const n = longest.indexOf(day);
    body += square(a, b, step - 3, p.q[level], anim('pop', Math.floor(i / 7) * 14 + (i % 7) * 19));
    if (n >= 0)
      body += square(
        a,
        b,
        step - 3,
        p.ink,
        anim('pop', 965 + (n * 920) / longest.length) + ` stroke="${p.text}" stroke-width="1.6"`,
      );
  });
  const bottom = 316;
  body +=
    square(41, bottom - 15, 15, p.ink, ` stroke="${p.text}" stroke-width="2"`) +
    text(71, bottom, 'Longest streak', 19, p.dim);
  body += text(605, bottom, 'Less', 19, p.dim) + text(838, bottom, 'More', 19, p.dim);
  p.q.forEach((shade, i) => (body += square(668 + i * 32, bottom - 18, 22, shade)));
  body += box(922, 91, 2, 236, 0, p.border);
  [current, longest].forEach((run, i) => {
    const y = 116 + i * 129;
    body += group(
      text(965, y, i ? 'Longest streak' : 'Current streak', 22, p.dim) +
        text(965, y + 48, run.length + (run.length === 1 ? ' day' : ' days'), 37, i ? p.ink : p.text) +
        text(965, y + 82, range(run), 20, p.dim),
      'show',
      420 + i * 545,
    );
  });
  return svg(
    alt(
      data,
      `${total} contributions. Current streak ${current.length} days (${range(current)}). Longest ${longest.length} days (${range(longest)}).`,
    ),
    body,
  );
}
