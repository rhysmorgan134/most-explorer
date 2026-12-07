// Baseline audit observations only. All device, timer and shell APIs are mocked.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const root = process.argv[2];
if (!root) throw new Error('Pass the MOST Explorer repository directory');
const esbuild = require(path.join(root, 'node_modules/esbuild'));
const realRequire = require('node:module').createRequire(path.join(root, 'package.json'));
const rows = [];
const quiet = { log() {}, warn() {}, error() {} };
function load(file, mocks = {}, globals = {}, bundle = true) {
  const code = esbuild.buildSync({ entryPoints: [path.join(root, file)], bundle,
    platform: 'node', format: 'cjs', packages: 'external', write: false,
    logLevel: 'silent' }).outputFiles[0].text;
  const module = { exports: {} };
  vm.runInNewContext(code, { module, exports: module.exports, Buffer, console: quiet,
    require(id) { return Object.hasOwn(mocks, id) ? mocks[id] : realRequire(id); }, ...globals },
    { filename: file });
  return module.exports;
}
function check(name, fn) {
  return Promise.resolve().then(fn).then(detail => { rows.push({ name, confirmed: true, detail }); });
}
const { Parser } = load('src/main/utils/MessageParser.ts');
function msg(telID, data, source = 1) {
  return { telID, telLen: data.length, data: Buffer.from(data), sourceAddrHigh: 1,
    sourceAddrLow: source, fBlockID: 2, instanceID: 0, fktID: 0xA01, opType: 0xC };
}
function records(registry) { return Object.values(registry).flat().length; }
async function main() {
  await check('Repeated unsegmented registry accumulates duplicates', () => {
    const p = new Parser();
    p.parseMessage(msg(0, [1, 2, 0x22, 1]), 0xA01);
    p.parseMessage(msg(0, [1, 2, 0x22, 1]), 0xA01);
    assert.equal(records(p.registry), 2);
    return 'One record received twice produces two records instead of a fresh snapshot.';
  });
  await check('Final multipart sequence is not validated', () => {
    const p = new Parser(); let completions = 0;
    p.on('registryComplete', () => completions++);
    p.parseMessage(msg(1, [0, 1, 2, 0x22, 1]), 0xA01);
    p.parseMessage(msg(3, [7, 1, 3, 0x26, 2]), 0xA01);
    assert.equal(completions, 1); assert.equal(records(p.registry), 2);
    return 'Sequence 0 then 7 is published as a complete registry.';
  });
  await check('Multipart data from different nodes is combined', () => {
    const p = new Parser(); let completions = 0;
    p.on('registryComplete', () => completions++);
    p.parseMessage(msg(1, [0, 1, 2, 0x22, 1], 1), 0xA01);
    p.parseMessage(msg(3, [1, 1, 3, 0x26, 2], 2), 0xA01);
    assert.equal(completions, 1); assert.equal(records(p.registry), 2);
    return 'Start from node 1 and final from node 2 publish one combined registry.';
  });
  await check('New multipart start retains old partial payload', () => {
    const p = new Parser();
    p.parseMessage(msg(1, [0, 1, 2, 0x22, 1]), 0xA01);
    p.parseMessage(msg(1, [0, 1, 3, 0x26, 2]), 0xA01);
    p.parseMessage(msg(3, [1, 1, 4, 0x22, 3]), 0xA01);
    assert.equal(records(p.registry), 3);
    return 'Restart retains the abandoned first record; three entries instead of two.';
  });
  const { ErrorParser } = load('src/main/utils/ErrorParser.ts');
  await check('Segmentation error detail is read from the error-code byte', () => {
    const p = new ErrorParser();
    assert.equal(p.parse0x0C(Buffer.from([0x0C, 3])), 'none found');
    return 'Detail 03 (unexpected sequence) is not decoded.';
  });
  const timers = []; const commands = []; const writes = []; const intervals = [];
  class FakePort extends EventEmitter {
    static async list() { return [{ path: '/mock-only', productId: '4011', vendorId: 'DEAD' }]; }
    constructor(options) { super(); this.options = options; }
    write(buf) { writes.push(Buffer.from(buf)); }
    pipe() { return new EventEmitter(); }
  }
  const driverFile = 'node_modules/socketmost/dist/client/SocketMost-usb.js';
  const { SocketMostUsb } = load(driverFile, {
    serialport: { SerialPort: FakePort, PacketLengthParser: class {} },
    '../modules/Messages': realRequire('socketmost/dist/modules/Messages'),
    winston: { loggers: { get() { return { info() {} }; } } },
    child_process: { exec(command) { commands.push(command); } }
  }, { setInterval(fn, ms) { intervals.push({fn, ms}); return intervals.length; },
    clearInterval() {}, setTimeout(fn, ms) { timers.push({fn, ms}); return timers.length; } }, false);
  const driver = new SocketMostUsb();
  await check('Port selection ignores vendor and disables exclusive locking', async () => {
    driver.findPort(); await Promise.resolve();
    assert.equal(driver.port.options.path, '/mock-only');
    assert.equal(driver.port.options.lock, false);
    return 'An unrelated mock VID with PID 4011 is accepted; lock=false.';
  });
  await check('Connection schedules an unsolicited microphone routing command', () => {
    const n = writes.length;
    timers.find(t => t.ms === 3000).fn();
    assert.equal(writes.length, n + 1); assert.equal(writes.at(-1)[2], 112);
    return 'Three-second connection timer sends firmware command 112.';
  });
  await check('Firmware event 10 schedules host operating-system shutdown', () => {
    driver.parseData(Buffer.from([0x55, 0, 10]));
    timers.find(t => t.ms === 500).fn();
    assert.equal(commands[0], 'sudo shutdown now');
    return 'Intercepted with a fake exec; no operating-system command was executed.';
  });
  const raw = Buffer.alloc(48); raw.write('0.1.1'); raw[5] = 0xD1;
  raw.writeUInt16LE(0xABC, 22); raw[38] = 0x22; raw[43] = 0x26;
  driver.parseSettings(raw);
  await check('Settings decoder truncates the 16-bit shutdown function ID', () => {
    assert.equal(driver.settings.customShutdownMessage.fktId, 0xBC);
    driver.saveSettings(driver.settings);
    assert.equal(writes.at(-1).readUInt16LE(25), 0xBC);
    return 'Read/save changes 0xABC to 0x0BC.';
  });
  await check('Saving settings clears reserved flags and uses a legacy length', () => {
    const frame = writes.at(-1);
    assert.equal(frame[8] & 0xC0, 0); assert.equal(frame[1], 40);
    assert.equal(frame.length - 3, 48);
    return 'Flags 6/7 are lost; header length is 40 for 48 actual payload bytes. Preserve compatibility deliberately.';
  });
  await check('Boot-to-DFU constructs a command but never writes it', () => {
    const n = writes.length; driver.bootToDFU(); assert.equal(writes.length, n);
    return 'No mock serial write occurs.';
  });
  class FakeDriver extends EventEmitter {
    sent = [];
    sendControlMessage(value) { this.sent.push(value); }
  }
  const { UsbMost } = load('src/main/UsbMost.ts', { socketmost: { SocketMostUsb: FakeDriver } });
  const backend = new UsbMost({ webContents: { send() {} } });
  await check('USB audio routing controls are no-ops', () => {
    backend.getSource(); backend.stream({}); backend.retrieveAudio({});
    backend.connectSource({}); backend.disconnectSource({});
    assert.equal(backend.socketMost.sent.length, 0);
    return 'All five calls issue no transport operation.';
  });
  await check('JLR source switching throws because the audio controller is absent', () => {
    assert.throws(() => backend.switchSource({}), /undefined/);
    return 'The visible source-switch control reaches an uninitialised controller.';
  });
  const delays = [];
  const Dfu = load('src/renderer/src/components/usbDfuDevice.js', {}, {
    setTimeout(fn, ms) { delays.push(ms); fn(); }, navigator: {}
  }).default;
  await check('Oversized firmware is rejected after erasing the application region', async () => {
    const d = new Dfu(() => {}, () => {}, () => {}); const erased = [];
    d.connect = async () => { d.device = {
      controlTransferOut: async (setup, arr) => {
        if (arr?.[0] === 0x41) erased.push(Buffer.from(arr).readUInt32LE(1));
        return {status:'ok'};
      }, controlTransferIn: async () => ({ data: new DataView(Uint8Array.from([0,0,0,0,5,0]).buffer) })
    }; };
    await assert.rejects(d.runUpdateSequence(new ArrayBuffer(102401), 102400, 2048));
    assert.equal(erased.length, 50);
    assert.equal(erased[0], 0x0800C000); assert.equal(erased.at(-1), 0x08024800);
    return 'Fifty mock erase commands precede oversize rejection; no USB device was accessed.';
  });
  await check('DFU polling ignores the upper 16 bits of the requested timeout', async () => {
    const d = new Dfu(() => {}, () => {}, () => {});
    d.device = { controlTransferIn: async () => ({data:new DataView(Uint8Array.from([0,1,1,0,5,0]).buffer)}) };
    await d.getStatus(); assert.equal(delays.at(-1), 1);
    return 'Mock 257 ms timeout is interpreted as 1 ms.';
  });
  console.log(JSON.stringify({ baseline: '22654c4', hardwareAccess: false,
    note: 'These assertions reproduce baseline defects; they are not a passing product test suite.', observations: rows }, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
