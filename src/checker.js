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
  const match = /^byte (\d+): (.*)$/s.exec(message);
  const offset = match ? input.subarray(0, Number(match[1])).toString().length : 0;
  return { offset, message: match ? match[2] : message };
}
module.exports = { diagnose };
