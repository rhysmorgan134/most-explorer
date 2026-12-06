import { get } from 'node:https'
import type { IncomingMessage } from 'node:http'
import { createHash } from 'node:crypto'
import type { FirmwareRelease } from '../shared/firmware'

const repository = 'rhysmorgan134/pimost-usb'
const releasesUrl = `https://api.github.com/repos/${repository}/releases?per_page=100`
const maxBytes = 2 * 1024 * 1024

export function allowedGithubUrl(value: string): boolean {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false
  return (
    (url.hostname === 'api.github.com' && url.pathname === `/repos/${repository}/releases`) ||
    (url.hostname === 'github.com' &&
      url.pathname.startsWith(`/${repository}/releases/download/`)) ||
    url.hostname === 'release-assets.githubusercontent.com' ||
    url.hostname === 'objects.githubusercontent.com'
  )
}

// Node HTTPS runs outside the renderer's browser CORS policy. Never use a public proxy.
export async function githubBytes(value: string, limit = maxBytes): Promise<Uint8Array> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45000)
  try {
    let url = value
    for (let redirects = 0; redirects <= 5; redirects++) {
      if (!allowedGithubUrl(url)) throw new Error('Untrusted GitHub download URL')
      const response = await new Promise<IncomingMessage>((resolve, reject) => {
        const request = get(
          url,
          {
            signal: controller.signal,
            headers: {
              'User-Agent': 'MOST-Explorer',
              Accept:
                new URL(url).hostname === 'api.github.com'
                  ? 'application/vnd.github+json'
                  : 'application/octet-stream'
            }
          },
          resolve
        )
        request.on('error', reject)
      })
      if ([301, 302, 303, 307, 308].includes(response.statusCode ?? 0)) {
        const location = response.headers.location
        response.destroy()
        if (!location) throw new Error('GitHub redirect has no destination')
        url = new URL(location, url).href
        continue
      }
      if (response.statusCode !== 200) {
        response.destroy()
        throw new Error(
          `GitHub download failed: HTTP ${response.statusCode}${
            response.statusCode === 403 || response.statusCode === 429
              ? ' (access denied or rate limited)'
              : ''
          }`
        )
      }
      if (Number(response.headers['content-length'] ?? 0) > limit) {
        response.destroy()
        throw new Error('GitHub response exceeds the download size limit')
      }
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of response) {
        const bytes = Buffer.from(chunk)
        size += bytes.length
        if (size > limit) {
          response.destroy()
          throw new Error('GitHub response exceeds the download size limit')
        }
        chunks.push(bytes)
      }
      return new Uint8Array(Buffer.concat(chunks))
    }
    throw new Error('Too many GitHub download redirects')
  } catch (error) {
    if (controller.signal.aborted) throw new Error('GitHub download timed out after 45 seconds')
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export class GithubFirmware {
  private assets = new Map<string, { size: number; digest?: string }>()
  constructor(private readonly fetchBytes: typeof githubBytes = githubBytes) {}

  async releases(): Promise<FirmwareRelease[]> {
    const data: unknown = JSON.parse(
      Buffer.from(await this.fetchBytes(releasesUrl)).toString('utf8')
    )
    if (!Array.isArray(data)) throw new Error('Invalid GitHub release response')
    const assets = new Map<string, { size: number; digest?: string }>()
    const releases: FirmwareRelease[] = []
    for (const release of data) {
      if (
        !release ||
        release.draft ||
        typeof release.tag_name !== 'string' ||
        !Array.isArray(release.assets)
      )
        continue
      const choices: FirmwareRelease['assets'] = []
      for (const asset of release.assets) {
        if (
          !asset ||
          typeof asset.name !== 'string' ||
          !/\.bin$/i.test(asset.name) ||
          typeof asset.browser_download_url !== 'string' ||
          !Number.isSafeInteger(asset.size) ||
          asset.size <= 0 ||
          asset.size > maxBytes
        )
          continue
        const url = new URL(asset.browser_download_url)
        if (url.hostname !== 'github.com' || !allowedGithubUrl(url.href)) continue
        assets.set(url.href, {
          size: asset.size,
          digest:
            typeof asset.digest === 'string' && /^sha256:[a-f0-9]{64}$/.test(asset.digest)
              ? asset.digest
              : undefined
        })
        choices.push({ name: asset.name, url: url.href })
      }
      if (choices.length)
        releases.push({ tag: release.tag_name, body: String(release.body ?? ''), assets: choices })
    }
    this.assets = assets
    return releases
  }

  async download(url: unknown): Promise<Uint8Array> {
    if (typeof url !== 'string') throw new Error('Invalid firmware selection')
    const asset = this.assets.get(url)
    if (!asset) throw new Error('Reload releases and select a listed firmware image')
    const bytes = await this.fetchBytes(url)
    if (bytes.length !== asset.size)
      throw new Error('Firmware download is incomplete or has changed size')
    if (
      asset.digest &&
      asset.digest !== `sha256:${createHash('sha256').update(bytes).digest('hex')}`
    ) {
      throw new Error('Firmware SHA-256 does not match the GitHub release')
    }
    return bytes
  }
}
