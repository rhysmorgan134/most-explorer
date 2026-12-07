# Building and publishing MOST Explorer

The local folder `most-explorer-new/most-explorer` is the checkout of `rhysmorgan134/most-explorer`. Releases belong to that repository. The separate Next project and JLR-HU release workflow are not used as the application source.

## What runs

| Build | Runner | Assets |
| --- | --- | --- |
| Windows x64 | GitHub-hosted `windows-2025` | NSIS `.exe` installer |
| Intel Mac | GitHub-hosted `macos-15-intel` | `.dmg` and `.zip` |
| Apple Silicon Mac | GitHub-hosted `macos-15` | `.dmg` and `.zip` |
| Raspberry Pi / Linux ARM64 | Dedicated Pi service labelled `most-explorer-builder` | ARM64 `.AppImage` |

The existing Pi can host both services, but its JLR-HU registration is repository-specific. MOST Explorer uses **`~/actions-runner-most-explorer`**, a separate registration/service/workspace. Do not run `config.sh` in `~/actions-runner` or remove its JLR-HU credentials. Concurrent builds share the same Pi's resources; stagger large releases if needed.

Normal branch pushes to `main`, `usb` and `codex/releases-and-manual` build/test all platforms and retain Actions artifacts without publishing. Version-tag pushes build the exact tagged source and publish only after every platform passes. The lightweight Check workflow also runs on hosted Linux for PRs; untrusted PRs do not run on the Pi.

## Pi preparation

Use 64-bit Raspberry Pi OS/Debian (`uname -m` must return `aarch64`). Install the headless Electron runtime/test prerequisites:

```sh
sudo apt-get update
sudo apt-get install -y --no-install-recommends \
  git curl python3 xvfb xauth libgtk-3-0 libnss3 libgbm1 \
  libasound2 libatk-bridge2.0-0 libudev1 libfuse2
```

The workflow installs its pinned Node 22.12.0 using setup-node. Dependency lifecycle scripts are skipped; the matching Electron binary is installed explicitly, and desktop USB uses SerialPort N-API prebuilds. Linux-only SocketMost HAT modules are excluded rather than compiled for Windows/Mac.

## Register the MOST Explorer service

You need repository admin/owner access once to obtain a short-lived registration token. The workflow itself uses GitHub's job-scoped token for release publishing; **no personal access token secret is required**.

On an authenticated maintenance computer, copy the reviewed installer to the Pi, then pipe the token directly into it:

```sh
scp scripts/release/install-pi-runner.sh pi@YOUR_PI_HOST:/tmp/install-most-explorer-runner.sh
gh api --method POST repos/rhysmorgan134/most-explorer/actions/runners/registration-token --jq .token \
  | ssh pi@YOUR_PI_HOST 'bash /tmp/install-most-explorer-runner.sh'
```

The installer downloads the official ARM64 GitHub runner, checks its published SHA-256, registers it for MOST Explorer and installs an automatic service as the normal Pi user. Its idempotent path refuses a directory registered to a different repository. Registration tokens are consumed from stdin and not saved by the script. GitHub's runner stores its normal service credentials in its own protected directory.

If GitHub CLI is unavailable, generate a token under **most-explorer → Settings → Actions → Runners → New self-hosted runner**, Linux/ARM64. Supply it to the installer through stdin from a private terminal; do not put it in Git history, a workflow file or an issue/comment. Alternatively follow GitHub's registration commands in the dedicated folder with the label `most-explorer-builder`.

Confirm the runner shows **Idle/Online** on GitHub. On the Pi:

```sh
cd ~/actions-runner-most-explorer
sudo ./svc.sh status
```

The hosted Ubuntu test configures Electron’s setuid sandbox helper in its disposable runner before launch; it does not disable Chromium sandboxing. The Pi supports unprivileged user namespaces.

The Pi package check launches the actual AppImage under Xvfb, including its FUSE runtime. `libfuse2` is the Debian 12/Bookworm compatibility library; newer distributions may name it `libfuse2t64`.

Build smoke tests explicitly disable board/network transports. No physical board, MOST ring, programmer or EEPROM access is needed for CI. Ordinary application startup retains the original driver's normal behaviour; the flag is solely for release validation.

## Make a release

1. Use a tested commit containing `.github/workflows/release.yml`, the release scripts and intended USB app source. The `usb` source line differs substantially from the older default `main`; do not tag the wrong branch or overwrite main merely to add a workflow.
2. Ensure the new Pi runner is online and the repository allows GitHub Actions. Only the publish job receives `contents: write`.
3. Create a new SemVer tag. A prerelease is recommended for development packages:

```sh
git tag v3.0.0-beta.5
git push origin v3.0.0-beta.5
```

The version in that tag is applied to package metadata inside each build; the workflow does not commit a version bump back to the repository. Tags must be `vMAJOR.MINOR.PATCH` with an optional valid prerelease suffix. Build metadata suffixes (`+...`) are deliberately not accepted.

4. Watch **Actions → Build and publish MOST Explorer**. Each job installs locked dependencies, runs download/version checks, builds for its native OS/architecture, tests the real sample-rate settings UI and the existing wire-format flag with hardware mocked, loads the packaged USB module without opening it, tests packaged renderer/preload startup with hardware disabled, and writes SHA-256 checksums.
5. All four jobs must succeed. The publish job verifies the tag still identifies the same commit, creates/reuses a **draft**, checks the downloaded artifact checksums, uploads all assets and then publishes it. Tags containing a prerelease suffix are marked prerelease. An already published release is not replaced: use a new version.

For a failed tag build, use **Re-run failed jobs**. A failure while uploading leaves a draft that can be retried; it cannot expose a partial published release. **Run workflow** accepts an existing tag once this workflow is present on GitHub's default branch; tag-push triggers work from the tagged branch itself without changing the default branch.

No release tag is created automatically by ordinary commits. Desktop app releases do not flash a board and do not publish an npm package. Users install app updates manually; the firmware-updater screen targets the separate `pimost-usb` firmware releases.

## Signing and remaining validation

Initial CI releases are unsigned/not notarised, using the existing development signing setup with automatic certificate discovery disabled. This avoids requiring a developer certificate secret, but OS warnings are expected. Add signing/notarisation only as a separately configured release milestone; do not claim these packages are signed.

Package startup and native-load checks are hardware-free. They do not certify live USB permissions, audio stability, MOST interoperability, DFU recovery or safe vehicle integration. The legacy application has documented limitations and uses an old Electron runtime. The [research and development disclaimer](../DISCLAIMER.md) applies to every package.

## Maintenance

- Each artifact has its OS and architecture in the filename; checksums are published per target.
- Keep the Pi dedicated to trusted repository code and maintained with GitHub runner updates. Release jobs run trusted branch/tag pushes or owner-triggered dispatches, never pull-request code on the self-hosted Pi.
- The original full-project TypeScript errors remain outside this packaging change. `build:bundle` compiles the shipped bundles; the workflow does not mislabel the legacy full typecheck as passing.
- A dedicated Windows app identity replaces the old generic Electron ID, so old installer entries may require manual removal. User configuration remains under the product's usual data directory.
- Preserve the existing JLR-HU service/workspace. MOST Explorer setup must not re-register or replace it.

References: [GitHub runner setup](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/add-runners), [hosted runner architectures](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), [electron-builder publishing](https://www.electron.build/publish/).
