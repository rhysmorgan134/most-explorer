import type { FirmwareApi } from '../shared/firmware'
import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: { firmware: FirmwareApi }
  }
}
