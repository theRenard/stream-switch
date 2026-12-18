import { safeUrl } from "../../extension/justwatch.js";

export type Offer = {
  name: string;
  kind: string;
  link?: string;
  coverage?: string;
  audioLanguages?: string[];
};

export type Season = { name: string; offers: Offer[] };

type StreamingOption = {
  service: { name: string };
  type: string;
  addon?: { name: string };
  link?: string;
  audios?: { language: string }[];
};

type Availability = { streamingOptions: Record<string, StreamingOption[]> };
type Show = Availability & { tmdbId: string; seasons?: (Availability & { title: string })[] };

const offerTypes: Record<string, string> = {
  subscription: "Subscription",
  free: "Free",
  rent: "Rent",
  buy: "Buy",
  addon: "Add-on subscription",
};

const audioCodes: Record<string, string> = {
  Italian: "ita", English: "eng", French: "fra", Japanese: "jpn", German: "deu", Spanish: "spa",
};

export function audioStatus(offer: Offer, preferredAudio: string): string {
  if (!offer.audioLanguages?.length) return `${preferredAudio} audio unknown`;
  return offer.audioLanguages.includes(audioCodes[preferredAudio])
    ? `${preferredAudio} audio reported`
    : `${preferredAudio} audio not listed`;
}

export function audioLabel(code: string): string {
  return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
}

function countryOffers(availability: Availability, country: string): Offer[] {
  return (availability.streamingOptions[country] ?? []).map((option) => ({
    name: option.addon ? `${option.addon.name} via ${option.service.name}` : option.service.name,
    kind: offerTypes[option.type] ?? option.type,
    link: option.link ? safeUrl(option.link) ?? undefined : undefined,
    audioLanguages: [...new Set((option.audios ?? []).map((audio) => audio.language))],
  }));
}

export async function movieOfTheNightAvailability(
  type: "tv" | "movie", tmdbId: number, country: string, key: string, fetcher = fetch,
): Promise<{ offers: Offer[]; seasons?: Season[] }> {
  const id = `${type}/${tmdbId}`;
  const region = country.toLowerCase();
  const url = new URL(`https://api.movieofthenight.com/v4/shows/${encodeURIComponent(id)}`);
  url.searchParams.set("country", region);
  if (type === "tv") url.searchParams.set("series_granularity", "season");
  const response = await fetcher(url, {
    headers: { "X-API-Key": key, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("Movie of the Night rejected the API key. Check your settings and quota.");
    if (response.status === 429) throw new Error("Movie of the Night request limit reached. Check your quota or retry later.");
    if (response.status === 404) throw new Error("Movie of the Night could not find this TMDB title.");
    throw new Error(`Movie of the Night lookup failed (${response.status}).`);
  }
  const show = await response.json() as Show;
  if (show.tmdbId !== id || !show.streamingOptions) throw new Error("Movie of the Night returned an unexpected title or response.");
  return {
    offers: countryOffers(show, region),
    seasons: show.seasons?.map((season) => ({ name: season.title, offers: countryOffers(season, region) })),
  };
}
