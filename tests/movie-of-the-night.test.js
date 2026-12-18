import test from 'node:test';
import assert from 'node:assert/strict';
import {audioStatus, movieOfTheNightAvailability} from '../raycast/src/movie-of-the-night.ts';

const option = (audios, addon) => ({
  service: {name: 'Prime Video'}, type: addon ? 'addon' : 'subscription', addon,
  link: 'https://www.primevideo.com/title/example', audios: audios.map(language => ({language})),
});

const response = {
  tmdbId: 'tv/123',
  streamingOptions: {fr: [option(['fra', 'ita'], {name: 'Crunchyroll'}), option([])], it: [option(['ita'])]},
  seasons: [
    {title: 'Season 1', streamingOptions: {fr: [option(['fra'])]}},
    {title: 'Season 2', streamingOptions: {it: [option(['ita'])]}},
  ],
};

test('loads TMDB-identified availability for the selected country, including season-specific audio', async () => {
  const result = await movieOfTheNightAvailability('tv', 123, 'FR', 'test-key', async (url, opts) => {
    assert.equal(url.pathname, '/v4/shows/tv%2F123');
    assert.equal(url.searchParams.get('country'), 'fr');
    assert.equal(url.searchParams.get('series_granularity'), 'season');
    assert.equal(url.href.includes('test-key'), false);
    assert.equal(opts.headers['X-API-Key'], 'test-key');
    return {ok: true, json: async () => response};
  });
  assert.equal(result.offers.length, 2);
  assert.equal(result.offers[0].name, 'Crunchyroll via Prime Video');
  assert.equal(result.offers[0].kind, 'Add-on subscription');
  assert.equal(result.offers[0].link, 'https://www.primevideo.com/title/example');
  assert.equal(audioStatus(result.offers[0], 'Italian'), 'Italian audio reported');
  assert.equal(audioStatus(result.offers[1], 'Italian'), 'Italian audio unknown');
  assert.equal(audioStatus(result.seasons[0].offers[0], 'Italian'), 'Italian audio not listed');
  assert.deepEqual(result.seasons[1].offers, []);
});

test('requests films without season data and preserves empty availability', async () => {
  const result = await movieOfTheNightAvailability('movie', 123, 'IT', 'test-key', async url => {
    assert.equal(url.pathname, '/v4/shows/movie%2F123');
    assert.equal(url.searchParams.has('series_granularity'), false);
    return {ok: true, json: async () => ({tmdbId: 'movie/123', streamingOptions: {fr: [option(['ita'])]}})};
  });
  assert.deepEqual(result.offers, []);
  assert.equal(result.seasons, undefined);
});

test('reports errors and rejects mismatched titles rather than showing misleading availability', async () => {
  for (const [status, message] of [[401, /API key/], [429, /request limit/], [404, /could not find/]]) {
    await assert.rejects(movieOfTheNightAvailability('movie', 123, 'IT', 'test-key', async () => ({ok: false, status})), message);
  }
  await assert.rejects(movieOfTheNightAvailability('movie', 123, 'IT', 'test-key', async () => ({ok: true, json: async () => response})), /unexpected title/);
});
