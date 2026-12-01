const v = require('vscode');
const { Worker } = require('node:worker_threads');
const { join } = require('node:path');

function register(context) {
  const collection = v.languages.createDiagnosticCollection('kerfettle');
  const worker = new Worker(join(__dirname, 'check-worker.js'));
  const active = new Map();
  const pending = new Map();
  let next = 0;
  let failed = false;
  function forget(doc) {
    const key = doc.uri.toString();
    const task = active.get(key);
    if (task) {
      clearTimeout(task.timer);
      pending.delete(task.id);
      active.delete(key);
    }
    collection.delete(doc.uri);
  }
  function schedule(doc) {
    forget(doc);
    if (failed || doc.languageId !== 'kerfettle') return;
    const version = doc.version;
    const id = ++next;
    const timer = setTimeout(() => {
      pending.set(id, { doc, version });
      worker.postMessage({ id, text: doc.getText() });
    }, 250);
    active.set(doc.uri.toString(), { timer, id });
  }
  worker.on('message', ({ id, result }) => {
    const task = pending.get(id);
    if (!task) return;
    pending.delete(id);
    const { doc, version } = task;
    active.delete(doc.uri.toString());
    if (doc.isClosed || doc.version !== version || !result) return;
    const start = doc.positionAt(result.offset);
    const range = result.end !== undefined
      ? new v.Range(start, doc.positionAt(result.end))
      : doc.getWordRangeAtPosition(start) ?? new v.Range(start, doc.positionAt(result.offset + 1));
    const error = new v.Diagnostic(range, result.message, v.DiagnosticSeverity.Error);
    error.source = 'Kerfettle';
    collection.set(doc.uri, [error]);
  });
  worker.on('error', error => {
    failed = true;
    collection.clear();
    v.window.showErrorMessage('Kerfettle diagnostics stopped: ' + error.message);
  });
  context.subscriptions.push(collection, v.workspace.onDidOpenTextDocument(schedule),
    v.workspace.onDidChangeTextDocument(e => schedule(e.document)),
    v.workspace.onDidCloseTextDocument(forget), { dispose() {
      for (const task of active.values()) clearTimeout(task.timer);
      active.clear();
      pending.clear();
      void worker.terminate();
    } });
  v.workspace.textDocuments.forEach(schedule);
}
module.exports = { register };
