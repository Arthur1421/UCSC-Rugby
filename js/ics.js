// Builds iCalendar (.ics) files in the browser for "Add to calendar".
// tools/build_calendar.py produces the same format for the subscribable
// calendar.ics at the site root. Keep the two in step.

import { gameTitle, parseDate, startTime, timesText } from './lib.js';

const TZID = 'America/Los_Angeles';

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  `TZID:${TZID}`,
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0800',
  'TZOFFSETTO:-0700',
  'TZNAME:PDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0700',
  'TZOFFSETTO:-0800',
  'TZNAME:PST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

const pad = (n) => String(n).padStart(2, '0');

function escapeText(s) {
  return String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');
}

// Lines longer than 75 octets must be folded. Folding by 60 characters keeps
// multi-byte characters (en dashes, accents) safely under the limit.
function fold(line) {
  const parts = [];
  let rest = line;
  while (rest.length > 60) {
    parts.push(rest.slice(0, 60));
    rest = ' ' + rest.slice(60);
  }
  parts.push(rest);
  return parts.join('\r\n');
}

function localStamp(date) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

function utcStamp(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

export function gameSummary(game) {
  return `UC Santa Cruz ${gameTitle(game)}`;
}

const at = (day, hhmm) => {
  const [H, M] = hhmm.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), H, M);
};

function eventLines(game, { venues, siteUrl }) {
  const venue = venues[game.venue] || {};
  const lines = ['BEGIN:VEVENT', `UID:${game.id}@ucsc-rugby`, `DTSTAMP:${utcStamp(new Date())}`];
  const day = parseDate(game.date);
  const begin = startTime(game);
  if (begin && !game.endDate) {
    const start = at(day, begin);
    const lastKick = (game.kickoffs || []).map((k) => k.time).filter(Boolean).sort().pop();
    let end;
    if (game.endTime) end = at(day, game.endTime);
    else if (lastKick) end = new Date(at(day, lastKick).getTime() + 100 * 60000);
    else end = new Date(start.getTime() + 120 * 60000);
    lines.push(`DTSTART;TZID=${TZID}:${localStamp(start)}`, `DTEND;TZID=${TZID}:${localStamp(end)}`);
  } else {
    // All-day event; DTEND is the day after the last day.
    const last = parseDate(game.endDate || game.date);
    const next = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${localStamp(day).slice(0, 8)}`, `DTEND;VALUE=DATE:${localStamp(next).slice(0, 8)}`);
  }
  const location = [venue.name, venue.address].filter(Boolean).join(', ');
  const times = timesText(game);
  const desc = [
    { home: 'Home', away: 'Away', neutral: 'Neutral site' }[game.homeAway],
    times && times !== 'Time TBA' ? `Kickoffs: ${times}` : null,
    game.notes,
    siteUrl ? `Schedule: ${siteUrl}schedule.html` : null,
  ].filter(Boolean).join('\n');
  lines.push(
    `SUMMARY:${escapeText(gameSummary(game))}`,
    location ? `LOCATION:${escapeText(location)}` : null,
    desc ? `DESCRIPTION:${escapeText(desc)}` : null,
    venue.lat != null ? `GEO:${venue.lat};${venue.lng}` : null,
    'END:VEVENT'
  );
  return lines.filter(Boolean);
}

export function buildCalendar(games, ctx, name = 'UC Santa Cruz Rugby') {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//UC Santa Cruz Rugby//Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(name)}`,
    `X-WR-TIMEZONE:${TZID}`,
    ...VTIMEZONE,
    ...games.flatMap((g) => eventLines(g, ctx)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadFile(filename, text, type = 'text/calendar;charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadGame(game, ctx) {
  downloadFile(`ucsc-rugby-${game.id}.ics`, buildCalendar([game], ctx));
}
