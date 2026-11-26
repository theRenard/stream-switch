import {justwatch, pickMatch} from './justwatch.js';
import {cleanTitle, searchLinks, matches, offers, tmdb} from './core.js';
import {detectTitle} from './detect.js';
const api = globalThis.browser || globalThis.chrome;
const $ = id => document.getElementById(id);
let token = '', revision = 0, detectedType = null;
const status = message => { $('status').textContent = message; };
function updateLinks() {
  const title = $('title').value.trim();
  $('links').hidden = !title;
  const urls = searchLinks(title, $('country').value);
  $('justwatch').href = urls.justwatch;
  $('prime').href = urls.prime;
  $('audio-note').textContent = `${$('audio').value} audio: not verified. Catalogue availability does not confirm a dub. Check “Audio languages” on the destination service.`;
}
function reset() { revision++; $('results').replaceChildren(); updateLinks(); }
async function lookup(event) {
  event?.preventDefault(); reset();
  const title = $('title').value.trim(), current = revision;
  if (!title) { status('Enter a film or series title.'); return; }
  if (!token) { await lookupPublic(title, current); return; }
  status('Finding matching films and series…');
  try {
    const data = await tmdb('search/multi', token, {query: title, language: 'it-IT', include_adult: 'false'});
    if (current !== revision) return;
    const candidates = matches(data);
    const exact = candidates.filter(item => (item.title || item.name).toLowerCase() === title.toLowerCase() && (!detectedType || item.media_type === detectedType));
    if (exact.length === 1) { await showOffers(exact[0]); return; }
    status(candidates.length ? 'Choose the correct title. Series and films can share the same name.' : 'No matching titles found. Try a different title or the catalogue links below.');
    for (const item of candidates) {
      const button = document.createElement('button'); button.className = 'candidate';
      button.textContent = item.title || item.name;
      const subtitle = document.createElement('small');
      subtitle.textContent = `${item.media_type === 'tv' ? 'Series' : 'Film'} · ${(item.release_date || item.first_air_date || '').slice(0, 4) || 'Year unknown'} · ${item.original_title || item.original_name || ''}`;
      button.append(subtitle); button.addEventListener('click', () => showOffers(item)); $('results').append(button);
    }
  } catch (error) { if (current === revision) status(error.name === 'TimeoutError' ? 'Lookup timed out. Try again or use the catalogue links.' : error.message); }
}
async function showOffers(item) {
  const current = ++revision, country = $('country').value;
  $('results').replaceChildren(); status('Checking services…');
  try {
    const data = await tmdb(`${item.media_type}/${item.id}/watch/providers`, token);
    if (current !== revision) return;
    const result = offers(data, country);
    const heading = document.createElement('h2'); heading.textContent = item.title || item.name; $('results').append(heading);
    status(result.groups.length ? `Reported in ${$('country').selectedOptions[0].textContent}. Audio and season coverage still need checking.` : 'No providers reported for this country. This may mean missing data; check the catalogue links.');
    for (const offer of result.groups) {
      const row = document.createElement('div'); row.className = 'offer';
      const name = document.createElement('strong'); name.textContent = offer.name;
      const kind = document.createElement('span'); kind.textContent = offer.kind; row.append(name, kind); $('results').append(row);
    }
    if (result.link) {
      const url = new URL(result.link);
      if (url.protocol === 'https:' && ['www.themoviedb.org', 'themoviedb.org'].includes(url.hostname)) {
        const link = document.createElement('a'); link.href = url.href; link.target = '_blank'; link.rel = 'noreferrer'; link.textContent = 'Open provider watch links ↗'; $('results').append(link);
      }
    }
  } catch (error) { if (current === revision) status(error.message); }
}

function renderPublic(item) {
  $('results').replaceChildren();
  const heading = document.createElement('h2'); heading.textContent = `${item.name} (${item.year || 'year unknown'})`; $('results').append(heading);
  status(item.groups.length ? `Available in ${$('country').selectedOptions[0].textContent} · JustWatch · checked now` : 'No offers listed by JustWatch for this title in this country.');
  for (const offer of item.groups) {
    const row = document.createElement('a'); row.className = 'offer'; row.href = offer.link; row.target = '_blank'; row.rel = 'noreferrer';
    const name = document.createElement('strong'); name.textContent = `${offer.name} ↗`;
    const kind = document.createElement('span'); kind.textContent = [offer.kind, offer.coverage].filter(Boolean).join(' · ');
    row.append(name, kind); $('results').append(row);
  }
  const source = document.createElement('a'); source.href = item.link; source.target = '_blank'; source.rel = 'noreferrer'; source.textContent = 'Source: JustWatch ↗'; $('results').append(source);
}
async function lookupPublic(title, current) {
  status('Checking streaming services…');
  try {
    const items = await justwatch(title, $('country').value);
    if (current !== revision) return;
    const selected = pickMatch(items, title, detectedType);
    if (selected) renderPublic(selected);
    else status(items.length ? 'Several possible matches. Select the film or series:' : 'No matching title found. Try editing the detected title.');
    const alternatives = items.filter(item => item !== selected);
    if (alternatives.length) {
      const details = document.createElement('details'); details.open = !selected;
      const summary = document.createElement('summary'); summary.textContent = selected ? 'Different film or series?' : 'Matching titles'; details.append(summary);
      for (const item of alternatives) {
        const button = document.createElement('button'); button.className = 'candidate'; button.textContent = `${item.name} · ${item.year} · ${item.type === 'tv' ? 'Series' : 'Film'}`;
        button.addEventListener('click', () => renderPublic(item)); details.append(button);
      }
      $('results').append(details);
    }
  } catch (error) { if (current === revision) status(error.name === 'TimeoutError' ? 'Availability lookup timed out. Please retry.' : error.message); }
}

$('search').addEventListener('submit', lookup);
$('title').addEventListener('input', () => { detectedType = null; reset(); status('Ready to search.'); });
$('country').addEventListener('change', async () => { await api.storage.local.set({country: $('country').value}); lookup(); });
$('audio').addEventListener('change', async () => { updateLinks(); await api.storage.local.set({audio: $('audio').value}); });
$('settings').addEventListener('submit', async event => {
  event.preventDefault(); token = $('token').value.trim(); await api.storage.local.set({token}); await lookup();
});
$('forget').addEventListener('click', async () => { token = ''; $('token').value = ''; await api.storage.local.remove('token'); await lookup(); });
async function init() {
  const saved = await api.storage.local.get(['country', 'audio', 'token']);
  token = saved.token || ''; $('token').value = token;
  if (saved.country) $('country').value = saved.country;
  if (saved.audio) $('audio').value = saved.audio;
  const initialRevision = revision;
  try {
    const [tab] = await api.tabs.query({active: true, currentWindow: true});
    const [injection] = await api.scripting.executeScript({target: {tabId: tab.id}, func: detectTitle});
    if (revision === initialRevision && !$('title').value) {
      $('title').value = cleanTitle(injection.result?.title);
      detectedType = injection.result?.site?.endsWith('crunchyroll.com') ? 'tv' : null;
      $('source').textContent = `Detected on ${injection.result?.site}. Edit if this is an episode title.`;
    }
  } catch { $('source').textContent = 'This page cannot be read. Enter the title above.'; }
  if (revision === initialRevision) { updateLinks(); if ($('title').value.trim()) await lookup(); else status('Open a film or series page, or enter a title.'); }
}
init().catch(() => status('Could not load preferences. Close and reopen the extension.'));
