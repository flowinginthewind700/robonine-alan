# Robonine Alan R06 — rebuilt source

[![CI / Deploy to GitHub Pages](https://github.com/flowinginthewind700/robonine-alan/actions/workflows/deploy.yml/badge.svg)](https://github.com/flowinginthewind700/robonine-alan/actions/workflows/deploy.yml)

**Live site (GitHub Pages):** <https://flowinginthewind700.github.io/robonine-alan/>
· [Русский](https://flowinginthewind700.github.io/robonine-alan/ru.html)
· [中文](https://flowinginthewind700.github.io/robonine-alan/zh.html)

**Second robot — Qianlong D01 (潜龙 D01):**
<https://flowinginthewind700.github.io/robonine-alan/d01/>
· [Русский](https://flowinginthewind700.github.io/robonine-alan/d01/ru.html)
· [中文](https://flowinginthewind700.github.io/robonine-alan/d01/zh.html)

Code-level reproduction of the public site <https://robonine-alan.vercel.app/>
(English `/`, Russian `/ru.html` and Chinese `/zh.html`): an interactive 3D
configurator for the Robonine Alan R06 dual-arm mobile robot, built on
Three.js r180. Every page carries a language switcher (English / Русский /
中文) at the top of the sidebar.

The original site ships as one self-contained HTML file per locale: inline CSS,
inline JSON data, and an esbuild-minified IIFE bundle (Three.js + GLTFLoader +
OrbitControls + app code). Three gzipped payloads are fetched at runtime and
gunzipped in the browser with `DecompressionStream`:

| Asset | Content |
| --- | --- |
| `cad-0835583bcd547a.bin` | GLB of the full R06 assembly (~35 MB unpacked) |
| `rack-data-b1091f5534de7a.bin` | GLB of the rear rails and shelves |
| `kit-data-a62cfda847a4b4.bin` | quantized Int16 mesh tables for swappable arm kits |

## What is in this repo

- `src/main.js` — the app logic, reconstructed as readable ES-module source
  (viewer, exploded view, mount height, part visibility/isolation, picking and
  measurement, workspace reach samples, arm-kit swapping, rear-rack UI).
- `src/d01/` — the Qianlong D01 folding viewer: a procedural raw-WebGL renderer
  extracted from the delivered page (`reference/qianlong-d01-v2.html`), with
  trilingual strings, fold/unfold/drive demos, section views and end-tool swap.
- `src/strings.js` — the English/Russian/Chinese UI strings (the original
  shipped two bundles differing only in these strings; here one source serves
  all three locales).
- `src/styles*.css`, `src/template*.html` — page styles and markup per locale
  (en, ru, zh).
- `src/data/samples.json`, `src/data/kit-index.json` — the inline data blocks.
- `assets/` — the runtime payloads, `preview.png`, and `NOTICE.txt` exactly as
  served by the site, plus `d01-render.png` (the D01 structure diagram).
- `build.mjs` — bundles `src/` with esbuild and inlines everything back into
  single-file pages, reproducing the original artifact structure.
- `site/` — the built pages (committed, ready to serve statically).
- `reference/` — the original delivered `index.html` / `ru.html`, kept byte-for-byte
  for provenance and comparison, and the original D01 page.
- `evidence/` — craft-anything captures of the live site and of the rebuild
  (screenshots, design tokens, layout, pixel comparison).

## Build and run

```sh
npm install
npm run build     # regenerates site/index.html and site/ru.html
npm run serve     # http://localhost:8080/
```

Any static file server works for `site/`; the `.bin` files must be served as
plain bytes (they are gzip payloads the page decompresses itself).

All page links and asset fetches are relative, so the built site works both at
a domain root and under a subpath such as GitHub Pages'
`/<repo>/`.

## Loading

The Alan page streams its three gzip payloads with a byte-weighted progress
bar (trilingual: download percent, then a "parsing model" phase) instead of a
static "Loading…" line. The CAD model is parsed as soon as its bytes arrive,
overlapping the remaining kit download, and the CAD fetch is prioritised over
the kit payload.

## CI/CD

`.github/workflows/deploy.yml` runs on every push to `main` (and on PRs, build
only): `npm ci` → `node build.mjs` → sanity checks on the built pages →
upload `site/` as the Pages artifact → deploy with `actions/deploy-pages`.
The deployed site is therefore always rebuilt from `src/`, not served from the
committed `site/` copy.

## License

The rebuilt source code is MIT (`LICENSE`). Third-party components and data
keep their own licenses, recorded in `assets/NOTICE.txt`: Three.js (MIT),
SO-101 geometry (Apache-2.0), YAM (MIT), PiPER-X (MIT). The CAD payloads are
the layout model served by the original site; no manufacturer endorsement is
implied.

## Provenance and verification

Captured and compared with [craft-anything](https://github.com/storytold/craft-anything)
(`web_site_open`, `web_site_capture`, `web_walkthrough_record`,
`web_pixels_compare`): 20/20 screenshot pairs pixel-identical — the English
page at 1440/830/650/390 px, the Russian page at 1440/390 px, and 14 scripted
interaction steps (explode, views, workspace points, camera, lift, racks,
kit swaps, reset). See `evidence/README.md` and `evidence/comparison.json`.

The arm-kit geometry carries the upstream attributions recorded in
`assets/NOTICE.txt` (SO-101 Apache-2.0, YAM MIT, PiPER-X MIT; Three.js MIT).
This repository is a private study/rebuild of the publicly served page.
