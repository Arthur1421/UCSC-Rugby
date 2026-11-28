import {
  getJSON, h, personImage, teamName, getParam, setParam, openDialog, closeOnBackdrop, showError,
} from './lib.js';

const $ = (id) => document.getElementById(id);
const MAX_QUOTE = 200;

const normalize = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const truncate = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

let teams = [];
let data = { coaches: [], players: [] };

/** Filter value is "all", "gender:men", "gender:women", or "team:<id>". */
function matchesFilter(person, filter) {
  if (filter === 'all') return true;
  const [kind, value] = filter.split(':');
  if (kind === 'gender') return person.gender === value;
  if (kind === 'team') return (person.teams || []).includes(value);
  return true;
}

function matchesSearch(person, query) {
  if (!query) return true;
  return normalize(person.name).includes(query);
}

function personCard(person, { coach = false } = {}) {
  const open = h('button', { type: 'button', class: 'person-card__open', onclick: (e) => showPerson(person, coach, e.currentTarget) },
    person.name,
    h('span', { class: 'visually-hidden' }, ': read full bio'));
  const subtitle = coach
    ? person.role
    : [person.position, person.year].filter(Boolean).join(' · ')
      || (person.teams || []).map((t) => teamName(teams, t)).join(', ');
  return h('li', {},
    h('article', { class: 'card person-card' },
      h('div', { class: 'person-card__media' },
        personImage(person, { class: 'person-card__photo', alt: '' }),
        !coach && person.number != null
          ? h('span', { class: 'person-card__number' }, h('span', { class: 'visually-hidden' }, 'Jersey number '), person.number)
          : null),
      h('div', { class: 'card__body' },
        h(coach ? 'h3' : 'h4', { class: 'person-card__name' }, open),
        subtitle ? h('p', { class: 'card__meta' }, subtitle) : null,
        person.quote ? h('p', { class: 'person-card__quote' }, `“${truncate(person.quote, MAX_QUOTE)}”`) : null)));
}

function showPerson(person, coach, opener) {
  const dialog = $('person-dialog');
  const rows = coach
    ? [['Role', person.role], ['Teams', (person.teams || []).map((t) => teamName(teams, t)).join(', ')]]
    : [
      ['Number', person.number],
      ['Position', person.position],
      ['Year', person.year],
      ['Major', person.major],
      ['Hometown', person.hometown],
      ['Teams', (person.teams || []).map((t) => teamName(teams, t)).join(', ')],
    ];
  $('person-dialog-body').replaceChildren(
    h('div', { class: 'modal__media' }, personImage(person, { class: 'modal__photo' })),
    h('div', { class: 'modal__text' },
      h('h2', { id: 'person-dialog-title' }, person.name),
      h('dl', { class: 'meta-list' }, rows.filter(([, v]) => v != null && v !== '').flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])),
      person.quote ? h('blockquote', {}, h('p', {}, `“${person.quote}”`)) : null,
      person.bio ? h('p', {}, person.bio) : null));
  openDialog(dialog, opener);
}

function render() {
  const filter = $('roster-filter').value;
  const query = normalize($('roster-search').value.trim());

  const coaches = data.coaches.filter((c) => matchesFilter(c, filter) && matchesSearch(c, query));
  $('coach-grid').replaceChildren(...coaches.map((c) => personCard(c, { coach: true })));
  $('coach-empty').hidden = coaches.length > 0;

  const groups = $('player-groups');
  groups.replaceChildren();
  let shownPlayers = new Set();
  const teamsToShow = teams.filter((t) => {
    if (filter === 'all') return true;
    const [kind, value] = filter.split(':');
    return kind === 'gender' ? t.gender === value : t.id === value;
  });
  for (const team of teamsToShow) {
    const players = data.players
      .filter((p) => (p.teams || []).includes(team.id) && matchesSearch(p, query))
      .sort((a, b) => (a.number ?? 99) - (b.number ?? 99));
    if (!players.length) continue;
    players.forEach((p) => shownPlayers.add(p.id));
    const headingId = `group-${team.id}`;
    groups.append(h('section', { class: 'roster-group', 'aria-labelledby': headingId },
      h('h3', { id: headingId }, team.name, h('span', { class: 'roster-group__count' }, ` (${players.length})`)),
      h('ul', { class: 'grid people-grid list-plain' }, players.map((p) => personCard(p)))));
  }
  $('player-empty').hidden = shownPlayers.size > 0;

  const total = coaches.length + shownPlayers.size;
  $('roster-count').textContent = `Showing ${coaches.length} ${coaches.length === 1 ? 'coach' : 'coaches'} and ${shownPlayers.size} ${shownPlayers.size === 1 ? 'player' : 'players'}.`;
  $('roster-count').dataset.total = total;
  setParam('team', filter.startsWith('team:') ? filter.slice(5) : (filter === 'all' ? '' : filter));
}

async function init() {
  try {
    const [teamData, roster] = await Promise.all([getJSON('data/teams.json'), getJSON('data/roster.json')]);
    teams = teamData.teams;
    data = roster;

    const select = $('roster-filter');
    select.replaceChildren(
      h('option', { value: 'all' }, 'All teams'),
      h('option', { value: 'gender:men' }, 'Men'),
      h('option', { value: 'gender:women' }, 'Women'),
      ...teams.map((t) => h('option', { value: `team:${t.id}` }, t.name)));

    const param = getParam('team');
    if (param) {
      const value = param.startsWith('gender:') ? param : `team:${param}`;
      if ([...select.options].some((o) => o.value === value)) select.value = value;
    }

    select.addEventListener('change', render);
    $('roster-search').addEventListener('input', render);
    $('roster-form').addEventListener('submit', (e) => e.preventDefault());
    $('person-dialog-close').addEventListener('click', () => $('person-dialog').close());
    closeOnBackdrop($('person-dialog'));
    render();
  } catch (err) {
    showError($('player-groups'), err);
  }
}

init();
