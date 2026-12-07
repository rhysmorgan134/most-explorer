# MOST Explorer: current application audit and proposed scope

Audit date: 6 December 2026. This document proposes work; it does not authorise or claim implementation of the proposed features.

## Recommendation

Keep the existing application as the starting point and develop it into a dependable PiMost commissioning and diagnostic companion. Its registry browser, command tools, settings UI and Electron shell are useful foundations. Before adding features, correct the connection side effects, settings integrity, registry assembly and firmware-update path. Several current controls are incomplete, so a visual refresh alone would conceal rather than resolve the main problems.

For the next release, prioritise **connecting to the right board, understanding its state, safely configuring it, testing it, and producing a support report**. Complete controlled stereo routing afterwards. Keep vehicle-specific source emulation and experimental V3/DSP controls behind explicit capabilities and profiles.

## 1. Baseline, preservation and audit coverage

| Item | State |
| --- | --- |
| Repository | `/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer` |
| Application version | `3.0.0-beta.3` |
| Baseline reviewed | `22654c4`, “updated cors proxy”; the committed `usb` baseline |
| Preserved local state | Branch `codex/most-explorer-pre-audit-backup-2026-12-06`, commit `f0d5371` |
| Audit branch | `codex/most-explorer-baseline-audit`, based on `22654c4` |
| Backup contents | Existing two-line firmware download/proxy edit and untracked IDE configuration |
| Attribution | No evidence establishes who made those uncommitted edits; the backup does not attribute them to Codex |
| Installed dependencies examined | Electron `25.8.1`; SocketMost `3.0.1-alpha.87`; serialport `12.0.0`; electron-vite `1.0.27` |
| Production firmware reference | STM32 repository `updating-fixes`, `6b027aca`; V2 and its existing bootloader |

All 42 tracked files under `src` were inventoried. The review covered every functional TS/TSX/JS module, preload and IPC, React screens and stores, protocol resources, styling, build/package configuration and the release path. There are approximately 5,215 lines of TS/TSX/JS/HTML. The 42-entry `out.json` capture was inspected as a data fixture; ignored historical `.log` captures and generated binaries were not treated as application source. Relevant installed SocketMost code was examined directly, because it supplies important behaviour absent from the app's own files.

V2 USB framing, settings layout, audio configuration, power handling and bootloader erase/write routines were cross-checked. This was a targeted compatibility review, not another full firmware rewrite or an electrical validation of the OS8104A. No board, EEPROM, MOST ring or production audio session was accessed during this audit. No application behaviour was changed and nothing was pushed. The committed USB baseline is an established development reference; this audit does not certify it as a newly tested production release.

### Offline verification

| Check | Result and interpretation |
| --- | --- |
| `npm run typecheck:node` | Fails: 20 reported diagnostics |
| `npm run typecheck:web` | Fails: 66 reported diagnostics; some overlap the node check |
| Production bundling | Succeeds with electron-vite, with output redirected to a temporary directory |
| Normal `npm run build` | Cannot pass as written because typechecking is its first stage |
| Packaging scripts | Invoke bundling directly and bypass typechecking; a generated installer would not establish source correctness |
| Mocked baseline probes | 15 observations reproduced using actual parser, adapter, driver and updater code, with timers/serial/shell/USB replaced by fakes |
| Isolated renderer smoke check | Built UI renders mocked traffic; clicking the navigation link leaves only the toolbar at `#/MostExplorer` |
| Real-device/platform validation | Not performed; no installers, native-module matrix, live firmware update or audio quality measurements validated here |

The probes assert observed baseline defects. Their success means reproduction succeeded, not that the product passed acceptance. See [baseline probes](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/tools/audit/baseline-probes.cjs), [probe results](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/docs/audit-evidence/2026-12-06/probes.json), [renderer results](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/docs/audit-evidence/2026-12-06/mock-ui.json), and the saved typecheck output in the same evidence directory. Reproduce probes from this repository with `node tools/audit/baseline-probes.cjs "$PWD"` using the existing dependencies. They never load the actual Electron entry point or open a real serial port.

## 2. How the current application fits together

The Electron main process loads a local JSON configuration, creates the window and exposes device commands through IPC. A preload bridge exposes `window.most`. React/MUI screens call wrappers in `ipc.ts`; Zustand stores receive pushed traffic, registry, settings and status events. The USB adapter delegates to SocketMost. An older network adapter delegates to a Socket.IO server discovered using UDP or a manual IP address.

