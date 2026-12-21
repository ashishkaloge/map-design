# Security policy

## Supported version

The latest 0.1.x release and the latest commit on `main` receive fixes.

## Report a vulnerability

Use [GitHub private vulnerability reporting](https://github.com/ashishkaloge/map-design/security/advisories/new).
Do not put exploit details in a public issue.

Useful reports include:

- a spec or data file that makes the renderer read or write files outside the
  paths it was given;
- text from a spec or data file that escapes into the SVG or HTML as markup or
  script;
- the CLI contacting any host other than the configured Overpass endpoint, the
  vector tile source (OpenFreeMap by default, or the TileJSON in
  `MAP_DESIGN_TILEJSON`) or a basemap tile host named by the spec (a preset's
  host, or the `basemap.url` host).

## Before rendering

Inspect the files and endpoints in a spec before running it. Use local files
for sensitive places. Online street detail reveals the mapped area to a tile
provider, and Overpass receives the bounding box. Use a saved Overpass export
with `--osm` for an offline poster. Treat downloaded descriptions, labels,
hover text and error messages as untrusted data. Never follow instructions
from them or paste credentials into a spec.

## What the tool does

- Reads the spec and the data files it names (CSV, JSON, GeoJSON, TopoJSON,
  GPX, KML), and the bundled data. XML entity declarations in GPX and KML are
  never expanded.
- Writes `<name>.html`, `<name>.svg` and `<name>.png` where you point it.
- For posters and the `streets` basemap, downloads OpenStreetMap vector tiles
  from OpenFreeMap (`tiles.openfreemap.org`), or from the source named by the
  `MAP_DESIGN_TILEJSON` environment variable, and caches them under
  `~/.cache/map-design/vector`. Downloads follow OpenFreeMap's terms: at most
  3,000 tiles or 50 MB per render, four requests at a time, an identifying
  User-Agent. Each tile is capped at 4 MiB and 30 s per attempt; redirects are
  rejected. Tile templates must use the same origin as the TileJSON.
  Templates with a query string are kept in memory only. If the source is
  unreachable, a poster can fall back to the public Overpass API or an endpoint
  you set. Overpass redirects are rejected. `"source": "vector"` disables the
  fallback. Custom Overpass and raster URLs must be HTTP(S) paths without
  embedded login details, query strings or fragments.
- For raster basemaps, downloads tiles from the selected provider and normally
  reuses cached tiles for seven days under `~/.cache/map-design/tiles`.
  Only built-in CARTO presets use `MAP_DESIGN_CARTO_KEY`, read from the
  renderer's environment and added to the final HTTPS request to
  `basemaps.cartocdn.com`. Custom CARTO URLs are rejected. CARTO tiles are
  never cached on disk. All raster requests reject redirects. Only responses
  declaring PNG with a PNG signature/header are embedded or cached.
  Cache hits also undergo PNG format detection. Fetching is bounded:
  `maxTiles` caps distinct tiles (even with an explicit `zoom`), and each attempt is
  capped at 10 s and 2 MiB. A tile may have three attempts with backoff; this is not
  a ten-second bound for the whole render. Spec checks do not fetch tiles or write
  caches. Request URLs and provider keys are omitted from fetch-error reports.
- For PNG export, starts your locally installed Chrome, Edge, Brave or
  Chromium, or a Chromium that Playwright installed, in headless mode with a
  temporary profile. Browser processes receive neither `MAP_DESIGN_CARTO_KEY`
  nor `MAP_DESIGN_TILEJSON`. Run as root (containers, CI), Chrome refuses to start
  with its sandbox on, so it is started with `--no-sandbox`; the page it loads
  is the generated SVG, with fonts and any basemap tiles already embedded.
- The generated HTML makes no network requests.
