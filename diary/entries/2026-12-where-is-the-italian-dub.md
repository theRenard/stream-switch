---
title: "Where is the Italian dub?"
date: 2026-12-18
summary: "Movie of the Night brings region-specific audio and season availability to the Raycast extension."
tags: ["project", "typescript", "raycast", "api"]
status: "published"
period:
  from: 2026-12-18
  to: 2026-12-18
commits:
  from: "ba8093e"
  to: "ba8093e"
  count: 1
reconstructed: false
generated: true
---

The Italian audio preference in Stream Switch used to be a rather polite reminder. It could find a streaming service and suggest that I go there and investigate the language myself. For an extension whose original example involves watching anime in Italian, that felt like a fairly important unfinished part.

I looked at the Streaming Availability API from Movie of the Night. Its free plan gives me a thousand requests per month and access to language information for individual streaming offers, seasons and even episodes. Before building anything around it, I tried twenty films and series against the Italian and French catalogues.

The response contained audio information for 88 out of 89 Italian offers, and 128 out of 138 French offers. There was a particularly useful finding for Naruto Shippuden. The Italian catalogue reported Prime Video with Italian audio for the first ten seasons, with different offers for the later ones. Gantz also gave me a reason to be cautious. The API reported an Italian offer on Netflix, while the public Netflix page indicated that the title was unavailable.

So the new Raycast lookup keeps TMDB for identifying titles and passes the selected ID to Movie of the Night. A season lookup can then reuse that identity directly.

```ts
export function audioStatus(offer: Offer, preferredAudio: string): string {
  if (!offer.audioLanguages?.length) return `${preferredAudio} audio unknown`;
  return offer.audioLanguages.includes(audioCodes[preferredAudio])
    ? `${preferredAudio} audio reported`
    : `${preferredAudio} audio not listed`;
}
```

Those three little messages matter. They let me read what the source actually says when its data is incomplete. An empty list should survive as uncertainty all the way to the interface.

The extension now has a season availability view, direct links to the offers and the option to keep using its original sources. I tested the new client against both countries and the build and automated tests passed. The full Raycast interaction with the configured keys still needs a hands-on check. At least the language preference finally has something to look at.
