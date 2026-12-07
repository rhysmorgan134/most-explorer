# PiMost firmware 0.1.2 release notes

**Release candidate — 7 December 2026.** PiMost firmware 0.1.2 combines the 44.1 kHz and 48 kHz variants into one application image. The board selects its rate from the saved configuration at startup. It retains stereo 16-bit audio and the existing V2 hardware setup.

# What changed

- One firmware image supports either 44.1 kHz or 48 kHz at boot.
- USB advertises only the selected rate, with matching playback feedback and I2S configuration.
- Requests for a different USB rate are rejected without changing the active rate.
- A TinyUSB correction prevents rejected rate requests from changing capture packet sizing.
- USB endpoint and FIFO capacity remain sized for 48 kHz in both modes.

# Set the audio rate

1. Confirm whether the MOST network operates at 44.1 kHz or 48 kHz.
2. In the updated MOST Explorer, open **Settings → USB → Audio sample rate** and choose the matching rate.
3. Press **Send To Dongle** to save the configuration. The legacy app does not provide verified-save confirmation; check the returned settings after reconnecting when appropriate.
4. Restart the board to apply the selection, then confirm the host audio device uses that rate.

Changing the selection does not switch an active stream or restart the board automatically.

| MOST Explorer selection | Saved SocketMost setting | Applied after restart |
| --- | --- | --- |
| 48 kHz | `forty8Khz: true` | 48,000 Hz |
| 44.1 kHz | `forty8Khz: false` | 44,100 Hz |

# Compatibility

The rate selector requires the selectable-rate V2 firmware, version 0.1.2. Older fixed-rate firmware ignores this setting and still requires the matching firmware image. The existing settings layout and serial protocol are retained. Valid saved addresses, routing settings and the sample-rate flag are preserved; new factory defaults remain 48 kHz with standalone enabled.

The rate flag was previously unused by the audio path, so check existing boards’ stored values before upgrading. The selected rate must match the MOST network. This firmware does not retune the network master, automatically detect its rate or resample between rates.

# MOST Explorer support

The 3.0.0-beta.5 app update exposes the previously hidden rate setting as a labelled **48 kHz / 44.1 kHz** dropdown. It includes save/restart instructions and compatibility guidance while retaining the GitHub firmware-download fixes from beta.4. The source update is separate from publishing a new installer release.

# Validation and candidate status

Offline tests passed for both rate profiles, USB rate replies, malformed and mismatched requests, DMA startup, playback feedback and TinyUSB capture packet sizing. The tests use the production callbacks and driver with AddressSanitizer and UndefinedBehaviorSanitizer.

The Release candidate image is **80,776 bytes**, within the existing updater’s 100 KiB application limit. It is a candidate awaiting real 44.1 kHz and 48 kHz bench validation, including playback/capture, cold starts, pause/resume and reconnects on the intended hosts.

# Research and development only

PiMost hardware, PiMost firmware and MOST Explorer are provided purely for research and development purposes. They are not approved or certified for road-vehicle integration or safety-critical use. Use authorised test equipment and do not operate the software while driving. See the [full disclaimer](https://github.com/rhysmorgan134/most-explorer/blob/codex/releases-and-manual/DISCLAIMER.md).
