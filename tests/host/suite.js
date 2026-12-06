const assert = require('node:assert/strict');
const v = require('vscode');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
exports.run = async () => {
  const file = v.Uri.joinPath(v.workspace.workspaceFolders[0].uri, 'demo.kft');
  const doc = await v.workspace.openTextDocument(file);
  await v.window.showTextDocument(doc);
  assert.equal(doc.languageId, 'kerfettle');
  const extension = v.extensions.getExtension('bedplate-systems.kerfettle-vscode');
  assert.ok(extension, 'installed VSIX missing');
  const language = extension.packageJSON.contributes.languages.find(entry => entry.id === 'kerfettle');
  for (const asset of [language.icon.dark, language.icon.light]) {
    const contents = await v.workspace.fs.readFile(v.Uri.joinPath(extension.extensionUri, asset));
    assert.match(Buffer.from(contents).toString(), /<svg/);
  }
  await extension.activate();
  const pos = new v.Position(1, 13);
  const defs = await v.commands.executeCommand('vscode.executeDefinitionProvider', file, pos);
  assert.equal(defs[0].range.start.line, 4);
  const hover = await v.commands.executeCommand('vscode.executeHoverProvider', file, pos);
  assert.ok(hover.length);
  const list = await v.commands.executeCommand('vscode.executeCompletionItemProvider', file, pos);
  assert.ok(list.items.some(item => item.label === 'twice'));
  const outline = await v.commands.executeCommand('vscode.executeDocumentSymbolProvider', file);
  assert.deepEqual(outline.map(s => s.name), ['main','twice']);
  async function change(text) {
    const edit = new v.WorkspaceEdit();
    edit.replace(file, new v.Range(doc.positionAt(0), doc.positionAt(doc.getText().length)), text);
    assert.ok(await v.workspace.applyEdit(edit));
  }
  const original = doc.getText();
  await change('fn main()->i32 { return false; }');
  async function waitFor(predicate) {
    for (let i=0; i<100; i++) {
      if (predicate(v.languages.getDiagnostics(file))) return;
      await delay(100);
    }
    assert.fail('Timed out waiting for compiler diagnostics');
  }
  await waitFor(ds => ds.some(d => d.source === 'Kerfettle' && /expected Int/.test(d.message)));
  const prefix = '// проверка 😀\r\n';
  for (const [source, marker, error] of [
    ['fn choose(flag: bool)->i32 { if flag { return 1; } return 0; }\r\nfn main()->i32 { return choose(1); }', '1', /expected Bool/],
    ['fn main()->i32 { if true { let x = 1; } else { return x; } return 0; }', 'x', /unknown variable x/]
  ]) {
    await change(prefix + source);
    await waitFor(ds => ds.some(d => error.test(d.message) && doc.getText(d.range) === marker &&
      doc.offsetAt(d.range.start) === doc.getText().lastIndexOf(marker)));
  }
  await change('fn main()->i32 { if !false {return 1;} return 0; }');
  await delay(500);
  await waitFor(ds => ds.length === 0);
  const struct = 'struct Sample { count: i32 }\nfn main() -> i32 { let sample = Sample(7); return sample.count; }';
  await change(struct);
  const count = doc.positionAt(struct.lastIndexOf('count'));
  const fields = await v.commands.executeCommand('vscode.executeCompletionItemProvider', file, count);
  assert.ok(fields.items.some(item => item.label === 'count'));
  const fieldDefs = await v.commands.executeCommand('vscode.executeDefinitionProvider', file, count);
  assert.equal(doc.offsetAt(fieldDefs[0].range.start), struct.indexOf('count'));
  const fieldHover = await v.commands.executeCommand('vscode.executeHoverProvider', file, count);
  assert.match(fieldHover[0].contents[0].value, /count: i32/);
  const structOutline = await v.commands.executeCommand('vscode.executeDocumentSymbolProvider', file);
  assert.equal(structOutline[0].name, 'Sample');
  assert.equal(structOutline[0].children[0].name, 'count');
  await change(struct.replace('sample.count', 'sample.missing'));
  await waitFor(ds => ds.some(d => /Sample has no field missing/.test(d.message)));
  await change(original);
  await waitFor(ds => ds.length === 0);
};
