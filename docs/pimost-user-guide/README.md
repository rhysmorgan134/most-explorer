# PiMost USB

## User guide

Connect, configure and update your PiMost board with MOST Explorer.

**Modern Day Mods · 22 December 2026 · V2 firmware v0.1.2**

![PiMost USB board, viewed from the USB connector side](assets/board-angle-front.png)

PiMost connects a computer or Raspberry Pi to a compatible optical MOST network. The normal PiMost USB connection carries control messages and stereo USB audio. MOST Explorer provides board settings, network discovery, message inspection and firmware updates.

**Research and development only.** PiMost hardware, firmware and software are intended purely for research and development purposes. Use a suitable test setup, work only on equipment you are authorised to test, and do not operate the application while driving.

This guide covers the USB board illustrated here. It is not a Raspberry Pi HAT installation guide. Screenshots show the real local MOST Explorer **3.0.0-beta.5** interface with example settings; they are not measurements from a connected board. At the time of writing, the latest published desktop release is **beta.4**. Its settings layout differs, particularly because it does not include the new audio-rate selector. Check the release notes of the version you install.

## Contents

- [Quick start](#quick-start)
- [Board connections and jumpers](#board-connections-and-jumpers)
- [Case and connector access](#case-and-connector-access)
- [What the LEDs mean](#what-the-leds-mean)
- [Install MOST Explorer](#install-most-explorer)
- [Open and save board settings](#open-and-save-board-settings)
- [Settings reference](#settings-reference)
- [Amplifier and microphone presets](#amplifier-and-microphone-presets)
- [Use USB audio](#use-usb-audio)
- [Inspect the MOST network](#inspect-the-most-network)
- [Update the firmware](#update-the-firmware)
- [Troubleshooting](#troubleshooting)
- [Downloads and support](#downloads-and-support)

## Quick start

1. With power removed, leave the mode jumper in **LEG**. Connect the board into a complete optical MOST loop.
2. Connect a USB **data** cable from your computer or Pi to the connector labelled **PiMost**. Keep the **DFU** connector disconnected for normal operation.
3. Connect **12 V** to the **5.08 mm two-pin power connector**. The terminal closest to **USB_OUT** is **positive (+)**; the other terminal is **ground/negative (−)**. Follow the matching polarity marks on the case when fitted.
4. Power every node in the loop and wake the MOST master. One unpowered device can prevent the entire loop from working.
5. Open MOST Explorer, close other applications using PiMost's serial/control interface, then open the gear icon and select **Usb**. Wait for **FW Version** and the board's current settings to appear.
6. Check the node address, amplifier/microphone settings and audio rate. Save any required changes with **Send To Dongle**. Restart the board to apply an audio-rate change.
7. Press **Request Registry** once. For audio, also select PiMost as the playback device in the computer's sound settings and start playback.

A lit LED, a connected USB cable or a visible firmware version does not by itself prove that the MOST network is locked or that the amplifier is routed to PiMost.

## Board connections and jumpers

![PiMost connector and indicator map](assets/board-map.svg)

*Numbers identify connections and jumpers. Letters identify the four LEDs. Match the printed labels on your board; the image is a render rather than a photograph.*

**Power leads:** red is **+12 V**, connected to the terminal nearest **USB_OUT**. Black is **ground/negative (−)** on the other terminal.

| Map | Board marking | Purpose |
| --- | --- | --- |
| 1 | **PiMost** | Normal USB connection to the computer/Pi. Carries the serial/control interface and USB playback/capture audio. Use a data cable. |
| 2 | **DFU** | Separate USB connection used for firmware updates. Connect the PC here before applying board power to enter the existing bootloader. |
| 3 | Two-pin power connector | **12 V input**, 5.08 mm pitch. Positive is the terminal nearest USB_OUT; the other is ground/negative. |
| 4 | USB output, marked **Pi ONLY / 3A MAX** | Power output for a Raspberry Pi. It is not the normal computer/control connection or the firmware-update connection. Respect the board's 3 A maximum marking. |
| 5 | MOST connector | Optical connection into the MOST loop. The complete loop, including its master, must be powered and active. |
| 6 | **ENH / LEG** | Enhanced/legacy mode selection. Leave the jumper set to **LEG** for the supported setup. Change it only for a specifically supported configuration. |
| 7 | **J1** | Redundant/unused. Leave it as supplied; it is not required to enter DFU. |

Use the dedicated 12 V input for board power. The USB_OUT marking describes an output, not an alternative input for 12 V. Connector functions and polarity should be checked against the board labels and the matching case.

![PiMost board from the power and MOST connector side](assets/board-angle-rear.png)

## Case and connector access

![PiMost case shell and vented cover](assets/case-parts.png)

*Views rendered directly from the supplied PiMost case model. The shell and cover are shown separately, with no PCB or connectors installed. Black/orange areas follow the model's painted regions; printed colours depend on the chosen materials.*

### Find the USB connectors

![Case openings labelled PiMost, DFU and 5V Out](assets/case-connectors.png)

| Case marking | Use |
| --- | --- |
| **PiMost** | Connect the computer/Pi here for normal control messages and USB audio. |
| **DFU** | Connect the PC here for firmware updates, following the power-off → attach DFU → power-on sequence. |
| **5V Out** | Raspberry Pi power output. This corresponds to the board's USB_OUT connector, marked Pi ONLY / 3A MAX. |

Read the words beside each opening rather than relying on left/right position: the two render views show opposite sides of the same shell.

### Identify power and MOST

![Case power-input polarity and MOST connector opening](assets/case-power.png)

The **+ 12V −** marking identifies the 12 V input opening and its polarity. Connect positive to the terminal beside **+**, and ground/negative to the terminal beside **−**. This agrees with the board reference: **positive is the terminal closest to USB_OUT**. The opening labelled **Most** is for the optical connector.

Keep the **12 V input** separate from **5V Out**. The latter is an output for powering the Pi.

Fit the board with power removed and the connector openings aligned with their printed labels. Check that the mode jumper is still **LEG** before closing the cover, and leave the ventilation openings clear. The existing DFU procedure works through the labelled opening; J1 is not required.

## What the LEDs mean

| Map / LED | Meaning when lit | What it does not establish |
| --- | --- | --- |
| A · **USB_IN** | Voltage is present on the normal USB input. | A working data cable, successful USB enumeration or an open control connection. |
| B · **DIAG** | Firmware operating/bootloader state; see the patterns below. | A direct count of USB packets, MOST messages or a measurement of network lock. |
| C · **OS8104 ON** | Voltage is present on the OS8104 supply. | Optical lock, a complete ring or successful message delivery. |
| D · **USB_OUT** | Voltage is present on the USB power output. | That the attached Pi has booted, has shut down correctly, or is communicating. |

### DIAG patterns

The following patterns are taken from the V2 application and its existing bootloader. The on/off intervals describe a full repeating pattern, rather than a message-activity indicator.

| DIAG appearance | Firmware state / interpretation |
| --- | --- |
| Steady on | Application's powered-on state. Check the app separately for network operation. |
| About 1 second on, 1 second off | Waiting to switch the OS8104 off after loss of the MOST input signal. |
| About 0.5 seconds on, 0.5 seconds off | Waiting for the host's shutdown acknowledgement. Relevant when Auto Shutdown is enabled. |
| About 0.2 seconds on, 0.2 seconds off | Host shutdown has been acknowledged; auxiliary-power shutdown timing is in progress. |
| Repeating group of quick blinks with a longer pause/hold | DFU bootloader is running with the DFU cable present. This is distinct from the application's shutdown blink patterns. |
| Off | May indicate the application's automatic standby state or missing board power. Use the other indicators and USB/device detection to distinguish them. |

With Auto Shutdown disabled, the firmware can retain the LED's previous level after the all-off power state. Treat an isolated steady or dark LED as one clue, not a complete health check. LED colours are not used as identifiers in this guide; follow the printed labels.

## Install MOST Explorer

Get the desktop application from [MOST Explorer Releases](https://github.com/rhysmorgan134/most-explorer/releases).

| Computer | Download |
| --- | --- |
| Windows x64 | Windows x64 setup `.exe` |
| Apple Silicon Mac | mac-arm64 `.dmg` or `.zip` |
| Intel Mac | mac-x64 `.dmg` or `.zip` |
| Raspberry Pi with 64-bit Raspberry Pi OS | linux-arm64 `.AppImage` |

On the Pi, make the AppImage executable in its file properties, then launch it. The ARM64 build needs a 64-bit operating system (`aarch64`); the Pi's hardware alone does not establish that its installed OS is 64-bit. If serial access is denied, check the OS permissions for the PiMost `/dev/ttyACM*` device; group membership may require logging out and back in.

Only one application should own the board's serial/control connection. Close JLR-HU, other MOST Explorer instances, SocketMost utilities and serial monitors when using Explorer. Normal USB audio is a separate interface and can remain in use while Explorer is connected.

## Open and save board settings

![MOST Explorer complete board settings](assets/settings-complete.png)

*Real beta.5 settings screen with illustrative JLR-style values. The Audio sample rate control is not present in the published beta.4 app.*

1. Connect to the normal **PiMost** USB connector, power the board and open MOST Explorer.
2. Open the **gear** icon and select **Usb**. The **Network** option belongs to the older network/HAT workflow; use Usb for this board.
3. Wait for **FW Version** and the current values. Read and record these before editing.
4. Change the required fields. Editing a field or selecting a preset does not itself save the board settings.
5. Press **Send To Dongle** once to write the settings to the board's non-volatile memory. Allow the operation to finish before removing power.
6. Close and reopen the settings page to check the returned values. Restart the board and check again to confirm persistence. Restart after changing node/group addresses or endpoint routing, and whenever you change the audio rate.

The existing screen has no independent, verified-save confirmation. A changed value in an input field alone does not prove it was saved. The USB/Network application selection is separate from the board settings saved by Send To Dongle.

On an **800×480 Pi display**, scroll within the settings dialog to reach the amplifier/microphone fields and Send To Dongle. They are below the first visible section.

![MOST Explorer settings on an 800 by 480 viewport](assets/settings-pi-800x480.png)

## Settings reference

### Identity and audio

The address and endpoint fields in these settings screens are entered as **decimal numbers**. The network message display often uses hexadecimal. For example, decimal **34** is `0x22`, and decimal **134** is `0x86`.

| Field | What it controls | Guidance |
| --- | --- | --- |
| **FW Version** | Firmware version reported by the board. | Read-only. This is not the desktop app version. |
| **Node Address High / Low** | The two bytes of PiMost's MOST node address. | Use a suitable unique address for your network. Example high 1, low 110 forms `0x016E`. Each byte is 0–255. |
| **Group Address** | The board's MOST group address. | Match the intended network setup. Example 34 is `0x22`. |
| **Audio sample rate** | Saved selection of 48 kHz or 44.1 kHz with selectable-rate V2 firmware v0.1.2. | Match the MOST network. Save, then restart the board. This neither changes the network master's rate nor resamples the audio. |

Older fixed-rate firmware uses separate 44.1/48 kHz images. An old filename containing `44khz` refers to the 44.1 kHz option. With v0.1.2, one `v0.1.2.bin` image supports the saved rate selection. Use an Explorer build containing the selector to change it; the published beta.4 does not expose that control. Check the saved rate when upgrading an existing board.

### Behaviour and power

| Field | What it controls | Guidance |
| --- | --- | --- |
| **Standalone** | Enables the firmware's automatic amplifier/source connection sequence using the configured endpoints. | Enable for the automatic setup; disable when another application is responsible for routing. Standalone still needs an active MOST network. |
| **Auto Shutdown** | Enables the firmware's shutdown/power-management sequence after MOST signal loss. | Enable only when your connected host and power arrangement are intended to use it. The bundled SocketMost driver can request an OS shutdown when it receives the board's shutdown message. |
| **Aux Power** | Controls the firmware-managed auxiliary/Pi power output. | Use when PiMost is intended to manage power to the attached Pi. This is not the 12 V board-input setting. |
| **debug** | Enables additional firmware debug output. | Leave off for normal use with this V2 build. Its debug-enabled transmit-timeout path has a known buffer-size defect. |
| **Shutdown Time Delay** | A stored legacy configuration field. | Retain the known-good value. The current V2 power sequence uses fixed timing rather than this value. |
| **Startup Time Delay** | A stored legacy configuration field. | Retain the known-good value. It does not currently set the standalone connection delay. |

Do not interpret the displayed delay numbers as seconds or rely on them to extend a Pi's shutdown grace period. In this V2 code, loss of MOST input starts an approximately 10-second OS8104 shutdown timer; with Auto Shutdown enabled, the subsequent host/auxiliary shutdown timer is approximately 15 seconds. Host acknowledgement and host-presence detection can affect when auxiliary power is removed.

Custom-shutdown controls are hidden in this app version and are not part of the normal setup procedure.

## Amplifier and microphone presets

![MOST Explorer amplifier and microphone settings](assets/settings-endpoints.png)

The **Amplifier** and **Microphone** sections appear when Standalone is enabled. Each offers **Jaguar/Land Rover**, **BMW** and **Volvo P1** presets. Selecting a preset fills its endpoint fields; you can then overwrite individual values before pressing Send To Dongle.

A preset is a starting point for a compatible system, not a guarantee for every vehicle, model year or amplifier variant. Choose the amplifier and microphone presets separately and confirm the actual endpoints on your network.

| Endpoint field | Meaning |
| --- | --- |
| **Amp Fblock** | MOST function block ID of the target audio endpoint. |
| **Amp Address High / Low** | Target device's two-byte MOST address. |
| **Amp Instance ID** | Instance of the function block on that device. |
| **Amp Sink Number** | Sink/interface identifier used by the connection sequence. |

The microphone section reuses labels beginning **Amp** in this app version. Fields in that section configure the **microphone**, not the amplifier.

### Built-in preset values

All numbers in this table are decimal, matching the settings inputs.

| Target / preset | FBlock | Address High | Address Low | Instance | Sink |
| --- | --- | --- | --- | --- | --- |
| Amplifier · Jaguar/Land Rover | 34 | 1 | 134 | 5 | 1 |
| Amplifier · BMW | 34 | 1 | 1 | 1 | 2 |
| Amplifier · Volvo P1 | 34 | 1 | 109 | 1 | 1 |
| Microphone · Jaguar/Land Rover | 38 | 1 | 128 | 1 | 1 |
| Microphone · BMW | 38 | 1 | 3 | 0 | 1 |
| Microphone · Volvo P1 | 38 | 1 | 109 | 1 | 1 |

The preset dropdown can appear blank after reading saved settings even when the numeric fields contain a valid preset. The displayed numeric endpoint fields are the values being edited and saved.

## Use USB audio

1. Use the normal **PiMost** USB connector and leave DFU disconnected.
2. Power the complete MOST loop and confirm the intended amplifier is available.
3. Match the board's saved audio rate to the ring. Save and restart after changing it.
4. Select PiMost in the host's playback-device settings. For a 48 kHz ring, use a 48 kHz host output format; on macOS this can be checked in Audio MIDI Setup.
5. With Standalone enabled and suitable endpoints saved, allow the automatic connection sequence to run. The current firmware waits before attempting the connection; it is not immediate at power-on.
6. Start playback. The musical-note **Force switch** control can request the firmware's audio connection again when Standalone is enabled. This can interrupt an existing route.

PiMost is a USB/MOST interface. MOST Explorer does not provide a CarPlay session, DSP processing or a PCM recording facility. USB audio, control-message discovery and amplifier routing are related but separate checks.

## Inspect the MOST network

Use **Request Registry** to ask the active master for its device/FBlock list. Allow the response to finish before requesting it again. Select an entry from the registry drawer to inspect the device and its available functions; use the paper-plane control to compose a manual message when needed.

**Begin Logging** starts control-message logging. **Stop Logging** exports the collected log. Check the active FBlock filter first: it affects what is admitted to the log. The separate Data Logging experiment is not a USB audio recorder.

Avoid flooding requests as a first connection test. A busy/error reply from a MOST node is different from no outgoing request reaching the board.

## Update the firmware

Firmware updates change the **board application**. Downloading a new MOST Explorer installer changes the **desktop app**; these are separate updates.

Before starting, record your settings, use stable board power and a USB data cable, and read the notes for the chosen board firmware. Use images intended for this PiMost USB/V2 board. The guide's v0.1.2 example is available from [PiMost firmware Releases](https://github.com/rhysmorgan134/pimost-usb/releases).

### 1. Physically enter firmware-update mode

Follow this order:

1. **Remove board power.** Disconnect the normal PiMost USB cable and any other source that could keep the board powered.
2. **Connect the PC to the USB connector labelled DFU** using a data cable while the board is off.
3. **Apply the board's 12 V power again**, leaving the DFU cable connected.
4. Look for the grouped DIAG blink pattern and the DFU device on the PC.

This procedure uses the board's existing bootloader. **J1 is not required**, and you do not need to move ENH/LEG or use an on-screen Boot To DFU button. The normal PiMost audio/control interface is not the update connection.

The firmware-updater **connect** button opens a device already in DFU; it does not perform the physical power/cable sequence for you.

### 2. Select and flash the application

![MOST Explorer firmware updater with v0.1.2 selected](assets/firmware-update.png)

*Real updater interface populated with the published v0.1.2 release. No DFU device is connected in this documentation capture, so Flash is disabled.*

1. Open MOST Explorer and select the **update/download icon** in the top toolbar.
2. Wait for the release list. Use **Reload releases** if the list fails to load.
3. Select the **Release**, then its `.bin` file in the **version** dropdown. For this release, the file is **v0.1.2.bin**.
4. Click **connect**. Select/allow the intended DFU device if prompted. The screen should report **Status: Connected** and a serial number. Keep unrelated STM32 USB devices disconnected: the legacy app does not provide a dependable board picker.
5. Click **Flash**. The updater downloads the image and proceeds through **Connecting → Erasing → Programming → Booting → Disconnecting**. It can ask for USB access again when the sequence starts; allow the same intended device.
6. Keep power and the DFU cable connected until the sequence completes. Wait for its completion notification. If an error is shown, do not treat the operation as successful.

The legacy updater has a 100 KiB application-image limit and rejects oversized images before erase. Its completion notification is not an independent full flash readback verification. It requires an existing compatible bootloader; a completely blank board needs initial provisioning with a programmer.

### 3. Return to normal operation

1. After successful completion, remove board power.
2. Disconnect the **DFU** cable.
3. Reconnect the computer/Pi to the normal **PiMost** USB connector.
4. Apply board power again with DFU disconnected.
5. Reopen MOST Explorer if necessary. Read **FW Version**, check that the saved settings and audio rate are appropriate, then test Registry and audio with the complete loop active.

If the application does not start after an interrupted update, repeat the same power-off → connect DFU → power-on sequence and retry the correct application image. Keep the DFU bootloader intact; do not use mass erase as a routine recovery step.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| USB_IN is lit but Explorer cannot connect | Use a data cable in PiMost, confirm board power, and close other programs holding its serial port. Voltage presence does not prove USB data works. |
| OS8104 ON is lit but Registry is empty | Power every node, complete the optical loop and wake the master. The LED indicates OS8104 supply voltage, not network lock. |
| Incoming messages appear but Registry sends produce nothing | With the ring active, close and reopen Explorer and retry once. A stale lock state in the current V2/SocketMost combination can suppress outgoing host requests; reopening repeats the lock check. |
| Settings never appear | Confirm Usb mode and the normal PiMost connector, then check the serial connection. Settings are not read through the DFU connector. |
| Audio-rate dropdown is missing | The published beta.4 app does not contain it. Use an Explorer build with the selector for v0.1.2, or retain the verified existing board rate until that app build is available. |
| Settings appear changed but revert later | Press Send To Dongle, allow the write to finish, read the values back and check after restarting. Editing alone does not save. |
| Audio distorts or drifts | Check matching network/board/host rates and routing. Mac drift has also been observed in V2 at matching nominal rates; matching the displayed rate alone does not rule out USB pacing problems. |
| DFU device is missing | Remove board power, connect the PC to DFU first, then restore 12 V. Use a data cable and check the grouped DIAG pattern. |
| DFU device is visible but connect fails | Check OS USB permissions, another updater holding the device, or a Windows DFU driver binding. Follow the driver instructions for this bootloader; do not change the driver for the normal PiMost serial interface. |
| Firmware releases/download fail | Check internet access and press Reload releases. Use a current Explorer build with the GitHub download fix. Do not use an arbitrary CORS proxy. |
| Flash failed or normal firmware does not boot | Keep the bootloader intact and re-enter DFU using the physical sequence. Retry the correct release image with stable power. |

For help, record the board revision, firmware version, app version, computer/OS, ring state and exact symptom. Include the error text and whether normal USB or DFU is connected. A photo of the wiring and LED pattern is useful; avoid sharing private network logs unnecessarily.

## Downloads and support

- [MOST Explorer desktop downloads and release notes](https://github.com/rhysmorgan134/most-explorer/releases)
- [PiMost USB board firmware downloads and release notes](https://github.com/rhysmorgan134/pimost-usb/releases)
- [MOST Explorer issues](https://github.com/rhysmorgan134/most-explorer/issues)
- [PiMost USB issues](https://github.com/rhysmorgan134/pimost-usb/issues)
