import {
  getJSON, h, parseDate, isoDate, todayISO, formatDate, monthShort, MONTHS_FULL, DAYS,
  teamName, matchup, outcome, tally, recordText, resultBadge, hasScore, getParam, setParam,
  openDialog, closeOnBackdrop, showError, gameTitle, shortTitle, startTime, isUpcoming,
  formatTime, formatDateRange, PROGRAMS,
} from './lib.js';
import { gameCard, gameActions, gameWhen, gameBadges } from './components.js';
import { buildCalendar, downloadFile } from './ics.js';

const $ = (id) => document.getElementById(id);
const VIEWS = ['season', 'calendar', 'list'];

const state = {
  program: 'all', // all | mens | womens
  view: 'season',
  month: new Date(),
  resultsTeam: 'all',
  season: 'all',
  sort: { key: 'date', dir: 'desc' },
};
let ctx = { teams: [], venues: {}, siteUrl: '' };
let games = [];
let results = [];

const sortKey = (g) => g.date + (startTime(g) || '99');
const byDateTime = (a, b) => sortKey(a).localeCompare(sortKey(b));
const inProgram = (g) => state.program === 'all' || g.program === state.program || g.program === 'club';
const programGames = () => games.filter(inProgram).sort(byDateTime);
const upcomingGames = () => programGames().filter((g) => isUpcoming(g));

function showGame(game, opener) {
  const past = !isUpcoming(game);
  $('game-dialog-body').replaceChildren(
    gameCard(game, ctx, { eyebrow: past ? 'Past game' : 'Game details', headingLevel: 'h2' }));
  $('game-dialog-body').querySelector('h2').id = 'game-dialog-title';
  openDialog($('game-dialog'), opener);
}

/** Every date a game covers (multi-day events cover each day). */
function daysOf(game) {
  if (!game.endDate) return [game.date];
  const out = [];
  const end = parseDate(game.endDate);
  for (let d = parseDate(game.date); d <= end; d.setDate(d.getDate() + 1)) out.push(isoDate(d));
  return out;
}

// ---------------------------------------------------------------------------
// Season at a glance: one row per weekend, men and women side by side
// ---------------------------------------------------------------------------

function seasonEntry(g) {
  return h('button', {
    type: 'button',
    class: `season-entry season-entry--${g.homeAway}${g.league ? ' is-league' : ''}`,
    'aria-label': `${gameTitle(g)}, ${formatDateRange(g.date, g.endDate)}. Details.`,
    onclick: (e) => showGame(g, e.currentTarget),
  },
  h('span', { class: 'season-entry__title' }, shortTitle(g)),
  h('span', { class: 'season-entry__meta' }, gameWhen(g)[1] || ({ home: 'Home', away: 'Away' }[g.homeAway] || '')),
  g.league ? h('span', { class: 'season-entry__flag' }, 'League') : null);
}

function renderSeason() {
  const today = todayISO();
  const rows = new Map();
  for (const g of programGames()) {
    if (!rows.has(g.date)) rows.set(g.date, { mens: [], womens: [], club: [], end: g.endDate });
    rows.get(g.date)[g.program].push(g);
  }
  const showMen = state.program !== 'womens';
  const showWomen = state.program !== 'mens';
  const cols = (showMen ? 1 : 0) + (showWomen ? 1 : 0);
  const nextDate = [...rows.keys()].find((d) => (rows.get(d).end || d) >= today);

  const body = [...rows].map(([date, r]) => {
    const past = (r.end || date) < today;
    const cells = r.club.length
      ? [h('td', { colspan: cols, class: 'season-cell season-cell--club' }, r.club.map(seasonEntry))]
      : [
        showMen ? h('td', { class: 'season-cell' }, r.mens.length ? r.mens.map(seasonEntry) : h('span', { class: 'season-empty' }, h('span', { 'aria-hidden': 'true' }, '—'), h('span', { class: 'visually-hidden' }, 'No game'))) : null,
        showWomen ? h('td', { class: 'season-cell' }, r.womens.length ? r.womens.map(seasonEntry) : h('span', { class: 'season-empty' }, h('span', { 'aria-hidden': 'true' }, '—'), h('span', { class: 'visually-hidden' }, 'No game'))) : null,
      ];
    const d = parseDate(date);
    return h('tr', { class: `${past ? 'is-past' : ''}${date === nextDate ? ' is-next' : ''}` },
      h('th', { scope: 'row', class: 'season-date' },
        h('span', { class: 'season-date__month' }, monthShort(date)),
        h('span', { class: 'season-date__day' }, r.end && parseDate(r.end).getMonth() === d.getMonth()
          ? `${d.getDate()}–${parseDate(r.end).getDate()}`
          : d.getDate()),
        r.end && parseDate(r.end).getMonth() !== d.getMonth()
          ? h('span', { class: 'season-date__to' }, `to ${formatDate(r.end, { year: false })}`) : null,
        date === nextDate ? h('span', { class: 'season-date__next' }, 'Up next') : null),
      cells);
  });

  $('season-table').replaceChildren(
    h('caption', { class: 'visually-hidden' }, 'Season schedule by weekend. Select an entry for details.'),
    h('thead', {}, h('tr', {},
      h('th', { scope: 'col' }, 'Date'),
      showMen ? h('th', { scope: 'col' }, PROGRAMS.mens) : null,
      showWomen ? h('th', { scope: 'col' }, PROGRAMS.womens) : null)),
    h('tbody', {}, body));
}

