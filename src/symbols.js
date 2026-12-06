// Offsets use UTF-16, the same coordinate system as VS Code.
function indexDocument(source) {
  const clean = source.replace(/\/\/[^\r\n]*/g, comment => ' '.repeat(comment.length));
  const root = { start: 0, end: clean.length + 1 };
  const stack = [root];
  const scopes = new Map();
  const locals = [];
  for (const match of clean.matchAll(/[{}]|\b(let|var)\s+([A-Za-z_]\w*)(?:\s*:\s*(i32|i64|bool|f64)\b)?/g)) {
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
      locals.push({ name, start, kind: 'local', detail: match[1] + ' ' + name + annotation,
        visible: semi < 0 ? root.end : semi + 1, scope: stack.at(-1) });
    }
  }
  const functions = [];
  for (const m of clean.matchAll(/\bfn\s+([A-Za-z_]\w*)\s*\(([^()]*)\)\s*->\s*(i32|i64|bool|f64)\s*\{/g)) {
    const name = m[1];
    const start = m.index + /^fn\s+/.exec(m[0])[0].length;
    const scope = scopes.get(m.index + m[0].length - 1);
    const params = [];
    const base = m.index + m[0].indexOf('(') + 1;
    for (const param of m[2].matchAll(/([A-Za-z_]\w*)\s*:\s*(\[\s*\]\s*(?:var\s+)?(?:i32|i64|f64)|i32|i64|bool|f64)\b/g)) {
      params.push(param[1] + ': ' + param[2]);
      locals.push({ name: param[1], start: base + param.index, kind: 'parameter',
        detail: params.at(-1), visible: scope.start, scope });
    }
    functions.push({ name, start, kind: 'function', detail: 'fn ' + name + '(' + params.join(', ') + ') -> ' + m[3],
      visible: 0, scope: root, begin: m.index, end: Math.min(scope.end + 1, clean.length) });
  }
  return { functions, locals };
}

function visible(index, at) {
  return [...index.locals.filter(s => s.visible <= at && at < s.scope.end), ...index.functions];
}
function lookup(index, name, at) {
  return [...index.locals, ...index.functions].find(s => s.name === name && s.start === at)
    ?? visible(index, at).find(s => s.name === name);
}
module.exports = { indexDocument, visible, lookup };
