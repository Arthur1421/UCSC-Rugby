import { getJSON, h, picture, tally, recordText, hasScore, showError } from './lib.js';

async function render() {
  const grid = document.getElementById('team-grid');
  try {
    const [teamData, { results }, schedule] = await Promise.all([
      getJSON('data/teams.json'), getJSON('data/results.json'), getJSON('data/schedule.json'),
    ]);
    const season = teamData.currentSeason;

    grid.replaceChildren(...teamData.teams.map((t) => {
      const seasonResults = results.filter((r) => r.team === t.id && r.season === season && hasScore(r));
      const t2 = tally(seasonResults);
      const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
      const record = seasonResults.length
        ? `${recordText(t2)} in ${season}: ${plural(t2.W, 'win', 'wins')}, ${plural(t2.L, 'loss', 'losses')}${t2.T ? `, ${plural(t2.T, 'tie', 'ties')}` : ''}`
        : `No results yet in ${season}`;
      const venue = schedule.venues[t.venue];
      const rows = [
        ['Level', t.level],
        ['Season', t.season],
        ['Coach', t.coach],
        ['Captains', (t.captains || []).join(', ')],
        ['Practice', t.practice + (venue ? `, ${venue.name}` : '')],
        ['Record', record],
      ].filter(([, v]) => v);

      return h('li', {},
        h('article', { class: 'card card--accent team-card', id: t.id },
          t.photo ? picture({ ...t.photo, className: 'card__image', sizes: '(min-width: 64rem) 34rem, 100vw' }) : null,
          h('div', { class: 'card__body' },
            h('p', { class: 'eyebrow' }, t.gender === 'women' ? "Women's rugby" : "Men's rugby", ` · ${t.category}`),
            h('h2', { class: 'card__title' }, t.name),
            t.blurb ? h('p', {}, t.blurb) : null,
            h('dl', { class: 'meta-list' }, rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
            h('div', { class: 'card__actions' },
              h('a', { class: 'button button--small', href: `roster.html?team=${t.id}` }, 'Roster', h('span', { class: 'visually-hidden' }, ` for ${t.name}`)),
              h('a', { class: 'button button--small button--outline', href: `schedule.html?team=${t.id}` }, 'Schedule', h('span', { class: 'visually-hidden' }, ` for ${t.name}`))))));
    }));
  } catch (err) {
    showError(grid, err);
  }
}

render();
