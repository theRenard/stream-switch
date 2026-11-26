export function cleanTitle(value = '') {
  const title = value.replace(/\s*[|–—]\s*(?:Crunchyroll|Netflix|Prime Video|Amazon.*|Disney\+|Apple TV|Max)\b.*$/i, '')
    .replace(/\s+-\s+(?:Crunchyroll|Netflix|Prime Video|Amazon.*|Disney\+|Apple TV|Max)\b.*$/i, '')
    .replace(/^(?:Watch|Guarda|Regarder)\s+/i, '')
    .replace(/\s+(?:streaming|online)(?:\s+.*)?$/i, '').trim().slice(0, 180);
  return /^(?:Netflix(?: Official Site)?|Crunchyroll|Prime Video|Disney\+|Apple TV\+?|Max)$/i.test(title) ? '' : title;
}
export function searchLinks(title, country) {
  const region = /^[a-z]{2}$/i.test(country) ? country.toLowerCase() : 'it';
  return {
    justwatch: `https://www.justwatch.com/${region}/search?q=${encodeURIComponent(title)}`,
    prime: `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${encodeURIComponent(title)}`
  };
}
export function matches(data) {
  return (data.results || []).filter(x => ['tv', 'movie'].includes(x.media_type)).slice(0, 12);
}
export function offers(data, country) {
  const region = data.results?.[country];
  if (!region) return {link: null, groups: []};
  const labels = {flatrate: 'Subscription', free: 'Free', ads: 'With ads', rent: 'Rent', buy: 'Buy'};
  return {link: region.link, groups: Object.entries(labels).flatMap(([key, label]) =>
    (region[key] || []).map(provider => ({name: provider.provider_name, kind: label}))) };
}
export async function tmdb(path, token, params = {}, fetcher = fetch) {
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const response = await fetcher(url, {headers: {Authorization: `Bearer ${token}`, Accept: 'application/json'}, signal: AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error(response.status === 401 ? 'TMDB rejected the token. Check your API Read Access Token in settings.' : response.status === 429 ? 'Too many lookups. Please try again shortly.' : `Availability lookup failed (${response.status}). Try the search links below.`);
  return response.json();
}