The critical detail is that the entry point contains `if (true)` and always constructs `UsbMost`, regardless of the saved USB/network selection. Both transports appear in the interface, but only USB is reachable in this baseline. [Entry point](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/index.ts:152)

USB carries control and settings messages over CDC. Stereo audio is a separate USB Audio interface handled by the operating system and firmware; it is not audio data carried through the app's IPC or Socket.IO control channel. The app's “stream”, “retrieve audio” and source dialogs describe MOST routing operations, not an implemented desktop PCM player/recorder.

### Current feature inventory

“Implemented” below means a code path exists, not that it was proved on hardware in this audit.

| Element | Current behaviour | Assessment |
| --- | --- | --- |
| App shell/theme | React/MUI toolbar, drawer, dialogs and dark/light theme | Reusable; icon labelling and navigation need attention |
| Startup/status | Numeric loading/connection states; USB open unlocks main UI | Does not distinguish serial connection, settings readiness, MOST lock or audio readiness |
| USB discovery | SocketMost scans every second and opens first matching PID | Automatic; no explicit identity/ownership selection |
| Network connection | UDP discovery and manual IP / Socket.IO adapter exist | Unreachable from active entry point; manual IP edits are not saved directly |
| Registry request/browser | Requests `0400 / FBlock 02 / A01.Get`; drawer groups nodes by FBlock and instance | Implemented, with unsafe response assembly and no request ownership |
| Function discovery | Targeted FBlock request and function-list decoder | Implemented; parser state is shared with registry assembly |
| Recent message view | RX hex fields and FBlock filter | About 11 retained rows; lacks TX, timestamps and complete error history |
| General logging | Appends RX JSON to a renderer string; exports a converted Blob | Unbounded, filtered before storage, synchronous conversion |
| “Data logging” | Extracts text-like data from `D22.Status` messages | Special diagnostic extraction, not raw audio capture |
| Raw message tools | Selected-node and arbitrary-target address/function/op/payload entry | Useful foundation; ambiguous hex parsing and weak validation |
| Allocate | Sends the board's allocation command | Implemented, with no complete allocation ownership/result workflow |
| Get Source | Visible control | USB adapter does nothing |
| Stream/retrieve/source connect/disconnect | Visible dialogs; network adapter emits corresponding server events | USB adapter methods do nothing; server-side completion not reviewed |
| JLR source selector | Hardcoded source presets, including AUX/CarPlay naming | Calls an uninitialised audio controller and throws |
| Force switch | Calls SocketMost command 116 | Mutates board/routing state; lacks explicit result/readiness feedback |
| Board settings | Reads legacy settings; drafts addresses, flags and amp/mic presets; sends settings to board | Implemented but write fidelity, validation and readback need correction |
| Standalone presets | JLR/BMW/Volvo amplifier and microphone entries from SocketMost | Useful explicit presets; not auto-detection or proof of vehicle compatibility |
| Debug | Requests a register snapshot; board debug flag exposed in settings | Primarily console output; driver hex formatting is defective |
| Firmware browser/updater | GitHub release metadata, proxied asset download, local WebUSB DFU helper | Present, but unsafe validation order and weak target/image verification |
| Boot to DFU | Hidden settings control delegates to driver | Driver builds bytes but never writes them |
| Local JLR implementation | `JlrTouch.ts` and smaller `JlrMain.ts` scaffolding | Not the active source-control implementation; substantial duplicate/stale logic |
| Offline log utility | `logParser.js` reads a fixed dump and writes `out.json` | Development utility, not an integrated importer or robust replay system |

Useful entry points: [USB adapter](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/UsbMost.ts), [network adapter](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/Most.ts), [preload](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/preload/index.ts), [store](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/store.ts), [Home](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/Home.tsx), [JLR implementation](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/parsers/JlrTouch.ts).

## 3. Confirmed problems and their consequences

Priority means implementation order for a dependable release: P0 blocks broad release of the affected operation, P1 corrects normal operation/integrity, P2 improves maintenance or completeness. Findings include inherited dependency defects; changing only React will not fix them.

### F01 — P0: firmware validation happens after erase

`runUpdateSequence()` connects and erases before `program()` checks whether the image fits. An oversized 102,401-byte mocked image caused **50 erase commands before rejection**. The UI then displays `done` even after catching a programming failure. No target-specific image header/vector validation, trusted digest/manifest comparison or end-to-end readback comparison exists in the application.

