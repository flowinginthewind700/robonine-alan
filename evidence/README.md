# Evidence: original vs rebuild

All captures and comparisons were produced by craft-anything
(`craft-anything-cli mcp`, engine Chrome/158 over CDP, project
`investigation.cany`).

## Acquisition note

The live site <https://robonine-alan.vercel.app/> was fetched with curl
(the delivered `index.html`, `ru.html`, the three `.bin` payloads,
`preview.png`, `NOTICE.txt` — kept byte-for-byte in `../reference/` and
`../assets/`). Headless Chrome on this machine cannot open outbound HTTPS
(`net::ERR_CONNECTION_CLOSED` for every host, a local proxy/TUN issue), so
the browser studies ran against a local static mirror of the delivered
original artifact (`http://localhost:8081/`, served from `reference/` +
`assets/`) and the rebuild (`http://localhost:8080/`, served from `site/`).
The mirror serves exactly the bytes the live site serves.

## What was compared

- `original/`, `rebuild/` — `web_site_capture` of the English page at
  1440, 830, 650 and 390 px (screenshots, rendered HTML, design tokens,
  layout outline, asset lists).
- `ru-original/`, `ru-rebuild/` — same for the Russian page at 1440/390 px.
- `walkthrough-original/`, `walkthrough-rebuild/` — `web_walkthrough_record`
  (Deep mode), the same 14-step script on both pages: load, explode, front
  view, workspace overlap points, base preset, carriage-camera view, mount
  view, lift 1190 mm, rear-rails isolation, both shelves, SO-101 kit swap,
  next kit pair, reset, settle. All 14 steps succeeded on both sides;
  per-step screenshots and `steps.json` are kept.
- `comparison.json` — `web_pixels_compare` (tolerance 8) over all 20 pairs:
  **20/20 pixel-identical, 0 differing pixels**.
- `investigation.cany/` — the engine's evidence store and journal for the
  whole session (includes the full walkthrough records).

One defect was found and fixed during verification: the Russian error-handler
string ("Ошибка 3D.") had been left in English in the first rebuild; after the
fix the Russian pages compare identical as well.
