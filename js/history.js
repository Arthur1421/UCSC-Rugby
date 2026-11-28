import { getJSON, h, showError, PROGRAMS, newTabNote } from './lib.js';

const $ = (id) => document.getElementById(id);
const LEVEL_LABEL = { champion: 'National title', 'runner-up': 'Runner-up', finish: 'Milestone' };

async function init() {
  try {
    const data = await getJSON('data/history.json');

    $('titles').replaceChildren(...data.titles.map((t) =>
      h('li', { class: `card title-card title-card--${t.level}` },
        h('div', { class: 'card__body' },
          h('p', { class: 'title-card__year' }, t.year),
          h('h3', { class: 'card__title' }, t.title),
          h('p', { class: 'title-card__tags' },
            h('span', { class: `badge badge--program badge--${t.program}` }, PROGRAMS[t.program]),
            h('span', { class: 'badge badge--level' }, LEVEL_LABEL[t.level] || 'Milestone')),
          h('p', {}, t.detail)))));

    $('timeline').replaceChildren(...data.timeline.map((e) =>
      h('li', { class: `timeline__item timeline__item--${e.program}${e.highlight ? ' is-highlight' : ''}` },
        h('p', { class: 'timeline__year' }, e.year),
        h('div', { class: 'timeline__body' },
          h('h3', {}, e.title),
          h('p', { class: 'card__meta' }, PROGRAMS[e.program]),
          h('p', {}, e.text),
          e.link ? h('p', {}, h('a', { href: e.link.href }, e.link.label)) : null))));

    $('history-sources').replaceChildren(...data.sources.map((s) =>
      h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.label, newTabNote()))));
  } catch (err) {
    showError($('timeline'), err);
  }
}

init();