The helper erases every 2 KiB across a fixed 100 KiB window starting at `0x0800C000`. This STM32F427 uses sectors, not uniform 2 KiB erase pages. The bootloader maps each supplied address to a sector: the current loop repeats sector erases and reaches sector 5 unnecessarily for today's approximately 80 KiB V2 image. This is distinct from saying the current loop erases the bootloader: it starts at the application address. Hardware error handling and actual resulting flash contents were not tested here.

The UI also keeps a previously selected asset when changing releases, lists all release assets without application-image classification, relies on a third-party CORS proxy, and reconnects inside the update sequence after an earlier connect operation. These are reasons to rebuild the update workflow before recommending it to customers.

Evidence: [update ordering](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/usbDfuDevice.js:502), [late size check](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/usbDfuDevice.js:399), [UI/error handling](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/Firmware.tsx:85), [bootloader sector mapping](/Users/rhysmorgan/Documents/stm32-new/stm32/bl/USB_DEVICE/App/usbd_dfu_if.c:302).

### F02 — P0: connecting is not an observation-only operation

The installed SocketMost driver schedules command **112, connect microphone**, three seconds after finding a USB port. A diagnostic viewer can therefore change routing just by connecting. This deserves special attention with factory standalone enabled, where firmware may already own automatic amp/mic setup.

Receiving firmware event 10 calls `sendShutDown()`, which acknowledges the board and schedules `exec('sudo shutdown now')`. Actual shutdown depends on OS privileges/configuration, but the unrequested attempt is present. The mock intercepted this exact command; no shutdown was executed. A desktop exploration tool should not inherit an embedded-host power policy implicitly.

The same driver matches only PID `4011`, opens with `lock:false`, and has no user board picker. This increases the chance of choosing the wrong port or competing with another serial client. These behaviours belong in a controlled transport/host-policy layer with explicit defaults.

Evidence: [discovery and timer](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/node_modules/socketmost/dist/client/SocketMost-usb.js:35), [shutdown action](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/node_modules/socketmost/dist/client/SocketMost-usb.js:129).

### F03 — P1: registry assembly can publish incorrect results

The parser has one shared multipart buffer rather than a context identified by source, FBlock, instance and function. A new first segment does not clear old payload length; the final segment is not sequence-checked; there is no timeout, generation or strict capacity/length validation. Repeated unsegmented registry responses append duplicate entries instead of replacing the snapshot.

Probes demonstrated a final sequence jumping from 0 to 7 being accepted, data from two source nodes being combined, an abandoned partial message surviving a new start, and duplicate single-message results. These are clear app-level issues regardless of firmware buffering. The USB adapter also dispatches registry parsing based on function ID without checking the full response identity, and permits repeated requests without a pending transaction.

Fix assembly and request ownership before using repeated registry polling as a production reliability test. In particular, do not label a partial registry “complete” after a missing segment. Preserve the last complete snapshot separately from any new in-progress response.

Evidence: [multipart parser](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/utils/MessageParser.ts:23), [USB response dispatch](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/UsbMost.ts:50).

### F04 — P1: settings writes can change information the user did not edit

The driver reads `customShutdownMessage.fktId` as a single byte even though the V2 structure stores a 16-bit field. A mocked read/save changed `0xABC` to `0x0BC`. Saving also clears flags 6 and 7, despite reading them. Other padding/reserved bytes are not preserved as an opaque original image. There is no per-field validation, transactional write result or fresh readback comparison in the UI.

The legacy write is 51 bytes including a three-byte envelope, but its header advertises 40 payload bytes rather than 48. V2 currently copies its fixed settings struct and tolerates this. This is a **compatibility contract to test deliberately**, not an instruction to change a byte blindly in one repository. The amplifier/microphone actual offsets 38 and 43 are correct for the aligned C structure; misleading struct comments alone do not establish an offset bug.

The settings screen treats a nonempty cached version as readiness, without board identity/session freshness, and can replace a draft when another response arrives. Labels do not explain persistent writes or meaningful timing units. The production V2 source stores the startup/shutdown delay fields, but the reviewed power path uses hardcoded delays; the app should not promise an adjustable power schedule merely because fields exist.

Evidence: [settings decoder](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/node_modules/socketmost/dist/client/SocketMost-usb.js:292), [encoder](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/node_modules/socketmost/dist/client/SocketMost-usb.js:443), [settings UI](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/UsbSettings.tsx:25), [firmware layout](/Users/rhysmorgan/Documents/stm32-new/stm32/v2/Core/os8104/inc/os8104.h:84), [power delays](/Users/rhysmorgan/Documents/stm32-new/stm32/v2/Core/Src/power.c:45).

