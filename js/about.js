import { getJSON, h, showError } from './lib.js';

async function practiceTimes() {
  const list = document.getElementById('practice-list');
  try {
    const [{ teams }, schedule] = await Promise.all([getJSON('data/teams.json'), getJSON('data/schedule.json')]);
    list.replaceChildren(...teams.map((t) => {
      const venue = schedule.venues[t.venue];
      return h('li', { class: 'practice' },
        h('h4', {}, t.name),
        h('p', {}, t.practice),
        h('p', { class: 'card__meta' }, `${t.season}${venue ? ` · ${venue.name}` : ''}`));
    }));
  } catch (err) {
    showError(list, err);
  }
}

practiceTimes();
