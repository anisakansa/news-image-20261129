# The World in One Day — Sunday 29 November 2026

[![make.fun · news-image-20261129](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![rank](https://make.fun/badge/news-image-20261129/anisakansa/news-image-20261129/rank.svg)](https://make.fun/bounty/news-image-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![reward](https://make.fun/badge/news-image-20261129/anisakansa/news-image-20261129/reward.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)

A front page of world news for **Sunday 29 November 2026**, drawn entirely in
code by `main.ts` (Node 22, standard library only). One image, 1024×1024 PNG,
35 stories, 5 regions, 12 fields — every one of them from this Sunday.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png (38,487 bytes, 1024x1024)
```

Deterministic: two runs from different working directories write byte-identical
files (sha256 `7e7e650741dc492789a99c0596608291fb6281c6e2249c0142f4889d790123e8`).
No clock, no random, no network in the program.

## The day

- **Lead 1 — Spain votes today.** Snap general election: 38.7M voters, 350
  Congress seats, 176 for a majority. Polls open 09:00–20:00 CET; PP leads,
  Vox may hold the key. (Reuters, Al Jazeera, BBC)
- **Lead 2 — Rivals meet today.** After Netanyahu offered Eisenkot the
  premiership first on Saturday, the two meet at 10:00 in Herzliya.
  (Reuters, BBC, NYT)
- **Lead 3 — Taiwan says yes.** KMT takes 11 of 22 mayoral races, DPP 10;
  voters back nuclear power 62% to 38% (7,434,677 yes votes). Results
  confirmed overnight in Taipei. (CEC Taiwan, CNA)

Plus 10 illustrated cards (EPA water finding after the Iowa blast, El Niño
floods in Peru and Ecuador, Thanksgiving return travel, storm outages,
Ukraine's deep strikes, Brazilians lured to fight for Russia, France's
far-right vigilantes, Venezuela's capitulation to Washington, missiles over
Riyadh, Black Friday tech sales) and a 22-line numbered index — 35 stories
in all, with a world map, a UTC timeline of verified times, a numbers strip,
a region bar, and a DATE CHECK box naming what was deliberately left out.

## Date discipline

The day was still young when this page was drawn (00:05 UTC), so every card
is an event that happened on 29 November in some time zone, or was first
reported that day. Saturday's big stories — the Myanmar wedding strike, the
ITLOS Falklands ruling, the United Fidelity bank seizure, New Zealand's hung
parliament, the Gaza MSF deaths, the Cloud One breach, COP31's failure — are
named in DATE CHECK as left out on purpose, not smuggled in as Sunday news.
Results not yet known when drawn (the Spain result, the Davis Cup final, the
Qatar GP) are listed as "not yet", never previewed.

## Sources

Reuters, AP, BBC, NYT, The Hindu, AFP, CEC Taiwan, FDIC, USGS, EPA, ATP,
UN News. Every story on the page names its source; badge legend: C =
confirmed by 2+ outlets, O = official, R = reported by one outlet.

## License

MIT. Original drawings.