### F05 — P1: visible controls do not consistently describe working capabilities

USB get-source, stream, retrieve, source-connect and source-disconnect calls produce no transport operation. JLR switching throws because audio-controller construction is commented out. The driver boot-to-DFU method constructs a frame but does not call `write`. The network selector is ignored by the entry point; IP/manual-IP edits are not saved by their controls. Clicking the main navigation link goes to `/MostExplorer`, while only `/` is registered.

Unsupported operations should be hidden or clearly disabled by transport/firmware capability until implemented. A single readiness flag cannot decide which actions are available. Preserve working raw commands and registry browsing while removing ambiguity.

Evidence: [USB operations](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/UsbMost.ts:102), [DFU no-op](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/node_modules/socketmost/dist/client/SocketMost-usb.js:407), [transport settings](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/Settings.tsx:25), [routes](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/App.tsx:116).

### F06 — P1: no dependable command scheduling or completion model

The app forwards most commands without a bounded queue, typed result, timeout or correlation with a response. A registry click can overlap a previous request. Long outbound messages in the installed driver share mutable multipart state, so concurrent sends can overwrite one another. ACK listeners are installed after a write and there is no complete cancellation/failure policy. The UI does not surface send acknowledgement failures reliably.

Create one transport-owned outbound scheduler, with one active segmented send, bounded admission, explicit status and deadlines. Match replies using the identifiers available on this protocol; where there is no transaction ID, serialize indistinguishable operations and quarantine late responses after a timeout. Retry only where repeat execution is known safe. Increasing buffers alone will not resolve these ownership and sequencing defects.

Evidence: [driver multipart sender](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/node_modules/socketmost/dist/client/SocketMost-usb.js:140), [app requests](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/UsbMost.ts:93).

### F07 — P1: manual message entry can send a different value from the displayed intent

Fields say hexadecimal, but use `parseInt(value)` without an explicit base and a coercive `value > -1` test. For payload entry, bare `10` becomes decimal 10 rather than hexadecimal 16; bare `FF` fails the numeric comparison and is omitted, while `0xFF` works. Bounds, finite values and protocol-specific payload/field widths are not enforced at the IPC boundary.

The arbitrary-target “Get Functions” handler ignores the supplied function-request argument and uses the current form fields. Its stream dialog receives an FBlock string where address metadata is expected. These should be fixed alongside a shared validated message editor, with a canonical wire preview and explicit send/result state.

Evidence: [selected-node encoding](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/ManualMessage.tsx:69), [arbitrary-target encoding](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/ManualMessageAll.tsx:67).

### F08 — P1: logs are incomplete and their storage does not scale

Only normal RX messages enter the traffic stream; MOST errors are diverted to a transient toast and TX is not recorded. There are no acquisition timestamps or stable session metadata. Filtering occurs before capture, so changing a display filter also silently changes the exported dataset. The recent list retains about 11 messages despite a component limit of 100.

Long captures append to one growing string, or repeatedly concatenate buffers, inside the renderer. Export reparses/converts the complete string synchronously and clears it without a durable save acknowledgement. This creates memory/latency and data-loss risks. The earlier JLR export/audio interruption is relevant experience, but was **not reproduced in MOST Explorer**, so it is not evidence of a measured audio fault here.

Capture once in the main/service layer using bounded chunks or a streaming file writer; batch UI updates; filter the view independently. Store canonical numbers/raw bytes, direction, timestamps, transport/session/version and transaction metadata. Export in a worker or through asynchronous file streaming and retain data on cancelled/failed save. Report local capture loss separately from confirmed firmware/MOST loss.

Evidence: [capture store](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/store.ts:179), [export UI](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/src/components/Home.tsx).

### F09 — P1/P2: connection lifecycle and error reporting need consolidation

Serial-open is treated as connected without lock/close handling in the adapter. Registry/settings caches survive without a session generation. Preload listeners lack unsubscribe functions, and React effect listeners can multiply during remount/StrictMode. Recreating a macOS window leaves the existing adapter holding the old window reference. Configuration JSON parsing has no recovery path, writes are synchronous/non-atomic, and saved configuration is not assigned back to the in-memory object.

Network discovery accepts any UDP datagram as a server response, has no validated identity handshake, and lacks a complete disposal path. Network support is currently inactive, so those are restoration requirements rather than a demonstrated live USB issue. Segmentation/function-specific error decoders inspect the error-code byte rather than the detail byte; unknown/short errors have weak fallbacks. Driver debug hex formatting drops alphabetic hex pairs.

