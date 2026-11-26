import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanTitle, searchLinks, matches, offers, tmdb} from '../extension/core.js';
import {detectTitle} from '../extension/detect.js';
test('cleans provider branding without removing meaningful title punctuation', () => {
  assert.equal(cleanTitle('Watch GANTZ - Crunchyroll'), 'GANTZ');
  assert.equal(cleanTitle('Gantz: O | Netflix'), 'Gantz: O');
  assert.equal(cleanTitle('Spider-Man – Across the Spider-Verse'), 'Spider-Man – Across the Spider-Verse');
});
test('search links encode titles and keep territory separate from audio', () => {
  const links = searchLinks('Gantz & O?', 'FR');
  assert.equal(new URL(links.justwatch).pathname, '/fr/search');
  assert.equal(new URL(links.justwatch).searchParams.get('q'), 'Gantz & O?');
  assert.equal(new URL(links.prime).searchParams.get('phrase'), 'Gantz & O?');
});
test('excludes people but preserves film and TV matches for disambiguation', () => {
  assert.deepEqual(matches({results: [{id: 1, media_type: 'person'}, {id: 2, media_type: 'tv'}, {id: 3, media_type: 'movie'}]}).map(x => x.id), [2, 3]);
});
test('offers do not leak across countries or imply rental is included', () => {
  const data = {results: {IT: {link: 'https://www.themoviedb.org/tv/1/watch?locale=IT', flatrate: [{provider_name: 'Prime Video'}], rent: [{provider_name: 'Amazon Video'}]}, FR: {buy: [{provider_name: 'Other'}]}}};
  assert.deepEqual(offers(data, 'IT').groups, [{name: 'Prime Video', kind: 'Subscription'}, {name: 'Amazon Video', kind: 'Rent'}]);
  assert.deepEqual(offers(data, 'US'), {link: null, groups: []});
});
test('TMDB uses a bearer header rather than putting the token in the URL', async () => {
  const data = await tmdb('search/multi', 'test-token', {query: 'Gantz'}, async (url, opts) => {
    assert.equal(url.searchParams.get('query'), 'Gantz');
    assert.equal(url.href.includes('test-token'), false);
    assert.equal(opts.headers.Authorization, 'Bearer test-token');
    return {ok: true, json: async () => ({results: []})};
  });
  assert.deepEqual(data, {results: []});
});
test('authentication and rate-limit failures have actionable messages', async () => {
  await assert.rejects(tmdb('search/multi', 'bad', {}, async () => ({ok: false, status: 401})), /Read Access Token/);
  await assert.rejects(tmdb('search/multi', 'bad', {}, async () => ({ok: false, status: 429})), /try again shortly/);
});
test('episode metadata prefers parent series and ignores malformed JSON', () => {
  globalThis.document = {querySelector: () => null, title: 'Episode 1', querySelectorAll: () => [{textContent: '{invalid'}, {textContent: JSON.stringify({'@graph': [{'@type': 'TVEpisode', name: 'Episode 1', partOfSeries: {name: 'Gantz'}}]})}]};
  globalThis.location = {hostname: 'www.crunchyroll.com'};
  assert.deepEqual(detectTitle(), {title: 'Gantz', site: 'www.crunchyroll.com'});
  delete globalThis.document; delete globalThis.location;
});

test('Crunchyroll watch pages use the linked series instead of the episode headline', () => {
  const page = {
    querySelector: (selector) => selector.includes('og:url')
      ? {content: 'https://www.crunchyroll.com/fr/watch/EPISODE/running-with-the-devil'}
      : null,
    querySelectorAll: (selector) => selector.startsWith('a[')
      ? [{getAttribute: () => '/fr/series/GY9PJ5KWR/naruto', textContent: 'Naruto'}]
      : [],
    title: 'Running with the Devil',
  };
  assert.equal(detectTitle(page, 'www.crunchyroll.com').title, 'Naruto');
  assert.equal(detectTitle({...page, querySelectorAll: () => []}, 'www.crunchyroll.com').title, '');
});

test('Netflix player labels take priority over the generic site title', () => {
  const page = {
    querySelector: (selector) => selector === '[data-uia="video-title"] h4' ? {textContent: 'Naruto'} : null,
    querySelectorAll: () => [],
    title: 'Netflix',
  };
  assert.equal(detectTitle(page, 'www.netflix.com').title, 'Naruto');
  assert.equal(detectTitle({...page, querySelector: () => null}, 'www.netflix.com').title, '');
  assert.equal(cleanTitle('Netflix'), '');
});
