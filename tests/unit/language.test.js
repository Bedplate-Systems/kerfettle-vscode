const test = require('node:test');
const assert = require('node:assert/strict');
const { diagnose } = require('../../src/checker');
const { indexDocument, lookup, visible } = require('../../src/symbols');

test('compiler checks actual source and maps UTF-8 bytes to editor offsets', () => {
  assert.equal(diagnose('fn main()->i32 { let a = [1,2]; return a.len; }'), null);
  assert.match(diagnose('fn main()->i32 { return false; }').message, /expected Int/);
  const text = '// 😀 привет\r\nfn main() -> i32 { return @; }';
  assert.equal(diagnose(text).offset, text.indexOf('@'));
});
test('resolve forward calls, parameters and lexical block scope', () => {
  const src = '// fn ghost() -> i32 {\nfn main() -> i32 { return twice(2); }\nfn twice(x: i32) -> i32 { if true { let y = x; return y; } return x; }';
  const index = indexDocument(src);
  assert.deepEqual(index.functions.map(f => f.name), ['main', 'twice']);
  assert.equal(lookup(index, 'twice', src.indexOf('twice(2)')).start, src.indexOf('twice(x'));
  assert.equal(lookup(index, 'x', src.lastIndexOf('x;')).start, src.indexOf('x:'));
  assert.ok(visible(index, src.indexOf('return y')).some(s => s.name === 'y'));
  assert.ok(!visible(index, src.lastIndexOf('return x')).some(s => s.name === 'y'));
});
