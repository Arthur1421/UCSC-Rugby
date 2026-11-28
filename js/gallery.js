import { getJSON, h, picture, teamName, showError } from './lib.js';

const $ = (id) => document.getElementById(id);

let photos = [];
let teams = [];
let visible = [];
let current = 0;
let opener = null;

const filters = { team: 'all', season: 'all', event: 'all' };

function fillSelect(select, values, allLabel, labelFor = (v) => v) {
  select.replaceChildren(
    h('option', { value: 'all' }, allLabel),
    ...values.map((v) => h('option', { value: v }, labelFor(v))));
}

function render() {
  visible = photos.filter((p) =>
    (filters.team === 'all' || p.team === filters.team) &&
    (filters.season === 'all' || p.season === filters.season) &&
    (filters.event === 'all' || p.event === filters.event));

  $('gallery-grid').replaceChildren(...visible.map((p, i) =>
    h('li', { class: 'gallery__item' },
      h('figure', {},
        h('button', {
          type: 'button',
          class: 'gallery__open',
          onclick: (e) => openLightbox(i, e.currentTarget),
        },
        picture({ ...p, sizes: '(min-width: 72rem) 22rem, (min-width: 40rem) 45vw, 100vw', maxWidth: 960 }),
        h('span', { class: 'visually-hidden' }, 'View larger: ')),
        h('figcaption', {}, p.caption,
          h('span', { class: 'gallery__tags' }, [teamName(teams, p.team), p.event, p.season].filter(Boolean).join(' · ')))))));

  $('gallery-count').textContent = `Showing ${visible.length} of ${photos.length} photos.`;
  $('gallery-empty').hidden = visible.length > 0;
}

// ---------------------------------------------------------------------------
// Lightbox: a modal <dialog> with arrow keys, Esc, swipe, and a focus trap
// ---------------------------------------------------------------------------

function showSlide(index) {
  current = (index + visible.length) % visible.length;
  const p = visible[current];
  const pic = picture({ ...p, loading: 'eager', sizes: '100vw', className: 'lightbox__img' });
  $('lightbox-media').replaceChildren(pic);
  $('lightbox-caption').textContent = p.caption;
  $('lightbox-counter').textContent = `Photo ${current + 1} of ${visible.length}`;
  const single = visible.length < 2;
  $('lightbox-prev').hidden = single;
  $('lightbox-next').hidden = single;
}

function openLightbox(index, trigger) {
  opener = trigger;
  showSlide(index);
  $('lightbox').showModal();
  $('lightbox-close').focus();
}

function initLightbox() {
  const dialog = $('lightbox');
  $('lightbox-prev').addEventListener('click', () => showSlide(current - 1));
  $('lightbox-next').addEventListener('click', () => showSlide(current + 1));
  $('lightbox-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => opener && opener.focus());

  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); showSlide(current - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); showSlide(current + 1); }
    else if (e.key === 'Tab') {
      // Keep focus inside the dialog.
      const focusables = [...dialog.querySelectorAll('button:not([hidden])')];
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // Click on the dark area around the photo closes the lightbox.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.classList.contains('lightbox__stage')) dialog.close();
  });

  // Swipe left or right on touch screens.
  let startX = null;
  let startY = null;
  dialog.addEventListener('pointerdown', (e) => { startX = e.clientX; startY = e.clientY; });
  dialog.addEventListener('pointerup', (e) => {
    if (startX == null) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showSlide(current + (dx < 0 ? 1 : -1));
    startX = null;
  });
}

async function init() {
  try {
    const [data, teamData] = await Promise.all([getJSON('data/gallery.json'), getJSON('data/teams.json')]);
    photos = data.photos;
    teams = teamData.teams;

    const uniq = (key) => [...new Set(photos.map((p) => p[key]).filter(Boolean))];
    fillSelect($('filter-team'), uniq('team'), 'All teams', (v) => teamName(teams, v));
    fillSelect($('filter-season'), uniq('season').sort().reverse(), 'All seasons');
    fillSelect($('filter-event'), uniq('event'), 'All events');

    for (const key of ['team', 'season', 'event']) {
      $(`filter-${key}`).addEventListener('change', (e) => { filters[key] = e.target.value; render(); });
    }
    $('gallery-filters').addEventListener('submit', (e) => e.preventDefault());
    initLightbox();
    render();
  } catch (err) {
    showError($('gallery-grid'), err);
  }
}

init();
