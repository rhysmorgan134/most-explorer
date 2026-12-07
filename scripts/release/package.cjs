const { spawnSync } = require('node:child_process')
const { existsSync } = require('node:fs')
const { resolve, join } = require('node:path')
const { checksums, artifactNames } = require('./artifacts.cjs')
const { releaseVersion } = require('./version.cjs')
async function main() {
  const [platform, arch] = process.argv.slice(2)
  if (
    ![
      ['win', 'x64'],
      ['mac', 'x64'],
      ['mac', 'arm64'],
      ['linux', 'arm64']
    ].some((p) => p[0] === platform && p[1] === arch)
  )
    throw new Error('Unsupported release target')
  const expected = { win: 'win32', mac: 'darwin', linux: 'linux' }[platform]
  if (process.platform !== expected || process.arch !== arch)
    throw new Error('Build and test on a runner matching the target OS/architecture')
  function run(script, args = [], extra = {}) {
    const r = spawnSync(process.execPath, [resolve(script), ...args], {
      stdio: 'inherit',
      env: { ...process.env, ...extra }
    })
    if (r.error) throw r.error
    if (r.status !== 0) throw new Error(`${script} failed (${r.status})`)
  }
  run('node_modules/electron-vite/bin/electron-vite.js', ['build'])
  run('scripts/release/native-check.cjs')
  run('tools/settings/check-ui.cjs')
  run('node_modules/electron-builder/cli.js', [
    `--${platform}`,
    ...(platform === 'mac' ? ['dmg', 'zip'] : [platform === 'win' ? 'nsis' : 'AppImage']),
    `--${arch}`,
    '--config',
    'electron-builder.yml',
    '--publish',
    'never'
  ])
  const dir =
    platform === 'mac'
      ? join('dist', arch === 'arm64' ? 'mac-arm64' : 'mac', 'most-explorer.app', 'Contents')
      : join('dist', platform === 'win' ? 'win-unpacked' : 'linux-arm64-unpacked')
  const executable = resolve(
    dir,
    platform === 'mac'
      ? 'MacOS/most-explorer'
      : platform === 'win'
      ? 'most-explorer.exe'
      : 'most-explorer'
  )
  const asar = resolve(dir, platform === 'mac' ? 'Resources/app.asar' : 'resources/app.asar')
  if (!existsSync(executable) || !existsSync(asar))
    throw new Error('Expected packaged executable missing')
  const env = {
    MOST_EXPLORER_EXECUTABLE: executable,
    MOST_EXPLORER_ASAR: asar
  }
  run('scripts/release/native-check.cjs', [], env)
  const version = require(resolve('package.json')).version
  releaseVersion('v' + version)
  // On Linux, exercise the shipped AppImage launcher too, including its FUSE runtime.
  const smokeEnv =
    platform === 'linux'
      ? {
          ...env,
          MOST_EXPLORER_EXECUTABLE: resolve(
            'dist',
            artifactNames(require('node:fs').readdirSync('dist'), platform, arch, version)[0]
          )
        }
      : env
  run('scripts/release/smoke.cjs', [], smokeEnv)
  console.log('Release files:', await checksums(resolve('dist'), platform, arch, version))
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
