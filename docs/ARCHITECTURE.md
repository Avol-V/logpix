# logpix architecture

A living description of how logpix is put together. The coding conventions live in `CLAUDE.md`.

## Process model and responsibility split

Tauri v2 gives us two worlds: the **Rust core** (full system access, true parallelism) and the **webview UI** (SolidJS). The split rule: *anything touching the filesystem or heavy binary data lives in Rust; everything visual and all product logic that benefits from unit testing lives in TypeScript.*

The UI runs in two native windows, each with its own HTML entry (a Vite multi-entry build): the **main window** (`index.html`) and the non-modal **settings window** (`settings.html`), created on demand from the frontend (`windows/open-settings-window.ts`) and focused if already open. Each window is a separate JS context with its own copy of the stores; the settings store keeps the windows in sync over Tauri events (see below). Capabilities are granted per window label (`src-tauri/capabilities/`), and the Rust side closes the settings window together with the main one so it cannot keep the app alive.

**Rust core** (`src-tauri/src/`):

| Module | Responsibility |
| --- | --- |
| `scanner.rs` | Recursive JPEG discovery (hidden entries and symlinks skipped), parallel EXIF extraction via rayon, batched event emission, cancellation, metadata-cache integration. |
| `exif.rs` | EXIF field extraction and normalization: naive wall-clock capture times, GPS with hemisphere signs and `(0, 0)`/range validation, orientation-corrected dimensions, camera make/model. |
| `thumbnails.rs` | Thumbnail generation (orientation baked in, JPEG q80, 256/512 px) and the on-disk store with content-derived keys. |
| `metadata_cache.rs` | Per-root JSON cache with size+mtime validation, pruning on save, version gating. |
| `overlays.rs` | GPX/KML read as text; KMZ unzipped to its KML. |
| `settings.rs` | Opaque JSON settings blob in the OS config directory (atomic writes). |
| `commands/` | Thin `#[tauri::command]` handlers delegating to the modules above. |

**Frontend** (`src/`):

- `components/` — one directory per component (`*.tsx` + `*.module.css`).
- `stores/` — SolidJS stores, one per concern: `library` (scan state, items), `filter` (day/range filtering, sorted + interpolated pipeline), `selection` (current item), `layout` (split/photos/map, viewer mode), `overlays` (loaded documents, visibility), `settings` (persisted settings).
- `ipc/` — one typed wrapper module per Tauri command or event stream.
- `constants/` — shared constant values and default-value factories, one export per module.
- `windows/` — native-window management (opening/focusing the settings window).
- `utils/` — pure functions (one export per module, all unit-tested with the Node.js test runner): filtering, day grouping, interpolation, route building, GPX/KML parsing, style label rewriting, formatting.

Full-size photos and thumbnails are displayed via Tauri's **asset protocol** (`convertFileSrc`); image bytes never travel through IPC JSON. The opened directory and the thumbnail stores are added to the asset scope at runtime.

## IPC surface

| Command | Signature (conceptual) | Notes |
| --- | --- | --- |
| `scan_directory` | `(path, useMetadataCache) -> scanId` | Starts an async scan on a dedicated thread; results arrive via events. |
| `cancel_scan` | `(scanId) -> void` | Sets the scan's cancellation flag. |
| `get_thumbnail` | `(path, size: 256\|512, root, useDiskCache) -> path` | Returns a thumbnail path (generating on miss); the frontend converts it to an asset URL. `root` groups thumbnails for per-directory clearing. |
| `read_overlay_file` | `(path) -> { kind: 'gpx'\|'kml', xmlText }` | KMZ is unzipped in Rust; XML parsing happens in the webview via `DOMParser`. |
| `get_cache_info` | `() -> { metadataBytes, thumbnailBytes, roots: [...] }` | For the settings window. |
| `clear_metadata_cache` / `clear_thumbnail_cache` | `(root?) -> void` | All, or per root directory. |
| `load_settings` / `save_settings` | JSON blob | The frontend owns the schema (`stores/settings.ts`). |

Directory picking uses the official dialog plugin's JS API (`@tauri-apps/plugin-dialog`), so there is no custom `pick_directory` command.

Scan events (batched to keep IPC cheap at 20k-photo scale):

- `scan:progress` — `{ scanId, discovered, processed }`, throttled to ~4/sec.
- `scan:items` — `{ scanId, items: MediaItem[] }`, batches of 200.
- `scan:done` — `{ scanId, total, cancelled, errors }`.

Events can arrive before the `scan_directory` invoke resolves with the scan id; the library store buffers them and replays once the id is known.

