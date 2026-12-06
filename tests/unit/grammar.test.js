const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const tm = require('vscode-textmate');
const onig = require('vscode-oniguruma');
test('TextMate assigns scopes to calls, types, literals, control flow, properties and comments', async () => {
  const bytes = fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm'));
  await onig.loadWASM(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const registry = new tm.Registry({
    onigLib: Promise.resolve({ createOnigScanner: p => new onig.OnigScanner(p), createOnigString: s => new onig.OnigString(s) }),
    loadGrammar: async () => require('../../syntaxes/kerfettle.tmLanguage.json')
  });
  const grammar = await registry.loadGrammar('source.kerfettle');
  const line = 'fn sum() -> i32 { let x = 1.5; let y = 0xFF_00 | 0B1010_0101; let z = 12_345.6_25; let wide: i64 = 5_000_000_000i64; if true && false || false { break; } continue; return a.len % 2 | ~3 & (1 << 2) ^ (4 >> 1); } // fn comment';
  const tokens = grammar.tokenizeLine(line, tm.INITIAL).tokens;
  for (const [word, scope] of Object.entries({ sum:'entity.name.function', i32:'storage.type', '1.5':'constant.numeric', '0xFF_00':'constant.numeric', '0B1010_0101':'constant.numeric', '12_345.6_25':'constant.numeric', i64:'storage.type', '5_000_000_000i64':'constant.numeric', len:'variable.other.property', break:'keyword.control', continue:'keyword.control', '&&':'keyword.operator', '||':'keyword.operator', '%':'keyword.operator', '&':'keyword.operator', '|':'keyword.operator', '^':'keyword.operator', '~':'keyword.operator', '<<':'keyword.operator', '>>':'keyword.operator', '// fn comment':'comment.line' })) {
    assert.ok(tokens.some(t => line.slice(t.startIndex, t.endIndex) === word && t.scopes.at(-1).startsWith(scope)), word);
  }
  const record = 'struct Sample { count: i32 }';
  const declaration = grammar.tokenizeLine(record, tm.INITIAL).tokens;
  assert.ok(declaration.some(t => record.slice(t.startIndex, t.endIndex) === 'struct' &&
    t.scopes.at(-1) === 'storage.type.struct.kerfettle'));
  assert.ok(declaration.some(t => record.slice(t.startIndex, t.endIndex) === 'Sample' &&
    t.scopes.at(-1) === 'entity.name.type.struct.kerfettle'));
  const access = 'return sample. count;';
  assert.ok(grammar.tokenizeLine(access, tm.INITIAL).tokens.some(t =>
    access.slice(t.startIndex, t.endIndex) === 'count' && t.scopes.at(-1) === 'variable.other.property.kerfettle'));
  registry.dispose();
});
