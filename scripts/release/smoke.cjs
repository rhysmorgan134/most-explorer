const { spawnSync } = require('node:child_process')
const executable = process.env.MOST_EXPLORER_EXECUTABLE || require('electron')
const args = process.env.MOST_EXPLORER_EXECUTABLE
  ? ['--release-smoke-test']
  : ['.', '--release-smoke-test']
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
const result = spawnSync(executable, args, {
  env,
  stdio: 'inherit',
  timeout: 45000
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
