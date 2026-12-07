export interface FirmwareAsset {
  name: string
  url: string
}
export interface FirmwareRelease {
  tag: string
  body: string
  assets: FirmwareAsset[]
}
export interface FirmwareApi {
  releases(): Promise<FirmwareRelease[]>
  download(url: string): Promise<Uint8Array>
}
