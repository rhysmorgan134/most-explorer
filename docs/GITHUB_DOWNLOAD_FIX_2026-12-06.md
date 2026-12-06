# Normal MOST Explorer GitHub download fix — 6 December 2026

The original app fetched firmware through `api.cors.lol` in the renderer. Release metadata and binary downloads now use Node HTTPS in Electron's main process, exposed through two typed preload methods. There is no browser CORS proxy or disabled web security. Only release-listed binary URLs from `rhysmorgan134/pimost-usb` can be downloaded; redirects are limited to GitHub asset hosts, requests have a 45-second deadline and 2 MiB response bound, and file size/published SHA-256 are checked.

The existing firmware screen and DFU implementation are retained. Release changes clear the old image selection, errors are visible, releases can be reloaded, and failed downloads/updates no longer display “done”. The original 100 KiB updater capacity is checked before entering its erase sequence. A failed download preserves the existing Connected state for retry. No new app, driver, settings or STM32 firmware changes are included.

Validation:

- `node tools/firmware/check-download.cjs`: five offline regression checks passed.
- `PIMOST_LIVE_DOWNLOAD_CHECK=1 node tools/firmware/check-download.cjs`: all six checks passed, including actual GitHub metadata/redirect/download of `v0.1.1_48khz.bin` (80,636 bytes), SHA-256 `5c4e9ab9527718474e893ddaadba1984da2ee27c817e4ae4c7ff76d874751e15`.
- `electron-vite build`: main/preload/renderer bundles passed.
- Full typechecking retains existing unrelated errors: node 20 before/20 after; renderer 66 before/57 after, with no remaining diagnostics in the firmware component or new downloader/types. The normal `npm run build` still invokes those broader typechecks; this fix does not claim to repair the entire old project.
- No app startup, automatic serial connection, board operation or flash was performed. The old DFU implementation's broader geometry/recovery limitations were not redesigned here.

The normal project's `out/` is rebuilt. Restart its source app with `npm start` from this project directory to use the change. A separately installed older `.app`/installer will need repackaging to include it. The separate MOST Explorer Next project is untouched by this fix.
