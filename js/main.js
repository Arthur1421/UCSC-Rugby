// Runs on every page: mobile navigation, the sample-content notice, and the
// footer details (contact email, social links, sponsor strip) from /data.

import { getJSON, h } from './lib.js';
import { sponsorList, socialLinks } from './components.js';

function initNav() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    toggle.querySelector('.nav-toggle__label').textContent = open ? 'Close' : 'Menu';
  };

  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  // Close the menu when the layout switches to desktop.
  window.matchMedia('(min-width: 64.0625rem)').addEventListener('change', (e) => {
    if (e.matches) setOpen(false);
  });
}

function initSampleNotice(site) {
  if (!site.sampleContent) return;
  const header = document.querySelector('.site-header');
  const notice = h('div', { class: 'sample-notice', role: 'note' },
    h('div', { class: 'container' },
      h('p', {},
        h('strong', {}, 'Preview site. '),
        'Names, scores, fundraising figures, and other details marked as samples are placeholders until the club confirms them.')));
  header.after(notice);
}

function initContact(site) {
  document.querySelectorAll('[data-site-email]').forEach((a) => {
    a.href = `mailto:${site.email}`;
    if (!a.dataset.keepText) a.textContent = site.email;
  });

  const links = (site.social || []).filter((s) => s.url);
  const footer = document.getElementById('footer-social');
  if (footer && links.length) footer.replaceChildren(h('h2', {}, 'Follow us'), socialLinks(links, 'footer'));
  // Pages can include <div data-social-cards></div> for a larger "follow us" block.
  document.querySelectorAll('[data-social-cards]').forEach((el) => el.replaceChildren(socialLinks(links, 'cards')));
}

async function initFooterSponsors() {
  const list = document.getElementById('footer-sponsors');
  if (!list) return;
  try {
    const data = await getJSON('data/sponsors.json');
    sponsorList(list, data.sponsors || []);
  } catch (err) {
    list.closest('.sponsor-strip')?.remove();
  }
}

// Looping animations get a pause button (WCAG 2.2.2). People who ask for
// reduced motion start on a still frame and can choose to play it.
function initAnimations() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-anim]').forEach((fig) => {
    const img = fig.querySelector('img');
    const btn = fig.querySelector('.anim-toggle');
    if (!img || !btn) return;
    fig.querySelectorAll('source').forEach((s) => s.remove()); // JS controls the frame from here on
    const set = (playing) => {
      img.src = playing ? fig.dataset.animSrc : fig.dataset.still;
      btn.textContent = playing ? 'Pause animation' : 'Play animation';
      btn.setAttribute('aria-pressed', String(!playing));
      fig.classList.toggle('is-paused', !playing);
    };
    let playing = !reduce;
    set(playing);
    btn.hidden = false;
    btn.addEventListener('click', () => { playing = !playing; set(playing); });
  });
}

function initYear() {
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
}

initNav();
initYear();
initAnimations();
initFooterSponsors();
getJSON('data/site.json')
  .then((site) => {
    initSampleNotice(site);
    initContact(site);
  })
  .catch((err) => console.error(err));
