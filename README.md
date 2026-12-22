# MOST Explorer

## Start here: PiMost user guide

### [Open the illustrated PiMost guide →](https://rhysmorgan134.github.io/most-explorer/)

**New to PiMost? Start with the guide.** It walks through board connections, 12 V power and polarity, LEDs, MOST Explorer settings, and firmware updates—including how to enter DFU mode.

Keep the guide open while setting up your board. The reference and developer information below provides additional detail.

---

A desktop research tool for **PiMost USB** boards and MOST networks. Inspect received control messages, request the network registry, explore device functions, send manual messages, configure the board and download application firmware from GitHub.

This repository contains the original Electron application. It is separate from the experimental **MOST Explorer Next** project. The main supported path in this version is **PiMost USB / V2 firmware**; visible network/HAT and audio-routing experiments are not all implemented.

> **Research and development only:** PiMost hardware, PiMost firmware and MOST Explorer are provided purely for research and development purposes. They are not approved or certified for road-vehicle integration or safety-critical use. Work on equipment you own or are authorised to test, preferably on an isolated bench network. Do not operate this software while driving. Read the [full disclaimer](DISCLAIMER.md).

[Guide source](docs/pimost-user-guide/README.md) · [GitHub Pages setup](docs/PAGES_SETUP.md)

## Contents

