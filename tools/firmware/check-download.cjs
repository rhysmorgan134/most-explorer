const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, mkdtempSync, writeFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { createHash } = require('node:crypto')
const ts = require(resolve('node_modules/typescript'))
const temp = mkdtempSync(join(tmpdir(), 'most-github-check-'))
const modulePath = join(temp, 'github-download.cjs')
writeFileSync(
  modulePath,
  ts.transpileModule(readFileSync('src/main/github-download.ts', 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
  }).outputText
)
const { GithubFirmware, allowedGithubUrl } = require(modulePath)
process.on('exit', () => rmSync(temp, { recursive: true, force: true }))
const url = 'https://github.com/rhysmorgan134/pimost-usb/releases/download/v0.1.1/v0.1.1_48khz.bin'
const bytes = new Uint8Array([0x80, 0, 0xff, 0x55])
const digest = 'sha256:' + createHash('sha256').update(bytes).digest('hex')
const metadata = (hash = digest) =>
  Buffer.from(
    JSON.stringify([
      {
        tag_name: 'v0.1.1',
        body: 'notes',
        assets: [
          { name: 'v0.1.1_48khz.bin', browser_download_url: url, size: bytes.length, digest: hash },
          { name: 'screenshot.png', browser_download_url: url, size: 4 }
        ]
      }
    ])
  )
test('Direct GitHub/CDN URLs allowed; CORS proxies, credentials and non-HTTPS rejected', () => {
  for (const u of [
    url,
    'https://api.github.com/repos/rhysmorgan134/pimost-usb/releases',
    'https://release-assets.githubusercontent.com/asset.bin'
  ])
    assert.equal(allowedGithubUrl(u), true)
  for (const u of [
    'https://api.cors.lol/?url=' + url,
    'http://github.com/rhysmorgan134/pimost-usb/releases/download/a/a.bin',
    'https://user:secret@github.com/rhysmorgan134/pimost-usb/releases/download/a/a.bin',
    'https://github.com/other/repo/releases/download/a/a.bin'
  ])
    assert.equal(allowedGithubUrl(u), false)
})
test('Release listing filters non-binaries and uses original asset URLs; exact binary bytes survive', async () => {
  const seen = []
  const service = new GithubFirmware(async (u) => {
    seen.push(u)
    return u === url ? bytes : metadata()
  })
  const releases = await service.releases()
  assert.equal(releases[0].assets.length, 1)
  assert.equal(releases[0].assets[0].url, url)
  assert.deepEqual(await service.download(url), bytes)
  assert.equal(seen.length, 2)
})
test('Unlisted URLs never reach the downloader', async () => {
  let calls = 0
  const service = new GithubFirmware(async () => {
    calls++
    return metadata()
  })
  await assert.rejects(service.download(url), /Reload releases/)
  assert.equal(calls, 0)
  await service.releases()
  await assert.rejects(service.download('https://api.cors.lol/'), /Reload releases/)
  assert.equal(calls, 1)
})
test('Incomplete and digest-mismatched images are rejected', async () => {
  const short = new GithubFirmware(async (u) => (u === url ? bytes.slice(1) : metadata()))
  await short.releases()
  await assert.rejects(short.download(url), /incomplete/)
  const corrupt = new GithubFirmware(async (u) =>
    u === url ? bytes : metadata('sha256:' + '0'.repeat(64))
  )
  await corrupt.releases()
  await assert.rejects(corrupt.download(url), /SHA-256/)
})
test('Download errors propagate to the updater instead of returning an empty image', async () => {
  const service = new GithubFirmware(async (u) => {
    if (u === url) throw Error('HTTP 503')
    return metadata()
  })
  await service.releases()
  await assert.rejects(service.download(url), /HTTP 503/)
})
if (process.env.PIMOST_LIVE_DOWNLOAD_CHECK === '1')
  test('Live public v0.1.1 download matches the known-good firmware without accessing a board', async () => {
    const service = new GithubFirmware()
    const releases = await service.releases()
    assert.equal(
      releases.some((r) => r.tag === 'v0.1.1'),
      true
    )
    const result = await service.download(url)
    assert.equal(result.length, 80636)
    assert.equal(
      createHash('sha256').update(result).digest('hex'),
      '5c4e9ab9527718474e893ddaadba1984da2ee27c817e4ae4c7ff76d874751e15'
    )
  })
