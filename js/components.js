// Reusable pieces shared by several pages: fundraising progress, budget
// cards, match cards, and sponsor lists.

import {
  h, money, formatDate, teamName, matchup, outcome, resultBadge, hasScore,
  homeAwayBadge, directionsUrl, icon, newTabNote, gameTitle, formatDateRange, timesText,
  startTime, PROGRAMS, TYPE_LABEL,
} from './lib.js';
import { downloadGame } from './ics.js';

let uid = 0;

export function renderProgress(container, f) {
  const id = `fund-label-${++uid}`;
  const pct = f.goal > 0 ? Math.min(100, Math.round((f.raised / f.goal) * 100)) : 0;
  const bar = h('div', { class: 'progress__bar' });
  const meta = [
    f.donors ? `${f.donors.toLocaleString('en-US')} donors` : null,
    f.deadline ? `Goal date ${formatDate(f.deadline)}` : null,
    f.updated ? `Updated ${formatDate(f.updated)}` : null,
  ].filter(Boolean).join(' · ');

  container.replaceChildren(
    h('p', { class: 'fund__label', id }, f.campaign || 'Season fund'),
    h('div', { class: 'fund__figures' },
      h('p', { class: 'fund__raised' }, money(f.raised), h('span', { class: 'fund__of' }, ` raised of ${money(f.goal)}`)),
      h('p', { class: 'fund__pct' }, `${pct}%`)),
    h('div', {
      class: 'progress',
      role: 'progressbar',
      'aria-labelledby': id,
      'aria-valuemin': 0,
      'aria-valuemax': f.goal,
      'aria-valuenow': f.raised,
      'aria-valuetext': `${money(f.raised)} raised of a ${money(f.goal)} goal, ${pct}%`,
    }, bar),
    meta ? h('p', { class: 'fund__meta' }, meta) : null
  );
  // Two frames so the width change animates from zero.
  requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = `${pct}%`; }));
}

export function renderAllocation(list, items) {
  list.replaceChildren(...items.map((a) =>
    h('li', { class: 'card card--accent alloc' },
      h('div', { class: 'card__body' },
        icon(a.icon, 'icon icon--lg alloc__icon'),
        a.percent != null ? h('p', { class: 'alloc__percent' }, `${a.percent}%`) : null,
        h('h3', { class: 'card__title' }, a.title),
        h('p', {}, a.text)))));
}

export function gameWhen(game) {
  const begin = startTime(game);
  const datetime = begin && !game.endDate ? `${game.date}T${begin}` : game.date;
  const times = timesText(game);
  return [
    h('time', { datetime }, formatDateRange(game.date, game.endDate)),
    times ? h('span', { class: 'game-times' }, times) : null,
  ];
}

export function gameBadges(game) {
  return h('p', { class: 'game-badges' },
    homeAwayBadge(game.homeAway),
    h('span', { class: `badge badge--program badge--${game.program}` }, PROGRAMS[game.program] || game.program),
    game.league ? h('span', { class: 'badge badge--league' }, 'League') : null,
    TYPE_LABEL[game.type] ? h('span', { class: 'badge badge--type' }, TYPE_LABEL[game.type]) : null);
}

/** Buttons and links for a game: directions and add to calendar. */
export function gameActions(game, ctx) {
  const venue = ctx.venues[game.venue];
  const url = directionsUrl(venue);
  return h('div', { class: 'game-actions' },
    url ? h('a', { class: 'button button--small button--outline', href: url, target: '_blank', rel: 'noopener' },
      icon('pin'), 'Get directions', newTabNote()) : null,
    h('button', {
      type: 'button',
      class: 'button button--small',
      onclick: () => downloadGame(game, ctx),
    }, icon('calendar'), 'Add to calendar',
    h('span', { class: 'visually-hidden' }, `: ${gameTitle(game)}, ${formatDate(game.date)}`)));
}

export function gameCard(game, ctx, { eyebrow = 'Next game', headingLevel = 'h3' } = {}) {
  const venue = ctx.venues[game.venue];
  return h('article', { class: 'card card--accent match-card' },
    h('div', { class: 'card__body' },
      h('p', { class: 'eyebrow' }, eyebrow),
      h(headingLevel, { class: 'card__title match-card__title' }, gameTitle(game)),
      h('p', { class: 'match-card__when' }, gameWhen(game)),
      gameBadges(game),
      venue ? h('p', { class: 'match-card__venue' }, icon('pin'), venue.name) : null,
      game.notes ? h('p', { class: 'card__meta' }, game.notes) : null,
      gameActions(game, ctx)));
}

export function resultCard(result, teams, { eyebrow = 'Latest result' } = {}) {
  const code = outcome(result);
  return h('article', { class: 'card card--accent match-card' },
    h('div', { class: 'card__body' },
      h('p', { class: 'eyebrow' }, eyebrow),
      h('h3', { class: 'card__title match-card__title' }, `${teamName(teams, result.team)} ${matchup(result)}`),
      h('p', { class: 'match-card__when' }, h('time', { datetime: result.date }, formatDate(result.date, { weekday: true }))),
      hasScore(result)
        ? h('p', { class: 'scoreline' },
          h('span', { class: 'score', 'aria-hidden': 'true' }, `${result.scoreFor}–${result.scoreAgainst}`), ' ', resultBadge(code),
          h('span', { class: 'visually-hidden' }, `UC Santa Cruz ${result.scoreFor}, ${result.opponent} ${result.scoreAgainst}.`))
        : h('p', {}, resultBadge(null)),
      result.report ? h('p', {}, h('a', { href: result.report }, 'Read the match report')) : null));
}

export function emptyCard(title, text, link) {
  return h('article', { class: 'card match-card' },
    h('div', { class: 'card__body' },
      h('h3', { class: 'card__title' }, title),
      h('p', {}, text),
      link ? h('p', {}, h('a', { href: link.href }, link.label)) : null));
}

/** Social links with icons. variant "cards" for the home page, "footer" for the footer. */
export function socialLinks(links, variant = 'footer') {
  return h('ul', { class: `list-plain social social--${variant}` },
    links.filter((s) => s.url).map((s) =>
      h('li', {},
        h('a', { href: s.url, target: '_blank', rel: 'noopener', class: `social__link social__link--${s.network}` },
          icon(s.network, 'icon social__icon'),
          h('span', { class: 'social__text' },
            h('span', { class: 'social__label' }, s.label),
            variant === 'cards' && s.handle ? h('span', { class: 'social__handle' }, s.handle) : null),
          newTabNote()))));
}

export function sponsorList(list, sponsors) {
  if (!sponsors.length) {
    list.replaceChildren(h('li', { class: 'sponsor sponsor--empty' },
      h('a', { href: 'donate.html#sponsor' }, 'Become our first sponsor')));
    return;
  }
  list.replaceChildren(...sponsors.map((s) => {
    const inner = s.logo
      ? h('img', { src: s.logo, alt: s.name, width: s.logoWidth || 160, height: s.logoHeight || 64, loading: 'lazy' })
      : h('span', { class: 'sponsor__name' }, s.name);
    const content = s.url
      ? h('a', { href: s.url, class: 'sponsor__link', rel: 'noopener' }, inner)
      : inner;
    return h('li', { class: `sponsor sponsor--${(s.tier || '').toLowerCase()}` }, content,
      s.tier ? h('span', { class: 'sponsor__tier' }, `${s.tier} sponsor`) : null);
  }));
}
