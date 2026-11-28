// Visit page: Leaflet map of the home pitch (Leaflet is loaded from cdnjs
// in visit.html) plus written directions that work without the map.

import { getJSON, h, directionsUrl, prefersReducedMotion, showError, newTabNote } from './lib.js';

const $ = (id) => document.getElementById(id);

function renderMap(venue) {
  const el = $('map');
  if (!window.L || venue.lat == null) {
    el.replaceChildren(h('p', { class: 'notice' }, 'The map could not load. Use the directions link below.'));
    el.classList.add('map--fallback');
    return;
  }
  const L = window.L;
  const reduced = prefersReducedMotion();
  const map = L.map(el, {
    scrollWheelZoom: false, // avoid trapping page scroll
    keyboard: true,
    zoomAnimation: !reduced,
    fadeAnimation: !reduced,
    markerZoomAnimation: !reduced,
  }).setView([venue.lat, venue.lng], 16);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  const pin = L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [32, 32], iconAnchor: [16, 32], popupAnchor: [0, -30] });
  const popup = h('div', {},
    h('strong', {}, venue.name),
    h('br'),
    h('a', { href: directionsUrl(venue), target: '_blank', rel: 'noopener' }, 'Get directions', newTabNote()));
  L.marker([venue.lat, venue.lng], { icon: pin, title: venue.name, alt: venue.name, keyboard: true })
    .addTo(map)
    .bindPopup(popup)
    .openPopup();

  el.setAttribute('aria-label', `Map showing ${venue.name}. Use the arrow keys to pan and plus or minus to zoom.`);
}

async function init() {
  try {
    const [site, schedule] = await Promise.all([getJSON('data/site.json'), getJSON('data/schedule.json')]);
    const venue = schedule.venues[site.homeVenue];
    if (!venue) throw new Error(`Home venue "${site.homeVenue}" is missing from schedule.json`);

    $('venue-name').textContent = venue.name;
    $('venue-address').textContent = venue.address;
    const url = directionsUrl(venue);
    $('venue-directions').href = url;
    $('venue-apple').href = venue.lat != null
      ? `https://maps.apple.com/?daddr=${venue.lat},${venue.lng}&q=${encodeURIComponent(venue.name)}`
      : `https://maps.apple.com/?daddr=${encodeURIComponent(venue.address)}`;
    renderMap(venue);
  } catch (err) {
    showError($('map'), err);
  }
}

init();