Evidence: [lifecycle/config](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/index.ts:58), [bridge listeners](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/preload/index.ts), [discovery](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/utils/Dgram.ts), [error decoder](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/utils/ErrorParser.ts:75).

### F10 — P1 before distribution: security, build and packaging maintenance

Electron is an old 25.x dependency; the project should move to a supported release with a native-module test matrix. Renderer Node integration is already disabled and context isolation is left at Electron's default; retain these protections. However, sandboxing is explicitly disabled, CSP is commented out, permission checking always returns true, USB selection accepts any ST vendor device, IPC handlers do not validate sender/payloads, and external links are passed to `shell.openExternal` without a scheme/host policy.

These are code-review findings, not a demonstrated exploit. Scope restrictive permissions, navigation and IPC rules around the actual app requirements, rather than merely suppressing Electron warnings. Electron's [security guidance](https://www.electronjs.org/docs/latest/tutorial/security/) supports this direction; its [version policy](https://www.electronjs.org/docs/latest/tutorial/electron-versioning) explains why old release lines should not be retained indefinitely.

There is no automated test suite/CI in the tracked baseline. Placeholder app identity, author/update URL and generic permission descriptions remain; macOS notarisation is disabled. A successful Vite bundle does not test installed serial bindings or WebUSB on macOS/Windows/Linux. SocketMost also brings HAT-specific native dependencies into a desktop USB app; inspect and split packaging/import boundaries before updating dependencies. Preserve licence notices, including the DFU helper's ISC notice, and establish the app's own distribution/licensing metadata.

Evidence: [window/permissions](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/main/index.ts:74), [HTML/CSP](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/src/renderer/index.html), [package scripts](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/package.json), [packaging](/Users/rhysmorgan/Documents/git/most-explorer-new/most-explorer/electron-builder.yml).

## 4. What the board and firmware mean for this project

1. **Keep the production reference clear.** The sales/default build is V2 on `updating-fixes`, not the experimental V3 DSP branch. Fresh-board defaults are standalone enabled and 48 kHz. The earlier development board's standalone-disabled preference must not become a factory preset accidentally.
2. **Treat 48 kHz stereo as the validated target.** The current V2 audio source advertises 48 kHz; the user's MOST ring is 48 kHz with an 18.432 MHz OS8104A crystal. Do not expose a 44.1 kHz switch as a working feature solely because a legacy settings bit exists. Stereo PCM16 playback/capture, control traffic and the OS8104A/MOST25 context are the appropriate starting capabilities. [Audio configuration](/Users/rhysmorgan/Documents/stm32-new/stm32/v2/Core/Src/audio.c:18)
3. **USB connection is not proof of ring readiness.** Show CDC presence, settings read, MOST lock and audio endpoints separately. Before live ring tests, explicitly confirm that every node is powered; an unpowered node previously produced misleading symptoms. Avoid automatic recovery that repeatedly resets a healthy ring merely because a request times out.
4. **Legacy framing has firmware limits.** V2 reads CDC into one 64-byte buffer, ignores the actual read count and later parses one command. Fragmentation/coalescing and overlapping input are not robustly handled. Host pacing/serialization is worthwhile but cannot guarantee lossless arbitrary USB input against that implementation. Keep host improvements compatible and track any firmware receive-queue/framing work as a separate, explicitly approved change. [CDC input](/Users/rhysmorgan/Documents/stm32-new/stm32/v2/Core/Src/main.c:192)
5. **The debug flag is not harmless on this exact baseline.** V2 still contains `char temp[15]` followed by `snprintf(temp, 50, ...)` on a TX timeout with debug enabled. Keep production debug off and capability-gate any enabling control until a separately approved firmware fix is validated. This is a specific overflow, not a claim that all diagnostic commands overflow. [Timeout debug path](/Users/rhysmorgan/Documents/stm32-new/stm32/v2/Core/os8104/src/os8104.c:789)
6. **Bootloader and application are separate products.** A blank board needs the bootloader at `0x08000000` and application at `0x0800C000`, normally via SWD/ST-Link for initial provisioning. An application DFU updater cannot initialise a blank chip by itself. The bootloader's descriptor, erase mapping, protected ranges and upload/readback capability must be checked together; its `GetSector()` currently falls back to sector 7 for higher addresses. Physical flash capacity is not a validated DFU update range. Do not simply enlarge the app's current 100 KiB limit for future V3 builds.
7. **A settings version is not a unique firmware-build identity.** First-boot V2 defaults use `0.1.0`, then migration updates to `0.1.1`. A version string alone does not prove a new factory unit is incorrect or identify its application hash. Factory flashing should retain a verified image manifest/hash; richer runtime build identity would require firmware support.
8. **Do not invent telemetry.** Standard V2 does not provide the V3 DSP timing, underrun or queue counters from earlier experiments. Show host-observed traffic, request latency, lock events and timeouts now; label unavailable firmware metrics honestly. Add V3 diagnostics only after capability negotiation or an explicit compatible profile.
9. **The board is a network participant, not a guaranteed passive full-bus sniffer.** Observing messages delivered by its interface does not prove visibility of all MOST traffic or synchronous channels. Standalone firmware may allocate channels even if the desktop UI sends no mutating commands. Call an app mode “observation mode” and explain its boundary.

