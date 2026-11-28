import { getJSON, h, picture, isUpcoming, startTime, hasScore, showError } from './lib.js';
import { renderProgress, renderAllocation, gameCard, resultCard, emptyCard, sponsorList } from './components.js';

const $ = (id) => document.getElementById(id);

async function fundraising() {
  try {
    const site = await getJSON('data/site.json');
    renderProgress($('fund-progress'), site.fundraising);
    renderAllocation($('allocation'), site.allocation);
    $('stats').replaceChildren(...site.stats.map((s) =>
      h('li', { class: 'stat' },
        h('span', { class: 'stat__value' }, s.value),
        h('span', { class: 'stat__label' }, s.label))));
  } catch (err) {
    showError($('fund-progress'), err);
  }
}

async function matches() {
  const next = $('next-game');
  const latest = $('latest-result');
  try {
    const [schedule, results, teamData] = await Promise.all([
      getJSON('data/schedule.json'), getJSON('data/results.json'), getJSON('data/teams.json'),
    ]);
    const ctx = { teams: teamData.teams, venues: schedule.venues };
    const upcoming = schedule.games
      .filter((g) => isUpcoming(g))
      .sort((a, b) => (a.date + (startTime(a) || '99')).localeCompare(b.date + (startTime(b) || '99')));
    const nextMatch = upcoming.find((g) => g.type === 'match' && !/announced/i.test(g.opponent)) || upcoming[0];
    next.replaceChildren(nextMatch
      ? gameCard(nextMatch, ctx)
      : emptyCard('No games scheduled', 'The next season schedule is on its way.', { href: 'schedule.html', label: 'See past results' }));

    const past = results.results.filter(hasScore).sort((a, b) => b.date.localeCompare(a.date));
    latest.replaceChildren(past.length
      ? resultCard(past[0], teamData.teams)
      : emptyCard('No results yet', 'Check back after our first match of the season.'));
  } catch (err) {
    showError(next, err);
    latest.replaceChildren();
  }
}

async function photos() {
  const list = $('photo-strip');
  try {
    const { photos } = await getJSON('data/gallery.json');
    const featured = photos.filter((p) => p.featured).slice(0, 4);
    list.replaceChildren(...featured.map((p) =>
      h('li', {},
        h('a', { href: 'gallery.html', class: 'photo-strip__link' },
          picture({ ...p, sizes: '(min-width: 64rem) 18rem, 50vw', maxWidth: 960 }),
          h('span', { class: 'visually-hidden' }, `${p.caption} Open the gallery.`)))));
  } catch (err) {
    showError(list, err);
  }
}

async function sponsors() {
  try {
    const data = await getJSON('data/sponsors.json');
    sponsorList($('home-sponsors'), data.sponsors || []);
  } catch (err) {
    showError($('home-sponsors'), err);
  }
}

fundraising();
matches();
photos();
sponsors();