Settings sync events (webview → webview, keeping the per-window store copies identical):

- `settings:sync` — `{ source: <window label>, settings: <full snapshot> }`, broadcast on every local mutation; windows ignore their own label (`emit` echoes to the emitter) and apply foreign snapshots through `sanitizeSettings` without re-saving or re-emitting. Disk persistence stays debounced in whichever window made the change.
- `settings:request` — `{ source }`, sent by the settings window on startup; the main window answers with a `settings:sync`, which is fresher than the disk file while a save debounce is pending.

## Data model

The scanner produces **media items**, not "photos" — video support (post-v1) slots in without reshaping the model. In v1 the only `kind` is `'photo'` and the only format is JPEG. See `src/types/media-item.ts` for the exact shape.

Capture times are **naive wall-clock values** exactly as written in EXIF (`DateTimeOriginal` → `DateTimeDigitized` → file mtime, source recorded); no timezone conversion is ever applied. All date filtering and sorting compares the ISO strings directly. Coordinates exactly `(0, 0)` or out of range are treated as missing.

Overlay documents are trees of `group` / `waypoint` / `track` nodes (`src/types/overlay.ts`), produced by the frontend parsers from GPX and KML text.

## Frontend data flow

```
libraryState.items ──sort──► sortedItems ──interpolate?──► processedItems
      ──day/range filter──► filteredItems ──► grid, viewer, map sources,
                                              route line, counts
selection.currentItemId ──► viewer photo, grid highlight+scroll,
                            map highlight+pan
```

Selection is the single source of truth for photo ↔ map sync: grid clicks, viewer navigation and marker clicks all just change `currentItemId`.

Interpolation (`interpolateLocations`) runs over the whole sorted library before filtering, so neighbors outside the visible day still anchor estimates. Estimated locations carry `source: 'interpolated'` and render as hollow markers with `~` badges.

## Map layer architecture

`map-view` manages an ordered set of **layer controllers**, each owning its MapLibre sources/layers and exposing `attach` / `detach` / imperative update methods:

1. `overlays-controller` — colored track lines + waypoint circles with the canvas-drawn built-in icon set (bottom).
2. `photo-route-controller` — the optional connecting line plus a symbol layer with one direction arrow per segment (a chevron placed 20% along the segment from its start photo, bearing computed in mercator space by `buildRouteArrows`), inserted below the markers.
3. `photo-markers-controller` — clustered GeoJSON source of the filtered, located items + a highlight layer for the current item (top).
4. `thumbnail-markers-controller` — optional HTML markers with 256px thumbnails, viewport-limited and capped at ~120.
5. *(post-v1)* an OSM POI controller plugs into the same interface.

`style.load` fires after every `setStyle` (label-language switches), so controllers re-attach and effects re-push their data, keyed on a `styleGeneration` signal. The base style is fetched from OpenFreeMap once and rewritten per label mode by the pure `applyLabelLanguage` util; with no network, a minimal fallback style keeps photos and overlays usable.

## Caches

- **Metadata**: `<app-data>/metadata/<sha256-of-root-path>.json`, `{ version, rootPath, entries: { relativePath: {...} } }`. An entry is valid when size and mtime match; the finished scan rewrites the file with exactly the entries it saw (implicit pruning). A version mismatch discards the file.
- **Thumbnails**: `<base>/<sha256-of-root-path>/<size>/<sha256(path|size|mtime)>.jpg` plus a `root.json` marker per root. `<base>` is `<app-data>/thumbnails` normally, or a temp directory wiped at startup when the thumbnail cache is disabled.
- **Settings**: `<app-config>/settings.json`, written atomically, debounced from the frontend.

## Testing

- **TypeScript**: Node's native test runner over the pure `utils/` modules (`node --run test`); parsers are tested against fixture XML strings with `@xmldom/xmldom` standing in for the webview's `DOMParser`.
- **Rust**: `cargo test` with in-code fixtures — a hand-built TIFF/EXIF buffer for `exif.rs`, temp-dir trees for the scanner, generated JPEGs for thumbnails, real zip archives for KMZ.
- CI (`.github/workflows/ci.yml`) runs typecheck, TS tests, `cargo fmt --check`, `clippy -D warnings`, `cargo test` and a Linux `tauri build` smoke job.

## Known hardening TODOs

- A production CSP is not yet set (`csp: null`); needs runtime verification against MapLibre's blob workers and the asset protocol.
- Thumbnail-cache size sweep on startup (post-v1 refinement).
- Code signing / notarization (post-v1).
