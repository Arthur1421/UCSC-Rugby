// Donate page. No payments happen on this site: every button links out to
// the processor configured in data/site.json ("donate" section).

import { getJSON, h, money, showError, newTabNote, icon } from './lib.js';
import { renderProgress, renderAllocation, sponsorList } from './components.js';

const $ = (id) => document.getElementById(id);

function giveUrl(primary, amount) {
  if (!primary.url) return '';
  if (!primary.amountParam || !amount) return primary.url;
  const url = new URL(primary.url);
  url.searchParams.set(primary.amountParam, String(amount));
  return url.href;
}

function initGiving(donate) {
  const tiers = donate.tiers || [];
  const fieldset = $('tier-options');
  const custom = $('custom-amount');
  const button = $('give-button');
  const impact = $('gift-impact');

  fieldset.replaceChildren(
    h('legend', { class: 'visually-hidden' }, 'Choose a gift amount'),
    ...tiers.map((t) => h('div', { class: 'tier' },
      h('input', { type: 'radio', name: 'amount', id: `tier-${t.amount}`, value: t.amount, checked: t.amount === donate.defaultAmount }),
      h('label', { for: `tier-${t.amount}` },
        h('span', { class: 'tier__amount' }, money(t.amount)),
        h('span', { class: 'tier__impact' }, t.impact)))),
    h('div', { class: 'tier tier--custom' },
      h('input', { type: 'radio', name: 'amount', id: 'tier-custom', value: 'custom' }),
      h('label', { for: 'tier-custom' },
        h('span', { class: 'tier__amount' }, 'Other'),
        h('span', { class: 'tier__impact' }, 'Choose your own amount'))));

  if (!fieldset.querySelector('input:checked')) fieldset.querySelector('input').checked = true;

  const selectedAmount = () => {
    const choice = fieldset.querySelector('input:checked').value;
    if (choice === 'custom') {
      const n = Math.round(Number(custom.value));
      return n > 0 ? n : 0;
    }
    return Number(choice);
  };

  const update = () => {
    const choice = fieldset.querySelector('input:checked').value;
    $('custom-field').hidden = choice !== 'custom';
    const amount = selectedAmount();
    const tier = tiers.find((t) => t.amount === amount);
    impact.textContent = amount
      ? `Your ${money(amount)} gift: ${tier ? tier.impact.charAt(0).toLowerCase() + tier.impact.slice(1) : 'goes where the team needs it most'}.`
      : 'Enter an amount to see your impact.';

    const url = giveUrl(donate.primary, amount);
    button.replaceChildren(amount ? `Donate ${money(amount)}` : 'Donate');
    if (url && amount) {
      button.href = url;
      button.removeAttribute('aria-disabled');
      button.append(newTabNote());
    } else {
      button.removeAttribute('href');
      button.setAttribute('aria-disabled', 'true');
    }
  };

  fieldset.addEventListener('change', () => {
    update();
    if (fieldset.querySelector('input:checked').value === 'custom') custom.focus();
  });
  custom.addEventListener('input', update);
  $('give-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (button.href) window.open(button.href, '_blank', 'noopener');
  });

  $('give-processor').textContent = donate.primary.url
    ? `You'll finish your gift securely on ${donate.primary.label === 'Give online' ? 'our giving partner’s site' : donate.primary.label}. This site never handles card details.`
    : 'Online giving opens soon. Until then, use one of the other ways to give below, or email us.';
  update();
}

function initOptions(donate, site) {
  const list = $('pay-options');
  list.replaceChildren(...(donate.options || []).map((opt) => {
    const qr = h('div', { class: 'qr' });
    const card = h('li', { class: 'card pay-option' },
      h('div', { class: 'card__body' },
        h('h3', { class: 'card__title' }, opt.label),
        h('p', { class: 'card__meta' }, opt.handle),
        opt.url
          ? h('p', {}, h('a', { class: 'button button--small', href: opt.url, target: '_blank', rel: 'noopener' },
            icon('external'), `Give with ${opt.label}`, newTabNote()))
          : h('p', { class: 'notice' }, `${opt.label} link coming soon.`),
        opt.url && opt.qr ? qr : null));
    if (opt.url && opt.qr) {
      if (window.QRCode) {
        new window.QRCode(qr, { text: opt.url, width: 160, height: 160, colorDark: '#003c6c', colorLight: '#ffffff' });
        qr.setAttribute('role', 'img');
        qr.setAttribute('aria-label', `QR code that opens our ${opt.label} page. Scan it with your phone camera.`);
        qr.removeAttribute('title');
      } else {
        qr.remove();
      }
    }
    return card;
  }),
  h('li', { class: 'card pay-option' },
    h('div', { class: 'card__body' },
      h('h3', { class: 'card__title' }, 'Mail a check'),
      h('p', {}, 'Make checks payable to UC Santa Cruz Rugby [CONFIRM payee] and mail them to:'),
      h('address', {}, site.mailingAddress))));
}

async function init() {
  try {
    const [site, sponsors] = await Promise.all([getJSON('data/site.json'), getJSON('data/sponsors.json')]);
    renderProgress($('fund-progress'), site.fundraising);
    renderAllocation($('allocation'), site.allocation);
    initGiving(site.donate);
    initOptions(site.donate, site);
    $('tax-note').textContent = site.donate.taxNote || '';

    sponsorList($('donate-sponsors'), sponsors.sponsors || []);
    $('sponsor-packages').replaceChildren(...(sponsors.packages || []).map((p) =>
      h('li', { class: 'card card--accent package' },
        h('div', { class: 'card__body' },
          h('h3', { class: 'card__title' }, `${p.name} sponsor`),
          h('p', { class: 'package__amount' }, `${money(p.amount)}`, h('span', {}, ' per season')),
          h('ul', {}, p.perks.map((perk) => h('li', {}, perk)))))));

    const subject = encodeURIComponent('Sponsoring UC Santa Cruz Rugby');
    $('sponsor-email').href = `mailto:${site.email}?subject=${subject}`;
  } catch (err) {
    showError($('give-form'), err);
  }
}

init();
