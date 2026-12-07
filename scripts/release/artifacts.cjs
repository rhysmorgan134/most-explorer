const { createHash } = require('node:crypto')
const { readdir, readFile, writeFile } = require('node:fs/promises')
const { join, resolve } = require('node:path')
function artifactNames(files, platform, arch, version) {
  const prefix = `most-explorer-${version}-`
  const suffix =
    platform === 'win'
      ? `windows-${arch}-setup.exe`
      : platform === 'linux'
      ? `linux-${arch}.AppImage`
      : null
  const expected = suffix
    ? [prefix + suffix]
    : [`${prefix}mac-${arch}.dmg`, `${prefix}mac-${arch}.zip`]
  for (const file of expected)
    if (!files.includes(file)) throw new Error(`Missing release artifact ${file}`)
  return expected
}
async function checksums(dir, platform, arch, version) {
  const files = artifactNames(await readdir(dir), platform, arch, version),
    lines = []
  for (const file of files) {
    const bytes = await readFile(join(dir, file))
    lines.push(`${createHash('sha256').update(bytes).digest('hex')}  ${file}`)
  }
  const name = `SHA256SUMS-${platform}-${arch}.txt`
  await writeFile(join(dir, name), lines.join('\n') + '\n')
  return [...files, name]
}
module.exports = { artifactNames, checksums }
if (require.main === module) {
  const [platform, arch, version] = process.argv.slice(2)
  checksums(resolve('dist'), platform, arch, version)
    .then((files) => console.log(files.join('\n')))
    .catch((e) => {
      console.error(e)
      process.exitCode = 1
    })
}
