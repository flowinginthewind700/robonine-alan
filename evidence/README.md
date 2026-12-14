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

## Language switcher + Chinese (second pass)

The rebuild gained a third locale (`zh.html`, fully translated markup and
dynamic strings) and a three-language switcher (English / Русский / 中文) at
the top of every page's sidebar; the current language is marked with
`aria-current="page"`. `hreflang` alternates now list all three pages.

- `zh-rebuild/` — `web_site_capture` of the Chinese page at 1440/390 px.
- `rebuild-switcher/`, `ru-rebuild-switcher/` — captures of the updated en/ru
  pages. Against the original artifact the only deltas are the new switcher
  row and a uniform 3 px downward shift of the sidebar content below it
  (plus one 1 px section-border rounding row); the 3D stage is untouched.
- `walkthrough-tall-*` — the 14-step interaction script re-run at 1440x2000 on
  the original en/ru, the rebuilt en/ru and the Chinese page. The taller
  viewport matters: `web_walkthrough_record` clicks at element coordinates
  without scrolling, so at 900 px height the below-the-fold controls were
  no-ops. At 2000 px all 14 steps act on every page (5 x 14/14 ok).
  `tall-regression.json`: the stage is pixel-identical in all 28 en/ru step
  pairs; the sidebar matches at the 3 px header offset. The Chinese run's
  states visibly change (explode, kit swap to Seeed SO-101 with the translated
  status line, workspace points) and all dynamic strings render in Chinese.
- `walkthrough-lang-nav/` — switcher navigation en -> zh -> ru -> en, each
  hop confirmed by the step URLs.
- `comparison.json` — both passes' results.

Browser notes: the engine's own headless Chrome launch lacks
`--enable-unsafe-swiftshader`, which this machine's Chrome needs for software
WebGL, so WebGL context creation was intermittently failing. The second pass
attached the tools to a Chrome started with that flag via a loopback CDP
endpoint (`--cdp-endpoint http://127.0.0.1:9222`), the supported attach path.
Also note the evidence store is content-addressed: an identical re-run reuses
the existing record (same evidence id, unchanged file mtime).

## Audit correction (third pass)

The first pass's English captures and walkthroughs were invalid: the
engine-launched Chrome lacked `--enable-unsafe-swiftshader`, WebGL context
creation failed, and both original and rebuild showed the loading placeholder
(so their "identical" comparison was placeholder-vs-placeholder). The Russian
retry and all second-pass tall walkthroughs were live and remain valid.

All width captures (`original/`, `ru-original/`, `rebuild-switcher/`,
`ru-rebuild-switcher/`, `zh-rebuild/`) were redone against the CDP-attached
Chrome with software WebGL. Final live regression (`lang-regression.json`):
the 3D stage is pixel-identical at every width; the sidebar matches below the
new switcher row up to a uniform shift (3 px one-line header, 25 px where the
switcher wraps) and at most 3 section-border rounding rows; mobile mismatch
rows are confined to the language row itself.

The third pass also made all page links and asset fetches relative (subpath
hosting for GitHub Pages) and verified the Chinese page renders identically at
the domain root and under `/robonine-alan/`.

## Qianlong D01 (fourth pass)

The D01 page (`reference/qianlong-d01-v2.html`, a self-contained raw-WebGL
viewer) was extracted into `src/d01/` and rebuilt trilingually under `/d01/`.

- `d01-original/`, `d01-zh/`, `d01-en/`, `d01-ru/` — captures at 1440/390 px.
- `walkthrough-d01-original-walk/`, `walkthrough-d01-zh-walk/` — the same
  18-step script (fold, unfold, drive, explode, views, gripper, section modes,
  poses, structure dialog, reset) at 1440x2000; 18/18 ok on both sides.
  `d01-regression.json`: the 3D stage is pixel-identical in every step except
  the time-dependent drive animation; the sidebar matches at a uniform 38 px
  shift (the added language row) with at most one border-rounding row. Mobile:
  stage identical, sidebar 99.99% at +38 px.
- `walkthrough-d01-robot-nav/` — cross-navigation D01 zh -> Alan zh -> D01 zh,
  confirmed by step URLs.
- Two defects found and fixed during verification: the `zh-CN` language tag
  needed normalising for the string pick, and long Russian pair-button labels
  needed `white-space: normal` to avoid overflowing the sidebar.

## Loading progress (fifth pass)

The Alan boot path gained a byte-weighted progress bar and parse/download
overlap. Verified against a rate-limited local mirror (~1.2 MB/s):

- `walkthrough-progress/` — screenshots at 2.5 s / 6.5 s / 11.5 s / 25.5 s on
  the English page (34% → 99% → scene visible, bar removed) and a Chinese
  mid-load frame (`step-zh-mid.png`, "正在下载 3D 装配… 40%").
- `rebuild-progress/` — default captures at 4 widths after the change;
  `walkthrough-regression-progress/` — the 14-step interaction script.
  Regression vs the original: 3D stage pixel-identical in 14/14 steps and at
  1440/830; mobile stage identical with the sidebar matching at the usual
  3 px language-row shift (mismatch rows confined to the language row and
  section-border rounding).
- Note: an early "syntax error" sighting was a bug in the throwaway
  rate-limited test server (buffer reuse across async writes), not in the
  site; fixed and re-verified.

## GitHub Pages live verification

`pages-live-zh.png` is a headless-Chrome render of
<https://flowinginthewind700.github.io/robonine-alan/zh.html> after the first
successful CI/CD deployment (run 49235705727). It is pixel-identical (same
MD5) to the verified local render under the `/robonine-alan/` subpath. All
pages and runtime assets return 200 with the exact expected byte sizes.
- Live: on the deployed site over a ~160 KB/s link the bar tracked 3% → 95%
  and the scene appeared at 90.7 s with the correct title
  (`alan-live-loaded.png`); all payloads return 200 with exact byte sizes.
