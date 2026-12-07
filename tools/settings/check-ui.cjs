const { spawnSync } = require('node:child_process')
const { mkdtempSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const dir = mkdtempSync(join(tmpdir(), 'most-settings-test-'))
try {
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const resultPath = join(dir, 'result.json')
  const result = spawnSync(
    require('electron'),
    [resolve('tools/settings/electron-settings-check.cjs'), resultPath],
    {
      env,
      stdio: 'inherit',
      timeout: 45000
    }
  )
  if (result.error) throw result.error
  assert.equal(result.status, 0, 'Settings renderer test failed')
  const { sent } = JSON.parse(readFileSync(resultPath, 'utf8'))
  // Check the installed driver's actual settings encoder/decoder with all device,
  // timer, logger and host-command APIs stubbed. Never discover/open a serial port.
  const module = { exports: {} }
  const quiet = { log() {}, info() {}, warn() {}, error() {} }
  vm.runInNewContext(
    readFileSync(require.resolve('socketmost/dist/client/SocketMost-usb'), 'utf8'),
    {
      module,
      exports: module.exports,
      Buffer,
      console: quiet,
      setInterval() {
        return 0
      },
      clearInterval() {},
      setTimeout() {
        return 0
      },
      require(name) {
        if (name === 'serialport')
          return {
            SerialPort: {
              list() {
                throw Error('Hardware enumeration forbidden')
              }
            }
          }
        if (name === 'winston')
          return {
            loggers: {
              get() {
                return quiet
              }
            }
          }
        if (name === '../modules/Messages') return require('socketmost/dist/modules/Messages')
        if (name === 'child_process')
          return {
            exec() {
              throw Error('Host commands forbidden')
            }
          }
        return require(name)
      }
    }
  )
  const driver = new module.exports.SocketMostUsb()
  const writes = []
  driver.port = {
    write(bytes) {
      writes.push(Buffer.from(bytes))
    }
  }
  for (const settings of sent) driver.saveSettings(settings)
  assert.equal(writes.length, 2)
  assert.equal(writes[0][8] & 16, 0)
  assert.equal(writes[1][8] & 16, 16)
  const a = Buffer.from(writes[0]),
    b = Buffer.from(writes[1])
  a[8] &= ~16
  b[8] &= ~16
  assert.deepEqual(a, b, 'Only wire-format bit 4 may change between rate selections')
  driver.parseSettings(writes[0].subarray(3))
  assert.equal(driver.settings.forty8Khz, false)
  driver.parseSettings(writes[1].subarray(3))
  assert.equal(driver.settings.forty8Khz, true)
  console.log(
    'SETTINGS_WIRE_OK: existing flag bit 4 encoded/decoded correctly; other bytes unchanged'
  )
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
}
