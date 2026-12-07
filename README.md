# HEIC to JPG

A single page app that converts drag-and-dropped HEIC images to JPG entirely in the browser, using WebAssembly. All EXIF data is preserved.

## Features

- **100% client-side** — your photos never leave your machine; no server, no upload.
- **WASM conversion** — a Rust crate (pure-Rust HEIC decoder + JPEG encoder) compiled to WebAssembly via `wasm-pack`. No ImageMagick, no libheif.
- **EXIF preserved** — portable EXIF fields are carried over to the JPEG: orientation, timestamps, Make/Model, Software, GPS. The Orientation tag is kept as-is (pixels are not rotated). XMP is dropped.
- **Batch queue** — drop multiple files; they convert strictly one at a time (FIFO) in drop order.
- **Auto-download** — each result downloads immediately as `<original-name>.jpg` (same base name), JPEG quality 95.

## UI

Deliberately minimal: a drop zone, a status line (`Converting 2/5…`), and toast messages for errors. No previews, no thumbnails, no per-file buttons.

Non-HEIC or corrupt files are skipped with a toast; the queue continues.

## Tech

| Layer | Choice |
|---|---|
| Frontend | Vanilla HTML/JS (`index.html` + `app.js`), no framework |
| Dev server | Vite (dev only; production is static files) |
| Conversion | Rust → wasm (`wasm-pack` / `wasm-bindgen`) |
| HEIC decode | Permissively licensed pure-Rust decoder (MIT/Apache) |
| JPEG encode | Rust, quality 95 |
| EXIF | Parsed in Rust, re-embedded into the JPEG output |

## Build

Requires Node.js and a Rust toolchain (`wasm32-unknown-unknown` target).

```sh
npm install
npm run build   # builds the wasm crate, then bundles the static site
npm run dev     # Vite dev server with HMR
```

The production output is plain static files — host it anywhere (GitHub Pages, `npx serve`, etc.).

## License

MIT
