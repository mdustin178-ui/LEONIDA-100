# Leonida Atlas upstream provenance

- Repository: https://github.com/lmdatech/gta6-leonida-atlas
- Pinned source commit: `1929fd5b78842ea3a9272a07bd2b4bdfa3be57ab`
- Release: 0.8.7
- Source license: AGPL-3.0-only
- Runtime path on LEONIDA: `/atlas/`
- Build script: `scripts/prepare-atlas.mjs`

The application is built as a static, same-origin sub-application. The build script removes the optional analytics iframe integration, adds LEONIDA navigation and a brand palette, then copies the application and its full license notices into `public/atlas/`. The 2D basemap, public catalogue and 3D world assets are served from the LEONIDA domain after deployment.

Original source and history remain available from the pinned upstream commit. LEONIDA-specific build-time patches are preserved in the public build script.
