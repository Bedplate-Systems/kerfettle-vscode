const v = require('vscode');
const { indexDocument, visible, lookup } = require('./symbols');
const selector = { language: 'kerfettle' };
const cache = new WeakMap();
function index(doc) {
  if (cache.get(doc)?.version !== doc.version) {
    cache.set(doc, { version: doc.version, symbols: indexDocument(doc.getText()) });
  }
  return cache.get(doc).symbols;
}
function inComment(doc, pos) {
  return doc.lineAt(pos).text.slice(0, pos.character).includes('//');
}
function range(doc, start, end) {
  return new v.Range(doc.positionAt(start), doc.positionAt(end));
}
function symbolAt(doc, pos) {
  if (inComment(doc, pos)) return;
  const word = doc.getWordRangeAtPosition(pos, /[A-Za-z_]\w*/);
  if (word) return lookup(index(doc), doc.getText(word), doc.offsetAt(word.start));
}
function register(context) {
  context.subscriptions.push(
    v.languages.registerCompletionItemProvider(selector, {
      provideCompletionItems(doc, pos) {
        if (inComment(doc, pos)) return [];
        const prefix = doc.lineAt(pos).text.slice(0, pos.character);
        if (/\.\w*$/.test(prefix)) {
          const item = new v.CompletionItem('len', v.CompletionItemKind.Property);
          item.detail = 'i32 · fixed array length';
          return [item];
        }
        const items = visible(index(doc), doc.offsetAt(pos)).map(s => {
          const kind = s.kind === 'function' ? v.CompletionItemKind.Function : v.CompletionItemKind.Variable;
          const item = new v.CompletionItem(s.name, kind);
          item.detail = s.detail;
          return item;
        });
        return items.concat('fn let var if else while return true false i32 f64 bool'.split(' ')
          .map(word => new v.CompletionItem(word, v.CompletionItemKind.Keyword)));
      }
    }, '.'),
    v.languages.registerDefinitionProvider(selector, {
      provideDefinition(doc, pos) {
        const s = symbolAt(doc, pos);
        if (s) return new v.Location(doc.uri, range(doc, s.start, s.start + s.name.length));
      }
    }),
    v.languages.registerHoverProvider(selector, {
      provideHover(doc, pos) {
        const s = symbolAt(doc, pos);
        if (s) return new v.Hover(new v.MarkdownString().appendCodeblock(s.detail, 'kerfettle'));
      }
    }),
    v.languages.registerDocumentSymbolProvider(selector, {
      provideDocumentSymbols(doc) {
        return index(doc).functions.map(s => new v.DocumentSymbol(s.name, s.detail, v.SymbolKind.Function,
          range(doc, s.begin, s.end), range(doc, s.start, s.start + s.name.length)));
      }
    })
  );
}
module.exports = { register };