## 5. Proposed scope of works

Effort is relative: S = contained module/UI work; M = several cooperating modules; L = transport/protocol or cross-platform integration. These are prioritisation aids, not time or cost quotations. Hardware acceptance depends on the bench and selected vehicle profiles.

| Work package | Deliverables | Effort | Dependency / release gate |
| --- | --- | --- | --- |
| W0 — Reproducible foundation | Pinned dependency baseline; passing typechecks; agreed supported OS targets; mock transport; protocol/settings golden fixtures; CI; capability inventory; supported Electron migration plan | M | First; package scripts must run required checks |
| W1 — Device/session ownership | Explicit USB connect/disconnect, VID/PID/serial/path identification, exclusive ownership, one live session, real state model, cancellation/disposal; remove implicit mic/shutdown policies from desktop default | L | W0; required before broad customer use |
| W2 — Settings integrity | Field/schema validation; decode/encode fidelity; fresh board-bound read; original-byte preservation; diff/backup; explicit persistent save; readback/verification; factory preset and recovery instructions | M | W1; legacy V2 golden frames must pass |
| W3 — Trustworthy discovery/transactions | Bounded TX scheduler and segmented sender, ACK/failure state, response identity, multipart timeouts/limits, one registry transaction, BUSY handling/backoff, cancellation on unlock/disconnect, last complete snapshot | L | W1; required before automated registry stress |
| W4 — Safe firmware updates | Target/version manifest, approved download source, validated digest/image/vector/range before erase, actual sector geometry, guarded bootloader region, state-machine timeouts/status checks, readback where supported, reliable failure/recovery UX | L | W0/W1; ship updater only after mock fault tests and approved bench tests |
| W5 — Factory/customer setup | Short guided readiness test, correct factory preset, unit record and flash hashes, optional confirmed ring test, L/R playback and mic test, explicit pass/fail report | M | W1/W2/W3; initial SWD provisioning separate from in-field DFU |
| W6 — Explorer and capture | Validated hex editor, proper function requests, RX/TX/errors/timestamps, raw/decoded view, independent display filters, bounded capture, asynchronous export/import, registry diff and human-readable error details | M/L | W3; can incrementally reuse present UI |
| W7 — Audio routing and profiles | Complete supported USB route operations, allocation/source ownership and cleanup, result-driven source switching; versioned amp/mic/vehicle profiles; explicit stereo host-audio test | L | W3; validate each profile against its actual network |
| W8 — Distribution/support | Real product identity, release notes, signing/notarisation, native-module rebuild checks, clean install/uninstall, licence inventory, support bundle redaction, customer documentation | M | W0 plus completed release features; required before distributing new version |
| W9 — Optional advanced features | Safe scenario runner, offline replay/comparison, HAT network adapter restoration, V3/DSP diagnostics/control, specialist engineering views | L | Separate opt-ins after core release; no automatic firmware migration |

### W0/W1: establish one reliable application boundary

Retain React/MUI and Electron; a framework rewrite is not justified by this review. Define shared request/result/event schemas and a transport interface with lifecycle, capabilities and explicit errors. Transport owns device I/O and protocol timing; services own registry, settings and captures; the renderer owns presentation. Use one active connection per board. Do not multiply independent retry loops at the UI, adapter and driver layers.

Audit changes should be made in a controlled SocketMost release or a clearly maintained adapter/fork, with exact dependency pinning and compatibility fixtures. Do not edit installed `node_modules` as a permanent solution. Do not upgrade to a newer SocketMost major merely because another project uses it: validate its side effects, framing and settings layout against V2 first.

Default connection must issue only the agreed minimal discovery/status/settings requests. Microphone allocation, force switching, settings persistence and host shutdown must never be hidden consequences of opening a viewer. Keep embedded-host shutdown behaviour an explicit host policy if it is needed for a Raspberry Pi deployment later.