// ---------------------------------------------------------------------------
// Calendar (month grid)
// ---------------------------------------------------------------------------

function renderCalendar() {
  const y = state.month.getFullYear();
  const m = state.month.getMonth();
  $('cal-title').textContent = `${MONTHS_FULL[m]} ${y}`;

  const byDate = new Map();
  for (const g of programGames()) {
    for (const day of daysOf(g)) {
      if (!byDate.has(day)) byDate.set(day, []);
      byDate.get(day).push(g);
    }
  }

  const today = todayISO();
  const startOffset = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const weeks = Math.ceil((startOffset + daysInMonth) / 7);
  const rows = [];
  const seen = new Set();

  for (let w = 0; w < weeks; w++) {
    const cells = [];
    for (let d = 0; d < 7; d++) {
      const dayNum = w * 7 + d - startOffset + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        cells.push(h('td', { class: 'calendar__pad' }));
        continue;
      }
      const iso = isoDate(new Date(y, m, dayNum));
      const dayGames = byDate.get(iso) || [];
      dayGames.forEach((g) => seen.add(g.id));
      cells.push(h('td', {
        class: `calendar__cell${iso === today ? ' is-today' : ''}${dayGames.length ? ' has-games' : ''}`,
        'aria-current': iso === today ? 'date' : null,
      },
      h('span', { class: 'calendar__date' }, dayNum),
      dayGames.length
        ? h('ul', { class: 'list-plain calendar__events' }, dayGames.map((g) => {
          const begin = startTime(g);
          return h('li', {}, h('button', {
            type: 'button',
            class: `calendar__event calendar__event--${g.program}${(g.endDate || g.date) < today ? ' is-past' : ''}`,
            'aria-label': `${gameTitle(g)}, ${formatDateRange(g.date, g.endDate)}${begin && !g.endDate ? `, ${formatTime(begin)}` : ''}`,
            onclick: (e) => showGame(g, e.currentTarget),
          },
          begin && !g.endDate ? h('span', { class: 'calendar__event-time' }, formatTime(begin)) : null,
          h('span', { class: 'calendar__event-name' }, `${g.program === 'club' ? '' : (g.program === 'mens' ? 'M ' : 'W ')}${shortTitle(g)}`)));
        }))
        : null));
    }
    rows.push(h('tr', {}, cells));
  }

  $('cal-table').replaceChildren(
    h('caption', { class: 'visually-hidden' }, `Games in ${MONTHS_FULL[m]} ${y}. Select a game for details.`),
    h('thead', {}, h('tr', {}, DAYS.map((day) =>
      h('th', { scope: 'col', abbr: day }, h('span', { 'aria-hidden': 'true' }, day.slice(0, 3)), h('span', { class: 'visually-hidden' }, day))))),
    h('tbody', {}, rows));
  const count = seen.size;
  $('cal-summary').textContent = count
    ? `${count} ${count === 1 ? 'entry' : 'entries'} in ${MONTHS_FULL[m]}. M is men's rugby, W is women's rugby.`
    : `Nothing scheduled in ${MONTHS_FULL[m]}.`;
}

function shiftMonth(delta) {
  state.month = new Date(state.month.getFullYear(), state.month.getMonth() + delta, 1);
  renderCalendar();
}

// ---------------------------------------------------------------------------
// List view (upcoming only)
// ---------------------------------------------------------------------------

