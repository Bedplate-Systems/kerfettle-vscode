const test = require('node:test');
const assert = require('node:assert/strict');
const { diagnose } = require('../../src/checker');
const { indexDocument, lookup, visible, fieldsOf } = require('../../src/symbols');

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

test('borrowed slices are checked and indexed as parameters', () => {
  const text = 'fn first(buf: []i32) -> i32 { return buf[0]; }';
  assert.equal(diagnose(text), null);
  const index = indexDocument(text);
  assert.equal(index.functions[0].detail, 'fn first(buf: []i32) -> i32');
  assert.equal(lookup(index, 'buf', text.lastIndexOf('buf')).start, text.indexOf('buf'));
  assert.match(diagnose('fn f(a: []i32)->i32 { a[0]=1; return 0; }').message, /immutable/);
});

test('binary64 slices keep their signature in the editor and checker', () => {
  const src = 'fn first(buf: []f64) -> f64 { return buf[0]; }';
  assert.equal(diagnose(src), null);
  assert.equal(indexDocument(src).functions[0].detail, 'fn first(buf: []f64) -> f64');
  assert.match(diagnose(src + ' fn f(a: []i32)->f64 { return first(a); }').message, /expected slice element/);
});

test('writable slice types appear in signatures and allow indexed assignment', () => {
  const src = 'fn fill(out: []var f64) -> i32 { out[0] = 2.0; return 0; }';
  assert.equal(diagnose(src), null);
  assert.equal(indexDocument(src).functions[0].detail, 'fn fill(out: []var f64) -> i32');
  assert.match(diagnose(src.replace('[]var', '[]')).message, /immutable/);
});
test('compiler checks bounded loops while editing', () => {
  const src = 'fn first(a: []i32) -> i32 { for i in a { return a[i]; } return 0; }';
  assert.equal(diagnose(src), null);
  assert.match(diagnose(src.replace('return a[i];', 'i = 1;')).message, /immutable/);
});

test('diagnoses loop jumps and short-circuit operands using Kerfettle 0.1.9', () => {
  const valid = 'fn main() -> i32 { let a = [1]; for i in a { if true && false || true { break; } continue; } return 0; }';
  assert.equal(diagnose(valid), null);
  const outsideLoop = 'fn main() -> i32 { continue; return 0; }';
  const jumpError = diagnose(outsideLoop);
  assert.match(jumpError.message, /continue requires an enclosing loop/);
  assert.equal(outsideLoop.slice(jumpError.offset, jumpError.end), 'continue');
  assert.match(diagnose('fn main() -> i32 { if false && 1 { return 1; } return 0; }').message, /expected Bool/);
});

test('checks signed integer arithmetic and rejects floating-point remainder', () => {
  assert.equal(diagnose('fn main() -> i32 { return -7 / 3 + -7 % 3; }'), null);
  const invalid = 'fn invalid() -> f64 { return 7.0 % 3.0; }';
  assert.match(diagnose(invalid).message, /remainder requires i32/);
});

test('checks i32 masks and shifts and rejects boolean shift counts', () => {
  assert.equal(diagnose('fn main() -> i32 { return (1 << 3) & ~2 ^ 1 | (8 >> 1); }'), null);
  const invalid = 'fn main() -> i32 { return 1 << true; }';
  const diagnostic = diagnose(invalid);
  assert.match(diagnostic.message, /expected Int, found Bool/);
  assert.equal(invalid.slice(diagnostic.offset, diagnostic.end), 'true');
});

test('checks radix literals and reports the invalid digit and overflow spans', () => {
  assert.equal(diagnose('fn main() -> i32 { return 0xFF_00 & 0b1010_0101; }'), null);
  const invalid = 'fn main() -> i32 { return 0b102; }';
  const digitError = diagnose(invalid);
  assert.match(digitError.message, /invalid digit or suffix/);
  assert.equal(invalid[digitError.offset], '2');

  const overflow = 'fn main() -> i32 { return 0x1_0000_0000; }';
  const rangeError = diagnose(overflow);
  assert.match(rangeError.message, /integer out of range/);
  assert.equal(overflow.slice(rangeError.offset, rangeError.end), '0x1_0000_0000');
});

test('checks casts and exposes scalar annotations in local symbol details', () => {
  const src = 'fn main() -> i32 { let scale: f64 = 1.5; var total: f64 = f64(7) * scale; return i32(total); }';
  assert.equal(diagnose(src), null);
  const local = lookup(indexDocument(src), 'total', src.lastIndexOf('total'));
  assert.equal(local.detail, 'var total: f64');
  assert.equal(local.start, src.indexOf('total'));
  const invalid = 'fn main() -> i32 { let n: f64 = 7; return 0; }';
  const error = diagnose(invalid);
  assert.match(error.message, /expected Float, found Int/);
  assert.equal(invalid.slice(error.offset, error.end), '7');
});

test('checks i64 suffixes and includes wide types in signatures and locals', () => {
  const src = 'fn wide(value: i64) -> i64 { let extra: i64 = 5_000_000_000i64; return value + extra; }';
  assert.equal(diagnose(src), null);
  const index = indexDocument(src);
  assert.equal(index.functions[0].detail, 'fn wide(value: i64) -> i64');
  assert.equal(lookup(index, 'extra', src.lastIndexOf('extra')).detail, 'let extra: i64');
  assert.match(diagnose(src.replace('000i64', '000')).message, /integer out of range/);
});

test('checks wide buffers and indexes both forms of i64 slice parameter', () => {
  const src = 'fn update(input: []i64, out: []var i64) -> i64 { out[0] = input[0] + 1i64; return out[0]; }';
  assert.equal(diagnose(src), null);
  const index = indexDocument(src);
  assert.equal(index.functions[0].detail, 'fn update(input: []i64, out: []var i64) -> i64');
  assert.equal(lookup(index, 'out', src.lastIndexOf('out')).start, src.indexOf('out:'));
  assert.equal(diagnose('fn first() -> f64 { let a = [1.0, 2.0]; return a[0]; }'), null);
  const mixed = 'fn invalid() -> i32 { let a = [1i64, 2]; return 0; }';
  const error = diagnose(mixed);
  assert.match(error.message, /expected Int64, found Int/);
  assert.equal(mixed.slice(error.offset, error.end), '2');
});

test('checks named structs and indexes fields and typed bindings', () => {
  const src = [
    'struct Entry { count: i64, valid: bool }',
    'fn keep(input: Entry) -> Entry { return input; }',
    'fn main() -> i32 { let entry = Entry(7i64, true); let typed: Entry = keep(entry); return i32(typed.count); }'
  ].join('\n');
  assert.equal(diagnose(src), null);
  const invalid = src.replace('typed.count', 'typed.missing');
  const error = diagnose(invalid);
  assert.match(error.message, /Entry has no field missing/);
  assert.equal(invalid.slice(error.offset, error.end), 'typed.missing');
  const index = indexDocument(src);
  assert.equal(index.structs[0].name, 'Entry');
  assert.equal(index.functions[0].detail, 'fn keep(input: Entry) -> Entry');
  assert.equal(fieldsOf(index, 'input', src.indexOf('return input'))[0].detail, 'count: i64');
  assert.equal(fieldsOf(index, 'entry', src.indexOf('keep(entry)'))[0].start, src.indexOf('count'));
  assert.equal(fieldsOf(index, 'typed', src.lastIndexOf('typed'))[1].detail, 'valid: bool');
});
