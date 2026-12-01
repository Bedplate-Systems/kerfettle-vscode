const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const wasm = new WebAssembly.Module(readFileSync(join(__dirname, '../dist/checker.wasm')));

function diagnose(text) {
  const input = Buffer.from(text);
  const api = new WebAssembly.Instance(wasm).exports;
  const start = api.prepare(input.length);
  new Uint8Array(api.memory.buffer, start, input.length).set(input);
  const size = api.check();
  if (!size) return null;
  const message = Buffer.from(api.memory.buffer, api.message(), size).toString();
  const range = /^bytes (\d+)\.\.(\d+): (.*)$/s.exec(message);
  const position = byte => input.subarray(0, Number(byte)).toString().length;
  if (range) return { offset: position(range[1]), end: position(range[2]), message: range[3] };
  const point = /^byte (\d+): (.*)$/s.exec(message);
  if (point) return { offset: position(point[1]), message: point[2] };
  return { offset: 0, end: 0, message };
}
module.exports = { diagnose };