### W2/W5: build the board-selling workflow first

Provide a simple **Connect → Identify → Read settings → Confirm preset → Test → Save report** flow. Show the actual board and firmware/settings identity, connection ownership, 48 kHz status, standalone preset and whether changes have been saved and read back. Avoid substituting a settings schema version for a build hash.

For fresh boards, a factory-only provisioning workflow can orchestrate the existing ST-Link tool using a selected probe and approved bootloader/application pair. Confirm MCU, voltage and intended operation, record hashes, flash only intended ranges, independently verify contents, then wait for USB re-enumeration. Avoid full-chip erase as a casual default. Handle missing programming tools and absent USB data connection clearly.

Keep hardware diagnosis layered: a board may pass programming/USB tests while the MOST ring is absent or unpowered. Prompt for all ring nodes powered before optional live tests. A short bounded registry sequence and an explicit low-level L/R tone/microphone check are more useful for factory throughput than a mandatory long soak. Record skipped tests as skipped, not passed. Use a separate opt-in soak mode for development.

### W3/W6: make the explorer's measurements trustworthy

Use a bounded outbound FIFO with clear queue-full feedback and a single owner for segmented transfers. Reassembly contexts need source/FBlock/instance/function keys, expected sequence, maximum bytes, timeout and connection generation. Validate final and intermediate segments. Surface protocol errors and abort incomplete results; do not quietly repair and publish them as complete.

Registry cycling should wait for completion or a bounded timeout, space requests, back off on BUSY, stop on unlock, and count requests, complete replies, timeouts, protocol errors and local admission failures separately. It should not continuously retry unsafe mutating commands or flood a just-reconnected board. Where the protocol lacks a request token, enforce one indistinguishable transaction and a conservative late-response policy.

Capture raw events before view filtering. Keep an explicit bounded live ring buffer and an optional streaming recording. Batch renderer updates and virtualise long lists. Offer searchable address/FBlock/instance/function/op/direction filters, bookmarks and before/after registry comparison. Preserve raw bytes alongside optional decodes so new definitions do not invalidate old captures. Version the file schema and redact vehicle-specific data when preparing support bundles.

### W4: replace the updater workflow, not necessarily every DFU primitive

Download in the main/service layer from an approved release source; remove the need for a public CORS proxy. Validate a trusted manifest, compatibility, digest, image length, address range and vector plausibility before connecting for a destructive operation. A checksum delivered by the same untrusted source is not independent authenticity; use a trusted manifest/signature policy appropriate to the distribution channel.

Select and identify the intended DFU device/interface explicitly. Read descriptors and use a board-specific validated sector map and transfer size. Respect the full 24-bit DFU polling timeout, transfer status and bounded state transitions. Erase each required sector once, protect bootloader ranges, and verify the programmed image through upload/readback or an explicitly documented equivalent supported by that bootloader. The existing bootloader does per-word verification, but this is not the app independently comparing the complete intended image.

Separate “downloaded”, “validated”, “erased”, “programmed”, “verified” and “restarted”. Failed verification must never produce a success message. Handle unplug/error recovery without blindly restarting a destructive sequence. Prove that malformed, wrong-target, oversized and empty images produce **zero erase requests**. Do not introduce a general “flash any binary anywhere” control in the normal customer path.

### W7: complete stereo audio functions with ownership and cleanup

Choose one routing controller and remove duplicate inactive implementations once behaviour has fixtures. Discover or explicitly select amplifier, microphone and instance/sink information; do not assume one universal JLR layout. Observe allocate/connect/source replies with timeouts and perform cleanup on stop, cancellation and reconnect. Separate firmware standalone ownership from host-managed routing.

Host PCM playback/capture needs a selected OS audio endpoint; a CDC port is not that endpoint. Start with deliberate 48 kHz stereo L/R tests, controllable level and immediate stop, plus an optional microphone loop/record test with appropriate consent and feedback protection. Do not infer objective high audio quality from a successful registry test or the presence of a sample-rate flag.

V3 DSP control could later expose bypass, gain/EQ/dynamics and diagnostics for explicitly compatible firmware. Keep factory V2 support intact and avoid writing experimental settings to production boards. CarPlay UI/source naming does not mean the board implements the CarPlay protocol: a host/dongle/software stack remains responsible for it.

## 6. Potential uses and boundaries

