---
version: 1
slug: "web-src-app-tsx"
primary_target: "web/src/App.tsx"
related_targets: ["web/src/components/LiveFeed.tsx"]
---

Scope: the whole Sniper web app (Live Feed first; Strategies, Shadow Log, Connections, Strategy drawer inherit). Mode: Operate.
Audience: a small team plus people the owner shares it with; most viewers did not configure the strategies. Job: see which meme coins are moving now and whether a shadow strategy fired.
Constraints: Shadow Mode only (paper trading, never real orders); every number is live data or a paper result; no invented stats.
Chosen by the user after two re-rolls and a "safer, it's finance / meme coin trading" steer: clean light fintech.

## Direction contract
THESIS: A bright, calm fintech surface where the live signal is the headline. It refuses the dark neon screener that every meme-coin tool ships.
OWN-WORLD: White canvas, a cool off-white sunken band, near-black ink and slate secondary text. One cobalt accent marks actions, selection and Signal. Up is a deep money green and down is a clear red, both readable as text on white. Geist with tabular figures. Hairline 1px rules, 12px panels, pill chips for state only. The one shadow is a soft lift on the drawer.
STORY: A viewer opens it, reads how many tokens are above a strategy threshold right now and which ones, then scans the full table with each 1m change drawn against that threshold. The shadow results are one tab away. The page always says "paper trading".
FIRST VIEWPORT: White top bar with the logo, a "Shadow · paper trading" chip, underline tabs and a solid ink "New strategy" button. Below it the "Live Feed" title sits beside an inline stat line (pairs · strategies on · open shadow · win rate). Then a "Signals now" band with large % moves, or an honest empty line naming the lowest threshold. Then the sortable table, with Recent triggers as a right rail at ≥1280px.
SIGNATURE: The threshold rail. In each row's 1m change cell, a short bar fills toward a tick at the lowest active strategy threshold. When the bar crosses the tick, the row turns into Signal. A price tick flashes as a brief green or red wash behind the price.
FORM: Fintech light, the user's choice from the safer register (canon-adjacent); seed key 04ebd41d.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
