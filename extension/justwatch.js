import {searchLinks} from './core.js';
export function safeUrl(value, base = 'https://www.justwatch.com') {
  try { const url = new URL(value, base); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}
export function parseSearch(html, country, Parser = DOMParser) {
  const doc = new Parser().parseFromString(html, 'text/html');
  const items = [], seen = new Set();
  for (const card of doc.querySelectorAll('.title-list-row__row')) {
    const name = card.querySelector('.header-title')?.textContent.trim();
    const titleLink = card.querySelector('a[href*="justwatch.com/"]');
    const url = safeUrl(titleLink?.getAttribute('href'));
    if (!name || !url || seen.has(url) || !new URL(url).pathname.startsWith(`/${country.toLowerCase()}/`)) continue;
    seen.add(url);
    const groups = [], unique = new Set();
    for (const row of card.querySelectorAll('.buybox-row')) {
      const kind = row.classList.contains('rent') ? 'Rent' : row.classList.contains('buy') ? 'Buy' : row.classList.contains('free') ? 'Free' : row.classList.contains('ads') ? 'With ads' : 'Subscription';
      for (const anchor of row.querySelectorAll('a.offer')) {
        const provider = anchor.querySelector('img.provider-icon')?.getAttribute('alt');
        const link = safeUrl(anchor.getAttribute('href'));
        if (!provider || !link || unique.has(`${provider}/${kind}`)) continue;
        unique.add(`${provider}/${kind}`);
        groups.push({name: provider, kind, link, coverage: anchor.querySelector('.offer__label')?.textContent.trim() || ''});
      }
    }
    items.push({name, year: card.querySelector('.header-year')?.textContent.replace(/[()]/g, '').trim() || '', type: card.querySelector('.title-poster__badge')?.textContent.trim() === 'TV' ? 'tv' : 'movie', link: url, groups});
  }
  if (!items.length && !doc.querySelector('.title-list') && !doc.querySelector('.title-list-row')) throw new Error('JustWatch did not return readable results. Please retry shortly.');
  return items;
}
export function pickMatch(items, title, type) {
  const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const exact = items.filter(item => normalize(item.name) === normalize(title) && (!type || item.type === type));
  return exact.length === 1 ? exact[0] : null;
}
export async function justwatch(title, country, fetcher = fetch, Parser = DOMParser) {
  const response = await fetcher(searchLinks(title, country).justwatch, {credentials: 'omit', signal: AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error(`JustWatch is unavailable (${response.status}). Please retry shortly.`);
  return parseSearch(await response.text(), country, Parser);
}
