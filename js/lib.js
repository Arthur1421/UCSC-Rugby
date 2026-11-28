// Shared helpers for every page: data loading, a tiny DOM builder, and
// date, time, and money formatting that follows the UC Santa Cruz editorial
// style guide (AP month abbreviations, "7 p.m.", "noon", en dashes).

const jsonCache = new Map();

/** Fetch a JSON file once per page load. Paths are relative to the site root. */
export function getJSON(path) {
  if (!jsonCache.has(path)) {
    jsonCache.set(
      path,
      fetch(path, { cache: 'no-cache' }).then((res) => {
        if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
        return res.json();
      })
    );
  }
  return jsonCache.get(path);
}

/**
 * Build an element. Text children are always inserted as text, never HTML.
 * h('a', { href: 'x.html', class: 'button' }, 'Label')
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** Show a friendly message in a container when data fails to load. */
export function showError(container, err) {
  console.error(err);
  if (!container) return;
  container.replaceChildren(
    h('p', { class: 'notice notice--error', role: 'status' },
      'Sorry, this section could not load. Please refresh the page or try again later.')
  );
}

// ---------------------------------------------------------------------------
// Dates and times
// ---------------------------------------------------------------------------

const MONTHS_AP = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
export const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = (n) => String(n).padStart(2, '0');

/** Parse "2027-01-23" as a local date (no time zone shift). */
export function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO() {
  return isoDate(new Date());
}

/** "Jan. 23, 2027" or, with weekday, "Saturday, Jan. 23, 2027". */
export function formatDate(iso, { weekday = false, year = true } = {}) {
  const d = parseDate(iso);
  let out = `${MONTHS_AP[d.getMonth()]} ${d.getDate()}`;
  if (year) out += `, ${d.getFullYear()}`;
  if (weekday) out = `${DAYS[d.getDay()]}, ${out}`;
  return out;
}

export function monthShort(iso) {
  return MONTHS_AP[parseDate(iso).getMonth()];
}

/** "13:00" → "1 p.m."; "13:30" → "1:30 p.m."; "12:00" → "noon". */
export function formatTime(time) {
  if (!time) return 'time TBA';
  const [H, M] = time.split(':').map(Number);
  if (H === 12 && M === 0) return 'noon';
  if (H === 0 && M === 0) return 'midnight';
  const suffix = H < 12 ? 'a.m.' : 'p.m.';
  const hour = H % 12 || 12;
  return M ? `${hour}:${pad(M)} ${suffix}` : `${hour} ${suffix}`;
}

export function money(n) {
  return '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
}

// ---------------------------------------------------------------------------
// Teams, results, venues
// ---------------------------------------------------------------------------

export function teamName(teams, id) {
  if (id === 'club') return 'Whole club';
  if (id === 'mens') return "Men's rugby";
  if (id === 'womens') return "Women's rugby";
  const team = teams.find((t) => t.id === id);
  return team ? team.name : id;
}

export const PROGRAMS = { mens: "Men's rugby", womens: "Women's rugby", club: 'Whole club' };

/** "vs." for home and neutral games, "at" for away games. */
export function matchup(game) {
  return `${game.homeAway === 'away' ? 'at' : 'vs.'} ${game.opponent}`;
}

const isTBA = (game) => /to be announced/i.test(game.opponent || '');

/** Short label without the program: "vs. USC", "Slugfest". */
export function shortTitle(game) {
  if (game.type && game.type !== 'match') return game.title;
  return isTBA(game) ? 'Opponent TBA' : matchup(game);
}

/** Full label: "Men's rugby vs. USC", "Women's rugby: Slugfest", "Spring tour". */
export function gameTitle(game) {
  const program = PROGRAMS[game.program] || game.program;
  if (game.type && game.type !== 'match') return game.program === 'club' ? game.title : `${program}: ${game.title}`;
  return isTBA(game) ? `${program}: opponent to be announced` : `${program} ${matchup(game)}`;
}

export const TYPE_LABEL = { tournament: 'Tournament', camp: 'Camp', tour: 'Tour', playoffs: 'Playoffs', alumni: 'Alumni' };

/** Earliest start time of a game ("13:00"), or "" when not set. */
export function startTime(game) {
  const times = (game.kickoffs || []).map((k) => k.time).filter(Boolean);
  if (game.time) times.push(game.time);
  return times.sort()[0] || '';
}

export function isUpcoming(game, today = todayISO()) {
  return (game.endDate || game.date) >= today;
}

/** "Jan. 2–3, 2027", "April 10–May 1, 2027", or a single date with weekday. */
export function formatDateRange(start, end) {
  if (!end || end === start) return formatDate(start, { weekday: true });
  const a = parseDate(start);
  const b = parseDate(end);
  if (a.getMonth() === b.getMonth()) return `${MONTHS_AP[a.getMonth()]} ${a.getDate()}–${b.getDate()}, ${b.getFullYear()}`;
  return `${formatDate(start, { year: false })}–${formatDate(end)}`;
}

/** "A-side 1 p.m., B-side 2:45 p.m." or "9 a.m.–5:30 p.m." or "Time TBA". */
export function timesText(game) {
  const kicks = (game.kickoffs || []).filter((k) => k.time);
  if (kicks.length) {
    return kicks.map((k) => (k.side ? `${k.side}-side ${formatTime(k.time)}` : `${formatTime(k.time)} kickoff`)).join(', ');
  }
  if (game.time && game.endTime) return `${formatTime(game.time)}–${formatTime(game.endTime)}`;
  if (game.time) return formatTime(game.time);
  return game.endDate ? '' : 'Time TBA';
}

