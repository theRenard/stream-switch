// Executed only when the user opens the extension. No persistent page access.
export function detectTitle(doc = document, site = location.hostname) {
  const text = selector => doc.querySelector(selector)?.textContent?.trim();
  const meta = key => doc.querySelector(`meta[property="${key}"]`)?.content;
  const titles = [];
  const parentTitles = [];
  const visit = (node, depth = 0) => {
    if (!node || depth > 12) return;
    if (Array.isArray(node)) return node.forEach(item => visit(item, depth + 1));
    if (typeof node !== 'object') return;
    const types = [].concat(node['@type'] || []);
    if (types.some(t => ['TVSeries', 'Movie', 'TVEpisode'].includes(t))) {
      const series = node.partOfSeries || node.partOfTVSeries || node.partOfSeason?.partOfSeries;
      if (typeof series?.name === 'string') parentTitles.push(series.name);
      else if (!types.includes('TVEpisode') && typeof node.name === 'string') titles.push(node.name);
    }
    if (node['@graph']) visit(node['@graph'], depth + 1);
    if (node.mainEntity) visit(node.mainEntity, depth + 1);
  };
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try { visit(JSON.parse(script.textContent)); } catch { /* Ignore malformed site metadata. */ }
  }
  // Crunchyroll episode pages often expose the series separately from the episode title.
  const series = text('[data-t="series-title"]') || text('[data-testid="series-title"]') || text('a[href*="/series/"] h4');
  const pageUrl = meta('og:url') || doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
  const crunchyroll = /(^|\.)crunchyroll\.com$/i.test(site);
  const episode = crunchyroll && /\/watch\//i.test(pageUrl);
  const seriesLinks = new Map();
  if (episode && !series && !parentTitles.length) {
    for (const link of doc.querySelectorAll('a[href*="/series/"]')) {
      const match = link.getAttribute('href')?.match(/^(?:https:\/\/(?:www\.)?crunchyroll\.com)?\/(?:[\w-]+\/)?series\/([\w-]+)\/([^/?#]+)/i);
      if (!match) continue;
      const label = link.textContent?.trim().replace(/\s+/g, ' ');
      const slugTitle = match[2].replace(/-/g, ' ');
      const sameName = label?.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') === slugTitle.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (sameName || !seriesLinks.has(match[1])) seriesLinks.set(match[1], sameName ? label : slugTitle);
    }
  }
  const linkedSeries = seriesLinks.size === 1 ? [...seriesLinks.values()][0] : '';
  const netflix = /(^|\.)netflix\.com$/i.test(site);
  const playerTitle = netflix ? text('[data-uia="video-title"] h4') || text('[data-uia="video-title"]') || text('[data-uia="title-info-title"]') : '';
  const fallback = [playerTitle, titles[0], meta('og:title'), text('h1'), text('title')]
    .find(title => title && !/^Netflix(?: Official Site)?$/i.test(title.trim()));
  return {title: series || parentTitles[0] || linkedSeries || (episode ? '' : fallback || ''), site};
}
