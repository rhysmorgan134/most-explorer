const { test } = require('node:test')
const assert = require('node:assert/strict')
const { releaseVersion } = require('./version.cjs')
const { artifactNames } = require('./artifacts.cjs')
test('Accept version and prerelease tags; reject shell/ref injection and invalid semver', () => {
  assert.deepEqual(releaseVersion('v3.0.0-beta.4'), {
    tag: 'v3.0.0-beta.4',
    version: '3.0.0-beta.4',
    prerelease: true
  })
  assert.equal(releaseVersion('v3.0.0').prerelease, false)
  for (const value of [
    'main',
    'v1.2',
    'v01.2.3',
    'v1.2.3-01',
    'v1.2.3;echo hacked',
    'v1.2.3/../../main',
    'v1.2.3\n',
    'v1.2.3+build'
  ])
    assert.throws(() => releaseVersion(value))
})
test('Require the correct OS and architecture release files, not stale other-target artifacts', () => {
  assert.deepEqual(
    artifactNames(['most-explorer-3.0.0-linux-arm64.AppImage'], 'linux', 'arm64', '3.0.0'),
    ['most-explorer-3.0.0-linux-arm64.AppImage']
  )
  assert.throws(() =>
    artifactNames(['most-explorer-3.0.0-linux-x64.AppImage'], 'linux', 'arm64', '3.0.0')
  )
  assert.throws(() => artifactNames(['most-explorer-3.0.0-mac-arm64.dmg'], 'mac', 'arm64', '3.0.0'))
})
