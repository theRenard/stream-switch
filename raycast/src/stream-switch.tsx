import {
  Action, ActionPanel, BrowserExtension, Form, getPreferenceValues, getSelectedText, Icon, List,
  openExtensionPreferences, useNavigation,
} from "@raycast/api";
import { useEffect, useRef, useState } from "react";
import { audioLabel, audioStatus, type Offer, type Season } from "./movie-of-the-night";
import { cleanTitle, searchLinks } from "../../extension/core.js";
import { availability, netflixIdFromPage, netflixPageQuery, netflixTitleId, pageQuery, search, type Query, type Settings, type Title } from "./lookup";

export function StreamSwitch({ contextual = false }: { contextual?: boolean }) {
  const settings = getPreferenceValues<Settings>();
  const country = settings.country || "IT";
  const audio = settings.audio || "Italian";
  const { token, movieOfTheNightKey } = settings;
  const usingMovieOfTheNight = Boolean(movieOfTheNightKey?.trim());
  const source = usingMovieOfTheNight ? "Streaming Availability API by Movie of the Night" : token?.trim() ? "TMDB · availability by JustWatch" : "JustWatch";
  const enteredManually = useRef(false);
  const [query, setQuery] = useState<Query>();
  const [items, setItems] = useState<Title[]>([]);
  const [chosen, setChosen] = useState<Title | null>(null);
  const [result, setResult] = useState<Title>();
  const [error, setError] = useState("");
  const [detecting, setDetecting] = useState(contextual);
  const [searching, setSearching] = useState(false);
  const [checking, setChecking] = useState(false);

  const [netflixTabs, setNetflixTabs] = useState<BrowserExtension.Tab[]>([]);
  const [detectionNote, setDetectionNote] = useState("");

  async function readNetflixTab(tab: BrowserExtension.Tab) {
    const html = await BrowserExtension.getContent({ tabId: tab.id, format: "html" }).catch(() => "");
    const detected = pageQuery(html, tab.url);
    const id = netflixIdFromPage(html) ?? netflixTitleId(tab.url);
    return detected.title || !id ? detected : await netflixPageQuery(id).catch(() => ({ title: "" }));
  }

  useEffect(() => {
    if (!contextual) return;
    let active = true;
    async function detect() {
      const html = await BrowserExtension.getContent({ format: "html" }).catch(() => "");
      let detected = pageQuery(html);
      let candidates: BrowserExtension.Tab[] = [];
      let note = "";
      if (!detected.title) {
        const id = netflixIdFromPage(html);
        if (id) detected = await netflixPageQuery(id).catch(() => ({ title: "" }));
        if (!detected.title) {
          const tabs = await BrowserExtension.getTabs().catch(() => []);
          candidates = tabs.filter((tab) => tab.active && netflixTitleId(tab.url));
          if (candidates.length === 1 && (id || /<title[^>]*>\s*Netflix\s*<\/title>/i.test(html) || tabs.filter((tab) => tab.active).length === 1)) {
            detected = await readNetflixTab(candidates[0]);
            if (!detected.title) note = "Netflix tab found, but its title could not be resolved";
            candidates = [];
          }
        }
      }
      const title = detected.title || (!candidates.length && !note ? cleanTitle(await getSelectedText().catch(() => "")) : "");
      if (!active || enteredManually.current) return;
      if (title) setQuery({ title, type: detected.type });
      setNetflixTabs(candidates);
      setDetectionNote(note);
      setDetecting(false);
    }
    void detect().catch(() => { if (active) setDetecting(false); });
    return () => { active = false; };
  }, [contextual]);

  async function selectNetflixTab(tab: BrowserExtension.Tab) {
    enteredManually.current = true;
    setNetflixTabs([]);
    setDetectionNote("");
    setDetecting(true);
    try {
      const detected = await readNetflixTab(tab);
      if (detected.title) setQuery(detected);
      else setDetectionNote("Netflix tab found, but its title could not be resolved");
    } finally {
      setDetecting(false);
    }
  }

  useEffect(() => {
    if (!query) return;
    let active = true;
    setSearching(true);
    setError("");
    setItems([]);
    setChosen(null);
    setResult(undefined);
    search(query, { country, audio, token, movieOfTheNightKey }).then(({ items, exact }) => {
      if (!active) return;
      setItems(items);
      setChosen(exact);
    }).catch((error: unknown) => {
      if (active) setError(error instanceof Error ? error.message : "Streaming search failed.");
    }).finally(() => { if (active) setSearching(false); });
    return () => { active = false; };
  }, [query, country, audio, token, movieOfTheNightKey]);

  useEffect(() => {
    if (!chosen) return;
    let active = true;
    setChecking(true);
    setError("");
    setResult(undefined);
    availability(chosen, { country, audio, token, movieOfTheNightKey }).then((result) => {
      if (active) setResult(result);
    }).catch((error: unknown) => {
      if (active) setError(error instanceof Error ? error.message : "Availability lookup failed.");
    }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [chosen, country, audio, token, movieOfTheNightKey]);

  const links = query && searchLinks(query.title, country);
  const actions = (first?: React.ReactNode, includeSeasons = true) => <ActionPanel>
    {first}
    <Action.Push title={query ? "Edit Title" : "Enter Title"} icon={Icon.Pencil}
      target={<TitleForm current={query?.title} search={(title) => {
        enteredManually.current = true;
        setDetecting(false);
        setChecking(false);
        setNetflixTabs([]);
        setQuery({ title });
      }} />} />
    {includeSeasons && result?.seasons && result.seasons.length > 0 && <Action.Push title="View Season Availability" icon={Icon.List} target={<SeasonAvailability seasons={result.seasons} country={country} audio={audio} />} />}
    {usingMovieOfTheNight && <Action.OpenInBrowser title="About Streaming Availability API" url="https://www.movieofthenight.com/about/api" />}
    {result?.link && <Action.OpenInBrowser title={token?.trim() ? "Open TMDB Watch Links" : "Open JustWatch Title"} url={result.link} />}
    {links && <Action.OpenInBrowser title="Search JustWatch" url={links.justwatch} />}
    {links && <Action.OpenInBrowser title="Search Prime Video" url={links.prime} />}
    <Action title="Open Stream Switch Settings" onAction={openExtensionPreferences} />
  </ActionPanel>;

  const loading = detecting || searching || checking;
  return <List isLoading={loading} searchBarPlaceholder={query ? `Filter results for ${query.title}` : "Filter titles and providers"}>
    {result && <List.Section title={result.name} subtitle={`${country} · ${source}`}>
      {result.offers?.map((offer, index) => <List.Item key={`${offer.name}:${offer.kind}:${index}`}
        title={offer.name} subtitle={[offer.kind, offer.coverage].filter(Boolean).join(" · ")}
        accessories={usingMovieOfTheNight ? audioAccessories(offer, audio) : []}
        actions={actions(offer.link && <Action.OpenInBrowser title="Open Streaming Offer" url={offer.link} />)} />)}
      {!result.offers?.length && <List.Item title="No providers reported for this country" actions={actions()} />}
      {result.seasons && result.seasons.length > 0 && <List.Item title="Season Availability" subtitle={`${result.seasons.filter((season) => season.offers.length > 0).length} of ${result.seasons.length} seasons with reported offers`}
        actions={actions(<Action.Push title="View Season Availability" target={<SeasonAvailability seasons={result.seasons} country={country} audio={audio} />} />, false)} />}
      {!usingMovieOfTheNight && <List.Item title={`${audio} audio unverified`} subtitle="Check audio and season coverage on the streaming service" actions={actions()} />}
    </List.Section>}
    {items.some((item) => item !== chosen) && <List.Section title={chosen ? "Other Matches" : `Matches for ${query?.title ?? "this title"}`}>
      {items.filter((item) => item !== chosen).map((item) => <List.Item key={item.link ?? item.tmdbId} title={item.name}
        subtitle={`${item.type === "tv" ? "Series" : "Film"} · ${item.year || "Year unknown"}`}
        actions={actions(<Action title="Check Availability" onAction={() => setChosen(item)} />)} />)}
    </List.Section>}
    {error && <List.Item title="Lookup Failed" subtitle={error}
      actions={actions(query && <Action title="Retry Lookup" onAction={() => setQuery({ ...query })} />)} />}
    {netflixTabs.length > 0 && <List.Section title="Choose the Netflix Tab">
      {netflixTabs.map((tab) => <List.Item key={tab.id} title={tab.title || "Netflix"}
        subtitle={new URL(tab.url).pathname}
        actions={actions(<Action title="Read This Netflix Tab" onAction={() => selectNetflixTab(tab)} />)} />)}
    </List.Section>}
    {!loading && !error && !items.length && <List.Item title={query ? "No Matching Titles" : "Enter a Film or Series Title"}
      subtitle={query?.title || detectionNote || (contextual ? "The browser did not provide a title" : undefined)} actions={actions()} />}
  </List>;
}

function audioAccessories(offer: Offer, audio: string): List.Item.Accessory[] {
  const languages = offer.audioLanguages?.map(audioLabel).join(", ");
  return [{ text: audioStatus(offer, audio), tooltip: languages ? `Reported audio: ${languages}` : "No audio languages reported" }];
}

function SeasonAvailability({ seasons, country, audio }: { seasons: Season[]; country: string; audio: string }) {
  return <List navigationTitle={`Season Availability · ${country}`} searchBarPlaceholder="Filter seasons and providers">
    {seasons.map((season, index) => <List.Section key={index} title={season.name}>
      {season.offers.map((offer, offerIndex) => <List.Item key={offerIndex} title={offer.name} subtitle={offer.kind}
        accessories={audioAccessories(offer, audio)}
        actions={<ActionPanel>
          {offer.link && <Action.OpenInBrowser title="Open Streaming Offer" url={offer.link} />}
          <Action.OpenInBrowser title="About Streaming Availability API" url="https://www.movieofthenight.com/about/api" />
        </ActionPanel>} />)}
      {!season.offers.length && <List.Item title="No providers reported for this season" />}
    </List.Section>)}
  </List>;
}

function TitleForm({ current, search }: { current?: string; search: (title: string) => void }) {
  const { pop } = useNavigation();
  return <Form actions={<ActionPanel><Action.SubmitForm title="Find Streaming Availability" onSubmit={({ title }: { title: string }) => {
    const name = title.trim().slice(0, 180);
    if (!name) return;
    search(name);
    pop();
  }} /></ActionPanel>}><Form.TextField id="title" title="Film or Series" defaultValue={current} autoFocus /></Form>;
}