| Use | Value and fit | Important boundary |
| --- | --- | --- |
| Factory provisioning and QA | Fast repeatable programming, USB enumeration, settings checks and per-unit reports; strongest immediate fit for selling boards | Initial bootloader uses SWD; live ring tests require a powered known bench |
| Customer onboarding | Identify normal/DFU state, select the intended board, explain ring/USB prerequisites, apply verified presets | No silent EEPROM reset or universal vehicle compatibility claim |
| Installer/amp bench tool | Discover functions, inspect routing, configure supported amp/mic profiles, play stereo test audio | Some networks need vehicle-specific wake/power/CAN/controller behaviour beyond this board |
| MOST development tool | Validated commands, registry diff, bounded traffic capture, error decoding, offline analysis | Captured traffic is what this interface delivers; full passive network visibility is not guaranteed |
| Stereo USB-to-MOST bridge setup | Configure host playback to supported MOST amplifier and capture path | OS audio routing and MOST control are distinct; channel/sample-rate support follows firmware |
| Service/support companion | Share reproducible board/session/settings reports and targeted diagnostics | Hide unavailable V3 counters; redact sensitive captures; avoid active register sweeps by default |
| Automated interoperability testing | Bounded registry cycles, connect/reconnect scenarios and controlled audio/routing checks | Explicit stop conditions, request budgets and ring-power confirmation; playback tests should not blast a vehicle |
| HAT companion | Reuse network adapter and learn protocol details from libmost | HAT/Linux driver support is a separate transport; awareness does not imply replacing SocketMost or V2 |
| Future V3 DSP controller | Stereo processing presets and live performance telemetry | Requires separately validated firmware/capability support; not a promised V2 feature |

Do not put multichannel whole-car DSP, MOST50/150 support, video transport, arbitrary full-ring capture or standalone CarPlay decoding into the near-term scope without additional hardware/protocol evidence. No new review of upstream libmost was needed to establish this app's baseline defects; any future integration deserves its own compatibility/licensing review.

## 7. Acceptance and release sequence

These are proposed acceptance criteria, not tests already completed.

**Milestone A — dependable USB baseline:** W0–W3 essentials. Both typechecks and product tests pass; no hidden mic/shutdown actions; explicit board selection; clean disconnect/reconnect; valid settings roundtrip; correct registry assembly; all visible controls either work or clearly state unsupported. Preserve V2 bytes/behaviour through golden protocol tests.

**Milestone B — useful board companion:** W5/W6 essentials and W8. Produce a short board report with separate programming, USB, settings, ring and audio outcomes. Preserve factory standalone-on/48-kHz defaults. Observe successful L/R playback and capture only on a confirmed bench, without treating skipped tests as passed. Ship only tested OS/architecture packages.

**Milestone C — safe application updates:** W4 and relevant W8 work. Prove pre-erase rejection, intended-board selection, bootloader preservation, sector correctness, readback verification and recoverable errors. Approve each live flash test explicitly. Until this passes, the trusted ST-Link process is the provisioning reference.

**Milestone D — advanced engineering/audio:** W7 and selected W9 work, with a compatibility record for each supported vehicle/profile/firmware combination. Promote tested use cases individually rather than enabling every legacy button.

Minimum automated coverage should include:

- Repeated registry snapshots, missing/duplicate/out-of-order/final segments, interleaved nodes, aborted sessions, malformed lengths, maximum payload and timeout/restart behaviour.
- Settings golden vectors for flags, alignment/padding, 16-bit function IDs, addresses and delays; invalid/empty numeric input; fresh-board versus reconnected-board cache; failed readback.
- Single and segmented sends with ACK failure/timeout, unlocked board, queue saturation, simultaneous requests and cancellation; safe policy for late replies.
- Updater empty/oversized/wrong-board/corrupt images, mocked disconnects at each stage, DFU busy/error/timeouts and cancelled selection; verify no erase before validation.
- Renderer smoke tests for navigation, capabilities, settings drafts, result feedback and bounded live capture. Export cancellation/failure must retain the recording.
- Packaged native-module startup and serial/DFU discovery on the explicitly supported OS/architecture matrix, followed by approved hardware tests. A reasonable initial bench target is 20 connect/reconnect cycles and a short mixed registry/audio check; adjust the count using actual failure data.

Implementation should begin with **Milestone A**, followed by the short commissioning/report workflow. W4 needs independent work before its updater is distributed; it should not delay a useful read/settings/test companion if updates remain unavailable. This order addresses the board-selling goal and provides a sound base for later routing, profiles and DSP integration without reopening the V2 firmware project by default.
