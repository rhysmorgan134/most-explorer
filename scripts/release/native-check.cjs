const { spawnSync } = require('node:child_process')
const { resolve, join } = require('node:path')
const executable = process.env.MOST_EXPLORER_EXECUTABLE || require('electron')
const root = process.env.MOST_EXPLORER_ASAR
  ? resolve(process.env.MOST_EXPLORER_ASAR)
  : process.cwd()
const code = `const path=require('node:path'); const root=process.argv[1]; require(path.join(root,'node_modules/serialport')); const usb=require(path.join(root,'node_modules/socketmost/dist/client/SocketMost-usb')); if(typeof usb.SocketMostUsb!=='function') throw new Error('USB export missing'); const forbidden=['onoff','epoll','spi-device','unix-dgram']; if(Object.keys(require.cache).some(p=>forbidden.some(n=>p.includes(path.sep+n+path.sep)))) throw new Error('HAT dependency loaded by USB entry point'); console.log('Native USB module loaded; no board scanned/opened');`
const result = spawnSync(executable, ['-e', code, root], {
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  stdio: 'inherit',
  timeout: 30000
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
