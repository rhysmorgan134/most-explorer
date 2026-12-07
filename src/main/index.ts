import { GithubFirmware } from './github-download'
import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { Most } from './Most'
import {
  RetrieveAudio,
  SocketMostSendMessage,
  Stream,
  Source
} from 'socketmost/dist/modules/Messages'
import { UsbMost } from './UsbMost'
import * as fs from 'fs'
import * as path from 'node:path'
import { SourceRecord } from './parsers/JlrTouch'
import { Settings } from './Types'
import { _ } from 'lodash'
import { JlrAudioControl } from 'socketmost'

const githubFirmware = new GithubFirmware()

const releaseSmoke = process.argv.includes('--release-smoke-test')
if (releaseSmoke) {
  const smokePath = join(app.getPath('temp'), `most-explorer-smoke-${process.pid}`)
  fs.mkdirSync(smokePath, { recursive: true })
  app.setPath('userData', smokePath)
}

let most: Most | UsbMost | undefined = undefined
let mainWindow: BrowserWindow

// type checkConfigVersion = (config: Settings, DEFAULT_CONFIG: Settings, path: string) => Settings

const DEFAULT_CONFIG: Settings = {
  autoShutdown: false,
  groupAddress: 0x22,
  ip: '',
  jlrSwitching: false,
  manualIp: false,
  nodeAddressHigh: 0x01,
  nodeAddressLow: 0x10,
  usb: false
}

const checkConfigVersion = (
  config: Settings,
  DEFAULT_CONFIG: Settings,
  configPath: string
): Settings => {
  let modified = false
  Object.keys(DEFAULT_CONFIG).forEach((key) => {
    if (!Object.keys(config).includes(key)) {
      console.log(`config out of date, setting defaults`)
      // @ts-ignore unsure why
      config[key] = DEFAULT_CONFIG[key]
      modified = true
    }
  })
  if (modified) {
    fs.writeFileSync(configPath, JSON.stringify(config))
  }
  return config
}

let config: Settings

const configPath = app.getPath('userData') + path.sep + 'config.json'
if (fs.existsSync(configPath)) {
  config = JSON.parse(fs.readFileSync(configPath).toString())
  config = checkConfigVersion(config, DEFAULT_CONFIG, configPath)
  console.log('config is: ', config)
} else {
  console.log('creating config')
  config = DEFAULT_CONFIG
  fs.writeFileSync(configPath, JSON.stringify(config))
}

if (config?.usbSettings) {
  delete config.usbSettings
  fs.writeFileSync(configPath, JSON.stringify(config))
}

