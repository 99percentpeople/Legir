# Legir

Legir is a local-first PDF workspace for reading, navigating, annotating, and editing PDF forms.

It is built for practical document work rather than generic file preview. You can open local PDFs, mark them up, fill or create form controls, and export the result back to PDF. Optional AI-assisted features can help with document understanding, but the core experience remains a fast client-side PDF editor.

## What You Can Do

- Read and navigate PDFs in a focused workspace
- Add annotations such as highlight, ink, comment, free text, and shapes
- Create and edit text, checkbox, radio, dropdown, pushbutton and native signature fields
- Use pushbuttons as image placeholders with PNG/JPEG upload, seven caption/icon layouts and editable or flattened PDF output
- Inspect existing signature metadata without claiming certificate verification; signature fields are not image uploads
- Reopen recent files and restore the last editor UI state
- Run in the browser or as a Tauri desktop app
- Keep the main workflow local-first

## Available As

- Browser app for local PDF work
- Tauri desktop app for a native local workflow
- Separate `www` landing site for marketing / public entry

## Typical Use Cases

- Review a PDF and leave visual markup
- Fill or design interactive PDF forms
- Reopen in-progress document work quickly
- Use a desktop-style local workflow without sending files to a server

## Quick Start

Use Bun 1.4.2 to install dependencies and run the development server.

```bash
bun install
bun run dev
```

Desktop: `bun run dev:app`  
Landing site: `bun run dev:www`

The app and landing site declare their dependencies separately in `package.json`
and `www/package.json`, with one workspace lockfile. See the [landing site guide](www/README.md)
to install and build only the site. To install only the app and its PDF packages,
run `bun install --frozen-lockfile --filter './'`.

To build native installers, run `bun run build:app --ci -- --locked` after installing the platform prerequisites. Rust is pinned in `rust-toolchain.toml` and does not require nightly. See [Desktop builds and releases](docs/DESKTOP_RELEASE.md) for OS-specific commands, signing requirements, and the tag-driven release pipeline.

## PDF Engine

This branch uses the independent [@legir/pdfium package](packages/pdfium/README.md)
for rendering, parsing and editing. The saved MuPDF implementation is on
`engine/mupdf` as a historical snapshot. Active development and comparisons use
`engine/pdfium` (PDFium) and `engine/pdfjs` (PDF.js + pdf-lib). Shared document
correctness fixes must be applied to both active branches before comparing
performance; MuPDF is not part of the current benchmark matrix.

The compiled WASM, loader and license notices are included. Normal `dev`, `build`
and `test` commands validate the assets and build the package's TypeScript API.
Use `bun run build:native:pdfium` to rebuild the pinned native sources, and
`bun run test:pdfium` for the standalone library tests.

Ongoing performance work compares the two active branches with the
[real-file benchmark](scripts/pdf-benchmark/README.md). Historical reports can be
retrieved using the [archive instructions](scripts/pdf-benchmark/ARCHIVE.md#historical-reports);
new measurement outputs stay outside version control. See the
[current architecture review](docs/PDFIUM_REVIEW.md) and [test map](tests/README.md)
for ownership boundaries, remaining maintenance work and validation commands.

## Reusable packages

The application now consumes `@legir/pdf-model`, `@legir/pdf-core` and
`@legir/pdf-renderer` alongside the existing `@legir/pdfium` SDK. Their source
lives in `packages/`; the app supplies events, fonts, assets and worker factories
through a narrow host adapter. See [the package guide](packages/README.md) for
module boundaries and standalone Bun and browser examples.

Run `bun run build:packages` to build all libraries, `bun run check:boundaries`
to enforce their dependency direction, and `bun run test:consumer` to verify
packed artifacts from a standalone Bun project outside this repository. The latter
packs locally for verification; tagged builds publish the same tarballs to npm.
The [standalone browser example](examples/pdf-browser/README.md) is also
typechecked and built against those installed tarballs. Set
`LEGIR_BROWSER_BIN=chromium` when running `test:consumer` to additionally verify
real Worker/WASM rendering in headless Chromium.

## Deployment

Use three separate Vercel projects: `www/` at `https://www.legir.app` for the
marketing site, the repository root at `https://dev.legir.app` for the latest
`main`, and the root at `https://legir.app` for tagged stable releases.
See [deployment setup and release commands](docs/DEPLOYMENT.md) for the project
environment variables, GitHub credentials, build skipping and desktop channels.
Bind each domain to its project's production deployment without redirects.

The landing project shares source files and assets with the repository root, so enable **Include source files outside of the Root Directory in the Build Step** in its Vercel settings.

Keep the landing project's Build Command as `bun run build` and Output Directory as `dist`. The landing site typechecks its own source and the shared UI it imports, then builds with Vite. It builds the lightweight model package, but does not build or depend on the PDFium SDK or its generated `packages/pdfium/dist` directory.

Both projects' `vercel.json` files select their own dependency graph during
installation. The landing site has a separate `build-www` CI workflow that
installs only its dependencies before building from a clean checkout.

The landing site's app links default to `https://legir.app`, including on preview deployments. Local development uses `http://localhost:5173`. To explicitly configure the destination, set `VITE_APP_URL` in the landing project's environment:

```bash
VITE_APP_URL=https://legir.app
```

This optional override takes precedence over both defaults and is applied at build time; redeploy the landing site after changing it.

The landing page's download section reads the latest stable GitHub Release and links directly to its actual installers. Before the first release, it shows an explicit preparation notice instead of broken download links.

## For Contributors

For the internal architecture and module layout, see:

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## License

The Legir application is licensed under the GNU Affero General Public License
v3.0 or later. See [LICENSE](LICENSE).

The four reusable libraries in [`packages/`](packages/README.md#license-boundary)
offer their Legir-authored code under MIT, allowing closed-source commercial use
with the copyright and license notice retained. Third-party dependencies,
including the bundled PDFium engine, retain their own licenses and notices.
See each package's `LICENSE` and `packages/pdfium/wasm/licenses/`.
