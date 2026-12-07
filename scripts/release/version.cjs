const pattern =
  /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][\da-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][\da-zA-Z-]*))*))?$/
function releaseVersion(tag) {
  if (typeof tag !== 'string' || tag.length > 100 || /\s/.test(tag) || !pattern.test(tag))
    throw new Error('Use a version tag such as v3.0.0-beta.4 or v3.0.0')
  return { tag, version: tag.slice(1), prerelease: tag.includes('-') }
}
module.exports = { releaseVersion }
if (require.main === module) {
  const result = releaseVersion(process.argv[2])
  console.log(JSON.stringify(result))
}