function createWindow(): void {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    if (!releaseSmoke) mainWindow.show()
  })

  mainWindow.webContents.session.setPermissionCheckHandler(() => {
    return !releaseSmoke
  })

  mainWindow.webContents.session.setDevicePermissionHandler((details) => {
    if (!releaseSmoke && details.device.vendorId === 0x0483) {
      return true
    } else {
      return false
    }
  })

  mainWindow.webContents.session.on('select-usb-device', (event, details, callback) => {
    event.preventDefault()
    if (releaseSmoke) {
      callback()
      return
    }
    const selectedDevice = details.deviceList.find((device) => {
      return device.vendorId === 0x0483
    })

    callback(selectedDevice?.deviceId)
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows

  electronApp.setAppUserModelId('com.moderndaymods.mostexplorer')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()
  if (releaseSmoke) {
    const deadline = setTimeout(() => {
      console.error('Release renderer smoke test timed out')
      app.exit(1)
    }, 30000)
    mainWindow.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        try {
          const result = await mainWindow.webContents.executeJavaScript(`({
            rendered: !!document.getElementById('root')?.textContent?.trim(),
            firmware: typeof window.api?.firmware?.download === 'function',
            controls: typeof window.most?.requestRegistry === 'function',
            nodeIsolated: typeof window.require === 'undefined'
          })`)
          if (!result.rendered || !result.firmware || !result.controls || !result.nodeIsolated)
            throw new Error(JSON.stringify(result))
          console.log('MOST_EXPLORER_SMOKE_OK: renderer/preload ready; no hardware opened')
          clearTimeout(deadline)
          app.exit(0)
        } catch (error) {
          console.error(error)
          clearTimeout(deadline)
          app.exit(1)
        }
      }, 1500)
    })
  }

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

  if (releaseSmoke) {
    console.log('Release smoke test: all board/network transports disabled')
  } else if (true) {
    //config.usb) {
    console.log('creating usb')
    most = new UsbMost(mainWindow)
  } else {
    most = new Most(mainWindow, config)
  }

  const guardFirmware = (event: Electron.IpcMainInvokeEvent): void => {
    if (
      event.sender !== mainWindow.webContents ||
      event.senderFrame !== mainWindow.webContents.mainFrame
    ) {
      throw new Error('Untrusted firmware request')
    }
  }
  ipcMain.handle('firmware:releases', (event) => {
    guardFirmware(event)
    return githubFirmware.releases()
  })
  ipcMain.handle('firmware:download', (event, url: unknown) => {
    guardFirmware(event)
    return githubFirmware.download(url)
  })

  ipcMain.handle('requestRegistry', getRegistry)
  ipcMain.handle('getSource', getSource)
  ipcMain.handle('sendMessage', sendMessage)
  ipcMain.handle('allocate', allocate)
  ipcMain.handle('stream', stream)
  ipcMain.handle('retrieveAudio', retrieveAudio)
  ipcMain.handle('connectSource', connectSource)
  ipcMain.handle('disconnectSource', disconnectSource)
  ipcMain.handle('getAppState', getAppStatus)
  ipcMain.handle('switchSource', switchSource)
  ipcMain.handle('getSettings', getSettings)
  ipcMain.handle('saveSettings', saveSettings)
  ipcMain.handle('bootToDFU', bootToDFU)
  ipcMain.handle('forceSwitch', forceSwitch)
  ipcMain.handle('getUsbSettings', getUsbSettings)
  ipcMain.handle('sendToDongle', sendToDongle)
  ipcMain.handle('getAllDebugInfo', getAllDebugInfo)
})

const getRegistry = (): void => {
  most?.getRegistry()
}

const bootToDFU = (): void => {
  most?.bootToDFU()
}

const getSource = (): void => {
  most?.getSource()
}

const allocate = (): void => {
  console.log('allocating')
  most?.allocate()
}

const sendMessage = (_sender, message: SocketMostSendMessage): void => {
  console.log('send message request: ', message)
  most?.sendControlMessage(message)
}

const stream = (_sender, message: Stream): void => {
  console.log('requesting stream', message)
  most?.stream(message)
}

const retrieveAudio = (_sender, message: RetrieveAudio): void => {
  console.log('retrieve audio', message)
  most?.retrieveAudio(message)
}

const connectSource = (_sender, message: Source): void => {
  console.log('connect source in index')
  most?.connectSource(message)
}

const disconnectSource = (_send, message: Source): void => {
  console.log('disconnecting source')
  most?.disconnectSource(message)
}

const forceSwitch = (): void => {
  most?.forceSwitch()
}

const getAppStatus = (): void => {
  mainWindow?.webContents.send('appStatus', most?.appState ?? 1)
}

const getUsbSettings = (): void => {
  most?.getSettings()
}

const getSettings = (): void => {
  mainWindow?.webContents.send('settingsUpdate', config)
}

const sendToDongle = (_send, settings: Settings): void => {
  most!.saveSettings(settings)
}

const getAllDebugInfo = (): void => {
  most!.getAllDebugInfo()
}

const saveSettings = (_send, settings: Settings): void => {
  console.log('saving settings: ', settings)
  const configPath = app.getPath('userData') + path.sep + 'config.json'
  fs.writeFileSync(configPath, JSON.stringify(settings))
  if (config.usb != settings.usb) {
    app.relaunch()
    app.exit()
  }
}

const switchSource = (_send, message: SourceRecord): void => {
  most?.switchSource(message)
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app"s specific main process
// code. You can also put them in separate files and require them here.
