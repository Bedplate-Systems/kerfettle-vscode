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
  await change(original);
  await waitFor(ds => ds.length === 0);
};