function renderList() {
  const list = $('game-list');
  const upcoming = upcomingGames();
  if (!upcoming.length) {
    list.replaceChildren(h('p', { class: 'notice' }, 'Nothing else on the schedule this season. Check back soon.'));
    return;
  }
  const groups = new Map();
  for (const g of upcoming) {
    const d = parseDate(g.date);
    const key = `${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(g);
  }
  list.replaceChildren(...[...groups].map(([month, items]) =>
    h('section', { class: 'game-month' },
      h('h3', {}, month),
      h('ul', { class: 'list-plain game-list' }, items.map((g) => {
        const venue = ctx.venues[g.venue];
        return h('li', { class: `game game--${g.homeAway}${g.league ? ' game--league' : ''}`, id: `game-${g.id}` },
          h('div', { class: 'game__date', 'aria-hidden': 'true' },
            h('span', { class: 'game__month' }, monthShort(g.date)),
            h('span', { class: 'game__day' }, g.endDate && parseDate(g.endDate).getMonth() === parseDate(g.date).getMonth()
              ? `${parseDate(g.date).getDate()}–${parseDate(g.endDate).getDate()}`
              : parseDate(g.date).getDate())),
          h('div', { class: 'game__info' },
            h('h4', { class: 'game__title' }, gameTitle(g)),
            h('p', { class: 'game__when' }, gameWhen(g)),
            gameBadges(g),
            venue ? h('p', { class: 'game__venue' }, venue.name) : null,
            g.notes ? h('p', { class: 'card__meta' }, g.notes) : null),
          gameActions(g, ctx));
      })))));
}

function setView(view) {
  state.view = view;
  for (const v of VIEWS) {
    $(`${v}-view`).hidden = v !== view;
    $(`view-${v}`).setAttribute('aria-pressed', String(v === view));
  }
}

function jumpToFirstGame() {
  const first = upcomingGames()[0];
  const d = first ? parseDate(first.date) : new Date();
  state.month = new Date(d.getFullYear(), d.getMonth(), 1);
}

function renderSchedule() {
  renderSeason();
  renderCalendar();
  renderList();
  const next = upcomingGames().find((g) => g.type === 'match' && !/announced/i.test(g.opponent)) || upcomingGames()[0];
  $('next-up').replaceChildren(next ? gameCard(next, ctx, { eyebrow: 'Next match' }) : '');
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

const SORTERS = {
  date: (a, b) => a.date.localeCompare(b.date),
  opponent: (a, b) => a.opponent.localeCompare(b.opponent),
  team: (a, b) => teamName(ctx.teams, a.team).localeCompare(teamName(ctx.teams, b.team)),
  result: (a, b) => (hasScore(a) ? a.scoreFor - a.scoreAgainst : -999) - (hasScore(b) ? b.scoreFor - b.scoreAgainst : -999),
};

function filteredResults() {
  return results.filter((r) =>
    (state.resultsTeam === 'all' || r.team === state.resultsTeam) &&
    (state.season === 'all' || r.season === state.season));
}

const noReport = () => h('span', { class: 'muted' }, h('span', { 'aria-hidden': 'true' }, '—'), h('span', { class: 'visually-hidden' }, 'None'));

function renderResults() {
  const rows = filteredResults();
  const { key, dir } = state.sort;
  rows.sort((a, b) => SORTERS[key](a, b) * (dir === 'asc' ? 1 : -1) || b.date.localeCompare(a.date));

  $('results-body').replaceChildren(...rows.map((r) =>
    h('tr', {},
      h('td', {}, h('time', { datetime: r.date }, formatDate(r.date))),
      h('td', {}, matchup(r), r.competition ? h('span', { class: 'cell-meta' }, r.competition) : null),
      h('td', {}, teamName(ctx.teams, r.team)),
      h('td', { class: 'num score-cell' }, hasScore(r) ? `${r.scoreFor}–${r.scoreAgainst}` : noReport()),
      h('td', {}, resultBadge(outcome(r))),
      h('td', {}, r.report
        ? h('a', { href: r.report }, 'Report', h('span', { class: 'visually-hidden' }, ` on ${matchup(r)}, ${formatDate(r.date)}`))
        : noReport()))));

  $('results-empty').hidden = rows.length > 0;
  $('results-table').hidden = rows.length === 0;

  document.querySelectorAll('#results-table th[data-sort]').forEach((th) => {
    if (th.dataset.sort === key) th.setAttribute('aria-sort', dir === 'asc' ? 'ascending' : 'descending');
    else th.removeAttribute('aria-sort');
  });

  const summary = $('record-summary');
  const scored = rows.filter(hasScore);
  if (!scored.length) {
    summary.replaceChildren(rows.length ? h('p', { class: 'card__meta' }, 'Records appear here once scores are entered.') : '');
    return;
  }
  const detail = (t) => `${t.W} W, ${t.L} L${t.T ? `, ${t.T} T` : ''}`;
  const all = tally(scored);
  const perTeam = ctx.teams
    .map((t) => ({ team: t, list: scored.filter((r) => r.team === t.id) }))
    .filter((x) => x.list.length);
  const seasonLabel = state.season === 'all' ? 'All seasons' : `${state.season} season`;
  summary.replaceChildren(
    h('h3', { class: 'record__title' }, `${seasonLabel} record`),
    h('ul', { class: 'list-plain record' },
      h('li', { class: 'record__item record__item--total' },
        h('span', { class: 'record__label' }, state.resultsTeam === 'all' ? 'All teams' : teamName(ctx.teams, state.resultsTeam)),
        h('span', { class: 'record__value' }, recordText(all)),
        h('span', { class: 'record__detail' }, `${detail(all)} · ${all.pf} points for, ${all.pa} against`)),
      state.resultsTeam === 'all'
        ? perTeam.map(({ team, list }) => {
          const t = tally(list);
          return h('li', { class: 'record__item' },
            h('span', { class: 'record__label' }, team.name),
            h('span', { class: 'record__value' }, recordText(t)),
            h('span', { class: 'record__detail' }, detail(t)));
        })
        : null),
    rows.length > scored.length
      ? h('p', { class: 'card__meta' }, `${rows.length - scored.length} played ${rows.length - scored.length === 1 ? 'match is' : 'matches are'} waiting for a score.`)
      : null);
}

function initResultsControls(currentSeason) {
  const seasons = [...new Set(results.map((r) => r.season))].sort().reverse();
  const seasonSelect = $('results-season');
  seasonSelect.replaceChildren(
    h('option', { value: 'all' }, 'All seasons'),
    ...seasons.map((s) => h('option', { value: s }, s)));
  state.season = seasons.includes(currentSeason) ? currentSeason : (seasons[0] || 'all');
  seasonSelect.value = state.season;
  seasonSelect.addEventListener('change', () => { state.season = seasonSelect.value; renderResults(); });

  $('results-team').addEventListener('change', (e) => { state.resultsTeam = e.target.value; renderResults(); });

  document.querySelectorAll('#results-table th[data-sort] button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.closest('th').dataset.sort;
      state.sort = state.sort.key === key
        ? { key, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'date' ? 'desc' : 'asc' };
      renderResults();
    });
  });
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

async function init() {
  try {
    const [schedule, resultData, teamData, site] = await Promise.all([
      getJSON('data/schedule.json'), getJSON('data/results.json'), getJSON('data/teams.json'), getJSON('data/site.json'),
    ]);
    ctx = { teams: teamData.teams, venues: schedule.venues, siteUrl: site.siteUrl };
    games = schedule.games;
    results = resultData.results;
    $('season-label').textContent = schedule.season || teamData.currentSeason;

    const programSelect = $('schedule-team');
    $('results-team').replaceChildren(
      h('option', { value: 'all' }, 'All teams'),
      ...ctx.teams.map((t) => h('option', { value: t.id }, t.name)));

    // ?team= accepts a program (mens, womens) or a team id (mens-a-side).
    const param = getParam('team');
    const team = ctx.teams.find((t) => t.id === param);
    if (team) {
      state.program = team.program;
      state.resultsTeam = team.id;
      $('results-team').value = team.id;
    } else if (param === 'mens' || param === 'womens') {
      state.program = param;
    }
    programSelect.value = state.program;

    programSelect.addEventListener('change', () => {
      state.program = programSelect.value;
      setParam('team', state.program);
      jumpToFirstGame();
      renderSchedule();
    });
    for (const v of VIEWS) $(`view-${v}`).addEventListener('click', () => setView(v));
    $('cal-prev').addEventListener('click', () => shiftMonth(-1));
    $('cal-next').addEventListener('click', () => shiftMonth(1));
    $('game-dialog-close').addEventListener('click', () => $('game-dialog').close());
    closeOnBackdrop($('game-dialog'));

    // webcal:// subscribes in Apple Calendar and Outlook; Google Calendar
    // takes the https address under "Other calendars > From URL".
    const icsUrl = new URL('calendar.ics', location.href);
    $('subscribe-link').href = icsUrl.href.replace(/^https?:/, 'webcal:');
    $('subscribe-url').textContent = icsUrl.href;
    $('download-all').addEventListener('click', () => {
      const name = state.program === 'all' ? 'UC Santa Cruz Rugby' : `UC Santa Cruz ${PROGRAMS[state.program]}`;
      downloadFile(`ucsc-rugby-${state.program}-schedule.ics`, buildCalendar(upcomingGames(), ctx, name));
    });

    setView(window.matchMedia('(max-width: 40rem)').matches ? 'list' : 'season');
    jumpToFirstGame();
    renderSchedule();
    initResultsControls(teamData.currentSeason);
    renderResults();
  } catch (err) {
    showError($('season-view'), err);
    showError($('results-body'), err);
  }
}

init();
