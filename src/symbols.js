// Offsets use UTF-16, the same coordinate system as VS Code.
function indexDocument(source) {
  const clean = source.replace(/\/\/[^\r\n]*/g, comment => ' '.repeat(comment.length));
  const root = { start: 0, end: clean.length + 1 };
  const stack = [root];
  const scopes = new Map();
  const locals = [];
  for (const match of clean.matchAll(/[{}]|\b(let|var)\s+([A-Za-z_]\w*)(?:\s*:\s*([A-Za-z_]\w*))?/g)) {
    if (match[0] === '{') {
      const scope = { start: match.index + 1, end: root.end };
      scopes.set(match.index, scope);
      stack.push(scope);
    } else if (match[0] === '}') {
      if (stack.length > 1) stack.pop().end = match.index;
    } else {
      const name = match[2];
      const start = match.index + match[0].indexOf(name, match[1].length);
      const semi = clean.indexOf(';', start + name.length);
      const annotation = match[3] ? ': ' + match[3] : '';
      const initializer = /^\s*=\s*([A-Za-z_]\w*)\s*\(/.exec(clean.slice(match.index + match[0].length));
      locals.push({ name, start, kind: 'local', detail: match[1] + ' ' + name + annotation,
        type: match[3] ?? initializer?.[1],
        visible: semi < 0 ? root.end : semi + 1, scope: stack.at(-1) });
    }
  }
  const functions = [];
  for (const m of clean.matchAll(/\bfn\s+([A-Za-z_]\w*)\s*\(([^()]*)\)\s*->\s*([A-Za-z_]\w*)\s*\{/g)) {
    const name = m[1];
    const start = m.index + /^fn\s+/.exec(m[0])[0].length;
    const scope = scopes.get(m.index + m[0].length - 1);
    const params = [];
    const base = m.index + m[0].indexOf('(') + 1;
    for (const param of m[2].matchAll(/([A-Za-z_]\w*)\s*:\s*(\[\s*\]\s*(?:var\s+)?(?:i32|i64|f64)|[A-Za-z_]\w*)\b/g)) {
      params.push(param[1] + ': ' + param[2]);
      locals.push({ name: param[1], start: base + param.index, kind: 'parameter',
        detail: params.at(-1), type: param[2], visible: scope.start, scope });
    }
    functions.push({ name, start, kind: 'function', detail: 'fn ' + name + '(' + params.join(', ') + ') -> ' + m[3],
      visible: 0, scope: root, begin: m.index, end: Math.min(scope.end + 1, clean.length) });
  }
  const structs = [];
  for (const match of clean.matchAll(/\bstruct\s+([A-Za-z_]\w*)\s*\{([^{}]*)\}/g)) {
    const [, name, body] = match;
    const start = match.index + /^struct\s+/.exec(match[0])[0].length;
    const base = match.index + match[0].indexOf('{') + 1;
    const fields = Array.from(body.matchAll(/([A-Za-z_]\w*)\s*:\s*(i32|i64|bool|f64)\b/g), field => ({
      name: field[1], start: base + field.index, end: base + field.index + field[0].length,
      kind: 'field', detail: field[1] + ': ' + field[2]
    }));
    structs.push({ name, start, kind: 'struct', detail: 'struct ' + name, fields,
      begin: match.index, end: match.index + match[0].length });
  }
  return { functions, locals, structs };
}

function visible(index, at) {
  return [...index.locals.filter(s => s.visible <= at && at < s.scope.end), ...index.functions, ...index.structs];
}
function lookup(index, name, at) {
  return [...index.locals, ...index.functions, ...index.structs, ...index.structs.flatMap(s => s.fields)]
    .find(s => s.name === name && s.start === at)
    ?? visible(index, at).find(s => s.name === name);
}

function fieldsOf(index, receiver, at) {
  const binding = lookup(index, receiver, at);
  return index.structs.find(s => s.name === binding?.type)?.fields;
}

module.exports = { indexDocument, visible, lookup, fieldsOf };
