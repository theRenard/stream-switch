import { DOMParser } from "linkedom";
import { cleanTitle, matches, offers, tmdb } from "../../extension/core.js";
import { detectTitle } from "../../extension/detect.js";
import { justwatch, pickMatch, safeUrl } from "../../extension/justwatch.js";

import { movieOfTheNightAvailability, type Offer, type Season } from "./movie-of-the-night";

export type Title = { name: string; year: string; type: "tv" | "movie"; link?: string; tmdbId?: number; offers?: Offer[]; seasons?: Season[] };
export type Query = { title: string; type?: Title["type"] };
export type Settings = { country: string; audio: string; token?: string; movieOfTheNightKey?: string };

export function netflixTitleId(url: string) {
  return url.match(/^https:\/\/(?:www\.)?netflix\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:watch|title)\/(\d+)(?:[/?#]|$)/i)?.[1];
}

export function netflixIdFromPage(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const urls = [
    doc.querySelector('link[rel="canonical"]')?.getAttribute("href"),
    doc.querySelector('meta[property="og:url"]')?.getAttribute("content"),
  ];
  return urls.map((url) => netflixTitleId(url ?? "")).find(Boolean);
}

export async function netflixPageQuery(id: string): Promise<Query> {
  const response = await fetch(`https://www.netflix.com/title/${encodeURIComponent(id)}`, {
    credentials: "omit", signal: AbortSignal.timeout(12000),
  });
  return response.ok ? pageQuery(await response.text(), response.url) : { title: "" };
}

export function pageQuery(html: string, tabUrl?: string): Query {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const metadataUrl = tabUrl || doc.querySelector('meta[property="og:url"]')?.getAttribute("content")
    || doc.querySelector('link[rel="canonical"]')?.getAttribute("href");
  const host = metadataUrl ? new URL(safeUrl(metadataUrl) ?? "https://invalid.invalid").hostname : "";
  const detected = detectTitle(doc as unknown as Document, host);
  const title = cleanTitle(detected.title || "");
  return { title, type: /(^|\.)crunchyroll\.com$/.test(host) ? "tv" : undefined };
}

export async function search(query: Query, settings: Settings): Promise<{ items: Title[]; exact: Title | null }> {
  const token = settings.token?.trim();
  if (settings.movieOfTheNightKey?.trim() && !token) throw new Error("Add your TMDB Read Access Token to use Movie of the Night.");
  const items: Title[] = token
    ? matches(await tmdb("search/multi", token, { query: query.title, include_adult: "false" })).map((entry: {
      id: number; title?: string; name?: string; release_date?: string; first_air_date?: string; media_type: Title["type"];
    }) => ({
      name: entry.title || entry.name || "", year: (entry.release_date || entry.first_air_date || "").slice(0, 4),
      type: entry.media_type, tmdbId: entry.id,
    })).filter((entry: Title) => entry.name && Number.isSafeInteger(entry.tmdbId))
    : (await justwatch(query.title, settings.country, fetch, DOMParser as unknown as typeof globalThis.DOMParser)).map((item) => ({
      name: item.name, year: item.year, type: item.type === "tv" ? "tv" : "movie", link: item.link, offers: item.groups,
    }));
  const exact = pickMatch(items, query.title, query.type) as Title | null;
  const words = (value: string) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const significant = new Set(words(query.title).filter((word) => word.length >= 3 && !["the", "and", "del", "della", "les", "des"].includes(word)));
  const relevant = significant.size ? items.filter((item) => item === exact || words(item.name).some((word) => significant.has(word))) : items;
  return { items: relevant, exact };
}

export async function availability(title: Title, settings: Settings): Promise<Title> {
  const token = settings.token?.trim();
  if (title.tmdbId === undefined || !token) return title;
  const movieOfTheNightKey = settings.movieOfTheNightKey?.trim();
  if (movieOfTheNightKey) {
    return { ...title, ...await movieOfTheNightAvailability(title.type, title.tmdbId, settings.country, movieOfTheNightKey) };
  }
  const result = offers(await tmdb(`${title.type}/${title.tmdbId}/watch/providers`, token), settings.country);
  const url = result.link && safeUrl(result.link);
  const link = url && /^(www\.)?themoviedb\.org$/.test(new URL(url).hostname) ? url : undefined;
  return { ...title, link, offers: result.groups };
}