export function hasScore(result) {
  return result.scoreFor != null && result.scoreAgainst != null;
}

export function outcome(result) {
  if (!hasScore(result)) return null;
  if (result.scoreFor > result.scoreAgainst) return 'W';
  if (result.scoreFor < result.scoreAgainst) return 'L';
  return 'T';
}

export const OUTCOME_LABEL = { W: 'Win', L: 'Loss', T: 'Tie' };

export function tally(results) {
  const t = { W: 0, L: 0, T: 0, pf: 0, pa: 0 };
  for (const r of results.filter(hasScore)) {
    t[outcome(r)] += 1;
    t.pf += r.scoreFor;
    t.pa += r.scoreAgainst;
  }
  return t;
}

/** "4–2–1" (wins–losses–ties), ties omitted when there are none. */
export function recordText(t) {
  return t.T ? `${t.W}–${t.L}–${t.T}` : `${t.W}–${t.L}`;
}

export function directionsUrl(venue) {
  if (!venue || (venue.lat == null && !venue.address)) return null;
  const dest = venue.lat != null && venue.lng != null
    ? `${venue.lat},${venue.lng}`
    : encodeURIComponent(venue.address || venue.name);
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
}

export function resultBadge(code) {
  if (!code) return h('span', { class: 'badge badge--pending' }, 'Score to come');
  const cls = { W: 'badge--win', L: 'badge--loss', T: 'badge--tie' }[code];
  return h('span', { class: `badge ${cls}` },
    h('span', { 'aria-hidden': 'true' }, code),
    h('span', { class: 'visually-hidden' }, OUTCOME_LABEL[code]));
}

export function homeAwayBadge(homeAway) {
  const label = { home: 'Home', away: 'Away', neutral: 'Neutral site', tbd: 'Location TBA' }[homeAway] || homeAway;
  return h('span', { class: `badge badge--${homeAway}` }, label);
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

export const PLACEHOLDER_PERSON = 'assets/placeholder-person.svg';
const OPT_WIDTHS = [480, 960, 1600];

/**
 * Responsive picture. If `optimized` names a stem in res/optimized/, WebP
 * copies (stem-480.webp, stem-960.webp, stem-1600.webp) are offered first.
 */
export function picture({ src, optimized, width, height, alt = '', sizes = '100vw', loading = 'lazy', className, maxWidth }) {
  const img = h('img', { src, alt, width, height, loading, decoding: 'async', class: className });
  if (!optimized) return img;
  const widths = OPT_WIDTHS.filter((w) => !maxWidth || w <= maxWidth);
  const srcset = widths.map((w) => `res/optimized/${optimized}-${w}.webp ${w}w`).join(', ');
  return h('picture', {}, h('source', { type: 'image/webp', srcset, sizes }), img);
}

/** Person photo: the "photo" path, else res/players/<id>.jpg, else a silhouette. */
export function personImage(person, attrs = {}) {
  const candidates = [person.photo || `res/players/${person.id}.jpg`, PLACEHOLDER_PERSON];
  let i = 0;
  const img = h('img', {
    src: candidates[0],
    alt: attrs.alt ?? `Portrait of ${person.name}`,
    width: 360,
    height: 360,
    loading: 'lazy',
    decoding: 'async',
    class: attrs.class,
  });
  img.addEventListener('error', () => {
    i += 1;
    if (i < candidates.length) {
      img.src = candidates[i];
      if (candidates[i] === PLACEHOLDER_PERSON && img.alt) img.alt = `No photo yet for ${person.name}`;
    }
  });
  return img;
}

// ---------------------------------------------------------------------------
// Small UI helpers
// ---------------------------------------------------------------------------

/** Open a modal <dialog> and return focus to the opener when it closes. */
export function openDialog(dialog, opener) {
  const restore = opener || document.activeElement;
  dialog.addEventListener('close', () => restore && restore.focus(), { once: true });
  dialog.showModal();
}

/** Close a dialog when its backdrop (outside the content box) is clicked. */
export function closeOnBackdrop(dialog) {
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
}

export function getParam(name) {
  return new URLSearchParams(location.search).get(name);
}

export function setParam(name, value) {
  const url = new URL(location.href);
  if (value && value !== 'all') url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  history.replaceState(null, '', url);
}

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ICONS = {
  equipment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="12" rx="9.5" ry="5.5" transform="rotate(-35 12 12)"/><path d="M9.5 14.5l5-5M10.5 11l1 1M12 9.5l1 1M11 13.5l-1-1M13.5 12l-1-1"/></svg>',
  travel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M3 11h18M8 4v7M16 4v7"/><circle cx="7.5" cy="19" r="1.5"/><circle cx="16.5" cy="19" r="1.5"/></svg>',
  field: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="1"/><path d="M12 5v14M6 5v14M18 5v14"/><path d="M2.5 10.5h-1M2.5 13.5h-1M22.5 10.5h-1M22.5 13.5h-1"/></svg>',
  scholarship: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.98 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM3.3 9h3.4v11.5H3.3zM9 9h3.3v1.6h.1c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.2 2.4 4.2 5.4v6.4h-3.4v-5.7c0-1.4 0-3.1-1.9-3.1s-2.2 1.5-2.2 3v5.8H9z"/></svg>',
  external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
};

/** Decorative inline icon from a fixed, trusted set. */
export function icon(name, className = 'icon') {
  const span = h('span', { class: className, 'aria-hidden': 'true' });
  span.innerHTML = ICONS[name] || '';
  return span;
}

/** Visually hidden text for links that open in a new tab. */
export const newTabNote = () => h('span', { class: 'visually-hidden' }, ' (opens in a new tab)');
