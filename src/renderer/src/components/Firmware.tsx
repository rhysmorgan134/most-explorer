import * as React from 'react'
import Grid from '@mui/material/Unstable_Grid2'
import {
  Box,
  FormControl,
  InputLabel,
  LinearProgress,
  LinearProgressProps,
  MenuItem,
  Select,
  SelectChangeEvent
} from '@mui/material'
import { useEffect } from 'react'
import usbDfuDevice from './usbDfuDevice'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Markdown from 'react-markdown'
import type { FirmwareRelease } from '../../../shared/firmware'

function LinearProgressWithLabel(props: LinearProgressProps & { value: number }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center' }}>
      <Box sx={{ width: '100%', mr: 1 }}>
        <LinearProgress variant="determinate" {...props} />
      </Box>
      <Box sx={{ minWidth: 35 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{`${Math.round(
          props.value
        )}%`}</Typography>
      </Box>
    </Box>
  )
}

const Firmware: React.FC = () => {
  const [serialNumber, setSerialNumber] = React.useState('')
  const [releases, setReleases] = React.useState<FirmwareRelease[]>([])
  const [selectedRelease, setSelectedRelease] = React.useState('')
  const [selectedVersion, setSelectedVersion] = React.useState('')
  const [status, setStatus] = React.useState('Idle')
  const [percentDone, setPercentDone] = React.useState(0)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')
  const dfu = React.useRef<usbDfuDevice | null>(null)
  const release = releases.find((item) => item.tag === selectedRelease)

  useEffect(() => {
    dfu.current = new usbDfuDevice(dfuStatusHandler, dfuProgressHandler, dfuuDisconnectHandler)
    void getVersions()
  }, [])

  const selectDevice = async () => {
    setBusy(true)
    setError('')
    try {
      if (!dfu.current) throw new Error('Updater is not ready')
      setSerialNumber(String((await dfu.current.connect()) ?? ''))
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  const getVersions = async () => {
    setBusy(true)
    setError('')
    setSelectedRelease('')
    setSelectedVersion('')
    setReleases([])
    try {
      setReleases(await window.api.firmware.releases())
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  const handleReleaseChange = (event: SelectChangeEvent) => {
    setSelectedRelease(event.target.value as string)
    setSelectedVersion('')
  }

  const handleVersionChange = (event: SelectChangeEvent) => {
    setSelectedVersion(event.target.value as string)
    console.log(selectedVersion)
  }

  const startUpdate = async () => {
    let updateStarted = false
    setBusy(true)
    setError('')
    try {
      if (!dfu.current || !release?.assets.some((asset) => asset.url === selectedVersion)) {
        throw new Error('Select a firmware image from the current release')
      }
      setStatus('Downloading firmware')
      const bytes = await window.api.firmware.download(selectedVersion)
      // This is the original updater's capacity; reject before it starts erasing.
      if (!bytes.length || Math.ceil(bytes.length / 2048) * 2048 > 102400) {
        throw new Error('Firmware image exceeds this updater’s 100 KiB application capacity')
      }
      updateStarted = true
      await dfu.current.runUpdateSequence(new Uint8Array(bytes).buffer, 102400, 2048)
      alert('done')
    } catch (error) {
      setStatus(updateStarted ? 'Idle' : status)
      setError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  const dfuStatusHandler = (status: string) => {
    setStatus(status)
    console.log('status ' + status)
  }

  const dfuProgressHandler = (progress: number) => {
    console.log('progress' + progress)
    setPercentDone(progress)
  }

  const dfuuDisconnectHandler = () => {
    console.log('disconnected')
  }

  return (
    <Box sx={{ minHeight: '50%' }}>
      {error && (
        <Typography color="error" role="alert">
          {error}
        </Typography>
      )}
      {busy && status !== 'Downloading firmware' && <Typography>Working…</Typography>}
      <Grid container spacing={2} sx={{ minHeight: '100%' }}>
        <Grid xs={4} sx={{ flexDirection: 'column' }}>
          <Button variant={'contained'} onClick={selectDevice} disabled={busy}>
            connect
          </Button>
          <Button onClick={() => void getVersions()} disabled={busy}>
            Reload releases
          </Button>
        </Grid>
        <Grid xs={4}>
          <Typography>Status: {status}</Typography>
        </Grid>
        <Grid xs={4}>
          <Typography>Serial Number: {serialNumber}</Typography>
        </Grid>
        <Grid xs={4}>
          <FormControl fullWidth>
            <InputLabel id="pimost-release-label">Release</InputLabel>
            <Select
              labelId="pimost-release-label"
              id="pimost-release"
              value={selectedRelease}
              disabled={busy}
              label="Release"
              onChange={handleReleaseChange}
            >
              {releases.map((v) => (
                <MenuItem key={v.tag} value={v.tag}>
                  {v.tag}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid xs={4}>
          <FormControl fullWidth>
            <InputLabel id="pimost-release-label">version</InputLabel>
            <Select
              labelId="pimost-release-label"
              disabled={busy || !release}
              id="pimost-release"
              value={selectedVersion ?? ''}
              label="Release"
              onChange={handleVersionChange}
            >
              {release
                ? release.assets.map((v) => (
                    <MenuItem key={v.name} value={v.url}>
                      {v.name}
                    </MenuItem>
                  ))
                : []}
            </Select>
          </FormControl>
        </Grid>
        <Grid xs={12}>{release ? <Markdown>{release.body}</Markdown> : <></>}</Grid>
        <Grid xs={12}>
          <Button
            onClick={startUpdate}
            variant={'contained'}
            disabled={busy || !selectedVersion || status !== 'Connected'}
          >
            Flash
          </Button>
        </Grid>
        <Grid
          xs={10}
          sx={{ display: status !== 'Idle' && status !== 'Connected' ? 'display' : 'none' }}
        >
          <LinearProgressWithLabel value={percentDone} />
        </Grid>
      </Grid>
    </Box>
  )
}

export default Firmware