- [Download and install](#download-and-install)
- [Connect a PiMost board](#connect-a-pimost-board)
- [Controls and navigation](#controls-and-navigation)
- [Registry and device functions](#registry-and-device-functions)
- [Send a manual message](#send-a-manual-message)
- [Log and export messages](#log-and-export-messages)
- [Configure the board](#configure-the-board)
- [Audio experiments](#audio-experiments)
- [Update board firmware](#update-board-firmware)
- [Troubleshooting](#troubleshooting)
- [Build from source](#build-from-source)
- [Automatic releases](#automatic-releases)

## Download and install

Download a complete application from [GitHub Releases](https://github.com/rhysmorgan134/most-explorer/releases). A release is published after every platform build and its hardware-free package checks pass. Prerelease tags such as `v3.0.0-beta.5` are marked as prereleases.

| Computer | Release file | Installation |
| --- | --- | --- |
| Windows x64 | `most-explorer-VERSION-windows-x64-setup.exe` | Run the installer and start MOST Explorer. |
| Raspberry Pi running **64-bit** Raspberry Pi OS | `most-explorer-VERSION-linux-arm64.AppImage` | Make the file executable, then run it. |
| Intel Mac | `most-explorer-VERSION-mac-x64.dmg` or `.zip` | Open the DMG and copy the app to Applications, or extract the ZIP. |
| Apple Silicon Mac | `most-explorer-VERSION-mac-arm64.dmg` or `.zip` | Use the ARM64 download and copy/extract the app to Applications. |

Use `uname -m` on the Pi: the ARM64 build requires `aarch64`. It is not a 32-bit Raspberry Pi OS/ARMv7 build. Node.js is not required to run a packaged application.

Pi example, replacing `VERSION` with the downloaded version:

```sh
chmod +x most-explorer-VERSION-linux-arm64.AppImage
./most-explorer-VERSION-linux-arm64.AppImage
```

If AppImage reports a missing FUSE library, install the FUSE compatibility package for your OS, or try its extraction mode:

```sh
./most-explorer-VERSION-linux-arm64.AppImage --appimage-extract-and-run
```

Development releases are initially **unsigned and not notarised**. Windows SmartScreen or macOS Gatekeeper may display a warning. Verify that the file came from this repository and compare its SHA-256 with the corresponding `SHA256SUMS-*.txt` release asset. Follow your OS's normal explicit approval process only if you trust the download; do not disable system-wide security controls.

The installer now uses the dedicated application identity `com.moderndaymods.mostexplorer`. A very old installer using the generic Electron identity may remain listed separately; remove that old application if you see duplicate installations. Existing settings should normally remain under the `most-explorer` user-data directory.

## Connect a PiMost board

1. Close other programs using the board's serial/control interface, including JLR-HU, SocketMost tools, serial monitors and an active CubeIDE debug session.
2. Connect PiMost with a USB **data** cable. Use the board's documented power arrangement; do not improvise external power connections.
3. Start MOST Explorer. This original application automatically searches for a PiMost USB control device; it does not have the explicit board picker found in MOST Explorer Next. Connect only the intended PiMost board.
4. Open **Settings** using the gear icon. Select **USB** to access the USB-board settings. A mode change may restart the app; the current main-process implementation still selects the USB adapter regardless of the Network radio button.
5. Wait for the board settings to arrive. USB connectivity alone does not prove that the optical MOST ring is active or locked.
6. Before requesting the registry or sending messages, verify that **every node in the complete optical loop is powered** and that the network master is awake.

On Linux, serial access may require membership in `dialout`. Check permissions for the board's `/dev/ttyACM*` device. If needed, add your account to the appropriate serial-access group using your OS's administration process and log out/in. Avoid running the whole application as root.

**Existing driver behaviour:** the bundled SocketMost driver requests a microphone connection shortly after USB connection. Its host-shutdown handling can attempt `sudo shutdown now` after a board shutdown request. This is a development driver with side effects; do not assume connection is passive observation, particularly on a Pi with passwordless sudo.

## Controls and navigation

| Control | Purpose / current USB status |
| --- | --- |
| **Request Registry** | Ask the network master for its device/FBlock registry. |
| Menu / three-line icon | Open the registry drawer and select a returned entry. |
| Paper-plane icon | Open the arbitrary/manual message editor. |
| Gear icon | Open application and USB-board settings. |
| Update/download icon | Open the **board firmware** updater. |
| **Force switch** / musical-note icon | Send the firmware's force-audio-connect command. |
| **Allocate** | Request MOST source-channel allocation. |
| Bug icon | Request the firmware register/debug snapshot; it is not a CPU/audio-quality meter. |
| **Get source**, Stream, Retrieve Audio, source connect/disconnect and JLR source selector | Experimental/incomplete on the current USB adapter; do not rely on them for routing or audio capture. |

Some controls are enabled when the USB/application connection reaches its ready state. That state is not independent proof of MOST lock. The old **Most Explorer** navigation link has no matching route in this version; if the main area becomes blank after clicking it, restart the app to return to the home screen.

## Registry and device functions

1. With the ring powered and active, click **Request Registry** once and allow the response to finish. Repeated rapid requests can produce a MOST busy/error response or overwhelm the legacy multipart handling.
2. Open the registry drawer. Entries are grouped by FBlock and identify a node address and instance.
3. Select the required entry to open its message editor.
4. Click **Get Functions** in that selected-entry editor to request its supported function IDs.
5. Select a returned function chip to populate the function field, choose the required operation and supply the correct parameters before sending.

A function list identifies IDs, not parameter definitions or universally supported operations. Use the relevant MOST/device documentation. NetBlock function `0x000` is FBlockIDs rather than the ordinary compressed function list; the current adapter does not parse it as a normal FktIDs response. Legacy multipart parsing can fail on incomplete/interleaved responses: an empty/partial list is not proof that the device lacks those functions.

## Send a manual message

Use the paper-plane editor for an arbitrary target, or the selected-entry editor to retain an address/FBlock/instance from the registry.

- Enter target address high/low bytes, FBlock ID, instance ID and function ID as required by the editor.
- **Prefix hexadecimal numbers with `0x`**, for example `0x01`, `0x86`, `0x22` and `0xA01`. Unprefixed `10` is decimal ten in this legacy UI; bare `FF` is not reliably parsed. The “Enter in Hex” helper text does not remove this requirement.
- Select the operation. `Get` is commonly a read request; `Set`, method-start operations and raw messages can change equipment state.
- Enter only the payload bytes the function expects. Leave unused byte fields at their `-1` placeholder. **Add More Bytes** expands the payload; do not send speculative large messages to a live network.
- Press **Send Message** once and inspect the received response/error.

Example of a known read request: the registry request targets `0x0400`, FBlock `0x02`, instance `0x00`, function `0xA01`, operation `Get`, with no payload. The dedicated Request Registry button composes this for you.

The arbitrary editor's **Get Functions** helper has legacy wiring limitations; use the selected-entry workflow above. The message list primarily shows received traffic; absence of a displayed TX row does not prove a message was never sent. The old driver does not provide the bounded transaction/timeout guarantees implemented in the separate Next app.

## Log and export messages

1. Optionally enter **Log File Name**; the default is `MostDump.log`.
2. Set **FBlock ID** to the desired filter, using the legacy numeric convention above. Clear the filter to collect broadly.
3. Click **Begin Logging**.
4. Perform the intended experiment for a bounded period.
5. Click **Stop Logging** to download the JSON-formatted `.log` file. Confirm that the file exists before closing the application.

In this original version, the active FBlock filter affects the messages admitted to the log, not just the display. The live list holds only a small recent window, while an active log grows in memory. Stop/export periodically during long experiments. Stopping logging clears the in-memory log after initiating the browser download; it does not wait for a verified filesystem save.

**Data Logging** is a specialised raw/data extraction experiment, not a recording of USB/MOST PCM audio. Do not interpret it as a WAV/audio capture facility.

## Configure the board

Open **Settings → USB** and wait for the firmware settings version to appear. Read the current values before making changes.

- **Standalone:** the board attempts its configured audio connection without needing the desktop app to orchestrate it.
- **Auto Shutdown / Aux Power:** firmware power-policy settings. These can affect connected equipment and host power behaviour.
- **Debug:** enables firmware debug output. Keep it **off** on the original V2 baseline: its debug-on transmit-timeout path has a known stack-buffer overflow.
- **Node/group addresses:** identify the board on the MOST network; avoid conflicting addresses.
- **Amplifier / microphone:** choose the original Jaguar/Land Rover, BMW or Volvo P1 preset, then adjust the displayed address, FBlock, instance and sink fields for the actual equipment. Presets are starting points, not a guarantee for every model or model year.
- **Startup/shutdown delays:** the UI exposes stored raw fields; do not assume those values fully control the current firmware's hard-coded power sequence. Preserve known-good values unless testing that behaviour deliberately.

Press **Send To Dongle** to write the board settings. This is a persistent EEPROM write. This original screen does not have verified-save/readback reporting: close/reopen the settings or reconnect and inspect the returned values, then separately verify persistence across a power cycle when appropriate. The driver is legacy; record your original values before changing them.

**Audio sample rate:** choose **48 kHz** or **44.1 kHz** to match the MOST network. Press **Send To Dongle**, then restart the board to apply the saved selection. Changing the dropdown alone does not write settings or switch the active audio stream.

This requires the selectable-rate V2 firmware, **v0.1.2**. Older fixed-rate builds ignore the flag and still require their matching 44.1/48 kHz image. This setting does not change the network master's rate or perform resampling. Check existing boards' saved values before upgrading because the flag was previously unused by the audio path. See the [firmware release notes](docs/releases/pimost-v0.1.2.md).

## Audio experiments

PiMost exposes USB audio separately from its serial/control interface. Select PiMost as the computer's output/input device in the OS or source application. For a 48 kHz MOST bench, use the matching 48 kHz firmware and host stream.

Configure the intended amplifier endpoint first. Standalone mode may connect it automatically; the musical-note **Force switch** action asks the firmware to perform that connection again. **Allocate** requests source channels but does not by itself prove the amplifier is routed correctly. These actions may interrupt existing audio.

An 18.432 MHz OS8104A crystal and a 48 kHz network are part of the board/firmware setup; the desktop app does not re-clock the network, resample its audio, measure distortion or provide a DSP. USB connectivity/registry success does not establish audio integrity.

## Update board firmware

**This updates the board, not the desktop application.** Desktop installers are in this repository's Releases. Board binaries come from [pimost-usb Releases](https://github.com/rhysmorgan134/pimost-usb/releases).

1. Record the board settings and establish a recovery method. Use a stable power source and the correct firmware/rate for the board.
2. Put the intended board into its existing DFU bootloader using the documented procedure for that board. The USB firmware-updater connection button does not itself enter DFU. A blank board needs initial bootloader/application provisioning with a suitable programmer.
3. Disconnect unrelated STM32 USB/DFU devices: this legacy picker automatically selects an ST device rather than presenting a reliable per-board choice.
4. Open the update/download icon, wait for releases to load, select a release and then its `.bin` image. **Reload releases** retries a failed metadata request.
5. Click **connect**, then **Flash** once the updater reports Connected.
6. Wait for the update sequence and its reported outcome. A failed download/update now shows an error and cannot display the old false “done” success alert.
7. Restart/reconnect as required, read settings and check the complete powered ring before testing audio.

Downloads go directly through Electron's main process; no CORS relay is used. File size and a GitHub SHA-256 digest, when one is published, are checked. Release changes clear any old image selection. The legacy updater accepts applications only within its 100 KiB capacity and checks that limit before erase. It is **not** the redesigned Next updater: it still has older sector-erase/polling/recovery limitations and does not provide independent whole-image upload verification. A failed update may require DFU/SWD recovery. Do not experiment with arbitrary binaries or infer a verified flash solely from a successful download.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Waiting/Searching message | USB data cable, board power, serial permissions and other serial/debug clients. The screen can retain older SocketMost/network wording even for USB. |
| Registry empty or requests fail | Every optical node powered, complete loop, master awake and firmware lock. Wait between requests. |
| MOST error/busy popup | Inspect the actual error; a node may be busy or reject the function/parameters. Avoid request flooding. |
| Blank main area | The legacy navigation link can lead to an undefined route; restart to return Home. |
| Audio drifts or distorts | Confirm matching host/firmware/network rates, use a known-good release and compare with debugging stopped. The app does not repair clock/feedback faults. |
| GitHub download fails | Check Internet access, the selected asset, GitHub rate limits and **Reload releases**. Fully restart the app after updating its source/preload. |
| DFU board not found | Enter the bootloader first; check cable and Linux USB permissions. Windows may need a DFU-compatible WinUSB driver; do not replace the normal CDC driver unnecessarily. |
| Linux/Pi shuts down after a board event | See the bundled driver's host-shutdown behaviour under Connection. Use a controlled R&D host. |

## Build from source

Use Node **22.12.0** (matching CI), npm and Git. From a trusted checkout:

```sh
npm ci --ignore-scripts
node node_modules/electron/install.js
npm run test:downloads
npm run test:release
npm run build:bundle
npm run test:settings
npm start
```

Skipping lifecycle scripts avoids compiling unused SocketMost HAT modules for desktop Node. The USB path imports its dedicated module and retains the original logger setup. Packaged apps use SerialPort's matching N-API prebuilds and exclude local build output/HAT native dependencies.

`npm run dev` starts development mode. The existing `npm run typecheck` still reports unrelated legacy errors; release compilation uses the explicit `build:bundle` path rather than claiming those errors are resolved.

Native packaging uses a matching OS/CPU runner:

```sh
npm run release:package -- win x64       # Windows x64 host
npm run release:package -- mac x64       # Intel Mac
npm run release:package -- mac arm64     # Apple Silicon Mac
xvfb-run -a npm run release:package -- linux arm64  # ARM64 Pi/Linux host
```

The package script checks native USB imports, builds the app, tests the **packaged** runtime/preload/renderer with all hardware transports disabled, and writes SHA-256 files. It does not prove live serial, audio, MOST or DFU operation on every platform.

## Automatic releases

See [release and Pi-runner setup](docs/RELEASING.md). The folder `most-explorer-new/most-explorer` pushes to **`rhysmorgan134/most-explorer`**. The new workflow belongs to that repository, not JLR-HU or MOST Explorer Next.

Push a version tag from the intended tested USB-release commit containing these workflow files:

```sh
git tag v3.0.0-beta.5
git push origin v3.0.0-beta.5
```

Use a fresh version that is not already published. All four builds must pass before a complete GitHub release is published. Existing published releases are not overwritten. App packages are not npm packages, and the desktop app does not automatically install its own updates.
