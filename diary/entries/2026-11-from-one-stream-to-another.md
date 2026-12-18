---
title: "From one stream to another"
date: 2026-11-26
summary: "A little browser and Raycast extension grew out of the problem of finding the same title on another streaming service."
tags: ["project", "javascript", "raycast", "safari"]
status: "published"
period:
  from: 2026-11-26
  to: 2026-11-26
commits:
  from: "7079e60"
  to: "7079e60"
  count: 1
reconstructed: false
generated: true
---

The original question was something like, “I'm watching Gantz on Crunchyroll. Could I watch it on Prime in Italian?” I wanted to be able to ask that question from the page itself, without copying the title and repeating the search on a collection of streaming websites.

I started with a Safari extension and added a Raycast version. Both share the JavaScript that extracts the title and interprets the availability data. Raycast also has a manual search command, which is handy when I have a film in mind and no browser tab to start from.

Getting the right title turns out to be a small archaeological expedition. An episode page might contain the name of the episode, the series, or a few recommendations in the same piece of metadata. Crunchyroll gets its own rules for finding the parent series. Netflix gets special handling for its player and title pages. When everything else fails, I can still type the title myself.

```js
export function pickMatch(items, title, type) {
  const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const exact = items.filter(item => normalize(item.name) === normalize(title) && (!type || item.type === type));
  return exact.length === 1 ? exact[0] : null;
}
```

A single unambiguous title can be selected automatically. Otherwise I get a list with years and the distinction between films and series. The availability lookup can use the public JustWatch search page or an optional TMDB token.

The most important bit of honesty is in the preferences. Country and preferred audio are separate settings. I can find a title in the Italian catalogue, but the available providers from these sources tell me very little about the actual soundtrack. My shortcut for avoiding searches had quietly acquired a search of its own.
