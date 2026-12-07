// Isolated renderer/preload test: no production main process, serial transport,
// microphone setup, host shutdown handler or programmer is loaded.
const { app, BrowserWindow, ipcMain } = require('electron')
const { mkdirSync, writeFileSync } = require('node:fs')
const { join, resolve, dirname } = require('node:path')
const assert = require('node:assert/strict')
const resultPath = process.argv[process.argv.length - 1]
const fixture = {
  version: '0.1.2',
  standalone: true,
  autoShutdown: false,
  customShutdown: false,
  auxPower: false,
  forty8Khz: true,
  debug: false,
  spare4: false,
  spare5: false,
  nodeAddressHigh: 1,
  nodeAddressLow: 109,
  groupAddress: 34,
  shutdownTimeDelay: 30000000,
  startupTimeDelay: 5000000,
  customShutdownMessage: { fblockId: 0, fktId: 0xabc, optype: 0, data: Array(12).fill(0) },
  amplifier: {
    fblockId: 34,
    targetAddressHigh: 1,
    targetAddressLow: 134,
    instanceId: 5,
    sinkNumber: 1
  },
  microphone: {
    fblockId: 38,
    targetAddressHigh: 1,
    targetAddressLow: 128,
    instanceId: 1,
    sinkNumber: 1
  }
}
const sent = []
let win
mkdirSync(join(dirname(resultPath), 'profile'), { recursive: true })
app.setPath('userData', join(dirname(resultPath), 'profile'))
app.commandLine.appendSwitch('disable-gpu')
const deadline = setTimeout(() => {
  console.error('Settings UI test timed out')
  app.exit(1)
}, 30000)
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function wait(fn, label) {
  const end = Date.now() + 7000
  while (Date.now() < end) {
    if (await fn()) return
    await pause(30)
  }
  throw Error('Timed out: ' + label)
}
const js = (source) => win.webContents.executeJavaScript(source)
async function select(rate) {
  await js(
    `(() => { const s=document.querySelector('#audioSampleRate'); s.value=${JSON.stringify(
      rate
    )}; s.dispatchEvent(new Event('change',{bubbles:true})); })()`
  )
  await wait(
    () => js(`document.querySelector('#audioSampleRate')?.value === ${JSON.stringify(rate)}`),
    'rate selection'
  )
}
async function save(count) {
  await js(
    `Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Send To Dongle').click()`
  )
  await wait(() => sent.length === count, 'settings IPC payload')
}
app.whenReady().then(async () => {
  try {
    ipcMain.handle('getSettings', () =>
      win.webContents.send('settingsUpdate', { usb: true, ip: '', manualIp: false })
    )
    ipcMain.handle('getAppState', () => {
      win.webContents.send('appStatus', 3)
      return 3
    })
    ipcMain.handle('getUsbSettings', () => win.webContents.send('usbSettings', fixture))
    ipcMain.handle('sendToDongle', (_event, settings) => {
      sent.push(settings)
    })
    ipcMain.handle('saveSettings', () => {
      throw Error('Unexpected application-config write')
    })
    win = new BrowserWindow({
      width: 800,
      height: 480,
      show: false,
      webPreferences: {
        preload: resolve('out/preload/index.js'),
        sandbox: false,
        nodeIntegration: false,
        contextIsolation: true
      }
    })
    win.webContents.session.setPermissionCheckHandler(() => false)
    win.webContents.session.setDevicePermissionHandler(() => false)
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    await win.loadFile(resolve('out/renderer/index.html'))
    await wait(
      () => js(`!!document.querySelector('button[aria-label="Settings"]')`),
      'settings button'
    )
    await js(`document.querySelector('button[aria-label="Settings"]').click()`)
    await wait(() => js(`!!document.querySelector('#audioSampleRate')`), 'sample-rate control')
    assert.equal(await js(`document.querySelector('#audioSampleRate').value`), '48000')
    assert.deepEqual(
      await js(
        `Array.from(document.querySelector('#audioSampleRate').options).map(o=>[o.value,o.textContent])`
      ),
      [
        ['48000', '48 kHz'],
        ['44100', '44.1 kHz']
      ]
    )
    assert.equal(
      await js(
        `document.body.textContent.includes('restart the board') && document.body.textContent.includes('v0.1.2')`
      ),
      true
    )
    await select('44100')
    assert.equal(sent.length, 0, 'Changing the dropdown must not save automatically')
    await save(1)
    assert.deepEqual(sent[0], { ...fixture, forty8Khz: false }, 'Only the rate flag may change')
    await select('48000')
    assert.equal(sent.length, 1)
    await save(2)
    assert.deepEqual(sent[1], fixture)
    win.webContents.send('usbSettings', { ...fixture, forty8Khz: false })
    await wait(
      () => js(`document.querySelector('#audioSampleRate')?.value==='44100'`),
      'readback refresh'
    )
    const shots = process.env.MOST_EXPLORER_SETTINGS_SHOTS
    if (shots) {
      mkdirSync(shots, { recursive: true })
      for (const [width, height] of [
        [800, 480],
        [1200, 800]
      ]) {
        win.setSize(width, height)
        await js(`document.querySelector('#audioSampleRate').scrollIntoView({block:'center'})`)
        await pause(200)
        writeFileSync(
          join(shots, `settings-${width}x${height}.png`),
          (await win.webContents.capturePage()).toPNG()
        )
      }
    }
    writeFileSync(resultPath, JSON.stringify({ sent, fixture }))
    console.log(
      'SETTINGS_UI_OK: both rates, explicit save, unchanged other fields and readback refresh; no hardware opened'
    )
    clearTimeout(deadline)
    app.exit(0)
  } catch (error) {
    console.error(error)
    clearTimeout(deadline)
    app.exit(1)
  }
})
